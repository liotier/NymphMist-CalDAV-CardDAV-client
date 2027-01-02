// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Managing address books and calendars through a session (3.6): creation in
// the home of its kind under a fresh name, listed and shown at once even
// after the user chose what to show (7.3); renaming and recolouring, shown
// before the refresh confirms them; deletion only while the collection holds
// what the user confirmed, tasks and journal entries included, its contacts
// or events leaving the views.

import { describe, expect, it } from 'vitest';
import { basicAuthorization, hrefKey, memoryCacheProvider, Session, type SessionState, type SignedIn } from '../../src/index.js';
import type { RecordedRequest } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { ms, ok } from '../support/routes.js';

const BASE = 'https://dav.example.org/dav/';
const ORIGIN = 'https://dav.example.org';
const PASSWORD = 'secret';

interface Book {
  name: string;
  color: string | undefined;
  readonly cards: Map<string, string>;
}

interface Calendar {
  name: string;
  color: string | undefined;
  readonly components: readonly string[];
  readonly objects: Map<string, string>;
}

const card = (uid: string, name: string) => ['BEGIN:VCARD', 'VERSION:3.0', `UID:${uid}`, `FN:${name}`, 'END:VCARD', ''].join('\r\n');

const object = (component: string, uid: string) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Another client//EN', `BEGIN:${component}`, `UID:${uid}`, 'DTSTAMP:20261201T090000Z', 'DTSTART:20261215T090000Z', `SUMMARY:${uid}`, `END:${component}`, 'END:VCALENDAR', ''].join('\r\n');

/** Alice's address books and calendars, which MKCOL, MKCALENDAR, PROPPATCH and DELETE change. */
function world(calendars = new Map<string, Calendar>()) {
  const books = new Map<string, Book>([['/dav/alice/contacts/', { name: 'Contacts', color: undefined, cards: new Map([['ada.vcf', card('ada', 'Ada')], ['bob.vcf', card('bob', 'Bob')]]) }]]);
  const requests: RecordedRequest[] = [];
  const text = (body: string | undefined, tag: string) => new RegExp(`<${tag}>([^<]*)</${tag}>`, 'u').exec(body ?? '')?.[1];
  const ctag = (book: Book) => `<cs:getctag>${[...book.cards.keys()].join('|')}</cs:getctag>`;
  const answer = (input: Parameters<typeof globalThis.fetch>[0], init: RequestInit = {}): Response => {
    const request: RecordedRequest = {
      url: input instanceof Request ? input.url : String(input),
      method: init.method ?? 'GET',
      headers: new Headers(init.headers),
      body: typeof init.body === 'string' ? init.body : undefined,
      init,
    };
    requests.push(request);
    if (request.headers.get('Authorization') !== basicAuthorization({ username: 'alice', password: PASSWORD })) return new Response('', { status: 401 });
    const path = new URL(request.url).pathname;
    const book = books.get(path);
    const calendar = calendars.get(path);
    if (calendar !== undefined) return calendarAnswer(calendars, path, calendar, request);
    switch (request.method) {
      case 'PROPFIND':
        if (path === '/dav/') return ms(ok('/dav/', '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal>'));
        if (path === '/dav/alice/' && request.headers.get('Depth') === '0') {
          return ms(ok('/dav/alice/', '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal><card:addressbook-home-set><d:href>/dav/alice/</d:href></card:addressbook-home-set><c:calendar-home-set><d:href>/dav/alice/calendars</d:href></c:calendar-home-set>'));
        }
        if (path === '/dav/alice/') {
          return ms(
            ok('/dav/alice/', '<d:resourcetype><d:collection/></d:resourcetype>') +
              [...books]
                .map(([href, b]) =>
                  ok(
                    href,
                    `<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><d:displayname>${b.name}</d:displayname>${b.color === undefined ? '' : `<inf:addressbook-color xmlns:inf="http://inf-it.com/ns/ab/">${b.color}</inf:addressbook-color>`}${ctag(b)}`,
                  ),
                )
                .join(''),
          );
        }
        if (path === '/dav/alice/calendars') {
          return ms(
            ok('/dav/alice/calendars/', '<d:resourcetype><d:collection/></d:resourcetype>') +
              [...calendars]
                .map(([href, c]) =>
                  ok(
                    href,
                    `<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><d:displayname>${c.name}</d:displayname>${c.color === undefined ? '' : `<i:calendar-color>${c.color}</i:calendar-color>`}<c:supported-calendar-component-set>${c.components.map((name) => `<c:comp name="${name}"/>`).join('')}</c:supported-calendar-component-set><cs:getctag>${[...c.objects.keys()].join('|')}</cs:getctag>`,
                  ),
                )
                .join(''),
          );
        }
        if (book === undefined) return new Response(null, { status: 404 });
        return ms(ok(path, '<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype>') + [...book.cards.keys()].map((name) => ok(`${path}${name}`, `<d:resourcetype/><d:getetag>"${name}"</d:getetag>`)).join(''));
      case 'REPORT': {
        if (book === undefined) return new Response(null, { status: 404 });
        const hrefs = [...(request.body ?? '').matchAll(/<d:href>([^<]*)<\/d:href>/gu)].map((m) => m[1] ?? '');
        return ms(hrefs.map((href) => ok(href, `<d:getetag>"${href.slice(path.length)}"</d:getetag><card:address-data>${book.cards.get(href.slice(path.length)) ?? ''}</card:address-data>`)).join(''));
      }
      case 'MKCOL':
        if (book !== undefined) return new Response(null, { status: 405 });
        books.set(path, { name: text(request.body, 'd:displayname') ?? '', color: text(request.body, 'inf:addressbook-color'), cards: new Map() });
        return new Response(null, { status: 201 });
      case 'MKCALENDAR':
        calendars.set(path, {
          name: text(request.body, 'd:displayname') ?? '',
          color: /calendar-color>([^<]*)</u.exec(request.body ?? '')?.[1],
          components: [...(request.body ?? '').matchAll(/<c:comp name="(\w+)"/gu)].map((match) => match[1] ?? ''),
          objects: new Map(),
        });
        return new Response(null, { status: 201 });
      case 'PROPPATCH': {
        if (book === undefined) return new Response(null, { status: 404 });
        const name = text(request.body, 'd:displayname');
        if (name !== undefined) book.name = name;
        const color = text(request.body, 'inf:addressbook-color');
        if (color !== undefined) book.color = color;
        if ((request.body ?? '').includes('<d:remove>')) book.color = undefined;
        return ms(ok(path, '<d:displayname/>'));
      }
      case 'DELETE':
        if (book === undefined) return new Response(null, { status: 404 });
        books.delete(path);
        return new Response(null, { status: 204 });
      default:
        return new Response(null, { status: 405 });
    }
  };
  const fetch: typeof globalThis.fetch = (input, init) => Promise.resolve(answer(input, init));
  return { books, calendars, requests, fetch };
}

