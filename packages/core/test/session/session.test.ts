// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { basicAuthorization, type Credentials, type CredentialStore, DavError, type KeptCredentials, Session, type SessionState } from '../../src/index.js';
import { untilAborted } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { ms, ok, routes, type Route } from '../support/routes.js';

const BASE = 'https://dav.example.org/dav/';
const ALICE: Credentials = { username: 'alice', password: 'correct horse battery staple' };
/** As the store keeps them: with the server that they are for (R-SEC-12). */
const KEPT: KeptCredentials = { ...ALICE, server: BASE };

const PRINCIPAL = ok('/dav/', '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal>');
const HOMES = ok(
  '/dav/alice/',
  '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal><d:displayname>Alice</d:displayname><c:calendar-home-set><d:href>/dav/alice/</d:href></c:calendar-home-set><card:addressbook-home-set><d:href>/dav/alice/</d:href></card:addressbook-home-set>',
);
const LISTING =
  ok('/dav/alice/', '<d:resourcetype><d:collection/></d:resourcetype>') +
  ok('/dav/alice/contacts/', '<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><d:displayname>Contacts</d:displayname>') +
  ok(
    '/dav/alice/work/',
    '<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><d:displayname>Work</d:displayname><c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set>',
  );

/** A server that knows alice, and answers 401 to anyone else. */
function server(overrides: Readonly<Record<string, Route>> = {}) {
  const expected = basicAuthorization(ALICE);
  const authenticated =
    (route: Route): Route =>
    (request, signal) =>
      request.headers.get('Authorization') === expected ? route(request, signal) : new Response('', { status: 401 });
  return routes({
    'PROPFIND /dav/': authenticated(() => ms(PRINCIPAL)),
    'PROPFIND /dav/alice/': authenticated((request) => ms(request.headers.get('Depth') === '0' ? HOMES : LISTING)),
    ...overrides,
  });
}

function memoryStore(initial?: KeptCredentials): CredentialStore & { value: KeptCredentials | undefined } {
  return {
    value: initial,
    load() {
      return this.value;
    },
    save(credentials) {
      this.value = credentials;
    },
    clear() {
      this.value = undefined;
    },
  };
}

function session(fetch: typeof globalThis.fetch, credentialStore?: CredentialStore) {
  const created = new Session({ base: BASE, fetch, xml: nodeXmlParser, ...(credentialStore === undefined ? {} : { credentialStore }) });
  const states: SessionState[] = [];
  created.subscribe((state) => states.push(state));
  return { session: created, states };
}

function errorKind(state: SessionState): string | undefined {
  return state.status === 'failed' ? state.error.kind : undefined;
}

