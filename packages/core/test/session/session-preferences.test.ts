// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The life of the preferences between a browser and the server (R-PROTO-50).

import { describe, expect, it, vi } from 'vitest';
import {
  childElements,
  clark,
  DEFAULT_CALENDAR_PREFERENCES,
  hrefKey,
  memoryCacheProvider,
  nameOf,
  parseXml,
  PREFERENCES_NAMESPACE,
  Session,
  textOf,
  type CacheProvider,
  type SessionState,
  type SignedIn,
  type TabCoordinator,
} from '../../src/index.js';
import { fakeTabs } from '../support/fake-tabs.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { ms, ok, routes, type Route } from '../support/routes.js';

const BASE = 'https://dav.example.org/dav/';
const WORK = hrefKey(`${BASE}alice/work/`);
const PRINCIPAL = '/dav/alice/';
const ALICE = { username: 'alice', password: 'secret' };

/** A server that keeps dead properties, where it accepts them. */
function world() {
  const state = {
    /** The properties of ours that the principal holds, by name. */
    held: new Map<string, string>(),
    /** The status with which it refuses to change them; 207 stands for a refusal property by property. */
    refusal: undefined as number | undefined,
    /** Says yes to every change, and keeps none. */
    forgetful: false,
    offline: false,
    /** Holds the answers to PROPPATCH until released. */
    gate: undefined as Promise<undefined> | undefined,
    /** The changes received, in order: the text of each property set, null for one removed. */
    changes: [] as Record<string, string | null>[],
  };
  const own = () =>
    [...state.held].map(([name, text]) => `<p:${name} xmlns:p="${PREFERENCES_NAMESPACE}">${text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</p:${name}>`).join('');
  const collection = '<d:resourcetype><d:collection/></d:resourcetype>';

  const propfind: Route = (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/dav/') return ms(ok('/dav/', `<d:current-user-principal><d:href>${PRINCIPAL}</d:href></d:current-user-principal>`));
    if (request.headers.get('Depth') === '0') {
      return ms(ok(path, `<c:calendar-home-set><d:href>${PRINCIPAL}</d:href></c:calendar-home-set><card:addressbook-home-set><d:href>${PRINCIPAL}</d:href></card:addressbook-home-set>${own()}`));
    }
    return ms(
      ok(PRINCIPAL, collection) +
        ok(`${PRINCIPAL}work/`, '<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><d:displayname>Work</d:displayname><cs:getctag>1</cs:getctag>'),
    );
  };
  const proppatch: Route = async (request) => {
    await state.gate;
    const { refusal, held } = state;
    const texts: Record<string, string | null> = {};
    for (const instruction of childElements(parseXml(nodeXmlParser, request.body ?? ''))) {
      for (const property of childElements(instruction).flatMap(childElements)) {
        expect(nameOf(property).ns).toBe(PREFERENCES_NAMESPACE);
        texts[nameOf(property).name] = clark(nameOf(instruction)) === '{DAV:}set' ? textOf(property) : null;
      }
    }
    state.changes.push(texts);
    const names = Object.keys(texts).map((name) => `<p:${name} xmlns:p="${PREFERENCES_NAMESPACE}"/>`).join('');
    if (refusal !== undefined && refusal !== 207) return new Response('', { status: refusal });
    if (refusal === undefined && !state.forgetful) {
      for (const [name, text] of Object.entries(texts)) {
        if (text === null) held.delete(name);
        else held.set(name, text);
      }
    }
    return ms(`<d:response><d:href>${PRINCIPAL}</d:href><d:propstat><d:prop>${names}</d:prop><d:status>HTTP/1.1 ${refusal === undefined ? '200 OK' : '403 Forbidden'}</d:status></d:propstat></d:response>`);
  };
  const fake = routes({
    'PROPFIND /dav/': propfind,
    [`PROPFIND ${PRINCIPAL}`]: propfind,
    [`PROPFIND ${PRINCIPAL}work/`]: () => ms(ok(`${PRINCIPAL}work/`, collection)),
    [`PROPPATCH ${PRINCIPAL}`]: proppatch,
  });
  const fetch: typeof globalThis.fetch = (input, init) => (state.offline ? Promise.reject(new TypeError('fetch failed')) : fake.fetch(input, init));
  return { state, fetch, requests: fake.requests };
}

type World = ReturnType<typeof world>;

function signedIn(state: SessionState): SignedIn {
  if (state.status !== 'signed-in') throw new Error(`Not signed in: ${state.status}`);
  return state;
}

/** A browser: its cache lasts from one session to the next, unless it is wiped, that is, replaced. */
async function open(server: World, cache: CacheProvider = memoryCacheProvider(), tabs?: TabCoordinator): Promise<Session> {
  const session = new Session({ base: BASE, fetch: server.fetch, xml: nodeXmlParser, cache, ...(tabs === undefined ? {} : { tabs }) });
  signedIn(await session.signIn(ALICE));
  await session.refresh();
  return session;
}

const written = (server: World) => server.requests.filter((request) => request.method === 'PROPPATCH').length;

