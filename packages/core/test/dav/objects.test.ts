// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Writes of single objects (3.5): creation under a fresh name with
// If-None-Match (R-PROTO-30), update and deletion with If-Match (R-PROTO-31,
// R-PROTO-33), the read after every write (R-PROTO-32), the size limit
// (R-PROTO-35) and the content types (R-PROTO-36).

import { describe, expect, it } from 'vitest';
import { createObject, DavError, DavTransport, deleteObject, recreateObject, updateObject, type Written } from '../../src/index.js';
import { fakeFetch, type Handler } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';

const BASE = 'https://dav.example.org/dav/';
const BOOK = 'https://dav.example.org/dav/alice/contacts/';
const CARD = 'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Ada\r\nEND:VCARD\r\n';
const STORED = 'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Ada\r\nPRODID:server\r\nEND:VCARD\r\n';

function transport(handler: Handler) {
  const fake = fakeFetch(handler);
  return { fake, dav: new DavTransport({ base: BASE, fetch: fake.fetch, xml: nodeXmlParser }) };
}

/** A server that stores what it receives with its own changes, and answers GET with an ETag. */
function server(options: { readonly taken?: number; readonly getStatus?: number } = {}): Handler {
  let taken = options.taken ?? 0;
  return (request) => {
    if (request.method === 'PUT') {
      if (request.headers.get('If-None-Match') === '*' && taken > 0) {
        taken--;
        return new Response(null, { status: 412 });
      }
      if (request.headers.get('If-Match') === '"stale"') return new Response(null, { status: 412 });
      return new Response(null, { status: request.headers.has('If-Match') ? 204 : 201, headers: { ETag: '"put"' } });
    }
    if (request.method === 'GET') {
      const status = options.getStatus ?? 200;
      return new Response(status === 200 ? STORED : 'gone', { status, headers: status === 200 ? { ETag: '"stored"' } : {} });
    }
    if (request.method === 'DELETE') {
      return new Response(null, { status: request.headers.get('If-Match') === '"stale"' ? 412 : 204 });
    }
    return new Response(null, { status: 405 });
  };
}

function stored(written: Written) {
  if (written.status !== 'stored') throw new Error(`Not stored: ${written.status}`);
  return written.object;
}

describe('createObject (R-PROTO-30, R-PROTO-32)', () => {
  it('puts the object under a fresh name with If-None-Match, then stores what GET returns', async () => {
    const { fake, dav } = transport(server());
    const object = stored(await createObject(dav, BOOK, 'vcard', CARD, { name: () => 'fresh' }));
    expect(object).toEqual({ url: `${BOOK}fresh.vcf`, etag: '"stored"', text: STORED });
    const [put, get] = fake.requests;
    expect(put).toMatchObject({ method: 'PUT', url: `${BOOK}fresh.vcf`, body: CARD });
    expect(put?.headers.get('If-None-Match')).toBe('*');
    expect(put?.headers.get('Content-Type')).toBe('text/vcard; charset=utf-8');
    expect(get).toMatchObject({ method: 'GET', url: `${BOOK}fresh.vcf` });
    expect(fake.requests).toHaveLength(2);
  });

  it('draws UUID names by default, with the extension of the type', async () => {
    const { fake, dav } = transport(server());
    await createObject(dav, 'https://dav.example.org/dav/alice/calendar', 'icalendar', 'BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n');
    expect(fake.requests[0]?.url).toMatch(/^https:\/\/dav\.example\.org\/dav\/alice\/calendar\/[0-9a-f-]{36}\.ics$/u);
    expect(fake.requests[0]?.headers.get('Content-Type')).toBe('text/calendar; charset=utf-8');
  });

  it('draws another name when the first is taken (412)', async () => {
    const names = ['one', 'two'];
    const { fake, dav } = transport(server({ taken: 1 }));
    const object = stored(await createObject(dav, BOOK, 'vcard', CARD, { name: () => names.shift() ?? 'none' }));
    expect(object.url).toBe(`${BOOK}two.vcf`);
    expect(fake.requests.map((r) => `${r.method} ${r.url.slice(BOOK.length)}`)).toEqual(['PUT one.vcf', 'PUT two.vcf', 'GET two.vcf']);
  });

  it('marks the object stale when the read after the write fails (R-PROTO-32)', async () => {
    const { dav } = transport(server({ getStatus: 500 }));
    const written = await createObject(dav, BOOK, 'vcard', CARD, { name: () => 'fresh' });
    expect(written).toMatchObject({ status: 'stale', url: `${BOOK}fresh.vcf` });
  });

  it('refuses an object larger than the collection accepts, before sending it (R-PROTO-35)', async () => {
    const { fake, dav } = transport(server());
    await expect(createObject(dav, BOOK, 'vcard', CARD, { maxResourceSize: 10 })).rejects.toMatchObject({ kind: 'too-large' });
    expect(fake.requests).toEqual([]);
  });

  it('never leaves the DAV origin', async () => {
    const { fake, dav } = transport(server());
    await expect(createObject(dav, 'https://elsewhere.example/book/', 'vcard', CARD)).rejects.toMatchObject({ kind: 'refused' });
    expect(fake.requests).toEqual([]);
  });
});