/** What a calendar answers. */
function calendarAnswer(calendars: Map<string, Calendar>, path: string, calendar: Calendar, request: RecordedRequest): Response {
  const body = request.body ?? '';
  const names = [...calendar.objects.keys()];
  const etag = (name: string) => `<d:getetag>"${name}"</d:getetag>`;
  switch (request.method) {
    case 'PROPFIND':
      return ms(ok(path, '<d:resourcetype><d:collection/><c:calendar/></d:resourcetype>') + names.map((name) => ok(`${path}${name}`, `<d:resourcetype/>${etag(name)}`)).join(''));
    case 'REPORT': {
      const component = /<c:comp-filter name="VCALENDAR"><c:comp-filter name="(\w+)"/u.exec(body)?.[1];
      if (component !== undefined) return ms(names.filter((name) => calendar.objects.get(name)?.includes(`BEGIN:${component}`) === true).map((name) => ok(`${path}${name}`, etag(name))).join(''));
      const asked = names.filter((name) => body.includes(`<d:href>${path}${name}</d:href>`));
      return ms(asked.map((name) => ok(`${path}${name}`, `${etag(name)}<c:calendar-data>${calendar.objects.get(name) ?? ''}</c:calendar-data>`)).join(''));
    }
    case 'PROPPATCH':
      calendar.name = /<d:displayname>([^<]*)</u.exec(body)?.[1] ?? calendar.name;
      calendar.color = body.includes('<d:remove>') ? undefined : (/calendar-color>([^<]*)</u.exec(body)?.[1] ?? calendar.color);
      return ms(ok(path, '<d:displayname/>'));
    case 'DELETE':
      calendars.delete(path);
      return new Response(null, { status: 204 });
    default:
      return new Response(null, { status: 405 });
  }
}

