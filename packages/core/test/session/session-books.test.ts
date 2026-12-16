// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Managing address books through a session (3.6): creation in the
// address-book home under a fresh name, listed and shown at once even after
// the user chose what to show (7.3); renaming and recolouring, shown before
// the refresh confirms them; deletion only while the address book holds
// the number of contacts the user confirmed, its contacts leaving the list.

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

const card = (uid: string, name: string) => ['BEGIN:VCARD', 'VERSION:3.0', `UID:${uid}`, `FN:${name}`, 'END:VCARD', ''].join('\r\n');

/** Alice's address books, which MKCOL, PROPPATCH and DELETE change. */
function world() {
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
    switch (request.method) {
      case 'PROPFIND':
        if (path === '/dav/') return ms(ok('/dav/', '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal>'));
        if (path === '/dav/alice/' && request.headers.get('Depth') === '0') {
          return ms(ok('/dav/alice/', '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal><card:addressbook-home-set><d:href>/dav/alice/</d:href></card:addressbook-home-set>'));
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
  return { books, requests, fetch };
}

function signedIn(state: SessionState): SignedIn {
  if (state.status !== 'signed-in') throw new Error(`expected signed-in, got ${state.status}`);
  return state;
}

async function ready() {
  const w = world();
  const session = new Session({ base: BASE, fetch: w.fetch, xml: nodeXmlParser, cache: memoryCacheProvider() });
  signedIn(await session.signIn({ username: 'alice', password: PASSWORD }));
  await session.refresh();
  return { ...w, session };
}

const CONTACTS = hrefKey(`${ORIGIN}/dav/alice/contacts/`);
const listed = (session: Session) => session.contacts?.list({ preferences: signedIn(session.state).contactPreferences, locale: 'en' }).total ?? 0;
const books = (session: Session) => signedIn(session.state).collections.map((c) => [c.displayName, c.color]);

describe('Session.createAddressBook (R-PROTO-41)', () => {
  it('creates an address book in the home under a fresh UUID, named and coloured, and lists it', async () => {
    const { session, requests } = await ready();
    expect(session.canCreateAddressBook()).toBe(true);
    const { key, colorKept } = await session.createAddressBook('  Travail\net amis ', '#00aa00');
    expect(colorKept).toBe(true);
    const mkcol = requests.find((r) => r.method === 'MKCOL');
    expect(new URL(mkcol?.url ?? '').pathname).toMatch(/^\/dav\/alice\/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}\/$/u);
    expect(key).toBe(hrefKey(mkcol?.url ?? ''));
    expect(books(session)).toContainEqual(['Travail et amis', '#00AA00FF']);
  });

  it('shows the new address book when the user had chosen what to show (7.3)', async () => {
    const { session } = await ready();
    await session.setShown([]);
    const { key } = await session.createAddressBook('Famille', undefined);
    expect([...(signedIn(session.state).shown ?? [])]).toEqual([key]);
  });
});

describe('Session.updateAddressBook (R-PROTO-41)', () => {
  it('renames and recolours, shown at once and kept by the refresh', async () => {
    const { session, books: stored } = await ready();
    await session.updateAddressBook(CONTACTS, { displayName: 'Personnes', color: '#123456' });
    expect(books(session)).toEqual([['Personnes', '#123456FF']]);
    await session.refresh();
    expect(books(session)).toEqual([['Personnes', '#123456FF']]);
    expect(stored.get('/dav/alice/contacts/')?.color).toBe('#123456FF');
    await session.updateAddressBook(CONTACTS, { color: null });
    expect(books(session)).toEqual([['Personnes', undefined]]);
  });
});

describe('Session.deleteAddressBook (R-PROTO-42)', () => {
  it('counts what a deletion loses, and deletes only that: the contacts leave the list', async () => {
    const { session, books: stored, requests } = await ready();
    expect(listed(session)).toBe(2);
    expect(await session.addressBookSize(CONTACTS)).toBe(2);
    // Someone adds a contact meanwhile: nothing is deleted, and the new count is given.
    stored.get('/dav/alice/contacts/')?.cards.set('eve.vcf', card('eve', 'Eve'));
    expect(await session.deleteAddressBook(CONTACTS, 2)).toEqual({ status: 'changed', count: 3 });
    expect(requests.some((r) => r.method === 'DELETE')).toBe(false);
    expect(await session.deleteAddressBook(CONTACTS, 3)).toEqual({ status: 'deleted' });
    expect(stored.has('/dav/alice/contacts/')).toBe(false);
    expect(signedIn(session.state).collections).toEqual([]);
    expect(listed(session)).toBe(0);
    await session.refresh();
    expect(signedIn(session.state).collections).toEqual([]);
  });
});
