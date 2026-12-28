// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Published calendars (4.8): their addresses as people copy them, what the
// feed fetcher answers (8.4), what a new version changes in the cache, and
// when to look again (R-DATA-62).

import { describe, expect, it } from 'vitest';
import { DavTransport, FEED_FLOOR_MS, hrefKey, readImportFile, readSubscriptions, type StoredObject } from '../../src/index.js';
import { feedChange, feedIsDue, fetchFeed, readFeedAddress, readFeedRecord } from '../../src/feeds/feed.js';
import { fakeFetch, type Handler } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';

const FETCHER = new URL('https://dav.example.org/feeds/');
const SOURCE = new URL('https://calendars.example.net/holidays.ics');

describe('the address of a published calendar', () => {
  it.each([
    ['https://calendars.example.net/holidays.ics', 'https://calendars.example.net/holidays.ics'],
    ['  webcal://calendars.example.net/holidays.ics\n', 'https://calendars.example.net/holidays.ics'],
    ['WEBCALS://calendars.example.net/a?b=c#d', 'https://calendars.example.net/a?b=c'],
    ['calendars.example.net/holidays.ics', 'https://calendars.example.net/holidays.ics'],
    ['http://calendars.example.net:8080/', 'http://calendars.example.net:8080/'],
    ['https://b\u00fccher.example/ferien.ics', 'https://xn--bcher-kva.example/ferien.ics'],
  ])('reads %j as %j', (typed, expected) => {
    expect(readFeedAddress(typed)?.href).toBe(expected);
  });

  it.each(['', '   ', 'holidays of France', 'ftp://example.net/a.ics', 'file:///etc/passwd', 'javascript:alert(1)', 'https://alice:secret@example.net/a.ics', 'https://', 'https://exa mple.net/', 'mailto:alice@example.net'])('refuses %j', (typed) => {
    expect(readFeedAddress(typed)).toBeUndefined();
  });
});

describe('the feed fetcher (8.4)', () => {
  function asked(handler: Handler) {
    const { fetch, requests } = fakeFetch(handler);
    const transport = new DavTransport({ base: 'https://dav.example.org/dav/', credentials: { username: 'alice', password: 'secret' }, fetch, xml: nodeXmlParser });
    return { requests, get: (known = {}) => fetchFeed(transport, FETCHER, SOURCE, known) };
  }

  it('is asked with the address in a header and with what the host said of the known version', async () => {
    const { requests, get } = asked(() => new Response('BEGIN:VCALENDAR', { headers: { 'Content-Type': 'text/calendar; charset=utf-8', ETag: '"2"', 'Last-Modified': 'Mon, 28 Dec 2026 00:00:00 GMT' } }));
    const fetched = await get({ etag: '"1"', lastModified: 'Sun, 27 Dec 2026 00:00:00 GMT' });
    expect(fetched).toMatchObject({ status: 'read', charset: 'utf-8', etag: '"2"', lastModified: 'Mon, 28 Dec 2026 00:00:00 GMT' });
    const [request] = requests;
    expect(request?.url).toBe(FETCHER.href);
    expect(request?.method).toBe('GET');
    expect(Object.fromEntries(request?.headers ?? [])).toMatchObject({ 'feed-url': SOURCE.href, 'if-none-match': '"1"', 'if-modified-since': 'Sun, 27 Dec 2026 00:00:00 GMT' });
  });

  it('gives the bytes as they came, whatever their encoding', async () => {
    const bytes = Uint8Array.of(0x53, 0xe9, 0x00, 0xff);
    const { get } = asked(() => new Response(bytes, { headers: { 'Content-Type': 'text/calendar' } }));
    const fetched = await get();
    expect(fetched.status).toBe('read');
    if (fetched.status === 'read') expect(new Uint8Array(await fetched.content.arrayBuffer())).toEqual(bytes);
  });

  it('may answer that nothing changed', async () => {
    const { get } = asked(() => new Response(null, { status: 304 }));
    expect(await get({ etag: '"1"' })).toEqual({ status: 'unchanged' });
  });

  it.each([
    [403, '{"error":"private"}', { kind: 'private', status: undefined }],
    [502, '{"error":"status","status":410}', { kind: 'status', status: 410 }],
    [503, '{"error":"busy"}', { kind: 'busy' }],
    // Not the words of a fetcher: a page of the site, or an older version of it.
    [404, 'Not found', { kind: 'fetcher', status: 404 }],
    [200, '<!doctype html>', { kind: 'fetcher', status: 200 }],
    [502, '{"error":"tired"}', { kind: 'fetcher', status: 502 }],
  ])('says why it cannot give the calendar: %i %s', async (status, body, expected) => {
    const { get } = asked(() => new Response(body, { status, headers: { 'Content-Type': 'application/json' } }));
    await expect(get()).rejects.toMatchObject({ name: 'FeedError', ...expected });
  });

  it('refuses the user whose password the server no longer takes', async () => {
    const { get } = asked(() => new Response('', { status: 401 }));
    await expect(get()).rejects.toMatchObject({ name: 'DavError', kind: 'unauthorized' });
  });
});