function signedIn(state: SessionState): SignedIn {
  if (state.status !== 'signed-in') throw new Error(`expected signed-in, got ${state.status}`);
  return state;
}

async function ready(calendars?: Map<string, Calendar>) {
  const w = world(calendars);
  const session = new Session({ base: BASE, fetch: w.fetch, xml: nodeXmlParser, cache: memoryCacheProvider() });
  signedIn(await session.signIn({ username: 'alice', password: PASSWORD }));
  await session.refresh();
  return { ...w, session };
}

const CONTACTS = hrefKey(`${ORIGIN}/dav/alice/contacts/`);
const listed = (session: Session) => session.contacts?.list({ preferences: signedIn(session.state).contactPreferences, locale: 'en' }).total ?? 0;
const books = (session: Session) => signedIn(session.state).collections.map((c) => [c.displayName, c.color]);

const holds = (items: number) => ({ items, tasks: 0, journals: 0 });

describe('Session.createCollection, of an address book (R-PROTO-41)', () => {
  it('creates an address book in the home under a fresh UUID, named and coloured, and lists it', async () => {
    const { session, requests } = await ready();
    expect(session.canCreateCollection('addressbook')).toBe(true);
    const { key, colorKept } = await session.createCollection('addressbook', '  Travail\net amis ', '#00aa00');
    expect(colorKept).toBe(true);
    const mkcol = requests.find((r) => r.method === 'MKCOL');
    expect(new URL(mkcol?.url ?? '').pathname).toMatch(/^\/dav\/alice\/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}\/$/u);
    expect(key).toBe(hrefKey(mkcol?.url ?? ''));
    expect(books(session)).toContainEqual(['Travail et amis', '#00AA00FF']);
  });

  it('shows the new address book when the user had chosen what to show (7.3)', async () => {
    const { session } = await ready();
    await session.setShown([]);
    const { key } = await session.createCollection('addressbook', 'Famille', undefined);
    expect([...(signedIn(session.state).shown ?? [])]).toEqual([key]);
  });
});

describe('Session.updateCollection, of an address book (R-PROTO-41)', () => {
  it('renames and recolours, shown at once and kept by the refresh', async () => {
    const { session, books: stored } = await ready();
    await session.updateCollection(CONTACTS, { displayName: 'Personnes', color: '#123456' });
    expect(books(session)).toEqual([['Personnes', '#123456FF']]);
    await session.refresh();
    expect(books(session)).toEqual([['Personnes', '#123456FF']]);
    expect(stored.get('/dav/alice/contacts/')?.color).toBe('#123456FF');
    await session.updateCollection(CONTACTS, { color: null });
    expect(books(session)).toEqual([['Personnes', undefined]]);
  });
});

describe('Session.deleteCollection, of an address book (R-PROTO-42)', () => {
  it('counts what a deletion loses, and deletes only that: the contacts leave the list', async () => {
    const { session, books: stored, requests } = await ready();
    expect(listed(session)).toBe(2);
    expect(await session.collectionContents(CONTACTS)).toEqual(holds(2));
    // Someone adds a contact meanwhile: nothing is deleted, and the new count is given.
    stored.get('/dav/alice/contacts/')?.cards.set('eve.vcf', card('eve', 'Eve'));
    expect(await session.deleteCollection(CONTACTS, holds(2))).toEqual({ status: 'changed', contents: holds(3) });
    expect(requests.some((r) => r.method === 'DELETE')).toBe(false);
    expect(await session.deleteCollection(CONTACTS, holds(3))).toEqual({ status: 'deleted' });
    expect(stored.has('/dav/alice/contacts/')).toBe(false);
    expect(signedIn(session.state).collections).toEqual([]);
    expect(listed(session)).toBe(0);
    await session.refresh();
    expect(signedIn(session.state).collections).toEqual([]);
  });
});