/** Waits until the server holds exactly these texts. */
async function holds(server: World, texts: Record<string, string>): Promise<void> {
  await vi.waitFor(() => {
    expect(Object.fromEntries(server.state.held)).toEqual(texts);
  });
}

async function kept(session: Session, where: SignedIn['preferencesKept']): Promise<void> {
  await vi.waitFor(() => {
    expect(signedIn(session.state).preferencesKept).toBe(where);
  });
}

describe('Preferences on the server (R-PROTO-50)', () => {
  it('survive a browser whose storage is wiped, and follow the user to another', async () => {
    const server = world();
    const one = await open(server);
    await one.setCalendarPreferences({ view: 'week', timeZone: 'Asia/Tokyo' });
    await one.setContactPreferences({ sortBy: 'given' });
    await one.setApplicationPreferences({ refreshMinutes: 0 });
    await one.setShown([WORK]);
    await holds(server, { 'calendar-view': 'week', 'time-zone': 'Asia/Tokyo', 'contact-sort-by': 'given', 'refresh-interval': '0', 'shown-collections': 'work/' });
    await kept(one, 'server');
    one.signOut();

    const wiped = signedIn((await open(server)).state);
    expect(wiped.calendarPreferences).toEqual({ ...DEFAULT_CALENDAR_PREFERENCES, view: 'week', timeZone: 'Asia/Tokyo' });
    expect(wiped.contactPreferences.sortBy).toBe('given');
    expect(wiped.applicationPreferences).toEqual({ refreshMinutes: 0 });
    expect(wiped.shown).toEqual(new Set([WORK]));
  });

  it('are asked for with the principal, without a request more, and nothing is written at sign-in (R-PROTO-21)', async () => {
    const server = world();
    server.state.held.set('calendar-view', 'day');
    const session = await open(server);
    expect(signedIn(session.state).calendarPreferences.view).toBe('day');
    expect(server.requests.map(({ method, url, headers }) => `${method} ${new URL(url).pathname} ${headers.get('Depth') ?? ''}`)).toEqual([
      'PROPFIND /dav/ 0',
      'PROPFIND /dav/alice/ 0',
      'PROPFIND /dav/alice/ 1',
      'PROPFIND /dav/alice/work/ 1',
    ]);
  });

  it('change one by one: two browsers do not undo each other, and a default takes no place', async () => {
    const server = world();
    const one = await open(server);
    const two = await open(server);
    await one.setCalendarPreferences({ view: 'week' });
    await holds(server, { 'calendar-view': 'week' });
    await two.setCalendarPreferences({ hourCycle: 'h12' });
    await holds(server, { 'calendar-view': 'week', clock: 'h12' });
    // The other browser keeps its view until it signs in again.
    expect(signedIn(two.state).calendarPreferences.view).toBeUndefined();

    await one.setCalendarPreferences({ view: undefined });
    await holds(server, { clock: 'h12' });
    expect(server.state.changes).toEqual([{ 'calendar-view': 'week' }, { clock: 'h12' }, { 'calendar-view': null }]);
  });

  it('take what another browser changed at the next sign-in', async () => {
    const server = world();
    const cache = memoryCacheProvider();
    const one = await open(server, cache);
    await one.setCalendarPreferences({ view: 'week', hourCycle: 'h12' });
    await holds(server, { 'calendar-view': 'week', clock: 'h12' });
    one.signOut();
    server.state.held = new Map([['calendar-view', 'agenda']]);

    const again = signedIn((await open(server, cache)).state);
    expect(again.calendarPreferences).toEqual({ ...DEFAULT_CALENDAR_PREFERENCES, view: 'agenda' });
    expect(written(server)).toBe(1);
  });

  it('changed while the server is out of reach, are written once it is back', async () => {
    const server = world();
    const session = await open(server);
    server.state.offline = true;
    await session.setCalendarPreferences({ view: 'day' });
    await kept(session, 'pending');
    await session.refresh();
    expect(signedIn(session.state).sync.error?.kind).toBe('network');

    server.state.offline = false;
    await session.refresh();
    await holds(server, { 'calendar-view': 'day' });
    await kept(session, 'server');
  });

  it('changed while the server is out of reach, win over the server at the next sign-in, and are written then', async () => {
    const server = world();
    const cache = memoryCacheProvider();
    const one = await open(server, cache);
    server.state.offline = true;
    await one.setCalendarPreferences({ view: 'day' });
    await kept(one, 'pending');
    one.signOut();
    server.state.offline = false;
    server.state.held = new Map([['calendar-view', 'week'], ['clock', 'h12']]);

    const again = await open(server, cache);
    expect(signedIn(again.state).calendarPreferences).toEqual({ ...DEFAULT_CALENDAR_PREFERENCES, view: 'day', hourCycle: 'h12' });
    await holds(server, { 'calendar-view': 'day', clock: 'h12' });
  });

  it('chosen before they were kept on the server, are written there after the first refresh', async () => {
    const server = world();
    const cache = memoryCacheProvider();
    const older = await cache.open(new URL(BASE), 'alice');
    await older.setPreference('calendar-preferences', { view: 'agenda', hourCycle: 'h23' });
    await older.setPreference('shown-collections', [WORK]);
    server.state.held = new Map([['clock', 'h12']]);

    const session = await open(server, cache);
    expect(signedIn(session.state).calendarPreferences).toEqual({ ...DEFAULT_CALENDAR_PREFERENCES, view: 'agenda', hourCycle: 'h12' });
    await holds(server, { clock: 'h12', 'calendar-view': 'agenda', 'shown-collections': 'work/' });
  });

  it('that a later version wrote, are left as they are', async () => {
    const server = world();
    server.state.held = new Map([['calendar-view', 'year'], ['moon-phases', 'true']]);
    const cache = memoryCacheProvider();
    const one = await open(server, cache);
    expect(signedIn(one.state).calendarPreferences.view).toBeUndefined();
    await one.setCalendarPreferences({ hourCycle: 'h12' });
    await holds(server, { 'calendar-view': 'year', 'moon-phases': 'true', clock: 'h12' });
    one.signOut();
    await open(server, cache);
    expect(server.state.changes).toHaveLength(1);
  });

  it('changed several times during a write, are written once more, as they are in the end', async () => {
    const server = world();
    const session = await open(server);
    const gate = Promise.withResolvers<undefined>();
    server.state.gate = gate.promise;
    await session.setCalendarPreferences({ weeks: 2 });
    await vi.waitFor(() => {
      expect(written(server)).toBe(1);
    });
    for (const weeks of [3, 5, 6, 7]) await session.setCalendarPreferences({ weeks });
    gate.resolve(undefined);
    await holds(server, { 'calendar-weeks': '7' });
    expect(server.state.changes.map((texts) => texts['calendar-weeks'])).toEqual(['2', '7']);
  });

  it('are written once for the tabs of one browser', async () => {
    const server = world();
    const cache = memoryCacheProvider();
    const tabs = fakeTabs();
    const one = await open(server, cache, tabs.tab());
    const two = await open(server, cache, tabs.tab());
    await one.setApplicationPreferences({ refreshMinutes: 30 });
    await holds(server, { 'refresh-interval': '30' });
    await vi.waitFor(() => {
      expect(signedIn(two.state).applicationPreferences.refreshMinutes).toBe(30);
    });
    await two.setCalendarPreferences({ view: 'day' });
    await holds(server, { 'refresh-interval': '30', 'calendar-view': 'day' });
    expect(server.state.changes).toEqual([{ 'refresh-interval': '30' }, { 'calendar-view': 'day' }]);
  });
});

