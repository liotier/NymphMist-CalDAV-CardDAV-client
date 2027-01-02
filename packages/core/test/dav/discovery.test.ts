// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { DavError, DavTransport, discover, findPrincipal, listCollections, readPrincipal } from '../../src/index.js';
import { ms, ok, routes, type Route } from '../support/routes.js';
import { nodeXmlParser } from '../support/node-xml.js';

const BASE = 'https://dav.example.org/dav/';

function transport(table: Readonly<Record<string, Route>>) {
  const fake = routes(table);
  const dav = new DavTransport({ base: BASE, credentials: { username: 'alice', password: 'x' }, fetch: fake.fetch, xml: nodeXmlParser, diagnoseCors: false });
  return { dav, requests: fake.requests };
}

const principalAt = (href: string) => () => ms(ok(href, `<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal>`));
const status = (code: number) => () => new Response('', { status: code });
const offline = () => {
  throw new TypeError('fetch failed');
};

async function kind(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(DavError);
  return (error as DavError).kind;
}

describe('finding the principal (3.3 steps 1 and 2)', () => {
  it('tries candidates in order until one names a principal', async () => {
    const { dav, requests } = transport({
      'PROPFIND /.well-known/carddav': status(404),
      'PROPFIND /typed/': () => ms(ok('/typed/', '<d:displayname>no principal here</d:displayname>')),
      'PROPFIND /dav/': principalAt('/dav/'),
    });
    const principal = await findPrincipal(dav, { candidates: ['/.well-known/carddav', '/typed/', '/dav/', '/never/'] });
    expect(principal.href).toBe('https://dav.example.org/dav/alice/');
    expect(requests.map((r) => new URL(r.url).pathname)).toEqual(['/.well-known/carddav', '/typed/', '/dav/']);
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
  ])('stops at a %i', async (code, expected) => {
    const { dav, requests } = transport({ 'PROPFIND /a/': status(code), 'PROPFIND /dav/': principalAt('/dav/') });
    expect(await kind(findPrincipal(dav, { candidates: ['/a/', '/dav/'] }))).toBe(expected);
    expect(requests).toHaveLength(1);
  });

  it('moves past 405, 500 and answers that are not multistatus', async () => {
    const { dav } = transport({
      'PROPFIND /a/': status(405),
      'PROPFIND /b/': status(500),
      'PROPFIND /c/': () => new Response('<html></html>', { status: 207 }),
      'PROPFIND /dav/': principalAt('/dav/'),
    });
    expect((await findPrincipal(dav, { candidates: ['/a/', '/b/', '/c/', '/dav/'] })).pathname).toBe('/dav/alice/');
  });

  it('reports "no service" when servers answered but none named a principal (7.4)', async () => {
    const { dav } = transport({ 'PROPFIND /a/': status(404), 'PROPFIND /b/': offline });
    expect(await kind(findPrincipal(dav, { candidates: ['/a/', '/b/'] }))).toBe('no-service');
  });

  it('reports the last unusable answer when no server said "no service" (7.4)', async () => {
    const html = () => new Response('<!doctype html><title>app</title>', { status: 200, headers: { 'Content-Type': 'text/html' } });
    const { dav } = transport({ 'PROPFIND /a/': offline, 'PROPFIND /b/': html });
    const error = await findPrincipal(dav, { candidates: ['/a/', '/b/'] }).catch((e: unknown) => e);
    expect(error).toMatchObject({ kind: 'unexpected-status', status: 200, contentType: 'text/html', method: 'PROPFIND' });
    expect(await kind(findPrincipal(transport({ 'PROPFIND /dav/': status(502) }).dav))).toBe('server-error');
  });

  it('prefers "no service" to an unusable answer from another candidate (7.4)', async () => {
    const { dav } = transport({ 'PROPFIND /a/': status(405), 'PROPFIND /b/': status(500) });
    expect(await kind(findPrincipal(dav, { candidates: ['/a/', '/b/'] }))).toBe('no-service');
  });

  it('reports the network failure when no candidate answered at all (7.4)', async () => {
    const { dav } = transport({ 'PROPFIND /a/': offline, 'PROPFIND /b/': offline });
    expect(await kind(findPrincipal(dav, { candidates: ['/a/', '/b/'] }))).toBe('network');
  });

  it('refuses a principal on another origin (R-SEC-12)', async () => {
    const { dav } = transport({
      'PROPFIND /dav/': () => ms(ok('/dav/', '<d:current-user-principal><d:href>https://evil.example.org/p/</d:href></d:current-user-principal>')),
    });
    expect(await kind(findPrincipal(dav))).toBe('refused');
  });
});

