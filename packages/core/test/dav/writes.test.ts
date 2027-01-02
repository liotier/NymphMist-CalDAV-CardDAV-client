// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The write protocol behind a proxy that alters the entity tag in the header
// of a GET (R-PROTO-32, 3.8): nginx makes it weak when it compresses the
// answer, Apache lengthens it. The server takes no write under such a tag.
// And the creations that are made twice, for want of an answer (R-PROTO-30).

import { describe, expect, it } from 'vitest';
import {
  createObject,
  DavTransport,
  readObject,
  updateObject,
  type StoredObject,
  type Written,
} from '../../src/index.js';
import { createVersion, currentObject, deleteVersion, moveVersion, recreateVersion, saveVersion, SAVE_ATTEMPTS, type VersionEdit } from '../../src/dav/writes.js';
import { fakeFetch } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { objectServer } from '../support/object-server.js';
import { ms, ok } from '../support/routes.js';

const BOOK = '/dav/alice/contacts/';
const OTHER = '/dav/alice/other/';
const PATH = `${BOOK}ada.vcf`;
const ORIGIN = 'https://dav.example.org';
const card = (name: string): string => `BEGIN:VCARD\r\nVERSION:3.0\r\nUID:ada\r\nFN:${name}\r\nEND:VCARD\r\n`;