describe('A server that does not keep preferences (R-PROTO-50)', () => {
  it.each([[403], [404], [405], [501], [507], [207]])('says so (%i): they stay on this browser, and it is not asked again before the next sign-in', async (status) => {
    const server = world();
    server.state.refusal = status;
    const cache = memoryCacheProvider();
    const one = await open(server, cache);
    await one.setCalendarPreferences({ view: 'week' });
    await kept(one, 'browser');
    await one.setCalendarPreferences({ view: 'day' });
    await one.refresh();
    expect(written(server)).toBe(1);
    one.signOut();

    const again = await open(server, cache);
    expect(signedIn(again.state).calendarPreferences.view).toBe('day');
    await kept(again, 'browser');
    expect(written(server)).toBe(2);
  });

  it('says yes and forgets: they stay on this browser, and come back at the next sign-in', async () => {
    const server = world();
    server.state.forgetful = true;
    const cache = memoryCacheProvider();
    const one = await open(server, cache);
    await one.setCalendarPreferences({ view: 'week' });
    await kept(one, 'browser');
    one.signOut();
    expect(signedIn((await open(server, cache)).state).calendarPreferences.view).toBe('week');
  });

  it.each([
    [500, 1],
    [503, 2],
  ])('fails for now (%i): they are said not to be there yet, and are written later', async (status, attempts) => {
    const server = world();
    server.state.refusal = status;
    const session = await open(server);
    await session.setCalendarPreferences({ view: 'week' });
    await kept(session, 'pending');
    await session.refresh();
    await vi.waitFor(() => {
      expect(written(server)).toBe(attempts);
    });
    server.state.refusal = undefined;
    await session.setCalendarPreferences({ hourCycle: 'h23' });
    await holds(server, { 'calendar-view': 'week', clock: 'h23' });
    await kept(session, 'server');
  });

  it('no longer takes the password: it is asked for again (R-SIGN-10), and they are written then', async () => {
    const server = world();
    server.state.refusal = 401;
    const session = await open(server);
    await session.setCalendarPreferences({ view: 'week' });
    await vi.waitFor(() => {
      expect(signedIn(session.state).reauthentication).toEqual({ status: 'needed' });
    });
    server.state.refusal = undefined;
    await session.reauthenticate('new secret');
    await holds(server, { 'calendar-view': 'week' });
  });
});