describe('managing calendars through a session (R-PROTO-40, R-PROTO-43)', () => {
  const EVERYTHING = hrefKey(`${ORIGIN}/dav/alice/calendars/all/`);
  const everything = () =>
    new Map<string, Calendar>([
      [
        '/dav/alice/calendars/all/',
        {
          name: 'Everything',
          color: undefined,
          components: ['VEVENT', 'VTODO', 'VJOURNAL'],
          objects: new Map([['e.ics', object('VEVENT', 'choir')], ['t.ics', object('VTODO', 'milk')], ['j.ics', object('VJOURNAL', 'diary')]]),
        },
      ],
    ]);
  const occurrences = (session: Session): readonly string[] =>
    (session.events?.occurrences({ from: Temporal.PlainDate.from('2026-12-01'), to: Temporal.PlainDate.from('2027-01-01'), timeZone: 'UTC' }) ?? []).map((occurrence) => occurrence.summary);

  it('creates one in the calendar home, for events, and shows it when the user had chosen what to show (7.3)', async () => {
    const { session, requests, calendars } = await ready();
    expect(session.canCreateCollection('calendar')).toBe(true);
    await session.setShown([CONTACTS]);
    const { key, colorKept } = await session.createCollection('calendar', ' Chorale\r\n', '#00aa00');
    expect(colorKept).toBe(true);
    const made = requests.find((request) => request.method === 'MKCALENDAR');
    // The home is written without its last slash here, which would otherwise replace its name.
    expect(new URL(made?.url ?? '').pathname).toMatch(/^\/dav\/alice\/calendars\/[\da-f-]{36}\/$/u);
    expect(key).toBe(hrefKey(made?.url ?? ''));
    expect([...calendars.values()]).toMatchObject([{ name: 'Chorale', color: '#00AA00FF', components: ['VEVENT'] }]);
    expect(signedIn(session.state).collections.find((c) => hrefKey(c.url) === key)).toMatchObject({ kind: 'calendar', displayName: 'Chorale', eventCalendar: true });
    expect([...(signedIn(session.state).shown ?? [])]).toEqual([CONTACTS, key]);
  });

  it('renames and recolours one', async () => {
    const { session, calendars } = await ready(everything());
    expect(await session.updateCollection(EVERYTHING, { displayName: 'Tout', color: '#123456' })).toEqual({ colorKept: true });
    expect(signedIn(session.state).collections.find((c) => c.kind === 'calendar')).toMatchObject({ displayName: 'Tout', color: '#123456FF' });
    expect(calendars.get('/dav/alice/calendars/all/')).toMatchObject({ name: 'Tout', color: '#123456FF' });
  });

  it('deletes one only while its events, tasks and journal entries are those that the user was told of', async () => {
    const { session, calendars, requests } = await ready(everything());
    const stored = calendars.get('/dav/alice/calendars/all/')?.objects;
    expect(occurrences(session)).toEqual(['choir']);
    const told = await session.collectionContents(EVERYTHING);
    expect(told).toEqual({ items: 1, tasks: 1, journals: 1 });
    // As many objects, but a task became an event: what would be lost is not what was agreed to.
    stored?.delete('t.ics');
    stored?.set('f.ics', object('VEVENT', 'dentist'));
    expect(await session.deleteCollection(EVERYTHING, told)).toEqual({ status: 'changed', contents: { items: 2, tasks: 0, journals: 1 } });
    expect(requests.some((request) => request.method === 'DELETE')).toBe(false);
    expect(await session.deleteCollection(EVERYTHING, { items: 2, tasks: 0, journals: 1 })).toEqual({ status: 'deleted' });
    expect(calendars.size).toBe(0);
    expect(occurrences(session)).toEqual([]);
    // Already gone: nothing is left to do.
    expect(await session.deleteCollection(EVERYTHING, told)).toEqual({ status: 'deleted' });
    expect(requests.filter((request) => request.method === 'DELETE')).toHaveLength(1);
  });

  it('deletes nothing when the server does not say what the calendar holds', async () => {
    const w = world(everything());
    let refusing = false;
    const fetch: typeof globalThis.fetch = (input, init) => (refusing && init?.method === 'REPORT' ? Promise.resolve(new Response(null, { status: 403 })) : w.fetch(input, init));
    const session = new Session({ base: BASE, fetch, xml: nodeXmlParser, cache: memoryCacheProvider() });
    await session.signIn({ username: 'alice', password: PASSWORD });
    await session.refresh();
    refusing = true;
    await expect(session.deleteCollection(EVERYTHING, { items: 1, tasks: 1, journals: 1 })).rejects.toMatchObject({ kind: 'forbidden' });
    expect(w.calendars.size).toBe(1);
  });
});