const WEAK = (etag: string): string => `W/${etag}`;
const SUFFIXED = (etag: string): string => etag.replace(/"$/u, '-gzip"');

function setup(alterTag?: (etag: string) => string) {
  const server = objectServer();
  server.alterTag = alterTag;
  const fake = fakeFetch((request) => server.handle(request) ?? new Response(null, { status: 405 }));
  const transport = new DavTransport({ base: `${ORIGIN}/dav/`, fetch: fake.fetch, xml: nodeXmlParser, diagnoseCors: false });
  const base: StoredObject = { url: `${ORIGIN}${PATH}`, etag: server.put(PATH, card('Ada')), text: card('Ada') };
  const requests = () => fake.requests.map(({ method }) => method);
  const rename = (from: StoredObject, name: string): VersionEdit<string> => ({
    type: 'vcard',
    base: from,
    apply: (target) => (target.text.includes(`FN:${name}`) ? { status: 'unchanged' } : { status: 'write', text: target.text.replace(/FN:.*/u, `FN:${name}`) }),
  });
  return { server, fake, transport, base, requests, rename };
}

function stored(written: Written): StoredObject {
  if (written.status !== 'stored') throw new Error('Not read back');
  return written.object;
}

describe('the read after a write (R-PROTO-32)', () => {
  it('takes the entity tag of the header when it is strong', async () => {
    const { transport, base, requests, server } = setup();
    expect(stored(await updateObject(transport, base, 'vcard', card('Ada L.'))).etag).toBe(server.objects.get(PATH)?.etag);
    expect(requests()).toEqual(['PUT', 'GET']);
  });

  it.each([
    ['weak', WEAK],
    ['missing', () => ''],
  ])('takes the one of the property when that of the header is %s', async (_what, alter) => {
    const { transport, base, requests, server } = setup(alter);
    expect(stored(await updateObject(transport, base, 'vcard', card('Ada L.'))).etag).toBe(server.objects.get(PATH)?.etag);
    expect(requests()).toEqual(['PUT', 'GET', 'REPORT']);
  });
});

describe('readObject (3.4 step 4)', () => {
  it('asks the collection for one object, in the vCard version given', async () => {
    const { transport, base, fake } = setup();
    expect(await readObject(transport, 'vcard', base.url, { vcard: '4.0' })).toEqual({ ...base, text: base.text.replaceAll('\r\n', '\n') });
    const [report] = fake.requests;
    expect([report?.method, report?.url, report?.headers.get('Depth')]).toEqual(['REPORT', `${ORIGIN}${BOOK}`, '1']);
    expect(report?.body).toContain(`<d:href>${PATH}</d:href>`);
    expect(report?.body).toMatch(/<card:address-data content-type="text\/vcard" version="4.0"\/>/u);
  });

  it('says that an object is not there', async () => {
    const { transport, base, server } = setup();
    server.remove(PATH);
    await expect(readObject(transport, 'vcard', base.url)).rejects.toMatchObject({ kind: 'not-found' });
    expect(await currentObject(transport, 'vcard', base.url, {})).toBeUndefined();
  });

  it('asks for the object itself when the answer does not speak of it', async () => {
    const { transport, base, server, requests } = setup();
    server.before = (request) => (request.method === 'REPORT' ? ms(ok(`${BOOK}other.vcf`, '<d:getetag>"x"</d:getetag>')) : undefined);
    expect(await readObject(transport, 'vcard', base.url)).toEqual(base);
    expect(requests()).toEqual(['REPORT', 'GET']);
  });
});

describe.each([
  ['nginx makes weak', WEAK],
  ['Apache lengthens', SUFFIXED],
])('under an entity tag that %s (3.8)', (_name, alter) => {
  /** The base as a GET gave it: its tag is not the server's. */
  function altered() {
    const all = setup(alter);
    return { ...all, seen: { ...all.base, etag: alter(all.base.etag) } };
  }

  it('an edit is written, and not said to be merged with a change that nobody made', async () => {
    const { transport, seen, rename, server, requests } = altered();
    const outcome = await saveVersion(transport, rename(seen, 'Ada L.'));
    expect(outcome).toMatchObject({ status: 'saved', merged: false });
    expect(server.objects.get(PATH)?.text).toBe(card('Ada L.').replaceAll('\r\n', '\n'));
    expect(requests().slice(0, 3)).toEqual(['PUT', 'REPORT', 'PUT']);
  });

  it('edits follow one another, without a synchronisation between them', async () => {
    const { transport, base, rename, server } = altered();
    let from = base;
    for (const name of ['One', 'Two', 'Three']) {
      const outcome = await saveVersion(transport, rename(from, name));
      if (outcome.status !== 'saved') throw new Error(outcome.status);
      from = stored(outcome.written);
    }
    expect(server.objects.get(PATH)?.text).toContain('FN:Three');
  });

  it('the object is deleted, and only if it says what the user saw (R-UX-7)', async () => {
    const { transport, seen, server } = altered();
    server.put(PATH, card('Ada, by another'));
    expect(await deleteVersion(transport, 'vcard', seen)).toMatchObject({ status: 'changed', current: { etag: server.objects.get(PATH)?.etag } });
    server.put(PATH, card('Ada'));
    expect(await deleteVersion(transport, 'vcard', seen)).toEqual({ status: 'deleted' });
    expect(server.objects.size).toBe(0);
  });

  it('the object is moved under its own name (R-PROTO-34)', async () => {
    const { transport, seen, server } = altered();
    expect(await moveVersion(transport, 'vcard', seen, OTHER)).toMatchObject({ status: 'moved', copied: false });
    expect([...server.objects.keys()]).toEqual([`${OTHER}ada.vcf`]);
  });

  it('the object is moved under another name when its own is taken', async () => {
    const { transport, seen, server } = altered();
    server.put(`${OTHER}ada.vcf`, card('Another Ada'));
    expect(await moveVersion(transport, 'vcard', seen, OTHER, { name: () => 'fresh' })).toMatchObject({ status: 'moved' });
    expect([...server.objects.keys()].sort()).toEqual([`${OTHER}ada.vcf`, `${OTHER}fresh.vcf`]);
  });

  it('the object is copied, then deleted, by a server that moves nothing', async () => {
    const { transport, seen, server } = altered();
    server.before = (request) => (request.method === 'MOVE' ? new Response(null, { status: 501 }) : undefined);
    expect(await moveVersion(transport, 'vcard', seen, OTHER, { name: () => 'copy' })).toMatchObject({ status: 'moved', copied: true });
    expect([...server.objects.keys()]).toEqual([`${OTHER}copy.vcf`]);
  });
});

describe('a server that takes no write under the tag it gives', () => {
  it('ends with an error, not with questions without end', async () => {
    const { transport, base, rename, server, requests } = setup();
    server.before = (request) => (request.headers.has('If-Match') ? new Response(null, { status: 412 }) : undefined);
    await expect(deleteVersion(transport, 'vcard', base)).rejects.toMatchObject({ kind: 'precondition-failed', status: 412 });
    expect(requests()).toEqual(['DELETE', 'REPORT']);
    await expect(saveVersion(transport, rename(base, 'Ada L.'))).rejects.toMatchObject({ kind: 'precondition-failed' });
    expect(requests().filter((method) => method === 'PUT')).toHaveLength(SAVE_ATTEMPTS);
  });
});

describe('createVersion (R-PROTO-30)', () => {
  it('writes under the name drawn for the object', async () => {
    const { transport, fake } = setup();
    expect(stored(await createVersion(transport, 'vcard', `${ORIGIN}${BOOK.slice(0, -1)}`, 'grace', card('Grace')))).toMatchObject({ url: `${ORIGIN}${BOOK}grace.vcf` });
    expect(fake.requests[0]?.headers.get('If-None-Match')).toBe('*');
  });

  it('writes over what a former attempt left, whose answer was lost', async () => {
    const { transport, server, requests } = setup();
    server.put(`${BOOK}grace.vcf`, card('Grace'));
    expect(stored(await createVersion(transport, 'vcard', `${ORIGIN}${BOOK}`, 'grace', card('Grace H.'))).text).toContain('FN:Grace H.');
    expect(requests()).toEqual(['PUT', 'REPORT', 'PUT', 'GET']);
    expect(server.objects.size).toBe(2);
  });
});

describe('an edit whose answer was lost, saved again', () => {
  it('is found on the server, and not said to be merged with anybody', async () => {
    const { transport, base, rename, server, requests } = setup();
    server.before = (request) => {
      if (request.method !== 'PUT') return undefined;
      server.before = undefined;
      server.put(PATH, request.body ?? '');
      return new Response(null, { status: 504 });
    };
    await expect(saveVersion(transport, rename(base, 'Ada L.'))).rejects.toMatchObject({ status: 504 });
    expect(await saveVersion(transport, rename(base, 'Ada L.'))).toMatchObject({ status: 'saved', merged: false });
    expect(requests()).toEqual(['PUT', 'PUT', 'REPORT']);
  });

  it('is written again where it had been deleted (R-UX-5)', async () => {
    const { transport, base, rename, server } = setup(WEAK);
    server.remove(PATH);
    expect(await saveVersion(transport, rename(base, 'Ada L.'))).toEqual({ status: 'deleted' });
    expect(await recreateVersion(transport, rename(base, 'Ada L.'))).toMatchObject({ status: 'saved', written: { object: { etag: server.objects.get(PATH)?.etag } } });
  });
});

describe('createObject', () => {
  it('leaves the taken name alone (R-PROTO-30)', async () => {
    const { transport, server } = setup();
    const names = ['ada', 'fresh'];
    await createObject(transport, `${ORIGIN}${BOOK}`, 'vcard', card('Another'), { name: () => names.shift() ?? 'none' });
    expect(server.objects.get(PATH)?.text).toBe(card('Ada'));
  });
});
