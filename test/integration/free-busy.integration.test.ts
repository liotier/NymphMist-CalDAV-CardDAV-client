// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Free/busy from the reference servers (R-DATA-71): a calendar that its
// owner shares for its busy times alone, which Radicale lists in the home of
// the other user; and the report itself, on the user's own calendar.

import { describe, expect, inject, it, vi } from 'vitest';
import { hrefKey, Session } from '../../packages/core/src/index.js';
import { queryFreeBusy } from '../../packages/core/src/calendar/free-busy.js';
import { DavTransport } from '../../packages/core/src/dav/transport.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { BUSY_TIMES } from '../servers/stack.js';

const { servers } = inject('stack');

const event = (uid: string, ...lines: readonly string[]): string => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NymphMist//test//EN', 'BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20270101T000000Z', ...lines, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
const EVENTS = {
  dentist: event('dentist', 'DTSTART:20270104T090000Z', 'DTEND:20270104T100000Z', 'SUMMARY:Dentist'),
  weekly: event('weekly', 'DTSTART:20270105T130000Z', 'DTEND:20270105T133000Z', 'RRULE:FREQ=WEEKLY;COUNT=2', 'SUMMARY:Choir'),
  birthday: event('birthday', 'DTSTART;VALUE=DATE:20270106', 'TRANSP:TRANSPARENT', 'SUMMARY:Birthday of Ada'),
  perhaps: event('perhaps', 'DTSTART:20270107T090000Z', 'DTEND:20270107T100000Z', 'STATUS:TENTATIVE', 'SUMMARY:Lunch ?'),
  off: event('off', 'DTSTART:20270108T090000Z', 'DTEND:20270108T100000Z', 'STATUS:CANCELLED', 'SUMMARY:Meeting'),
};
const day = (date: string) => Temporal.PlainDate.from(date);

describe.each(servers)('free/busy of $name', (server) => {
  const owner = server.accounts.find(({ user }) => user === BUSY_TIMES.owner);
  const reader = server.accounts.find(({ user }) => user === BUSY_TIMES.reader);
  const calendar = `${server.origin}/dav/${BUSY_TIMES.owner}/${BUSY_TIMES.own}/`;

  it.runIf(server.name === 'radicale')('says when the owner of a shared calendar is busy, and nothing of the events', async () => {
    if (owner === undefined || reader === undefined) throw new Error('No such account');
    expect((await dav(calendar, { method: 'MKCALENDAR', credentials: owner })).status).toBe(201);
    for (const [name, body] of Object.entries(EVENTS)) {
      const response = await dav(`${calendar}${name}.ics`, { method: 'PUT', credentials: owner, body, headers: { 'Content-Type': 'text/calendar' } });
      expect(response.status).toBe(201);
    }

    const periods = await queryFreeBusy(new DavTransport({ base: new URL(`${server.origin}/dav/`), fetch, xml: nodeXmlParser, credentials: { username: owner.user, password: owner.password } }), new URL(calendar), { from: new Date('2027-01-01T00:00:00Z'), to: new Date('2027-02-01T00:00:00Z') });
    expect(periods.map(({ start, tentative }) => [new Date(start * 1000).toISOString(), tentative])).toEqual([
      ['2027-01-04T09:00:00.000Z', false],
      ['2027-01-05T13:00:00.000Z', false],
      ['2027-01-07T09:00:00.000Z', true],
      ['2027-01-12T13:00:00.000Z', false],
    ]);

    const session = new Session({ base: `${server.origin}/dav/`, fetch, xml: nodeXmlParser, now: () => Date.parse('2027-01-04T08:00:00Z') });
    await session.signIn({ username: reader.user, password: reader.password });
    await session.refresh();
    const key = hrefKey(new URL(`${server.origin}/dav/${BUSY_TIMES.reader}/${BUSY_TIMES.shared}/`));
    const { state } = session;
    if (state.status !== 'signed-in') throw new Error(state.status);
    expect(state.collections.find(({ url }) => hrefKey(url) === key)).toMatchObject({ busyOnly: true, readOnly: true, eventCalendar: true });
    await vi.waitFor(() => {
      expect(session.events?.occurrences({ from: day('2027-01-01'), to: day('2027-02-01'), timeZone: 'UTC' }).filter(({ collection }) => collection === key).map(({ start, summary, status }) => [start.toString(), summary, status])).toEqual([
        ['2027-01-04T09:00:00', '', undefined],
        ['2027-01-05T13:00:00', '', undefined],
        ['2027-01-07T09:00:00', '', 'tentative'],
        ['2027-01-12T13:00:00', '', undefined],
      ]);
    });
    expect(state.sync).toMatchObject({ error: undefined, failed: [] });
    session.signOut();
  });
});