const published = (events: readonly (readonly string[])[], head: readonly string[] = []) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A publisher//EN', ...head, ...events.flatMap((lines) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');

const read = (text: string) => readImportFile(new TextEncoder().encode(text), { now: new Date('2026-12-28T00:00:00Z'), product: '-//Test//EN', me: [], published: true });

const EPIPHANY = ['UID:epiphany@example.net', 'DTSTART;VALUE=DATE:20270106', 'SUMMARY:Epiphany'];
const EASTER = ['UID:easter@example.net', 'DTSTART;VALUE=DATE:20270328', 'SUMMARY:Easter'];
const COLLECTION = new URL('https://dav.example.org/dav/alice/holidays/');

/** The cache after a version, from what it held. */
function after(known: ReadonlyMap<string, StoredObject>, text: string): { readonly cache: Map<string, StoredObject>; readonly change: ReturnType<typeof feedChange> } {
  const change = feedChange(COLLECTION, read(text).items, known);
  const cache = new Map(known);
  for (const object of change?.upserts ?? []) cache.set(hrefKey(object.url), object);
  for (const key of change?.removals ?? []) cache.delete(key);
  return { cache, change };
}

describe('a new version of a published calendar (R-DATA-63)', () => {
  const first = after(new Map(), published([EPIPHANY, EASTER])).cache;

  it('gives each event an object of its own under the collection', () => {
    expect([...first.keys()]).toEqual(['https://dav.example.org/dav/alice/holidays/epiphany@example.net.ics', 'https://dav.example.org/dav/alice/holidays/easter@example.net.ics']);
    for (const { text, etag } of first.values()) {
      expect(text).toMatch(/^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/u);
      expect(etag).not.toBe('');
    }
  });

  it('changes nothing when only the time of the answer differs, as many hosts write it in DTSTAMP', () => {
    const again = after(first, published([EPIPHANY, EASTER].map((lines) => [...lines, 'DTSTAMP:20261228T010000Z']))).cache;
    expect(feedChange(COLLECTION, read(published([EPIPHANY, EASTER].map((lines) => [...lines, 'DTSTAMP:20261229T010000Z']))).items, again)).toBeUndefined();
  });

  it('replaces the events that changed under a new tag, and removes those that left', () => {
    const { cache, change } = after(first, published([[...EPIPHANY.slice(0, 2), 'SUMMARY:Twelfth Night']]));
    expect(change?.removals).toEqual(['https://dav.example.org/dav/alice/holidays/easter@example.net.ics']);
    const [key] = first.keys();
    expect(cache.get(key ?? '')?.text).toContain('SUMMARY:Twelfth Night');
    expect(cache.get(key ?? '')?.etag).not.toBe(first.get(key ?? '')?.etag);
  });

  it('knows an event without a UID by its rank, from one version to the next', () => {
    const anonymous = published([EPIPHANY.slice(1), EASTER.slice(1)]);
    const { cache } = after(new Map(), anonymous);
    expect(cache.size).toBe(2);
    expect(feedChange(COLLECTION, read(anonymous).items, cache)).toBeUndefined();
  });

  it('keeps the address of an event inside the collection, whatever its UID', () => {
    const { cache } = after(new Map(), published([['UID:../../../other/collection', 'DTSTART:20270106T090000Z'], ['UID:https://evil.example/', 'DTSTART:20270106T090000Z']]));
    for (const { url } of cache.values()) expect(url.startsWith(COLLECTION.href)).toBe(true);
    for (const { url } of cache.values()) expect(new URL(url).pathname.split('/')).toHaveLength(5);
  });
});