describe('principal properties (3.3 step 3)', () => {
  it('reads home sets, addresses and the declared principal URL', async () => {
    const { dav } = transport({
      'PROPFIND /dav/alice/': () =>
        ms(
          ok(
            '/dav/alice/',
            `<c:calendar-home-set><d:href>/dav/calendars/alice/</d:href><d:href>/dav/calendars/alice</d:href></c:calendar-home-set>
             <card:addressbook-home-set><d:href>/dav/addressbooks/alice/</d:href></card:addressbook-home-set>
             <d:displayname>Alice</d:displayname>
             <c:calendar-user-address-set><d:href>mailto:alice@example.org</d:href><d:href>/dav/alice/</d:href></c:calendar-user-address-set>
             <c:schedule-outbox-URL><d:href>/dav/calendars/alice/outbox/</d:href></c:schedule-outbox-URL>
             <d:principal-URL><d:href>/dav/principals/alice/</d:href></d:principal-URL>`,
          ),
        ),
    });
    const principal = await readPrincipal(dav, new URL('https://dav.example.org/dav/alice/'));
    expect(principal.url.pathname).toBe('/dav/principals/alice/');
    expect(principal.scheduleOutbox?.pathname).toBe('/dav/calendars/alice/outbox/');
    expect(principal.displayName).toBe('Alice');
    expect(principal.calendarHomes.map((u) => u.pathname)).toEqual(['/dav/calendars/alice/']);
    expect(principal.addressbookHomes.map((u) => u.pathname)).toEqual(['/dav/addressbooks/alice/']);
    expect(principal.calendarUserAddresses).toEqual(['mailto:alice@example.org', '/dav/alice/']);
  });

  it('falls back to the principal when a home set has no href or is not supported (3.8)', async () => {
    const { dav } = transport({
      'PROPFIND /dav/alice/': () =>
        ms(
          `<d:response><d:href>/dav/alice/</d:href>
             <d:propstat><d:prop><c:calendar-home-set/></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat>
             <d:propstat><d:prop><card:addressbook-home-set/></d:prop><d:status>HTTP/1.1 404 Not Found</d:status></d:propstat>
           </d:response>`,
        ),
    });
    const principal = await readPrincipal(dav, new URL('https://dav.example.org/dav/alice/'));
    expect(principal.calendarHomes.map(String)).toEqual(['https://dav.example.org/dav/alice/']);
    expect(principal.addressbookHomes.map(String)).toEqual(['https://dav.example.org/dav/alice/']);
    // Without an outbox, nobody is asked when people are busy.
    expect(principal.scheduleOutbox).toBeUndefined();
  });
});

