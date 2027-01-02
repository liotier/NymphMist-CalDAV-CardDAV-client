// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Managing calendars and address books (3.6): creation by MKCALENDAR (RFC
// 4791) or extended MKCOL (RFC 5689) with a name and a colour, renaming and
// recolouring by PROPPATCH, whose
// failure on any property is a failure of the whole (RFC 4918 9.2), the
// count of what a deletion loses, and the deletion itself (RFC 4918 9.6).

import { describe, expect, it } from 'vitest';
import { colorValue, countContents, createCollection, DavTransport, deleteCollection, updateCollection } from '../../src/index.js';
import { fakeFetch, type Handler, type RecordedRequest } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';

const BASE = 'https://dav.example.org/dav/';
const BOOK = new URL('https://dav.example.org/dav/alice/7f0e/');

function transport(handler: Handler) {
  const fake = fakeFetch(handler);
  return { fake, dav: new DavTransport({ base: BASE, fetch: fake.fetch, xml: nodeXmlParser }) };
}

const multistatus = (body: string) =>
  new Response(`<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav">${body}</d:multistatus>`, {
    status: 207,
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });

describe('creating an address book (R-PROTO-41, RFC 5689)', () => {
  it('sends an extended MKCOL with the address-book type, the name and the colour', async () => {
    const { fake, dav } = transport(() => new Response(null, { status: 201 }));
    await createCollection(dav, 'addressbook', BOOK, { displayName: 'Travail & <amis>', color: '#1a2b3c' });
    const [request] = fake.requests;
    expect(request?.method).toBe('MKCOL');
    expect(request?.url).toBe(BOOK.href);
    expect(request?.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
    const body = request?.body ?? '';
    expect(body).toContain('<d:mkcol');
    expect(body).toContain('<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype>');
    expect(body).toContain('<d:displayname>Travail &amp; &lt;amis&gt;</d:displayname>');
    expect(body).toContain('<inf:addressbook-color>#1A2B3CFF</inf:addressbook-color>');
  });

  it('sends no colour when none is chosen', async () => {
    const { fake, dav } = transport(() => new Response(null, { status: 201 }));
    await createCollection(dav, 'addressbook', BOOK, { displayName: 'Home' });
    expect(fake.requests[0]?.body).not.toContain('addressbook-color');
  });

  it.each([
    [403, 'forbidden'],
    [405, 'not-supported'],
    [207, 'unexpected-status'],
  ])('fails on %i: nothing was created', async (status, kind) => {
    const { dav } = transport(() => new Response(null, { status }));
    await expect(createCollection(dav, 'addressbook', BOOK, { displayName: 'Home' })).rejects.toMatchObject({ kind });
  });

  it.each([400, 403, 409, 422, 424, 207])(
    'sends it again without the colour when the server refuses the request with %i (RFC 5689 3.3), then sets the colour by PROPPATCH',
    async (status) => {
      const { fake, dav } = transport((request) =>
        request.method === 'PROPPATCH'
          ? new Response(null, { status: 200 })
          : new Response(null, { status: request.body?.includes('addressbook-color') === true ? status : 201 }),
      );
      expect(await createCollection(dav, 'addressbook', BOOK, { displayName: 'Home', color: '#123456' })).toEqual({ colorKept: true });
      expect(fake.requests.map((r) => r.method)).toEqual(['MKCOL', 'MKCOL', 'PROPPATCH']);
      expect(fake.requests[1]?.body).toContain('<d:displayname>Home</d:displayname>');
      expect(fake.requests[1]?.body).not.toContain('addressbook-color');
      expect(fake.requests[2]?.body).toContain('<inf:addressbook-color>#123456FF</inf:addressbook-color>');
      expect(fake.requests[2]?.body).not.toContain('displayname');
    },
  );

  it.each([
    ['refuses the colour', () => multistatus(`<d:response><d:href>/dav/alice/7f0e/</d:href><d:propstat><d:prop><inf:addressbook-color xmlns:inf="http://inf-it.com/ns/ab/"/></d:prop><d:status>HTTP/1.1 403 Forbidden</d:status></d:propstat></d:response>`)],
    ['fails', () => new Response(null, { status: 500 })],
  ])('says the colour was not kept, the address book created, when the PROPPATCH that follows %s', async (_what, answer) => {
    const { fake, dav } = transport((request) =>
      request.method === 'PROPPATCH' ? answer() : new Response(null, { status: request.body?.includes('addressbook-color') === true ? 400 : 201 }),
    );
    expect(await createCollection(dav, 'addressbook', BOOK, { displayName: 'Home', color: '#123456' })).toEqual({ colorKept: false });
    expect(fake.requests.map((r) => r.method)).toEqual(['MKCOL', 'MKCOL', 'PROPPATCH']);
  });

  it('says the colour was kept when the server created the address book with it', async () => {
    const { dav } = transport(() => new Response(null, { status: 201 }));
    expect(await createCollection(dav, 'addressbook', BOOK, { displayName: 'Home', color: '#123456' })).toEqual({ colorKept: true });
  });

  it('does not send it again when the refusal is not about a property', async () => {
    const { fake, dav } = transport(() => new Response(null, { status: 405 }));
    await expect(createCollection(dav, 'addressbook', BOOK, { displayName: 'Home', color: '#123456' })).rejects.toMatchObject({ kind: 'not-supported' });
    expect(fake.requests).toHaveLength(1);
  });

  it('fails when the request without the colour fails too', async () => {
    const { fake, dav } = transport(() => new Response(null, { status: 403 }));
    await expect(createCollection(dav, 'addressbook', BOOK, { displayName: 'Home', color: '#123456' })).rejects.toMatchObject({ kind: 'forbidden', status: 403 });
    expect(fake.requests).toHaveLength(2);
  });

  it('refuses a colour that is not #RRGGBB or #RRGGBBAA, before sending anything', async () => {
    const { fake, dav } = transport(() => new Response(null, { status: 201 }));
    await expect(createCollection(dav, 'addressbook', BOOK, { displayName: 'Home', color: 'red;background:url(x)' })).rejects.toThrow(RangeError);
    expect(fake.requests).toHaveLength(0);
    expect(colorValue('#abcdef80')).toBe('#ABCDEF80');
  });
});

describe('renaming and recolouring an address book (R-PROTO-41, RFC 4918 9.2)', () => {
  it('sets the name and the colour in one PROPPATCH', async () => {
    const { fake, dav } = transport(() =>
      multistatus(`<d:response><d:href>/dav/alice/7f0e/</d:href><d:propstat><d:prop><d:displayname/></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`),
    );
    await updateCollection(dav, 'addressbook', BOOK, { displayName: 'Famille', color: '#00ff00' });
    const [request] = fake.requests;
    expect(request?.method).toBe('PROPPATCH');
    expect(request?.body).toContain('<d:set><d:prop><d:displayname>Famille</d:displayname><inf:addressbook-color>#00FF00FF</inf:addressbook-color></d:prop></d:set>');
    expect(request?.body).not.toContain('<d:remove>');
  });

  it('removes the colour with a remove instruction', async () => {
    const { fake, dav } = transport(() => new Response(null, { status: 200 }));
    await updateCollection(dav, 'addressbook', BOOK, { color: null });
    expect(fake.requests[0]?.body).toContain('<d:remove><d:prop><inf:addressbook-color/></d:prop></d:remove>');
    expect(fake.requests[0]?.body).not.toContain('<d:set>');
  });

  it('sends nothing for no change', async () => {
    const { fake, dav } = transport(() => new Response(null, { status: 200 }));
    await updateCollection(dav, 'addressbook', BOOK, {});
    expect(fake.requests).toHaveLength(0);
  });

  const refusal = (refused: string, failedForIt: string) =>
    multistatus(
      `<d:response><d:href>/dav/alice/7f0e/</d:href>` +
        `<d:propstat><d:prop>${refused}</d:prop><d:status>HTTP/1.1 403 Forbidden</d:status></d:propstat>` +
        (failedForIt === '' ? '' : `<d:propstat><d:prop>${failedForIt}</d:prop><d:status>HTTP/1.1 424 Failed Dependency</d:status></d:propstat>`) +
        `</d:response>`,
    );
  const COLOR = '<inf:addressbook-color xmlns:inf="http://inf-it.com/ns/ab/"/>';

  it('renames all the same when the server refuses only the colour: PROPPATCH changed nothing, so the name is sent again', async () => {
    const { fake, dav } = transport((request) =>
      request.body?.includes('addressbook-color') === true ? refusal(COLOR, '<d:displayname/>') : new Response(null, { status: 200 }),
    );
    expect(await updateCollection(dav, 'addressbook', BOOK, { displayName: 'Famille', color: '#00ff00' })).toEqual({ colorKept: false });
    expect(fake.requests).toHaveLength(2);
    expect(fake.requests[1]?.body).toContain('<d:displayname>Famille</d:displayname>');
    expect(fake.requests[1]?.body).not.toContain('addressbook-color');
  });

  it('sends nothing more when only the colour was asked for and refused', async () => {
    const { fake, dav } = transport(() => refusal(COLOR, ''));
    expect(await updateCollection(dav, 'addressbook', BOOK, { color: '#00ff00' })).toEqual({ colorKept: false });
    expect(fake.requests).toHaveLength(1);
  });

  it('fails when the server refuses the name: PROPPATCH changed nothing', async () => {
    const { fake, dav } = transport(() => refusal('<d:displayname/>', COLOR));
    await expect(updateCollection(dav, 'addressbook', BOOK, { displayName: 'Famille', color: '#00ff00' })).rejects.toMatchObject({ kind: 'forbidden', status: 403 });
    expect(fake.requests).toHaveLength(1);
  });

  it('says the colour was kept when every property succeeded', async () => {
    const { dav } = transport(() =>
      multistatus(
        `<d:response><d:href>/dav/alice/7f0e/</d:href><d:propstat><d:prop><d:displayname/>${COLOR}</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`,
      ),
    );
    expect(await updateCollection(dav, 'addressbook', BOOK, { displayName: 'Famille', color: '#00ff00' })).toEqual({ colorKept: true });
  });

  it('fails on a status other than 207, 200 or 204', async () => {
    const { dav } = transport(() => new Response(null, { status: 404 }));
    await expect(updateCollection(dav, 'addressbook', BOOK, { displayName: 'Famille' })).rejects.toMatchObject({ kind: 'not-found' });
  });
});

describe('deleting an address book (R-PROTO-42, RFC 4918 9.6)', () => {
  it('counts the resources in it, not the collection itself nor collections in it', async () => {
    const { fake, dav } = transport(() =>
      multistatus(
        `<d:response><d:href>/dav/alice/7f0e/</d:href><d:propstat><d:prop><d:resourcetype><d:collection/><card:addressbook/></d:resourcetype></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>` +
          `<d:response><d:href>/dav/alice/7f0e/a.vcf</d:href><d:propstat><d:prop><d:resourcetype/></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>` +
          `<d:response><d:href>/dav/alice/7f0e/b.vcf</d:href><d:propstat><d:prop><d:resourcetype/></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>` +
          `<d:response><d:href>/dav/alice/7f0e/sub/</d:href><d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`,
      ),
    );
    expect(await countContents(dav, { kind: 'addressbook', url: BOOK, components: undefined })).toEqual({ items: 2, tasks: 0, journals: 0 });
    expect(fake.requests).toHaveLength(1);
    expect(fake.requests[0]?.headers.get('Depth')).toBe('1');
  });

  it.each([200, 204, 404])('deletes with DELETE; %i is done', async (status) => {
    const { fake, dav } = transport(() => new Response(null, { status }));
    await deleteCollection(dav, BOOK);
    expect(fake.requests[0]).toMatchObject({ method: 'DELETE', url: BOOK.href });
  });

  it.each([
    [207, 'unexpected-status'],
    [403, 'forbidden'],
  ])('fails on %i', async (status, kind) => {
    const { dav } = transport(() => new Response(status === 207 ? '<d:multistatus xmlns:d="DAV:"/>' : null, { status }));
    await expect(deleteCollection(dav, BOOK)).rejects.toMatchObject({ kind });
  });
});

describe('managing a calendar (R-PROTO-40, R-PROTO-43)', () => {
  it('creates it for events, named and coloured, with MKCALENDAR (RFC 4791 5.3.1)', async () => {
    const { fake, dav } = transport(() => new Response(null, { status: 201 }));
    expect(await createCollection(dav, 'calendar', BOOK, { displayName: 'Travail & <amis>', color: '#1a2b3c' })).toEqual({ colorKept: true });
    const [request] = fake.requests;
    expect(request?.method).toBe('MKCALENDAR');
    const body = request?.body ?? '';
    expect(body).toContain('<c:mkcalendar');
    expect(body).toContain('<d:set><d:prop><d:displayname>Travail &amp; &lt;amis&gt;</d:displayname>');
    expect(body).toMatch(/<(\w+):calendar-color>#1A2B3CFF<\/\1:calendar-color>/u);
    expect(body).toContain('<c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set>');
    expect(body).not.toContain('resourcetype');
  });

  it('creates it without the colour when the server refuses that, then sets it by PROPPATCH', async () => {
    const { fake, dav } = transport((request) => new Response(null, { status: request.method === 'PROPPATCH' ? 200 : request.body?.includes('calendar-color') === true ? 403 : 201 }));
    expect(await createCollection(dav, 'calendar', BOOK, { displayName: 'Home', color: '#123456' })).toEqual({ colorKept: true });
    expect(fake.requests.map((r) => r.method)).toEqual(['MKCALENDAR', 'MKCALENDAR', 'PROPPATCH']);
    expect(fake.requests[1]?.body).toContain('<c:comp name="VEVENT"/>');
    expect(fake.requests[2]?.body).toContain('calendar-color>#123456FF<');
  });

  it("renames and recolours it, with Apple's colour", async () => {
    const { fake, dav } = transport(() => new Response(null, { status: 200 }));
    await updateCollection(dav, 'calendar', BOOK, { displayName: 'Famille', color: '#00ff00' });
    await updateCollection(dav, 'calendar', BOOK, { color: null });
    expect(fake.requests[0]?.body).toMatch(/calendar-color>#00FF00FF</u);
    expect(fake.requests[1]?.body).toMatch(/<d:remove><d:prop><\w+:calendar-color\/><\/d:prop><\/d:remove>/u);
    expect(fake.requests.map((r) => r.body).join('')).not.toContain('addressbook-color');
  });

  const member = (name: string, type = '<d:resourcetype/>') => `<d:response><d:href>/dav/alice/7f0e/${name}</d:href><d:propstat><d:prop>${type}</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`;
  /** Two events, two tasks, a journal entry, and something that is neither. */
  const contents = (request: RecordedRequest): Response => {
    if (request.method === 'PROPFIND') return multistatus(member('', '<d:resourcetype><d:collection/></d:resourcetype>') + ['a.ics', 'b.ics', 't.ics', 'u.ics', 'j.ics', 'odd.ics'].map((name) => member(name)).join(''));
    const component = /<c:comp-filter name="VCALENDAR"><c:comp-filter name="(\w+)"\/><\/c:comp-filter>/u.exec(request.body ?? '')?.[1];
    return multistatus(component === 'VTODO' ? member('t.ics') + member('u.ics') : component === 'VJOURNAL' ? member('j.ics') : '');
  };

  it('counts what it holds, tasks and journal entries apart, and leaves nothing uncounted', async () => {
    const { fake, dav } = transport(contents);
    expect(await countContents(dav, { kind: 'calendar', url: BOOK, components: undefined })).toEqual({ items: 3, tasks: 2, journals: 1 });
    const reports = fake.requests.filter((request) => request.method === 'REPORT');
    expect(reports).toHaveLength(2);
    expect(reports.every((request) => request.headers.get('Depth') === '1' && request.body?.includes('<c:calendar-query') === true)).toBe(true);
  });

  it('asks only for the components that the calendar accepts, since a server may refuse the others (CALDAV:supported-filter)', async () => {
    const { fake, dav } = transport(contents);
    expect(await countContents(dav, { kind: 'calendar', url: BOOK, components: ['VEVENT'] })).toEqual({ items: 6, tasks: 0, journals: 0 });
    expect(fake.requests.map((request) => request.method)).toEqual(['PROPFIND']);
  });

  it('gives no count when the server does not answer: a deletion must not be asked for on a guess', async () => {
    const { dav } = transport((request) => (request.method === 'REPORT' ? new Response(null, { status: 403 }) : contents(request)));
    await expect(countContents(dav, { kind: 'calendar', url: BOOK, components: ['VEVENT', 'VTODO'] })).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('gives no count when the server cuts the list of tasks short (507 for the calendar itself, as RFC 6352 8.6.2)', async () => {
    const cut = '<d:response><d:href>/dav/alice/7f0e/</d:href><d:status>HTTP/1.1 507 Insufficient Storage</d:status></d:response>';
    const { dav } = transport((request) => (request.method === 'REPORT' ? multistatus(member('t.ics') + cut) : contents(request)));
    await expect(countContents(dav, { kind: 'calendar', url: BOOK, components: ['VEVENT', 'VTODO'] })).rejects.toMatchObject({ status: 507 });
  });
});