describe('what a published calendar says of itself', () => {
  it.each([
    [['REFRESH-INTERVAL;VALUE=DURATION:PT12H', 'X-PUBLISHED-TTL:PT1H'], 43_200],
    [['X-PUBLISHED-TTL:P1W'], 604_800],
    [['X-PUBLISHED-TTL:often'], undefined],
    [['X-PUBLISHED-TTL:-PT1H'], undefined],
    [[], undefined],
  ])('reads how often to look: %j', (head, expected) => {
    expect(read(published([EPIPHANY], head)).refreshSeconds).toBe(expected);
  });

  it('reads its name and its colour', () => {
    expect(read(published([EPIPHANY], ['X-WR-CALNAME:Holidays', 'X-APPLE-CALENDAR-COLOR:#1BADF8FF']))).toMatchObject({ name: 'Holidays', color: '#1BADF8' });
    expect(read(published([EPIPHANY], ['X-APPLE-CALENDAR-COLOR:url(https://example.net/)'])).color).toBeUndefined();
  });
});

describe('when to look again (R-DATA-62)', () => {
  const NOW = Date.parse('2026-12-28T12:00:00Z');
  const ago = (minutes: number) => NOW - minutes * 60_000;
  const source = SOURCE.href;

  it.each([
    ['never looked at', { source }, true],
    ['an hour by default', { source, fetchedAt: ago(59) }, false],
    ['an hour by default', { source, fetchedAt: ago(60) }, true],
    ['as the calendar asks', { source, fetchedAt: ago(119), refreshSeconds: 7200 }, false],
    ['as the calendar asks', { source, fetchedAt: ago(120), refreshSeconds: 7200 }, true],
    ['no more often than every 15 minutes', { source, fetchedAt: ago(14), refreshSeconds: 1 }, false],
    ['no more often than every 15 minutes', { source, fetchedAt: ago(15), refreshSeconds: 1 }, true],
    ['every week at least', { source, fetchedAt: ago(7 * 24 * 60), refreshSeconds: 31_536_000 }, true],
    ['15 minutes after a failure', { source, fetchedAt: ago(600), failure: 'timeout', failedAt: ago(14) }, false],
    ['15 minutes after a failure', { source, fetchedAt: ago(600), failure: 'timeout', failedAt: ago(15) }, true],
    ['a clock that was put back', { source, fetchedAt: ago(-600) }, true],
  ] as const)('%s', (_name, record, expected) => {
    expect(feedIsDue(record, NOW)).toBe(expected);
  });

  it('starts anew for another address, or from a record that is none', () => {
    const record = { source, etag: '"1"', fetchedAt: NOW, failure: 'timeout', failedAt: NOW, status: 1 };
    expect(readFeedRecord(record, SOURCE)).toMatchObject(record);
    expect(readFeedRecord({ ...record, failure: 'tired' }, SOURCE).failure).toBeUndefined();
    for (const value of [undefined, null, 'x', 3, { ...record, source: 'https://elsewhere.example/' }]) expect(readFeedRecord(value, SOURCE)).toEqual({ source });
  });
  it('is never less than the floor', () => {
    expect(FEED_FLOOR_MS).toBe(15 * 60_000);
  });
});

describe('the subscriptions of the preferences (R-DATA-60)', () => {
  it('are read with care: what is none is left out', () => {
    const good = { id: 'a-1', source: SOURCE.href, name: 'Holidays', color: '#1badf8' };
    expect(
      readSubscriptions([
        good,
        { ...good, id: '../b' },
        { ...good, id: 'c', source: 'javascript:alert(1)' },
        { ...good, id: 'd', name: '  ', color: 'red; background: url(x)' },
        null,
        'x',
      ]),
    ).toEqual([good, { id: 'd', source: SOURCE.href, name: 'calendars.example.net' }]);
    for (const value of [undefined, null, {}, 'x', 3]) expect(readSubscriptions(value)).toEqual([]);
  });
});