describe('collections (3.3 steps 4 and 5)', () => {
  const listing = () =>
    ms(
      [
        ok('/dav/cal/', '<d:resourcetype><d:collection/></d:resourcetype>'),
        ok(
          '/dav/cal/work/',
          `<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><d:displayname>Work</d:displayname>
           <c:calendar-description>Office</c:calendar-description><i:calendar-color>#FF0000FF</i:calendar-color><i:calendar-order>3</i:calendar-order>
           <c:supported-calendar-component-set><c:comp name="VEVENT"/><c:comp name="vtodo"/></c:supported-calendar-component-set>
           <d:current-user-privilege-set><d:privilege><d:read/></d:privilege><d:privilege><d:write-content/></d:privilege></d:current-user-privilege-set>
           <d:sync-token>token-1</d:sync-token><cs:getctag>ctag-1</cs:getctag>
           <d:supported-report-set><d:supported-report><d:report><d:sync-collection/></d:report></d:supported-report></d:supported-report-set>
           <c:max-resource-size>1000000</c:max-resource-size>`,
        ),
        ok(
          '/dav/cal/tasks/',
          `<d:resourcetype><d:collection/><c:calendar/></d:resourcetype>
           <c:supported-calendar-component-set><c:comp name="VTODO"/></c:supported-calendar-component-set>
           <d:current-user-privilege-set><d:privilege><d:read/></d:privilege></d:current-user-privilege-set>
           <d:sync-token>token-2</d:sync-token>
           <d:supported-report-set><d:supported-report><d:report><c:calendar-multiget/></d:report></d:supported-report></d:supported-report-set>`,
        ),
        ok('/dav/cal/any/', '<d:resourcetype><d:collection/><c:calendar/></d:resourcetype>'),
        ok('/dav/cal/inbox/', '<d:resourcetype><d:collection/><c:schedule-inbox/></d:resourcetype>'),
        ok('/dav/cal/feed/', '<d:resourcetype><d:collection/><cs:subscribed/></d:resourcetype>'),
        ok('/dav/cal/folder/', '<d:resourcetype><d:collection/></d:resourcetype>'),
        ok('https://elsewhere.example.org/cal/', '<d:resourcetype><d:collection/><c:calendar/></d:resourcetype>'),
        ok('/dav/card/', '<d:resourcetype><d:collection/></d:resourcetype>'),
      ].join(''),
    );
  const addressbooks = () =>
    ms(
      ok(
        '/dav/card/people/',
        `<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><d:displayname>People</d:displayname>
         <card:supported-address-data><card:address-data-type content-type="text/vcard" version="3.0"/><card:address-data-type content-type="text/vcard" version="4.0"/></card:supported-address-data>
         <inf:addressbook-color xmlns:inf="http://inf-it.com/ns/ab/">#00FF00</inf:addressbook-color>`,
      ),
    );

  it('takes a home that is not there as empty, when another is (an account with one of the two services)', async () => {
    const { dav } = transport({ 'PROPFIND /dav/card/': addressbooks });
    const homes = [new URL(`${BASE}cal/`), new URL(`${BASE}card/`)];
    expect((await listCollections(dav, homes)).map((c) => c.url.pathname)).toEqual(['/dav/card/people/']);
    await expect(listCollections(dav, homes.slice(0, 1))).rejects.toMatchObject({ kind: 'not-found' });
  });

  it('classifies calendars and address books, and nothing else', async () => {
    const { dav, requests } = transport({ 'PROPFIND /dav/cal/': listing, 'PROPFIND /dav/card/': addressbooks });
    const collections = await listCollections(dav, [new URL(`${BASE}cal/`), new URL(`${BASE}card/`), new URL(`${BASE}cal`)]);
    expect(requests).toHaveLength(2);
    expect(collections.map((c) => c.url.pathname)).toEqual(['/dav/cal/work/', '/dav/cal/tasks/', '/dav/cal/any/', '/dav/card/people/']);
    const [work, tasks, any, people] = collections;
    expect(work).toMatchObject({
      kind: 'calendar',
      displayName: 'Work',
      description: 'Office',
      color: '#FF0000FF',
      order: 3,
      components: ['VEVENT', 'VTODO'],
      eventCalendar: true,
      readOnly: false,
      syncToken: 'token-1',
      ctag: 'ctag-1',
      syncCollection: true,
      maxResourceSize: 1000000,
    });
    // Task lists are listed, never as event calendars; no write privilege means read-only.
    expect(tasks).toMatchObject({ components: ['VTODO'], eventCalendar: false, readOnly: true, syncCollection: false, ctag: undefined });
    // No component set means every component; no privilege set means unknown, not read-only.
    expect(any).toMatchObject({ components: undefined, eventCalendar: true, readOnly: false, privileges: undefined, syncCollection: false });
    expect(people).toMatchObject({ kind: 'addressbook', displayName: 'People', color: '#00FF00', eventCalendar: false });
    expect(people?.addressData).toEqual([
      { contentType: 'text/vcard', version: '3.0' },
      { contentType: 'text/vcard', version: '4.0' },
    ]);
  });

  it('runs the whole of discovery with one PROPFIND per distinct home', async () => {
    const { dav, requests } = transport({
      'PROPFIND /dav/': principalAt('/dav/'),
      'PROPFIND /dav/alice/': () =>
        ms(
          ok(
            '/dav/alice/',
            '<c:calendar-home-set><d:href>/dav/cal/</d:href></c:calendar-home-set><card:addressbook-home-set><d:href>/dav/cal/</d:href></card:addressbook-home-set>',
          ),
        ),
      'PROPFIND /dav/cal/': listing,
    });
    const { principal, collections } = await discover(dav);
    expect(principal.url.pathname).toBe('/dav/alice/');
    expect(collections).toHaveLength(3);
    expect(requests.map((r) => `${r.method} ${new URL(r.url).pathname} ${r.headers.get('Depth') ?? ''}`)).toEqual([
      'PROPFIND /dav/ 0',
      'PROPFIND /dav/alice/ 0',
      'PROPFIND /dav/cal/ 1',
    ]);
  });
});
