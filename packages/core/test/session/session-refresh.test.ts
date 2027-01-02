// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import {
  basicAuthorization,
  hrefKey,
  indexedDbCacheProvider,
  isSelectable,
  isShown,
  memoryCacheProvider,
  readTabMessage,
  Session,
  SHOWN_COLLECTIONS,
  CONTACT_PREFERENCES,
  DEFAULT_CALENDAR_PREFERENCES,
  DEFAULT_CONTACT_PREFERENCES,
  PROGRESS_INTERVAL_MS,
  singleTab,
  webTabs,
  type CacheProvider,
  type CollectionInfo,
  type Credentials,
  type CredentialStore,
  type SessionState,
  type SignedIn,
  type TabCoordinator,
  type ContactListing,
} from '../../src/index.js';
import type { RecordedRequest } from '../support/fake-fetch.js';
import { untilAborted } from '../support/fake-fetch.js';
import { fakeTabs } from '../support/fake-tabs.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { ms, ok, requestedHrefs, routes, type Route } from '../support/routes.js';

const BASE = 'https://dav.example.org/dav/';
const ORIGIN = 'https://dav.example.org';
const CONTACTS = hrefKey(`${ORIGIN}/dav/alice/contacts/`);
const WORK = hrefKey(`${ORIGIN}/dav/alice/work/`);
const TASKS = hrefKey(`${ORIGIN}/dav/alice/tasks/`);

const WRITES = new Set(['PUT', 'DELETE', 'MOVE', 'COPY', 'PROPPATCH', 'MKCOL', 'MKCALENDAR', 'POST']);