describe('Session (R-ARCH-3, R-ARCH-5)', () => {
  it('signs in through discovery and publishes each state', async () => {
    const store = memoryStore();
    const { session: s, states } = session(server().fetch, store);
    const final = await s.signIn(ALICE);

    // The first refresh starts at once (R-PROTO-20), and publishes further states.
    expect(states.map((state) => state.status).slice(0, 2)).toEqual(['signing-in', 'signed-in']);
    expect(final).toBe(s.state);
    expect(final.status === 'signed-in' && final.principal.url.href).toBe('https://dav.example.org/dav/alice/');
    expect(final.status === 'signed-in' && final.collections.map((c) => [c.kind, c.displayName])).toEqual([
      ['addressbook', 'Contacts'],
      ['calendar', 'Work'],
    ]);
    expect(store.value).toEqual(KEPT);
  });

  it('never publishes the password (R-EMB-7)', async () => {
    const { session: s, states } = session(server().fetch);
    await s.signIn(ALICE);
    await s.signIn({ username: 'alice', password: 'wrong' });
    const published = JSON.stringify(states, (_key, value: unknown) => (value instanceof URL ? value.href : value));
    expect(published).not.toContain(ALICE.password);
    expect(published).not.toContain('wrong');
  });

  it('fails with "unauthorized" on a 401 and clears the stored credentials (7.4)', async () => {
    const store = memoryStore(ALICE);
    const { session: s } = session(server().fetch, store);
    const final = await s.signIn({ username: 'alice', password: 'wrong' });
    expect(errorKind(final)).toBe('unauthorized');
    expect(final.status === 'failed' && final.username).toBe('alice');
    expect(store.value).toBeUndefined();
  });

  it.each<[string, Route, string]>([
    ['a 403', () => new Response('', { status: 403 }), 'forbidden'],
    ['a 404', () => new Response('', { status: 404 }), 'no-service'],
    ['a multistatus without principal', () => ms(ok('/dav/', '<d:displayname>DAV</d:displayname>')), 'no-service'],
    ['a server error', () => new Response('', { status: 503 }), 'server-error'],
    ['an HTML page served for the DAV path', () => new Response('<!doctype html><title>NymphMist</title>', { status: 200, headers: { 'Content-Type': 'text/html' } }), 'unexpected-status'],
    ['a 207 that is not XML', () => new Response('<html>', { status: 207, headers: { 'Content-Type': 'text/html' } }), 'unexpected-response'],
  ])('classifies %s during discovery (7.4)', async (_name, route, expected) => {
    const store = memoryStore(KEPT);
    const { session: s } = session(server({ 'PROPFIND /dav/': route }).fetch, store);
    expect(errorKind(await s.signIn(ALICE))).toBe(expected);
    // A reload tries again.
    expect(store.value).toEqual(KEPT);
  });

  it('forgets whom it kept once someone else signs in, so that a reload does not bring them back (R-SEC-10)', async () => {
    for (const other of [{ username: 'bob', password: ALICE.password }, { ...ALICE, password: 'another' }]) {
      const store = memoryStore(KEPT);
      const { session: s } = session(server({ 'PROPFIND /dav/': () => new Response('', { status: 503 }) }).fetch, store);
      expect(errorKind(await s.signIn(other))).toBe('server-error');
      expect(store.value).toBeUndefined();
      expect(await s.resume()).toBeUndefined();
    }
  });

  it('classifies an unreachable server (7.4)', async () => {
    const { session: s } = session(() => Promise.reject(new TypeError('fetch failed')));
    expect(errorKind(await s.signIn(ALICE))).toBe('network');
  });

  it('refuses a user name with a colon, which Basic authentication cannot carry (RFC 7617)', async () => {
    const { session: s } = session(server().fetch);
    expect(errorKind(await s.signIn({ username: 'a:b', password: 'x' }))).toBe('refused');
  });

  it('starts discovery from the advanced URL when one is given (7.2)', async () => {
    const fake = server({ 'PROPFIND /dav/': () => new Response('', { status: 404 }) });
    const { session: s } = session(fake.fetch);
    const final = await s.signIn(ALICE, { start: '/dav/alice/' });
    expect(final.status).toBe('signed-in');
    expect(fake.requests.map((r) => new URL(r.url).pathname)).not.toContain('/dav/');
  });

  it('refuses an advanced URL on another origin, without sending the credentials (R-SEC-12)', async () => {
    const fake = server();
    const { session: s } = session(fake.fetch);
    expect(errorKind(await s.signIn(ALICE, { start: 'https://elsewhere.example/dav/alice/' }))).toBe('refused');
    expect(fake.requests).toEqual([]);
  });

  it('resumes with the stored credentials after a reload (R-SEC-10)', async () => {
    const { session: s } = session(server().fetch, memoryStore(KEPT));
    expect((await s.resume())?.status).toBe('signed-in');
  });

  it.each([
    ['of a site that offered other servers (7.2)', 'https://elsewhere.example/dav/alice/'],
    ['of a site pinned to another base', 'https://dav.example.org/other/'],
    ['whose server nobody noted', undefined],
  ])('forgets the credentials %s, and sends them nowhere (R-SEC-12)', async (_case, kept) => {
    const fake = server();
    const store = memoryStore(kept === undefined ? ALICE : { ...ALICE, server: kept });
    const { session: s } = session(fake.fetch, store);
    expect(await s.resume()).toBeUndefined();
    expect(store.value).toBeUndefined();
    expect(fake.requests).toEqual([]);
  });

  it('does nothing on resume when no credentials are stored', async () => {
    const fake = server();
    const { session: s, states } = session(fake.fetch, memoryStore());
    expect(await s.resume()).toBeUndefined();
    expect(states).toEqual([]);
    expect(fake.requests).toEqual([]);
  });

  it('signs out: forgets the credentials, and cancels a sign-in in progress (R-SIGN-11)', async () => {
    const store = memoryStore(ALICE);
    const { session: s, states } = session(server({ 'PROPFIND /dav/': (_request, signal) => untilAborted(signal) }).fetch, store);
    const pending = s.signIn(ALICE);
    s.signOut();
    expect((await pending).status).toBe('signed-out');
    expect(states.map((state) => state.status)).toEqual(['signing-in', 'signed-out']);
    expect(store.value).toBeUndefined();
  });

  it('lets a new sign-in supersede one in progress', async () => {
    let first = true;
    const slowThenFast: Route = (request, signal) => {
      if (first) {
        first = false;
        return untilAborted(signal);
      }
      return request.headers.get('Authorization') === basicAuthorization(ALICE) ? ms(PRINCIPAL) : new Response('', { status: 401 });
    };
    const { session: s, states } = session(server({ 'PROPFIND /dav/': slowThenFast }).fetch);
    const superseded = s.signIn({ username: 'alice', password: 'typo' });
    const final = await s.signIn(ALICE);
    await superseded;
    expect(final.status).toBe('signed-in');
    expect(s.state.status).toBe('signed-in');
    expect(states.map((state) => state.status).slice(0, 3)).toEqual(['signing-in', 'signing-in', 'signed-in']);
  });

  it('stops publishing to an unsubscribed listener', async () => {
    const s = new Session({ base: BASE, fetch: server().fetch, xml: nodeXmlParser });
    const seen: string[] = [];
    const unsubscribe = s.subscribe((state) => seen.push(state.status));
    unsubscribe();
    await s.signIn(ALICE);
    expect(seen).toEqual([]);
  });

  it('refuses a base in plain HTTP outside loopback (R-SEC-23)', () => {
    expect(() => new Session({ base: 'http://dav.example.org/', fetch: server().fetch, xml: nodeXmlParser })).toThrow(DavError);
  });

  it('keeps no state outside the instance: two sessions are independent (R-ARCH-3)', async () => {
    const one = session(server().fetch);
    const two = session(server().fetch);
    await one.session.signIn(ALICE);
    expect(two.session.state.status).toBe('signed-out');
    expect(two.states).toEqual([]);
  });
});
