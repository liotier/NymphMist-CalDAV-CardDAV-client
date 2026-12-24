// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// To whom a server that schedules writes, by the SCHEDULE-AGENT of those
// concerned (R-DATA-47, R-PROTO-38). RFC 6638 forbids it to write for CLIENT
// and for NONE alike, when an event is created, changed or deleted (sections
// 3.2.1 and 3.2.2). What it does decides how an import marks the events of
// which nobody is to be told, hence this record of the facts: the messages
// themselves, counted in the outbox of the server.

import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, inject, it } from 'vitest';
import { dav, elementTexts } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';

const servers = inject('stack').servers;
const AGENTS = ['SERVER', 'CLIENT', 'NONE'] as const;

/** Messages sent when the event is created, changed, deleted. */
type Counts = readonly [created: number, changed: number, deleted: number];
const TOLD: Counts = [1, 1, 1];
const SILENT: Counts = [0, 0, 0];

describe.each(servers.map((server) => [server.name, server] as const))('scheduling, on %s', (_, server) => {
  const found = server.accounts.find(({ user }) => user === 'dave');
  if (found === undefined) throw new Error('No account dave.');
  const dave = found;
  const run = Math.random().toString(36).slice(2, 10);
  // Only a server that schedules has one: Radicale writes to nobody.
  const { outbox = '' } = server;
  const calendar = new URL(`${dave.calendarHome}scheduling-${run}/`, server.origin);

  async function ownAddress(): Promise<string> {
    const body = '<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-user-address-set/></d:prop></d:propfind>';
    const response = await dav(new URL(dave.principal, server.origin).href, { method: 'PROPFIND', credentials: dave, headers: { Depth: '0', 'Content-Type': 'application/xml' }, body });
    const own = elementTexts(await response.text(), 'href').find((address) => address.startsWith('mailto:'));
    if (own === undefined) throw new Error('The user has no address.');
    return own;
  }

  const messages = (uid: string): number => readdirSync(outbox).filter((file) => readFileSync(`${outbox}/${file}`, 'utf8').includes(uid)).length;

  /** Creates, changes, then deletes an event; counts the messages at each step. */
  async function lives(uid: string, first: readonly string[], second: readonly string[]): Promise<Counts> {
    const url = new URL(`${uid}.ics`, calendar).href;
    const put = async (sequence: number, lines: readonly string[]): Promise<void> => {
      const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NymphMist//Test//EN', 'BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20261201T000000Z', `SEQUENCE:${String(sequence)}`, 'SUMMARY:Scheduled', ...lines, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
      const response = await dav(url, { method: 'PUT', credentials: dave, headers: { 'Content-Type': 'text/calendar; charset=utf-8' }, body });
      expect(response.status).toBeLessThan(300);
    };
    await put(0, first);
    const created = messages(uid);
    await put(1, second);
    const changed = messages(uid);
    expect((await dav(url, { method: 'DELETE', credentials: dave })).status).toBeLessThan(300);
    return [created, changed - created, messages(uid) - changed];
  }

  it.skipIf(outbox === '')('writes to people, or not, by their SCHEDULE-AGENT', async () => {
    await seedAccount({ origin: server.origin, calendarHome: dave.calendarHome, addressbookHome: dave.addressbookHome, credentials: dave }, [
      { name: `scheduling-${run}`, kind: 'calendar', displayName: 'Scheduling', components: ['VEVENT'], items: [] },
    ]);
    const own = await ownAddress();
    const organised: Record<string, Counts> = {};
    const invited: Record<string, Counts> = {};
    for (const agent of AGENTS) {
      const people = [`ORGANIZER:${own}`, `ATTENDEE;PARTSTAT=ACCEPTED:${own}`, `ATTENDEE;SCHEDULE-AGENT=${agent}:mailto:guest@example.org`];
      organised[agent] = await lives(`organised-${agent}-${run}`, ['DTSTART:20270501T100000Z', ...people], ['DTSTART:20270501T110000Z', ...people]);
      const answer = (state: string): string[] => ['DTSTART:20270502T100000Z', `ORGANIZER;SCHEDULE-AGENT=${agent}:mailto:host@example.org`, `ATTENDEE;PARTSTAT=${state}:${own}`];
      invited[agent] = await lives(`invited-${agent}-${run}`, answer('ACCEPTED'), answer('TENTATIVE'));
    }
    await dav(calendar.href, { method: 'DELETE', credentials: dave });
    // NONE is where Baïkal departs from the standard. Should this change, imports may go back to it.
    const observed = { SERVER: TOLD, CLIENT: SILENT, NONE: TOLD };
    expect({ organised, invited }).toEqual({ organised: observed, invited: observed });
  });
});
