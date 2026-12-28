// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Subscriptions to published calendars through a session (4.8): kept on the
// server as collections where it has them, in the preferences otherwise
// (R-DATA-60); read through the feed fetcher (R-DATA-61), when due or when
// the user asks (R-DATA-62); shown like the calendars of the server, never
// written, their alarms silent (R-DATA-64).

import { describe, expect, it, vi } from 'vitest';
import {
  basicAuthorization,
  hrefKey,
  memoryCacheProvider,
  PREFERENCES_NAMESPACE,
  Session,
  type CacheProvider,
  type SessionOptions,
  type SignedIn,
  type TabCoordinator,
} from '../../src/index.js';
import { fakeTabs } from '../support/fake-tabs.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { ms, ok, routes, type Route } from '../support/routes.js';

const ORIGIN = 'https://dav.example.org';
const HOME = '/dav/alice/';
const ALICE = { username: 'alice', password: 'secret' };
const HOLIDAYS = 'https://calendars.example.net/holidays.ics';
const FETCHER = new URL(`${ORIGIN}/feeds/`);
const START = Date.parse('2027-01-04T08:00:00Z');
const MINUTE = 60_000;

const feed = (titles: readonly string[], head: readonly string[] = ['X-WR-CALNAME:Holidays in France']): string =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    ...head,
    ...titles.flatMap((title) => ['BEGIN:VEVENT', `UID:${title}`, 'DTSTART:20270104T090000Z', 'DTEND:20270104T100000Z', `SUMMARY:${title}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Now', 'TRIGGER:-PT1H', 'END:VALARM', 'END:VEVENT']),
    'END:VCALENDAR',
    '',
  ].join('\r\n');

/** A server with one empty calendar, and what is published elsewhere. */
function world({ subscribed = true }: { readonly subscribed?: boolean } = {}) {
  const state = {
    subscribed,
    now: START,
    /** What the fetcher answers for each address; a text is a calendar. */
    published: new Map<string, string | (() => Response)>([[HOLIDAYS, feed(['Epiphany'])]]),
    /** The subscriptions that the server holds, by path. */
    held: new Map<string, { source: string; name: string; color: string | undefined }>(),
    /** The preferences that it holds. */
    preferences: new Map<string, string>(),
    /** The answer to MKCOL, when it is a refusal. */
    refusal: undefined as number | undefined,
  };
  const collection = '<d:resourcetype><d:collection/></d:resourcetype>';
  const text = (body: string | undefined, name: string) => new RegExp(`<(?:\\w+:)?${name}[^>]*>([^<]*)</`, 'u').exec(body ?? '')?.[1];
  const table: Record<string, Route> = {
    'PROPFIND /dav/': () => ms(ok('/dav/', `<d:current-user-principal><d:href>${HOME}</d:href></d:current-user-principal>`)),
    [`PROPFIND ${HOME}`]: (request) =>
      ms(
        request.headers.get('Depth') === '0'
          ? ok(
              HOME,
              `<c:calendar-home-set><d:href>${HOME}</d:href></c:calendar-home-set>${[...state.preferences].map(([name, value]) => `<n:${name} xmlns:n="${PREFERENCES_NAMESPACE}">${value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</n:${name}>`).join('')}`,
            )
          : ok(HOME, collection) +
              ok(`${HOME}work/`, '<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><d:displayname>Work</d:displayname><cs:getctag>1</cs:getctag>') +
              [...state.held]
                .map(([path, { source, name, color }]) =>
                  ok(
                    path,
                    `<d:resourcetype><d:collection/><cs:subscribed/></d:resourcetype><d:displayname>${name}</d:displayname><cs:source><d:href>${source}</d:href></cs:source>${color === undefined ? '' : `<ical:calendar-color xmlns:ical="http://apple.com/ns/ical/">${color}</ical:calendar-color>`}`,
                  ),
                )
                .join(''),
      ),
    [`PROPFIND ${HOME}work/`]: () => ms(ok(`${HOME}work/`, collection)),
    [`OPTIONS ${HOME}work/`]: () => new Response(null, { status: 200, headers: { DAV: `1, calendar-access${state.subscribed ? ', calendarserver-subscribed' : ''}` } }),
    [`PROPPATCH ${HOME}`]: (request) => {
      const body = request.body ?? '';
      for (const [, name = '', value = ''] of body.matchAll(/<(?:\w+:)?(subscriptions|shown-collections)[^>/]*>([^<]*)</gu)) state.preferences.set(name, value.replaceAll('&quot;', '"').replaceAll('&amp;', '&'));
      if (/<(?:\w+:)?remove[\s>][\s\S]*subscriptions/u.test(body)) state.preferences.delete('subscriptions');
      return ms(ok(HOME, ''));
    },
    'GET /feeds/': (request) => {
      const published = state.published.get(request.headers.get('Feed-URL') ?? '');
      if (published === undefined) return Response.json({ error: 'status', status: 404 }, { status: 502 });
      if (typeof published === 'function') return published();
      const etag = `"${String(published.length)}"`;
      if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304 });
      return new Response(published, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', ETag: etag } });
    },
  };
  const server = routes(
    new Proxy(table, {
      get: (known, key: string) => {
        const [method = '', path = ''] = key.split(' ');
        const own = known[key];
        if (own !== undefined || !path.startsWith(HOME)) return own;
        return ((request) => {
          if (method === 'MKCOL' && state.refusal !== undefined) return new Response('', { status: state.refusal });
          if (method === 'MKCOL') {
            const source = /<(?:\w+:)?source[^>]*><(?:\w+:)?href[^>]*>([^<]*)</u.exec(request.body ?? '')?.[1];
            if (source === undefined || !/<(?:\w+:)?subscribed/u.test(request.body ?? '')) return new Response('', { status: 400 });
            state.held.set(path, { source, name: text(request.body, 'displayname') ?? '', color: text(request.body, 'calendar-color') });
            return new Response('', { status: 201 });
          }
          const held = state.held.get(path);
          if (held === undefined) return new Response('', { status: 404 });
          if (method === 'DELETE') {
            state.held.delete(path);
            return new Response(null, { status: 204 });
          }
          if (method === 'PROPPATCH') {
            state.held.set(path, { ...held, name: text(request.body, 'displayname') ?? held.name, color: text(request.body, 'calendar-color') ?? held.color });
            return ms(ok(path, ''));
          }
          return new Response('', { status: 405 });
        }) satisfies Route;
      },
    }),
  );
  return { state, server };
}

type World = ReturnType<typeof world>;

function signedIn(session: Session): SignedIn {
  if (session.state.status !== 'signed-in') throw new Error(`The session is ${session.state.status}`);
  return session.state;
}

async function open({ state, server }: World, options: Partial<SessionOptions> & { readonly cache?: CacheProvider; readonly tabs?: TabCoordinator } = {}) {
  const session = new Session({ base: `${ORIGIN}/dav/`, fetch: server.fetch, xml: nodeXmlParser, now: () => state.now, feedFetcher: FETCHER, ...options });
  await session.signIn(ALICE);
  await session.refresh();
  return session;
}

const day = (iso: string) => Temporal.PlainDate.from(iso);
const events = (session: Session) => session.events?.occurrences({ from: day('2027-01-03'), to: day('2027-01-06'), timeZone: 'UTC' }) ?? [];
const titles = (session: Session): string[] =>
  events(session)
    .map(({ summary }) => summary)
    .toSorted();
const asked = ({ server }: World): number => server.requests.filter(({ url }) => url === FETCHER.href).length;
const subscriptions = (session: Session) => signedIn(session).collections.filter(({ source }) => source !== undefined);

describe.each([
  ['a server that keeps subscriptions', true],
  ['a server that does not', false],
])('Subscribing with %s (R-DATA-60)', (_name, subscribed) => {
  it('reads the calendar first, takes its name, and shows its events, which nobody writes here', async () => {
    const place = world({ subscribed });
    const session = await open(place);
    const { key, name } = await session.addSubscription('webcal://calendars.example.net/holidays.ics', '', '#1badf8');
    expect(name).toBe('Holidays in France');
    const [calendar] = subscriptions(session);
    expect(calendar).toMatchObject({ displayName: 'Holidays in France', kind: 'calendar', readOnly: true, eventCalendar: true });
    expect(calendar?.source?.href).toBe(HOLIDAYS);
    expect(calendar === undefined ? undefined : hrefKey(calendar.url)).toBe(key);
    expect(titles(session)).toEqual(['Epiphany']);
    expect(session.canWrite(key)).toBe(false);
    expect(asked(place)).toBe(1);
    expect(signedIn(session).feeds.get(key)).toEqual({ fetchedAt: new Date(START), failure: undefined });
    await vi.waitFor(() => {
      expect(place.state.held.size).toBe(subscribed ? 1 : 0);
      expect(place.state.preferences.has('subscriptions')).toBe(!subscribed);
    });
  });

  it('is found again from another browser, with its events', async () => {
    const place = world({ subscribed });
    const first = await open(place);
    await first.addSubscription(HOLIDAYS, 'Days off', '#1badf8');
    await vi.waitFor(() => {
      expect(place.state.held.size + (place.state.preferences.has('subscriptions') ? 1 : 0)).toBe(1);
    });
    const second = await open(place);
    await vi.waitFor(() => {
      expect(titles(second)).toEqual(['Epiphany']);
    });
    expect(subscriptions(second)).toMatchObject([{ displayName: 'Days off' }]);
    expect(subscriptions(second)[0]?.color?.toLowerCase()).toMatch(/^#1badf8/u);
  });

  it('has the colour that the user gives it, else its publisher, else the one kept in hand', async () => {
    for (const [mine, theirs, expected] of [
      ['#1badf8', '#AF1E2DFF', '#1badf8'],
      [undefined, '#AF1E2DFF', '#af1e2d'],
      [undefined, undefined, '#d9661f'],
    ] as const) {
      const place = world({ subscribed });
      place.state.published.set(HOLIDAYS, feed(['Epiphany'], ['X-WR-CALNAME:Holidays in France', ...(theirs === undefined ? [] : [`X-APPLE-CALENDAR-COLOR:${theirs}`])]));
      const session = await open(place);
      await session.addSubscription(HOLIDAYS, '', mine, '#d9661f');
      expect(subscriptions(session)[0]?.color?.toLowerCase().slice(0, 7)).toBe(expected);
    }
  });

  it('is renamed and recoloured like a calendar', async () => {
    const session = await open(world({ subscribed }));
    const { key } = await session.addSubscription(HOLIDAYS, '', undefined);
    await session.updateCollection(key, { displayName: 'Days off', color: '#ff2968' });
    await session.refresh();
    expect(subscriptions(session)).toMatchObject([{ displayName: 'Days off' }]);
    expect(subscriptions(session)[0]?.color?.toLowerCase()).toMatch(/^#ff2968/u);
    expect(titles(session)).toEqual(['Epiphany']);
  });

  it('ends, with its events and all that was kept of it', async () => {
    const place = world({ subscribed });
    const cache = memoryCacheProvider();
    const session = await open(place, { cache });
    const { key } = await session.addSubscription(HOLIDAYS, '', undefined);
    await session.removeSubscription(key);
    expect(subscriptions(session)).toEqual([]);
    expect(titles(session)).toEqual([]);
    await session.refresh();
    expect(subscriptions(session)).toEqual([]);
    expect(place.state.held.size).toBe(0);
    await vi.waitFor(() => {
      expect(place.state.preferences.has('subscriptions')).toBe(false);
    });
    const kept = await cache.open(new URL(`${ORIGIN}/dav/`), 'alice');
    expect([...(await kept.objects(key))]).toEqual([]);
    expect(await kept.state(key)).toBeUndefined();
    expect(await kept.preference(`feed ${key}`)).toBeUndefined();
  });

  it('keeps its events in the cache, for a browser that finds the host silent', async () => {
    const place = world({ subscribed });
    const cache = memoryCacheProvider();
    const first = await open(place, { cache });
    const { key } = await first.addSubscription(HOLIDAYS, '', undefined);
    await vi.waitFor(() => {
      expect(place.state.held.size + (place.state.preferences.has('subscriptions') ? 1 : 0)).toBe(1);
    });
    first.signOut();
    place.state.published.set(HOLIDAYS, () => Response.json({ error: 'timeout' }, { status: 504 }));
    place.state.now += 120 * MINUTE;
    const second = await open(place, { cache });
    await vi.waitFor(() => {
      expect(signedIn(second).feeds.get(key)).toEqual({ fetchedAt: new Date(START), failure: { kind: 'timeout', status: undefined } });
    });
    expect(titles(second)).toEqual(['Epiphany']);
    expect(signedIn(second).sync.error).toBeUndefined();
  });
});

describe('A calendar that is not in UTF-8 (R-DATA-63)', () => {
  // As ISO-8859-2 has it: a table is not needed for one word.
  const LATIN_2: Readonly<Record<string, number>> = { Ł: 0xa3, ó: 0xf3, ź: 0xbc };
  const bytes = Uint8Array.from(feed(['Łódź']), (character) => LATIN_2[character] ?? character.charCodeAt(0));

  it.each([
    ['text/calendar; charset=ISO-8859-2', 'Łódź'],
    // Nobody is asked, unlike for a file that is imported.
    ['text/calendar', '£ód¼'],
  ])('is read as its host says, or else as most of Western Europe writes: %s', async (type, title) => {
    const place = world();
    place.state.published.set(HOLIDAYS, () => new Response(bytes, { headers: { 'Content-Type': type } }));
    const session = await open(place);
    await session.addSubscription(HOLIDAYS, '', undefined);
    expect(titles(session)).toEqual([title]);
  });
});

describe('An address that gives no calendar (R-DATA-61)', () => {
  it.each([
    ['holidays', undefined, { name: 'FeedError', kind: 'status', status: 404 }],
    ['alice@example.net', undefined, { name: 'FeedError', kind: 'address' }],
    [HOLIDAYS, () => new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } }), { name: 'FeedError', kind: 'fetcher' }],
    [HOLIDAYS, () => new Response('BEGIN:VCARD\r\nEND:VCARD\r\n', { headers: { 'Content-Type': 'text/calendar' } }), { name: 'FeedError', kind: 'not-a-calendar' }],
    [HOLIDAYS, () => Response.json({ error: 'private' }, { status: 403 }), { name: 'FeedError', kind: 'private' }],
  ])('leaves nothing behind: %s', async (address, answer, expected) => {
    const place = world();
    if (answer !== undefined) place.state.published.set(HOLIDAYS, answer);
    const session = await open(place);
    await expect(session.addSubscription(address, '', undefined)).rejects.toMatchObject(expected);
    expect(subscriptions(session)).toEqual([]);
    expect(place.state.held.size).toBe(0);
  });

  it('is refused when the account has it already', async () => {
    const session = await open(world());
    await session.addSubscription(HOLIDAYS, '', undefined);
    await expect(session.addSubscription('webcal://calendars.example.net/holidays.ics#x', '', undefined)).rejects.toMatchObject({ kind: 'already' });
  });
});

describe('Subscriptions', () => {
  it('fall back to the preferences when the server refuses to make the collection', async () => {
    const place = world();
    place.state.refusal = 403;
    const session = await open(place);
    await session.addSubscription(HOLIDAYS, '', undefined);
    expect(place.state.held.size).toBe(0);
    expect(titles(session)).toEqual(['Epiphany']);
    expect(signedIn(session).subscriptions).toMatchObject([{ source: HOLIDAYS, name: 'Holidays in France' }]);
  });

  it('are read again when due, or when the user asks, and only what changed changes (R-DATA-62)', async () => {
    const place = world();
    const session = await open(place);
    const { key } = await session.addSubscription(HOLIDAYS, '', undefined);
    place.state.published.set(HOLIDAYS, feed(['Epiphany', 'Labour Day']));
    place.state.now += 59 * MINUTE;
    await session.refresh();
    expect(asked(place)).toBe(1);
    expect(titles(session)).toEqual(['Epiphany']);
    await session.refresh({ asked: true });
    await vi.waitFor(() => {
      expect(titles(session)).toEqual(['Epiphany', 'Labour Day']);
    });
    const { revision } = signedIn(session);
    place.state.now += 60 * MINUTE;
    await session.refresh();
    await vi.waitFor(() => {
      expect(signedIn(session).feeds.get(key)?.fetchedAt).toEqual(new Date(place.state.now));
    });
    expect(asked(place)).toBe(3);
    // The host said that nothing changed: the views are left alone.
    expect(signedIn(session).revision).toBe(revision);
  });

  it('that fail are tried again after a quarter of an hour, and tell it meanwhile', async () => {
    const place = world();
    const session = await open(place);
    const { key } = await session.addSubscription(HOLIDAYS, '', undefined);
    place.state.published.delete(HOLIDAYS);
    place.state.now += 60 * MINUTE;
    await session.refresh();
    await vi.waitFor(() => {
      expect(signedIn(session).feeds.get(key)?.failure).toEqual({ kind: 'status', status: 404 });
    });
    expect(asked(place)).toBe(2);
    place.state.now += 14 * MINUTE;
    await session.refresh();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(asked(place)).toBe(2);
    place.state.published.set(HOLIDAYS, feed(['Epiphany', 'Labour Day']));
    place.state.now += MINUTE;
    await session.refresh();
    await vi.waitFor(() => {
      expect(signedIn(session).feeds.get(key)).toEqual({ fetchedAt: new Date(place.state.now), failure: undefined });
    });
    expect(titles(session)).toEqual(['Epiphany', 'Labour Day']);
  });

  it('that are hidden are not asked for, until they are shown again', async () => {
    const place = world();
    const session = await open(place);
    const { key } = await session.addSubscription(HOLIDAYS, '', undefined);
    await session.setShown([hrefKey(`${ORIGIN}${HOME}work/`)]);
    expect(titles(session)).toEqual([]);
    place.state.now += 120 * MINUTE;
    await session.refresh({ asked: true });
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(asked(place)).toBe(1);
    await session.setShown([...(signedIn(session).shown ?? []), key]);
    await vi.waitFor(() => {
      expect(asked(place)).toBe(2);
    });
    expect(titles(session)).toEqual(['Epiphany']);
  });

  it('do not ring: their alarms are those of the publisher (R-DATA-64)', async () => {
    const session = await open(world());
    await session.addSubscription(HOLIDAYS, '', undefined);
    expect(titles(session)).toEqual(['Epiphany']);
    expect(session.reminders(START + MINUTE, 'UTC')).toEqual([]);
  });

  it('can be exported, and their events copied, from what is kept here', async () => {
    const place = world();
    const session = await open(place);
    const { key } = await session.addSubscription(HOLIDAYS, '', undefined);
    const file = await session.exportCollection(key);
    expect(file.text).toContain('SUMMARY:Epiphany');
    const [occurrence] = events(session);
    if (occurrence === undefined) throw new Error('No event');
    expect(await session.startEventChange(occurrence)).toEqual({ status: 'refused', reason: 'read-only' });
    expect(await session.startEventChange(occurrence, 'copy')).toMatchObject({ status: 'ready' });
  });

  it('are neither offered nor listed by a site without a feed fetcher (R-DATA-61)', async () => {
    const place = world();
    place.state.held.set(`${HOME}holidays/`, { source: HOLIDAYS, name: 'Holidays', color: undefined });
    const session = new Session({ base: `${ORIGIN}/dav/`, fetch: place.server.fetch, xml: nodeXmlParser });
    await session.signIn(ALICE);
    await session.refresh();
    expect(session.offersSubscriptions).toBe(false);
    expect(subscriptions(session)).toEqual([]);
    expect(asked(place)).toBe(0);
    await expect(session.addSubscription(HOLIDAYS, '', undefined)).rejects.toMatchObject({ kind: 'fetcher' });
  });

  it('made by another client are listed and read like those made here', async () => {
    const place = world();
    place.state.held.set(`${HOME}holidays/`, { source: HOLIDAYS.replace('https', 'webcal'), name: 'Holidays', color: '#1BADF8FF' });
    const session = await open(place);
    await vi.waitFor(() => {
      expect(titles(session)).toEqual(['Epiphany']);
    });
  });

  it('follow in the other tabs, which do not ask the host again', async () => {
    const place = world({ subscribed: false });
    const tabs = fakeTabs();
    const cache = memoryCacheProvider();
    const first = await open(place, { cache, tabs: tabs.tab() });
    const second = await open(place, { cache, tabs: tabs.tab() });
    const { key } = await first.addSubscription(HOLIDAYS, '', undefined);
    await vi.waitFor(() => {
      expect(titles(second)).toEqual(['Epiphany']);
    });
    expect(subscriptions(second)).toHaveLength(1);
    await second.refresh();
    await vi.waitFor(() => {
      expect(signedIn(second).feeds.get(key)?.fetchedAt).toEqual(new Date(START));
    });
    expect(asked(place)).toBe(1);
  });

  it('are asked for with the password only on the origin of the DAV server (R-SEC-12)', async () => {
    const place = world();
    const session = await open(place);
    await session.addSubscription(HOLIDAYS, '', undefined);
    const own = place.server.requests.find(({ url }) => url === FETCHER.href);
    expect(own?.headers.get('Authorization')).toBe(basicAuthorization(ALICE));
    const elsewhere = world();
    const other = await open(elsewhere, { feedFetcher: new URL('https://app.example.org/feeds/') });
    await other.addSubscription(HOLIDAYS, '', undefined);
    const foreign = elsewhere.server.requests.find(({ url }) => url === 'https://app.example.org/feeds/');
    expect(foreign?.headers.has('Authorization')).toBe(false);
  });
});

describe('A feed fetcher on another origin', () => {
  it('that asks for a password gets none, and the user is not asked for theirs again (R-SEC-12)', async () => {
    const place = world();
    place.state.published.set(HOLIDAYS, () => new Response('', { status: 401 }));
    const session = await open(place, { feedFetcher: new URL('https://app.example.org/feeds/') });
    await expect(session.addSubscription(HOLIDAYS, '', undefined)).rejects.toMatchObject({ name: 'FeedError', kind: 'fetcher', status: 401 });
    expect(signedIn(session).reauthentication).toBeUndefined();
  });
});
