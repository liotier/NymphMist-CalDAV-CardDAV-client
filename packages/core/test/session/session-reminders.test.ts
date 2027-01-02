// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The reminders of a session (5.1): which are shown when, and what becomes
// of those that the user dismisses.

import { describe, expect, it, vi } from 'vitest';
import { hrefKey, memoryCacheProvider, Session, type CacheProvider, type TabCoordinator } from '../../src/index.js';
import { fakeTabs } from '../support/fake-tabs.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { ms, ok, requestedHrefs, routes } from '../support/routes.js';

const HOME = '/dav/alice/';
const WORK = hrefKey(`https://dav.example.org${HOME}work/`);
const at = (time: string): number => Date.parse(`2027-01-05T${time}Z`);

const event = (uid: string, start: string, end: string, trigger: string): string =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `UID:${uid}`, `DTSTART:20270105T${start}Z`, `DTEND:20270105T${end}Z`, `SUMMARY:${uid}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${uid}`, `TRIGGER${trigger}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');

const OBJECTS: Readonly<Record<string, string>> = {
  [`${HOME}work/meeting.ics`]: event('meeting', '100000', '110000', ':-PT15M'),
  [`${HOME}work/call.ics`]: event('call', '103000', '104500', ';RELATED=END:PT0S'),
  [`${HOME}work/early.ics`]: event('early', '100000', '110000', ':-PT24H'),
};

const collection = '<d:resourcetype><d:collection/></d:resourcetype>';

async function open(cache: CacheProvider = memoryCacheProvider(), tabs?: TabCoordinator) {
  const server = routes({
    'PROPFIND /dav/': () => ms(ok('/dav/', `<d:current-user-principal><d:href>${HOME}</d:href></d:current-user-principal>`)),
    [`PROPFIND ${HOME}`]: (request) =>
      ms(
        request.headers.get('Depth') === '0'
          ? ok(HOME, `<c:calendar-home-set><d:href>${HOME}</d:href></c:calendar-home-set>`)
          : ok(HOME, collection) + ok(`${HOME}work/`, '<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><cs:getctag>1</cs:getctag>'),
      ),
    [`PROPFIND ${HOME}work/`]: () => ms(ok(`${HOME}work/`, collection) + Object.keys(OBJECTS).map((name) => ok(name, '<d:getetag>"1"</d:getetag>')).join('')),
    [`REPORT ${HOME}work/`]: (request) => ms(requestedHrefs(request).map((href) => ok(href, `<d:getetag>"1"</d:getetag><c:calendar-data>${OBJECTS[href] ?? ''}</c:calendar-data>`)).join('')),
    [`PROPPATCH ${HOME}`]: () => new Response('', { status: 403 }),
  });
  const session = new Session({ base: 'https://dav.example.org/dav/', fetch: server.fetch, xml: nodeXmlParser, cache, now: () => at('09:50:00'), ...(tabs === undefined ? {} : { tabs }) });
  await session.signIn({ username: 'alice', password: 'secret' });
  await session.refresh();
  return { session, requests: server.requests };
}

const shown = (session: Session, time: string): string[] => session.reminders(at(time), 'UTC').map(({ occurrence }) => occurrence.summary);

describe('Session.reminders', () => {
  it('shows an alarm from the instant when it rings until the event is over, and an hour at least', async () => {
    const { session } = await open();
    expect(shown(session, '09:44:59')).toEqual(['early']);
    expect(shown(session, '09:45:00')).toEqual(['early', 'meeting']);
    expect(shown(session, '10:59:59')).toEqual(['meeting', 'call']);
    // The meeting is over; the call rang as it ended, at 10:45.
    expect(shown(session, '11:00:00')).toEqual(['call']);
    expect(shown(session, '11:45:00')).toEqual([]);
  });

  it('shows none that rang more than a day ago', async () => {
    const { session } = await open();
    expect(shown(session, '10:00:00')).toEqual(['early', 'meeting']);
    expect(shown(session, '10:00:01')).toEqual(['meeting']);
  });

  it('shows none for a calendar in the background, nor when the user wants none', async () => {
    const { session } = await open();
    await session.setCalendarPreferences({ background: [WORK] });
    expect(shown(session, '09:50:00')).toEqual([]);
    await session.setCalendarPreferences({ background: [] });
    expect(shown(session, '09:50:00')).toEqual(['early', 'meeting']);
    await session.setApplicationPreferences({ reminders: 'none' });
    expect(shown(session, '09:50:00')).toEqual([]);
  });

  it('forgets those dismissed, in every tab and after a reload, and writes nothing in the events (R-PROTO-37)', async () => {
    const cache = memoryCacheProvider();
    const tabs = fakeTabs();
    const { session, requests } = await open(cache, tabs.tab());
    const { session: other } = await open(cache, tabs.tab());
    await session.dismissReminders(session.reminders(at('09:50:00'), 'UTC').filter(({ occurrence }) => occurrence.summary === 'meeting'));
    expect(shown(session, '09:50:00')).toEqual(['early']);
    await vi.waitFor(() => {
      expect(shown(other, '09:50:00')).toEqual(['early']);
    });
    session.signOut();
    const { session: again } = await open(cache);
    expect(shown(again, '09:50:00')).toEqual(['early']);
    expect(requests.filter(({ method }) => !['PROPFIND', 'REPORT', 'PROPPATCH'].includes(method))).toEqual([]);
  });

  it('shows none once signed out', async () => {
    const { session } = await open();
    session.signOut();
    expect(shown(session, '09:50:00')).toEqual([]);
  });
});