/** A server whose content the test changes: alice's contacts, an event calendar and a task list. */
function world() {
  const state = {
    password: 'correct horse battery staple',
    cards: { ann: '1', bob: '1' } as Record<string, string>,
    events: {} as Record<string, string>,
    failure: undefined as Route | undefined,
    /** The path of a collection that answers 500. */
    broken: undefined as string | undefined,
    /** Holds the next listing of the contacts until released. */
    gate: undefined as Promise<undefined> | undefined,
  };
  const ctag = (members: Record<string, string>) => `<cs:getctag>ctag-${Object.entries(members).flat().join('-')}</cs:getctag>`;
  const card = (name: string, version: string) => `BEGIN:VCARD\r\nVERSION:4.0\r\nUID:${name}\r\nFN:${name} ${version}\r\nEND:VCARD\r\n`;
  const event = (name: string, version: string) =>
    `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//test//EN\r\nBEGIN:VEVENT\r\nUID:${name}\r\nDTSTAMP:20261215T000000Z\r\nDTSTART:20261215T090000Z\r\nSUMMARY:${name} ${version}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;

  const homes = ok(
    '/dav/alice/',
    '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal><c:calendar-home-set><d:href>/dav/alice/</d:href></c:calendar-home-set><card:addressbook-home-set><d:href>/dav/alice/</d:href></card:addressbook-home-set>',
  );
  const listing = () =>
    ok('/dav/alice/', '<d:resourcetype><d:collection/></d:resourcetype>') +
    ok('/dav/alice/contacts/', `<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><d:displayname>Contacts</d:displayname>${ctag(state.cards)}`) +
    ok(
      '/dav/alice/work/',
      `<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><d:displayname>Work</d:displayname><c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set>${ctag(state.events)}`,
    ) +
    ok(
      '/dav/alice/tasks/',
      '<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><d:displayname>Tasks</d:displayname><c:supported-calendar-component-set><c:comp name="VTODO"/></c:supported-calendar-component-set><cs:getctag>t</cs:getctag>',
    );
  const members = (path: string, entries: Record<string, string>, extension: string) =>
    ms(
      ok(path, '<d:resourcetype><d:collection/></d:resourcetype>') +
        Object.entries(entries)
          .map(([name, version]) => ok(`${path}${name}.${extension}`, `<d:getetag>"${name}-${version}"</d:getetag>`))
          .join(''),
    );
  const multiget = (entries: Record<string, string>, data: (name: string, version: string) => string, element: string): Route =>
    (request) =>
      ms(
        requestedHrefs(request)
          .map((href) => {
            const name = (href.split('/').pop() ?? '').replace(/\.[a-z]+$/u, '');
            const version = entries[name] ?? '0';
            return ok(href, `<d:getetag>"${name}-${version}"</d:getetag><${element}>${data(name, version)}</${element}>`);
          })
          .join(''),
      );

  const authenticated =
    (route: Route): Route =>
    (request, signal) => {
      if (request.headers.get('Authorization') !== basicAuthorization({ username: 'alice', password: state.password })) {
        return new Response('', { status: 401 });
      }
      if (state.broken !== undefined && new URL(request.url).pathname === state.broken) return new Response('', { status: 500 });
      return state.failure === undefined ? route(request, signal) : state.failure(request, signal);
    };
  const fake = routes({
    'PROPFIND /dav/': authenticated(() => ms(ok('/dav/', '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal>'))),
    'PROPFIND /dav/alice/': authenticated((request) => ms(request.headers.get('Depth') === '0' ? homes : listing())),
    'PROPFIND /dav/alice/contacts/': authenticated(async () => {
      await state.gate;
      return members('/dav/alice/contacts/', state.cards, 'vcf');
    }),
    'REPORT /dav/alice/contacts/': authenticated((request, signal) => multiget(state.cards, card, 'card:address-data')(request, signal)),
    'PROPFIND /dav/alice/work/': authenticated(() => members('/dav/alice/work/', state.events, 'ics')),
    'REPORT /dav/alice/work/': authenticated((request, signal) => multiget(state.events, event, 'c:calendar-data')(request, signal)),
  });
  return { state, ...fake };
}

function credentialStore(): CredentialStore & { value: Credentials | undefined } {
  return {
    value: undefined,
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

interface Options {
  readonly cache?: CacheProvider;
  readonly tabs?: TabCoordinator;
  readonly credentials?: CredentialStore;
  readonly now?: () => number;
}

function session(fetch: typeof globalThis.fetch, options: Options = {}) {
  const created = new Session({
    base: BASE,
    fetch,
    xml: nodeXmlParser,
    ...(options.cache === undefined ? {} : { cache: options.cache }),
    ...(options.tabs === undefined ? {} : { tabs: options.tabs }),
    ...(options.credentials === undefined ? {} : { credentialStore: options.credentials }),
    ...(options.now === undefined ? {} : { now: options.now }),
  });
  const states: SessionState[] = [];
  created.subscribe((state) => states.push(state));
  return { session: created, states };
}

function signedIn(state: SessionState): SignedIn {
  if (state.status !== 'signed-in') {
    throw new Error(`expected signed-in, got ${state.status}`);
  }
  return state;
}

const ALICE = (password = 'correct horse battery staple'): Credentials => ({ username: 'alice', password });

function described(requests: readonly RecordedRequest[]): string[] {
  return requests.map((request) => `${request.method} ${new URL(request.url).pathname} ${request.headers.get('Depth') ?? ''}`.trim());
}

describe('Session refresh (R-PROTO-20, R-PROTO-22, R-ARCH-5)', () => {
  it('refreshes after sign-in, reusing the listing that discovery just made', async () => {
    const server = world();
    const cache = memoryCacheProvider();
    const { session: s } = session(server.fetch, { cache });
    const after = signedIn(await s.signIn(ALICE()));
    expect(after.sync.running).toBe(true);
    await s.refresh();

    const state = signedIn(s.state);
    expect(state.sync).toEqual({ running: false, lastSuccess: expect.any(Date) as Date, error: undefined, failed: [] });
    expect(state.revision).toBe(1);
    expect(described(server.requests).filter((line) => line === 'PROPFIND /dav/alice/ 1')).toHaveLength(1);
    const stored = await (await cache.open(new URL(BASE), 'alice')).objects(CONTACTS);
    expect([...stored.values()].map((object) => object.text.split(/\r?\n/u)[3])).toEqual(['FN:ann 1', 'FN:bob 1']);
  });

  it('never synchronises a task-only calendar, and never writes (R-DATA-21, R-PROTO-21)', async () => {
    const server = world();
    const { session: s } = session(server.fetch);
    await s.signIn(ALICE());
    await s.refresh();
    await s.refresh();
    expect(described(server.requests).some((line) => line.includes('/dav/alice/tasks/'))).toBe(false);
    expect(server.requests.filter((request) => WRITES.has(request.method))).toEqual([]);
  });

  it('lists the home set once when nothing changed, without discovering it again, and fetches only what did (R-PROTO-10, R-PROTO-22)', async () => {
    const server = world();
    const { session: s } = session(server.fetch);
    await s.signIn(ALICE());
    await s.refresh();

    server.requests.length = 0;
    await s.refresh();
    expect(described(server.requests)).toEqual(['PROPFIND /dav/alice/ 1']);
    expect(signedIn(s.state).revision).toBe(1);

    server.state.cards = { ann: '2', bob: '1' };
    server.requests.length = 0;
    await s.refresh();
    expect(described(server.requests)).toEqual(['PROPFIND /dav/alice/ 1', 'PROPFIND /dav/alice/contacts/ 1', 'REPORT /dav/alice/contacts/ 1']);
    expect(signedIn(s.state).revision).toBe(2);
  });

  it('joins a refresh in progress instead of starting another', async () => {
    const server = world();
    const { session: s } = session(server.fetch);
    await s.signIn(ALICE());
    await s.refresh();
    server.requests.length = 0;
    const first = s.refresh();
    const second = s.refresh();
    expect(second).toBe(first);
    await Promise.all([first, second]);
    expect(described(server.requests)).toEqual(['PROPFIND /dav/alice/ 1']);
  });

  it('publishes a failed refresh and keeps the session and its last success (5.4)', async () => {
    const server = world();
    const { session: s } = session(server.fetch);
    await s.signIn(ALICE());
    await s.refresh();
    const success = signedIn(s.state).sync.lastSuccess;

    server.state.failure = () => new Response('', { status: 503 });
    await s.refresh();
    const failed = signedIn(s.state);
    expect(failed.sync.running).toBe(false);
    expect(failed.sync.error?.kind).toBe('server-error');
    expect(failed.sync.lastSuccess).toBe(success);
    expect(failed.reauthentication).toBeUndefined();

    server.state.failure = undefined;
    await s.refresh();
    expect(signedIn(s.state).sync.error).toBeUndefined();
  });

  it('brings the other collections up to date when one fails, and says which (3.4)', async () => {
    const server = world();
    let now = 1000;
    const { session: s } = session(server.fetch, { now: () => now });
    await s.signIn(ALICE());
    await s.refresh();
    expect(signedIn(s.state).sync.lastSuccess).toEqual(new Date(1000));

    now = 2000;
    server.state.cards = { ann: '2', bob: '1' };
    server.state.events['meeting'] = '1';
    server.state.broken = '/dav/alice/contacts/';
    await s.refresh();
    const partly = signedIn(s.state);
    expect(partly.sync).toMatchObject({ running: false, lastSuccess: new Date(1000), error: { kind: 'server-error' }, failed: [CONTACTS] });
    expect(s.events?.occurrences({ from: Temporal.PlainDate.from('2026-12-15'), to: Temporal.PlainDate.from('2026-12-16'), timeZone: 'UTC' }).map(({ summary }) => summary)).toEqual(['meeting 1']);
    expect(partly.revision).toBe(2);

    server.state.broken = undefined;
    await s.refresh();
    expect(signedIn(s.state).sync).toEqual({ running: false, lastSuccess: new Date(2000), error: undefined, failed: [] });
  });

  it('does nothing when signed out', async () => {
    const server = world();
    const { session: s, states } = session(server.fetch);
    await s.refresh();
    expect(states).toEqual([]);
    expect(server.requests).toEqual([]);
  });

  it('ends a refresh in progress at sign-out, and publishes nothing of it afterwards', async () => {
    const server = world();
    const { session: s, states } = session(server.fetch);
    await s.signIn(ALICE());
    await s.refresh();
    server.state.failure = (_request, signal) => untilAborted(signal);
    const pending = s.refresh();
    s.signOut();
    await pending;
    expect(states.at(-1)?.status).toBe('signed-out');
  });
});

describe('Re-authentication (R-SIGN-10)', () => {
  it('asks for the password again on a 401 during the session, without leaving the signed-in state', async () => {
    const server = world();
    const credentials = credentialStore();
    const { session: s } = session(server.fetch, { credentials });
    await s.signIn(ALICE());
    await s.refresh();

    server.state.password = 'changed elsewhere';
    await s.refresh();
    const asked = signedIn(s.state);
    expect(asked.reauthentication).toEqual({ status: 'needed' });
    expect(asked.sync.error?.kind).toBe('unauthorized');
    expect(credentials.value).toBeUndefined();

    // Refreshing is pointless until the password is typed again.
    server.requests.length = 0;
    await s.refresh();
    expect(server.requests).toEqual([]);

    const refused = signedIn(await s.reauthenticate('wrong'));
    expect(refused.reauthentication?.status === 'failed' && refused.reauthentication.error.kind).toBe('unauthorized');
    expect(refused.collections).toBe(asked.collections);

    server.state.cards = { ann: '1', bob: '1', eve: '1' };
    const accepted = signedIn(await s.reauthenticate('changed elsewhere'));
    expect(accepted.reauthentication).toBeUndefined();
    expect(credentials.value).toEqual({ ...ALICE('changed elsewhere'), server: BASE });
    await s.refresh();
    expect(signedIn(s.state).sync.error).toBeUndefined();
    expect(signedIn(s.state).revision).toBe(2);
  });

  it('leaves the authentication to a host whose fetch does it, and asks that host again after a 401 (R-EMB-5)', async () => {
    const server = world();
    const credentials = credentialStore();
    let known = server.state.password;
    const sent = new Set<string | null>();
    const { session: s } = session(
      (input, init) => {
        const headers = new Headers(init?.headers);
        sent.add(headers.get('Authorization'));
        headers.set('Authorization', basicAuthorization(ALICE(known)));
        return server.fetch(input, { ...init, headers });
      },
      { credentials },
    );
    expect((await s.signIn({ username: 'alice' })).status).toBe('signed-in');
    await s.refresh();
    server.state.password = 'changed elsewhere';
    await s.refresh();
    expect(signedIn(s.state).reauthentication).toEqual({ status: 'needed' });
    known = 'changed elsewhere';
    expect(signedIn(await s.reauthenticate()).reauthentication).toBeUndefined();
    await s.refresh();
    expect(signedIn(s.state).sync.error).toBeUndefined();
    // The session had nothing to send, nor to keep.
    expect([...sent]).toEqual([null]);
    expect(credentials.value).toBeUndefined();
  });

  it('shows the checking state while the password is verified', async () => {
    const server = world();
    const { session: s, states } = session(server.fetch);
    await s.signIn(ALICE());
    await s.refresh();
    server.state.password = 'new';
    await s.refresh();
    await s.reauthenticate('new');
    const statuses = states.map((state) => (state.status === 'signed-in' ? state.reauthentication?.status : state.status));
    expect(statuses.slice(-3, -1)).toEqual(['checking', undefined]);
  });

  it('never publishes the password (R-EMB-7)', async () => {
    const server = world();
    const { session: s, states } = session(server.fetch);
    await s.signIn(ALICE());
    await s.refresh();
    server.state.password = 'second secret';
    await s.refresh();
    await s.reauthenticate('typed by mistake');
    await s.reauthenticate('second secret');
    await s.refresh();
    const published = JSON.stringify(states, (_key, value: unknown) =>
      value instanceof URL ? value.href : value instanceof Set ? [...(value as Set<unknown>)] : value,
    );
    for (const secret of ['correct horse battery staple', 'second secret', 'typed by mistake']) {
      expect(published).not.toContain(secret);
    }
  });
});

describe('Collections shown (7.3)', () => {
  const collection = (kind: CollectionInfo['kind'], eventCalendar: boolean, path: string): CollectionInfo =>
    ({ kind, eventCalendar, url: new URL(path, ORIGIN) }) as CollectionInfo;

  it('selects address books and event calendars, never task-only calendars (R-DATA-21)', () => {
    expect(isSelectable(collection('addressbook', false, '/dav/alice/contacts/'))).toBe(true);
    expect(isSelectable(collection('calendar', true, '/dav/alice/work/'))).toBe(true);
    expect(isSelectable(collection('calendar', false, '/dav/alice/tasks/'))).toBe(false);
    expect(isShown(undefined, collection('calendar', true, '/dav/alice/work/'))).toBe(true);
    expect(isShown(new Set([CONTACTS]), collection('calendar', true, '/dav/alice/work/'))).toBe(false);
    expect(isShown(new Set([TASKS]), collection('calendar', false, '/dav/alice/tasks/'))).toBe(false);
    expect(isShown(new Set([WORK]), collection('calendar', true, '/dav/alice/work'))).toBe(true);
  });

  it('synchronises only the shown collections, and keeps the choice in the cache', async () => {
    const server = world();
    server.state.events = { meeting: '1' };
    const cache = indexedDbCacheProvider(new IDBFactory());
    const { session: s } = session(server.fetch, { cache });
    expect(signedIn(await s.signIn(ALICE())).shown).toBeUndefined();
    await s.refresh();

    await s.setShown([WORK]);
    expect(signedIn(s.state).shown).toEqual(new Set([WORK]));
    // This server keeps no preferences (R-PROTO-50), which session-preferences.test.ts is about.
    await vi.waitFor(() => {
      expect(signedIn(s.state).preferencesKept).toBe('browser');
    });
    server.state.cards = { ann: '9' };
    server.state.events = { meeting: '2' };
    server.requests.length = 0;
    await s.refresh();
    expect(described(server.requests)).toEqual(['PROPFIND /dav/alice/ 1', 'PROPFIND /dav/alice/work/ 1', 'REPORT /dav/alice/work/ 1']);
    s.signOut();

    const again = session(server.fetch, { cache });
    expect(signedIn(await again.session.signIn(ALICE())).shown).toEqual(new Set([WORK]));
    const stored = await cache.open(new URL(BASE), 'alice');
    expect(await stored.preference(SHOWN_COLLECTIONS)).toEqual([WORK]);
    await again.session.refresh();
  });

  it('runs a refresh again when the choice changes while one is running', async () => {
    const server = world();
    const { session: s } = session(server.fetch);
    await s.signIn(ALICE());
    await s.setShown([WORK]);
    await s.refresh();
    server.state.cards = { ann: '2' };

    const gate = Promise.withResolvers<undefined>();
    server.state.gate = gate.promise;
    server.requests.length = 0;
    const running = s.setShown([WORK, CONTACTS]);
    await vi.waitFor(() => {
      expect(described(server.requests)).toContain('PROPFIND /dav/alice/contacts/ 1');
    });
    const choice = s.setShown([CONTACTS]);
    gate.resolve(undefined);
    await Promise.all([running, choice]);
    // The second pass ran with the last choice: the contacts again, never the calendar.
    expect(described(server.requests).filter((line) => line === 'PROPFIND /dav/alice/ 1')).toHaveLength(2);
    expect(described(server.requests).some((line) => line.includes('/work/'))).toBe(false);
  });
});

describe('Tabs (R-ARCH-8)', () => {
  it('serialises the refreshes of one account across tabs, and tells the other tabs of a change', async () => {
    const server = world();
    const tabs = fakeTabs();
    const cache = memoryCacheProvider();
    const one = session(server.fetch, { cache, tabs: tabs.tab() });
    const two = session(server.fetch, { cache, tabs: tabs.tab() });
    await one.session.signIn(ALICE());
    await one.session.refresh();
    await two.session.signIn(ALICE());
    await two.session.refresh();

    server.state.cards = { ann: '2', bob: '1' };
    const gate = Promise.withResolvers<undefined>();
    server.state.gate = gate.promise;
    server.requests.length = 0;
    const before = signedIn(two.session.state).revision;
    const first = one.session.refresh();
    await vi.waitFor(() => {
      expect(described(server.requests)).toContain('PROPFIND /dav/alice/contacts/ 1');
    });
    const second = two.session.refresh();
    // The second tab waits for the lock: it has sent nothing yet.
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(described(server.requests)).toEqual(['PROPFIND /dav/alice/ 1', 'PROPFIND /dav/alice/contacts/ 1']);
    gate.resolve(undefined);
    await Promise.all([first, second]);
    // After the first tab's refresh, the second finds nothing left to fetch.
    expect(described(server.requests).slice(2)).toEqual(['REPORT /dav/alice/contacts/ 1', 'PROPFIND /dav/alice/ 1']);

    await vi.waitFor(() => {
      expect(two.session.contacts?.get(hrefKey(`${ORIGIN}/dav/alice/contacts/ann.vcf`))?.formattedName).toBe('ann 2');
    });
    expect(signedIn(two.session.state).revision).toBe(before + 1);
    expect(tabs.announced.at(-1)).toEqual({ type: 'changed', cache: (await cache.open(new URL(BASE), 'alice')).name, collections: [CONTACTS] });
  });

  it('follows the choice of collections made in another tab', async () => {
    const server = world();
    const tabs = fakeTabs();
    const cache = memoryCacheProvider();
    const one = session(server.fetch, { cache, tabs: tabs.tab() });
    const two = session(server.fetch, { cache, tabs: tabs.tab() });
    await one.session.signIn(ALICE());
    await two.session.signIn(ALICE());
    await one.session.setShown([CONTACTS]);
    await vi.waitFor(() => {
      expect(signedIn(two.session.state).shown).toEqual(new Set([CONTACTS]));
    });
  });

  it('ignores another account changing its own cache', async () => {
    const server = world();
    const tabs = fakeTabs();
    const one = session(server.fetch, { tabs: tabs.tab() });
    await one.session.signIn(ALICE());
    await one.session.refresh();
    const revision = signedIn(one.session.state).revision;
    tabs.tab().announce({ type: 'changed', cache: 'nymphmist:someone-else' });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(signedIn(one.session.state).revision).toBe(revision);
  });

  it('forgets the data of this browser and signs every tab out (R-SIGN-11, R-SEC-43)', async () => {
    const server = world();
    const tabs = fakeTabs();
    const cache = indexedDbCacheProvider(new IDBFactory());
    const credentials = credentialStore();
    const one = session(server.fetch, { cache, tabs: tabs.tab() });
    const two = session(server.fetch, { cache, tabs: tabs.tab(), credentials });
    await two.session.signIn(ALICE());
    await two.session.refresh();

    await one.session.forgetLocalData();
    await vi.waitFor(() => {
      expect(two.session.state.status).toBe('signed-out');
    });
    expect(credentials.value).toBeUndefined();
    const reopened = await cache.open(new URL(BASE), 'alice');
    expect(await reopened.collections()).toEqual([]);
    reopened.close();
  });

  it('works without a persistent cache when the cache cannot be opened (R-ARCH-7)', async () => {
    const server = world();
    const broken: CacheProvider = {
      open: () => Promise.reject(new Error('VersionError')),
      forgetAll: () => Promise.resolve(),
    };
    const { session: s } = session(server.fetch, { cache: broken });
    await s.signIn(ALICE());
    await s.refresh();
    expect(signedIn(s.state).revision).toBe(1);
  });

  it('accepts only its own messages from the channel', () => {
    expect(readTabMessage({ type: 'changed', cache: 'nymphmist:x' })).toEqual({ type: 'changed', cache: 'nymphmist:x' });
    expect(readTabMessage({ type: 'forgotten', extra: 1 })).toEqual({ type: 'forgotten' });
    for (const other of [null, 'forgotten', { type: 'changed' }, { type: 'changed', cache: 1 }, { type: 'sign-out' }]) {
      expect(readTabMessage(other)).toBeUndefined();
    }
  });

  it('coordinates through Web Locks and a BroadcastChannel', async () => {
    const granted: string[] = [];
    const locks = {
      request: (name: string, callback: () => unknown) => {
        granted.push(name);
        return Promise.resolve(callback());
      },
    } as unknown as LockManager;
    const sender = new BroadcastChannel('nymphmist-test');
    const receiver = new BroadcastChannel('nymphmist-test');
    try {
      const heard: unknown[] = [];
      const stop = webTabs(locks, receiver).listen((message) => heard.push(message));
      expect(await webTabs(locks, sender).exclusive('nymphmist:a', () => Promise.resolve(42))).toBe(42);
      expect(granted).toEqual(['nymphmist:nymphmist:a']);

      webTabs(locks, sender).announce({ type: 'forgotten' });
      sender.postMessage({ type: 'unknown' });
      await vi.waitFor(() => {
        expect(heard).toEqual([{ type: 'forgotten' }]);
      });
      stop();
      webTabs(locks, sender).announce({ type: 'changed', cache: 'x' });
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(heard).toHaveLength(1);
    } finally {
      sender.close();
      receiver.close();
    }
  });

  it('works alone where the browser, told to keep nothing for the site, refuses its locks (R-ARCH-7)', async () => {
    const channel = new BroadcastChannel('nymphmist-test');
    const denied = new DOMException('The request was denied.', 'SecurityError');
    try {
      const refusing = { request: () => Promise.reject(denied) } as unknown as LockManager;
      expect(await webTabs(refusing, channel).exclusive('a', () => Promise.resolve('done'))).toBe('done');
      // What the task itself throws is no refusal, whatever it is: it must not run twice.
      const granting = { request: (_name: string, callback: () => unknown) => callback() } as unknown as LockManager;
      let runs = 0;
      const failing = webTabs(granting, channel).exclusive('a', () => {
        runs += 1;
        return Promise.reject(denied);
      });
      await expect(failing).rejects.toBe(denied);
      expect(runs).toBe(1);
      const gone = { request: () => Promise.reject(new DOMException('The document is not active.', 'InvalidStateError')) } as unknown as LockManager;
      await expect(webTabs(gone, channel).exclusive('a', () => Promise.resolve('done'))).rejects.toThrow('not active');
    } finally {
      channel.close();
    }
  });

  it('runs tasks at once when alone', async () => {
    const alone = singleTab();
    expect(await alone.exclusive('x', () => Promise.resolve('done'))).toBe('done');
    alone.announce({ type: 'forgotten' });
    alone.listen(() => {
      throw new Error('nobody speaks');
    })();
  });
});

describe('Contacts of the shown address books (5.2)', () => {
  const listed = (s: Session): string[] =>
    (s.contacts?.list({ preferences: DEFAULT_CONTACT_PREFERENCES, locale: 'en' }) ?? ({ rows: [] } as unknown as ContactListing)).rows.map((row) =>
      row.kind === 'contact' ? (row.name ?? '?') : '#',
    );

  it('fills the directory from the refresh, and reads a contact in full from the cache', async () => {
    const server = world();
    const { session: s } = session(server.fetch);
    expect(s.contacts).toBeUndefined();
    const after = signedIn(await s.signIn(ALICE()));
    expect(after.contactsLoaded).toBe(false);
    expect(after.contactPreferences).toEqual(DEFAULT_CONTACT_PREFERENCES);
    await s.refresh();
    expect(signedIn(s.state).contactsLoaded).toBe(true);
    expect(listed(s)).toEqual(['ann 1', 'bob 1']);

    const id = hrefKey(`${ORIGIN}/dav/alice/contacts/ann.vcf`);
    const record = await s.contact(id);
    expect(record?.entry.collection).toBe(CONTACTS);
    expect(record?.contact?.formattedName).toBe('ann 1');
    expect(await s.contact(hrefKey(`${ORIGIN}/dav/alice/contacts/nobody.vcf`))).toBeUndefined();

    // The fake multiget reads the object it was given: change it in place.
    delete server.state.cards['ann'];
    server.state.cards['bob'] = '2';
    await s.refresh();
    expect(listed(s)).toEqual(['bob 2']);
    expect(await s.contact(id)).toBeUndefined();
    s.signOut();
    expect(s.contacts).toBeUndefined();
  });

  it('loads the contacts kept in the cache before the first refresh fetches anything', async () => {
    const server = world();
    const cache = memoryCacheProvider();
    const first = session(server.fetch, { cache });
    await first.session.signIn(ALICE());
    await first.session.refresh();
    first.session.signOut();

    const { session: s } = session(server.fetch, { cache });
    await s.signIn(ALICE());
    server.requests.length = 0;
    await s.refresh();
    expect(signedIn(s.state).contactsLoaded).toBe(true);
    expect(listed(s)).toEqual(['ann 1', 'bob 1']);
    expect(described(server.requests).some((line) => line.startsWith('REPORT'))).toBe(false);
  });

  it('drops a hidden address book at once, and brings it back from the cache when shown again (7.3)', async () => {
    const server = world();
    const { session: s } = session(server.fetch);
    await s.signIn(ALICE());
    await s.refresh();
    const revision = signedIn(s.state).revision;
    // Dropped as soon as the choice is recorded, before the refresh it starts.
    const seen: string[][] = [];
    const stop = s.subscribe((state) => {
      if (state.status === 'signed-in' && !state.sync.running) seen.push(listed(s));
    });
    await s.setShown([WORK]);
    stop();
    // The choice, then the address book dropped, before any refresh state.
    expect(seen.slice(0, 2)).toEqual([['ann 1', 'bob 1'], []]);
    expect(signedIn(s.state).revision).toBe(revision + 1);
    server.requests.length = 0;
    await s.setShown([WORK, CONTACTS]);
    expect(listed(s)).toEqual(['ann 1', 'bob 1']);
    expect(described(server.requests).some((line) => line.startsWith('REPORT /dav/alice/contacts/'))).toBe(false);
  });

  it('publishes a long synchronisation batch by batch, at most every PROGRESS_INTERVAL_MS (9.4)', async () => {
    const server = world();
    server.state.cards = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`c${String(i).padStart(3, '0')}`, '1']));
    let clock = 0;
    const { session: s } = session(server.fetch, {
      now: () => {
        clock += PROGRESS_INTERVAL_MS;
        return clock;
      },
    });
    const seen: number[] = [];
    s.subscribe((state) => {
      if (state.status === 'signed-in' && state.sync.running) {
        seen.push(s.contacts?.list({ preferences: DEFAULT_CONTACT_PREFERENCES, locale: 'en' }).total ?? -1);
      }
    });
    await s.signIn(ALICE());
    await s.refresh();
    // Three batches of at most 100: the list grows while the refresh runs.
    expect(seen.filter((total, index) => index === 0 || total !== seen[index - 1])).toEqual([0, 100, 200, 250]);
    expect(listed(s)).toHaveLength(250);
  });

  it('keeps the contact preferences in the cache and shares them with the other tabs', async () => {
    const server = world();
    const tabs = fakeTabs();
    const cache = memoryCacheProvider();
    const one = session(server.fetch, { cache, tabs: tabs.tab() });
    const two = session(server.fetch, { cache, tabs: tabs.tab() });
    await one.session.signIn(ALICE());
    await one.session.refresh();
    await two.session.signIn(ALICE());
    await two.session.refresh();

    await one.session.setContactPreferences({ sortBy: 'given', groupByCompany: true });
    const expected = { ...DEFAULT_CONTACT_PREFERENCES, sortBy: 'given', groupByCompany: true };
    expect(signedIn(one.session.state).contactPreferences).toEqual(expected);
    expect(await (await cache.open(new URL(BASE), 'alice')).preference(CONTACT_PREFERENCES)).toEqual(expected);
    await vi.waitFor(() => {
      expect(signedIn(two.session.state).contactPreferences).toEqual(expected);
    });

    await one.session.setCalendarPreferences({ view: 'week', timeZone: 'Asia/Tokyo' });
    const calendar = { ...DEFAULT_CALENDAR_PREFERENCES, view: 'week', timeZone: 'Asia/Tokyo' };
    expect(signedIn(one.session.state).calendarPreferences).toEqual(calendar);
    await vi.waitFor(() => {
      expect(signedIn(two.session.state).calendarPreferences).toEqual(calendar);
    });
    await one.session.setCalendarPreferences({ timeZone: undefined });
    expect(signedIn(one.session.state).calendarPreferences.timeZone).toBeUndefined();

    const third = session(server.fetch, { cache });
    const state = signedIn(await third.session.signIn(ALICE()));
    expect(state.contactPreferences).toEqual(expected);
    expect(state.calendarPreferences).toEqual({ ...calendar, timeZone: undefined });
    await third.session.refresh();
  });
});

describe('Events of the shown calendars (5.1)', () => {
  const december = (s: Session) =>
    s.events?.occurrences({ from: Temporal.PlainDate.from('2026-12-01'), to: Temporal.PlainDate.from('2027-01-01'), timeZone: 'UTC' }) ?? [];
  const listed = (s: Session): string[] => december(s).map(({ summary, start }) => `${summary} ${start.toString()}`);

  it('fills the directory from the refresh, and reads an event in full from the cache, without a write (R-PROTO-21)', async () => {
    const server = world();
    Object.assign(server.state.events, { lunch: '1', meeting: '1' });
    const { session: s } = session(server.fetch);
    expect(s.events).toBeUndefined();
    expect(signedIn(await s.signIn(ALICE())).eventsLoaded).toBe(false);
    await s.refresh();
    expect(signedIn(s.state).eventsLoaded).toBe(true);
    expect(listed(s)).toEqual(['lunch 1 2026-12-15T09:00:00', 'meeting 1 2026-12-15T09:00:00']);
    expect(s.events?.collections()).toEqual([WORK]);

    const [lunch] = december(s);
    if (lunch === undefined) throw new Error('No occurrence');
    const record = await s.event(lunch);
    expect(record).toMatchObject({ details: { summary: 'lunch 1' }, recurrence: undefined, writable: true });

    delete server.state.events['meeting'];
    server.state.events['lunch'] = '2';
    await s.refresh();
    expect(listed(s)).toEqual(['lunch 2 2026-12-15T09:00:00']);
    // The occurrence held by a view is that of the former event.
    expect(await s.event(lunch)).toBeUndefined();
    expect(server.requests.filter((request) => WRITES.has(request.method))).toEqual([]);
    s.signOut();
    expect(s.events).toBeUndefined();
  });

  it('loads the events kept in the cache before the first refresh fetches anything', async () => {
    const server = world();
    Object.assign(server.state.events, { lunch: '1' });
    const cache = memoryCacheProvider();
    const first = session(server.fetch, { cache });
    await first.session.signIn(ALICE());
    await first.session.refresh();
    first.session.signOut();

    const { session: s } = session(server.fetch, { cache });
    await s.signIn(ALICE());
    server.requests.length = 0;
    await s.refresh();
    expect(listed(s)).toEqual(['lunch 1 2026-12-15T09:00:00']);
    expect(described(server.requests).some((line) => line.startsWith('REPORT'))).toBe(false);
  });

  it('drops a hidden calendar, and brings it back from the cache when shown again (7.3)', async () => {
    const server = world();
    Object.assign(server.state.events, { lunch: '1' });
    const { session: s } = session(server.fetch);
    await s.signIn(ALICE());
    await s.refresh();
    await s.setShown([CONTACTS]);
    expect(listed(s)).toEqual([]);
    server.requests.length = 0;
    await s.setShown([WORK, CONTACTS]);
    expect(listed(s)).toHaveLength(1);
    expect(described(server.requests).some((line) => line.startsWith('REPORT /dav/alice/work/'))).toBe(false);
  });
});
