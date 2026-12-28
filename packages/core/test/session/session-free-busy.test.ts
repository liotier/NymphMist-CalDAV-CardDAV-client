// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// A calendar whose owner tells when they are busy, and never with what
// (R-DATA-71): its busy times are shown like events, and nothing else is
// asked of it.

import { describe, expect, it, vi } from 'vitest';
import { hrefKey, Session, type SessionOptions, type SignedIn } from '../../src/index.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { ms, ok, routes, type Route } from '../support/routes.js';

const ORIGIN = 'https://dav.example.org';
const HOME = '/dav/alice/';
const ADA = `${HOME}ada/`;
const KEY = hrefKey(new URL(ADA, ORIGIN));

const freebusy = (...periods: readonly string[]): string => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VFREEBUSY', ...periods.map((period) => `FREEBUSY:${period}`), 'END:VFREEBUSY', 'END:VCALENDAR', ''].join('\r\n');

function world() {
  const state = { now: Date.parse('2027-01-04T08:00:00Z'), shared: true, answer: (): Response => new Response(freebusy('20270104T090000Z/PT1H', '20270105T130000Z/PT30M'), { headers: { 'Content-Type': 'text/calendar' } }) };
  const privileges = (...names: readonly string[]) => `<d:current-user-privilege-set>${names.map((name) => `<d:privilege><${name}/></d:privilege>`).join('')}</d:current-user-privilege-set>`;
  const calendar = '<d:resourcetype><d:collection/><c:calendar/></d:resourcetype>';
  const table: Record<string, Route> = {
    'PROPFIND /dav/': () => ms(ok('/dav/', `<d:current-user-principal><d:href>${HOME}</d:href></d:current-user-principal>`)),
    [`PROPFIND ${HOME}`]: (request) =>
      ms(
        request.headers.get('Depth') === '0'
          ? ok(HOME, `<c:calendar-home-set><d:href>${HOME}</d:href></c:calendar-home-set>`)
          : ok(HOME, '<d:resourcetype><d:collection/></d:resourcetype>') +
              ok(`${HOME}work/`, `${calendar}<d:displayname>Work</d:displayname><cs:getctag>1</cs:getctag>${privileges('d:read', 'c:read-free-busy', 'd:write')}`) +
              // As Radicale 3.9 lists a calendar shared for its busy times, with leave to add events to it.
              (state.shared ? ok(ADA, `${calendar}<d:displayname>Ada</d:displayname>${privileges('c:read-free-busy', 'd:write-content')}`) : ''),
      ),
    [`PROPFIND ${HOME}work/`]: () => ms(ok(`${HOME}work/`, '<d:resourcetype><d:collection/></d:resourcetype>')),
    [`PROPPATCH ${HOME}`]: () => ms(ok(HOME, '')),
    [`REPORT ${ADA}`]: () => state.answer(),
  };
  return { state, server: routes(table) };
}

async function open({ state, server }: ReturnType<typeof world>, options: Partial<SessionOptions> = {}) {
  const session = new Session({ base: `${ORIGIN}/dav/`, fetch: server.fetch, xml: nodeXmlParser, now: () => state.now, ...options });
  await session.signIn({ username: 'alice', password: 'secret' });
  await session.refresh();
  return session;
}

function signedIn(session: Session): SignedIn {
  if (session.state.status !== 'signed-in') throw new Error(`The session is ${session.state.status}`);
  return session.state;
}

const busy = (session: Session): string[] =>
  (session.events?.occurrences({ from: Temporal.PlainDate.from('2027-01-01'), to: Temporal.PlainDate.from('2027-02-01'), timeZone: 'UTC' }) ?? [])
    .filter(({ collection }) => collection === KEY)
    .map(({ start, end, summary }) => `${start.toString({ smallestUnit: 'minute' })}/${end.toString({ smallestUnit: 'minute' })}${summary}`);

describe('A calendar shared for its busy times alone (R-DATA-71)', () => {
  it('shows when its owner is busy, from the last month to the next year', async () => {
    const place = world();
    const session = await open(place);
    expect(signedIn(session).collections.find(({ displayName }) => displayName === 'Ada')).toMatchObject({ busyOnly: true, readOnly: true, eventCalendar: true });
    expect(signedIn(session).collections.find(({ displayName }) => displayName === 'Work')).toMatchObject({ busyOnly: false, readOnly: false });
    await vi.waitFor(() => {
      expect(busy(session)).toEqual(['2027-01-04T09:00/2027-01-04T10:00', '2027-01-05T13:00/2027-01-05T13:30']);
    });
    expect(session.canWrite(KEY)).toBe(false);
    expect(signedIn(session).sync).toMatchObject({ error: undefined, failed: [] });
    const requests = place.server.requests.filter(({ url }) => new URL(url).pathname === ADA);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.method).toBe('REPORT');
    expect(requests[0]?.body).toMatch(/free-busy-query[\s\S]*time-range start="20261201T000000Z" end="20280201T000000Z"/u);
  });

  it('is shown from the refresh that finds it, and no longer once it is withdrawn', async () => {
    const place = world();
    place.state.shared = false;
    const session = await open(place);
    await vi.waitFor(() => {
      expect(signedIn(session).eventsLoaded).toBe(true);
    });
    expect(busy(session)).toEqual([]);
    place.state.shared = true;
    await session.refresh();
    await vi.waitFor(() => {
      expect(busy(session)).toHaveLength(2);
    });
    place.state.shared = false;
    await session.refresh();
    await vi.waitFor(() => {
      expect(busy(session)).toEqual([]);
    });
  });

  it('follows the server at each refresh', async () => {
    const place = world();
    const session = await open(place);
    await vi.waitFor(() => {
      expect(busy(session)).toHaveLength(2);
    });
    place.state.answer = () => new Response(freebusy('20270104T090000Z/PT1H'), { headers: { 'Content-Type': 'text/calendar' } });
    await session.refresh();
    await vi.waitFor(() => {
      expect(busy(session)).toEqual(['2027-01-04T09:00/2027-01-04T10:00']);
    });
  });

  it('keeps the last busy times when the server refuses, and says so beside the calendar', async () => {
    const place = world();
    const session = await open(place);
    await vi.waitFor(() => {
      expect(busy(session)).toHaveLength(2);
    });
    place.state.answer = () => new Response('', { status: 403 });
    await session.refresh();
    await vi.waitFor(() => {
      expect(signedIn(session).feeds.get(KEY)).toEqual({ fetchedAt: new Date(place.state.now), failure: { kind: 'status', status: 403 } });
    });
    expect(busy(session)).toHaveLength(2);
    place.state.answer = () => new Response('Busy !', { status: 200 });
    await session.refresh();
    await vi.waitFor(() => {
      expect(signedIn(session).feeds.get(KEY)?.failure).toEqual({ kind: 'not-a-calendar', status: undefined });
    });
    expect(busy(session)).toHaveLength(2);
  });
});
