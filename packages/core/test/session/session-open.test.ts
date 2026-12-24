// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Open mode (7.2): the user names the server at sign-in.

import { describe, expect, it } from 'vitest';
import { type AllowedServers, basicAuthorization, type CacheProvider, type Credentials, type CredentialStore, type KeptCredentials, memoryCacheProvider, Session } from '../../src/index.js';
import { redirectedResponse } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { ms, ok, routes, type Route } from '../support/routes.js';

const ALICE: Credentials = { username: 'alice', password: 'correct horse battery staple' };
const PRINCIPAL = 'https://dav.example/dav/alice/';

function server(overrides: Readonly<Record<string, Route>> = {}) {
  const homes =
    '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal><c:calendar-home-set><d:href>/dav/alice/</d:href></c:calendar-home-set><card:addressbook-home-set><d:href>/dav/alice/</d:href></card:addressbook-home-set>';
  const contacts = '<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype>';
  return routes({
    // As after the redirect that a well-known address answers (RFC 6764 section 5).
    'PROPFIND /.well-known/caldav': () =>
      redirectedResponse(
        `<d:multistatus xmlns:d="DAV:">${ok('/dav/', '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal>')}</d:multistatus>`,
        { status: 207, headers: { 'Content-Type': 'application/xml' } },
        'https://dav.example/dav/',
      ),
    'PROPFIND /dav/alice/': (request) => ms(request.headers.get('Depth') === '0' ? ok('/dav/alice/', homes) : ok('/dav/alice/contacts/', contacts)),
    ...overrides,
  });
}

function store(initial?: KeptCredentials): CredentialStore & { value: KeptCredentials | undefined } {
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

function session(fetch: typeof globalThis.fetch, servers: AllowedServers = 'any', credentialStore = store(), cache: CacheProvider = memoryCacheProvider()) {
  return { session: new Session({ servers, fetch, xml: nodeXmlParser, credentialStore, cache }), kept: credentialStore, cache };
}

const errorKind = (s: Session) => (s.state.status === 'failed' ? s.state.error.kind : undefined);

describe('Session in open mode (7.2)', () => {
  it('finds the service of the server that the user names, and keeps where it is with the credentials', async () => {
    const { fetch, requests } = server();
    const { session: s, kept } = session(fetch);
    expect(s.base).toBeUndefined();
    const state = await s.signIn(ALICE, { server: 'alice@dav.example' });
    expect(state.status === 'signed-in' && state.principal.url.href).toBe(PRINCIPAL);
    expect(s.base?.href).toBe(PRINCIPAL);
    expect(kept.value).toEqual({ ...ALICE, server: PRINCIPAL });
    expect(requests.every((request) => request.headers.get('Authorization') === basicAuthorization(ALICE))).toBe(true);
  });

  it('starts again from the principal after a reload (R-SEC-10)', async () => {
    const { fetch, requests } = server();
    const { session: s } = session(fetch, ['https://dav.example'], store({ ...ALICE, server: PRINCIPAL }));
    expect((await s.resume())?.status).toBe('signed-in');
    expect(requests[0]?.url).toBe(PRINCIPAL);
  });

  it('keeps one cache for an account, however the user names the server (2.5)', async () => {
    const { fetch } = server();
    const opened: string[] = [];
    const inner = memoryCacheProvider();
    const cache: CacheProvider = {
      open: (base, username) => {
        opened.push(`${base.href} ${username}`);
        return inner.open(base, username);
      },
      forgetAll: () => inner.forgetAll(),
    };
    const { session: s } = session(fetch, 'any', store(), cache);
    await s.signIn(ALICE, { server: 'dav.example' });
    await s.signIn(ALICE, { server: PRINCIPAL });
    expect(opened).toEqual([`${PRINCIPAL} alice`, `${PRINCIPAL} alice`]);
  });

  it.each([
    ['no longer allowed', { ...ALICE, server: 'https://former.example/alice/' }],
    ['not known', ALICE],
  ])('forgets kept credentials whose server is %s', async (_name, kept) => {
    const { fetch, requests } = server();
    const credentials = store(kept);
    const { session: s } = session(fetch, ['https://dav.example'], credentials);
    expect(await s.resume()).toBeUndefined();
    expect(credentials.value).toBeUndefined();
    expect(requests).toEqual([]);
  });

  it('sends nothing to a server that is not allowed (R-SEC-12)', async () => {
    const { fetch, requests } = server();
    const { session: s } = session(fetch, ['https://dav.example']);
    await s.signIn(ALICE, { server: 'elsewhere.example' });
    expect(errorKind(s)).toBe('refused');
    expect(requests).toEqual([]);
  });

  it('stops at a redirect to another origin, where the credentials do not go (R-SEC-12)', async () => {
    const elsewhere = 'https://hosting.example/dav/';
    const { fetch, requests } = server({ 'PROPFIND /.well-known/caldav': () => redirectedResponse('', { status: 401 }, elsewhere) });
    const { session: s } = session(fetch);
    const state = await s.signIn(ALICE, { server: 'dav.example' });
    expect(errorKind(s)).toBe('moved');
    expect(state.status === 'failed' && state.error.url).toBe(elsewhere);
    expect(requests).toHaveLength(1);
  });

  it('is either pinned or open', () => {
    const { fetch } = server();
    expect(() => new Session({ fetch, xml: nodeXmlParser })).toThrow(TypeError);
    expect(() => new Session({ base: 'https://dav.example/', servers: 'any', fetch, xml: nodeXmlParser })).toThrow(TypeError);
  });
});