describe('updateObject (R-PROTO-31, R-PROTO-32)', () => {
  const object = { url: `${BOOK}ada.vcf`, etag: '"v1"', text: CARD };

  it('puts with If-Match on the stored entity tag, then reads back', async () => {
    const { fake, dav } = transport(server());
    expect(stored(await updateObject(dav, object, 'vcard', CARD))).toEqual({ url: object.url, etag: '"stored"', text: STORED });
    expect(fake.requests[0]?.headers.get('If-Match')).toBe('"v1"');
    expect(fake.requests[0]?.headers.has('If-None-Match')).toBe(false);
  });

  it('throws precondition-failed when someone else changed the object (5.5)', async () => {
    const { fake, dav } = transport(server());
    const error = await updateObject(dav, { ...object, etag: '"stale"' }, 'vcard', CARD).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DavError);
    expect(error).toMatchObject({ kind: 'precondition-failed', status: 412 });
    expect(fake.requests).toHaveLength(1);
  });

  it('refuses to write over an object whose entity tag is unknown', async () => {
    const { fake, dav } = transport(server());
    await expect(updateObject(dav, { ...object, etag: '' }, 'vcard', CARD)).rejects.toMatchObject({ kind: 'precondition-failed' });
    expect(fake.requests).toEqual([]);
  });
});

describe('recreateObject (R-UX-5)', () => {
  it('puts at the former URL with If-None-Match', async () => {
    const { fake, dav } = transport(server());
    stored(await recreateObject(dav, `${BOOK}ada.vcf`, 'vcard', CARD));
    expect(fake.requests[0]).toMatchObject({ method: 'PUT', url: `${BOOK}ada.vcf` });
    expect(fake.requests[0]?.headers.get('If-None-Match')).toBe('*');
  });
});

describe('deleteObject (R-PROTO-33)', () => {
  const object = { url: `${BOOK}ada.vcf`, etag: '"v1"', text: CARD };

  it('deletes with If-Match', async () => {
    const { fake, dav } = transport(server());
    await deleteObject(dav, object);
    expect(fake.requests[0]).toMatchObject({ method: 'DELETE', url: object.url });
    expect(fake.requests[0]?.headers.get('If-Match')).toBe('"v1"');
  });

  it('throws precondition-failed when the object changed, and takes an object already gone as deleted', async () => {
    const { dav } = transport(server());
    await expect(deleteObject(dav, { ...object, etag: '"stale"' })).rejects.toMatchObject({ kind: 'precondition-failed' });
    const gone = transport(() => new Response(null, { status: 404 }));
    await expect(deleteObject(gone.dav, object)).resolves.toBeUndefined();
  });
});
