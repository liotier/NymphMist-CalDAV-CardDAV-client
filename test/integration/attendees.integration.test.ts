// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M10: people invited to an event through the session (R-DATA-29), against
// the server matrix. Who invites is the server's to say where it knows
// (`calendar-user-address-set`), the user's otherwise; whether anyone is told
// is seen in what a server that schedules sends (R-PROTO-38), and such a
// server is asked when people are busy (R-DATA-71).

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { afterEach, describe, expect, inject, it } from 'vitest';
import { askedAgain, emptyDraft, type EventDraft, eventOperations, hrefKey, OPTIONAL, readableAddress, REQUIRED, Session, UNANSWERED } from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';

const servers = inject('stack').servers;
const GUEST = { name: 'Lise Meitner', address: 'mailto:lise@example.org', role: REQUIRED, answer: UNANSWERED };
const OTHER = { name: '', address: 'mailto:otto@example.org', role: OPTIONAL, answer: UNANSWERED };

describe.each(servers.map((server) => [server.name, server] as const))('attendees on %s (M10, R-DATA-29)', (_, server) => {
  const found = server.accounts.find(({ user }) => user === 'dave');
  if (found === undefined) throw new Error('No account dave.');
  const dave = found;
  const name = `attendees-${Math.random().toString(36).slice(2, 10)}`;
  const calendar = new URL(`${dave.calendarHome}${name}/`, server.origin);
  const { outbox } = server;

  /** The methods of the messages about an event that the server sent to someone, the first first. */
  const messages = (uid: string, address: string): string[] =>
    outbox === undefined
      ? []
      : readdirSync(outbox)
          .map((file) => ({ path: `${outbox}/${file}`, sent: statSync(`${outbox}/${file}`, { bigint: true }).mtimeNs }))
          .sort((a, b) => Number(a.sent - b.sent))
          .map(({ path }) => readFileSync(path, 'utf8').replaceAll(/\r?\n[ \t]/gu, ''))
          .filter((message) => message.includes(uid) && message.includes(`To: `) && new RegExp(`^To:.*${address}`, 'mu').test(message))
          .flatMap((message) => /^METHOD:(\w+)/mu.exec(message)?.[1] ?? []);

  afterEach(async () => {
    await dav(calendar.href, { method: 'DELETE', credentials: dave });
  });

  it('are invited, asked again when the event moves, and left out, by whom the server or the user says', async () => {
    await seedAccount({ origin: server.origin, calendarHome: dave.calendarHome, addressbookHome: dave.addressbookHome, credentials: dave }, [
      { name, kind: 'calendar', displayName: 'Attendees', components: ['VEVENT'], items: [] },
    ]);
    const session = new Session({ base: new URL(server.contextPath, server.origin), xml: nodeXmlParser, fetch });
    await session.signIn({ username: dave.user, password: dave.password });
    await session.refresh();
    const collection = hrefKey(calendar);

    // Radicale names the principal by its path alone, which receives no mail.
    const schedules = outbox !== undefined;
    expect(await session.schedules()).toBe(schedules);
    expect(session.organizer()?.source).toBe(schedules ? 'server' : undefined);
    if (!schedules) {
      await session.setApplicationPreferences({ address: 'Dave <dave@example.org>' });
      expect(session.organizer()).toMatchObject({ source: 'user', name: 'Dave', address: 'mailto:dave@example.org' });
    }

    const start = Temporal.PlainDateTime.from('2027-05-04T10:00');
    const time = { allDay: false, start, end: start.add({ hours: 1 }), startZone: { type: 'zoned', tzid: 'Europe/Paris' }, endZone: { type: 'zoned', tzid: 'Europe/Paris' } } as const;
    const uid = `invitation-${name}`;
    const { id } = await session.createEvent(collection, { ...emptyDraft(time), summary: 'Fission', people: [GUEST, OTHER] }, undefined, uid);
    const read = async () => {
      await session.refresh();
      const [occurrence] = session.events?.occurrences({ from: start.toPlainDate().subtract({ days: 1 }), to: start.toPlainDate().add({ days: 3 }), timeZone: 'Europe/Paris' }).filter(({ resource }) => resource === id) ?? [];
      if (occurrence === undefined) throw new Error('The event is not there.');
      return { occurrence, record: await session.event(occurrence) };
    };
    const answers = async () => Object.fromEntries((await read()).record?.details.attendees.map(({ address, participation }) => [address, participation]) ?? []);
    const { record } = await read();
    expect(record?.details.organizer?.address).toBe(readableAddress(session.organizer()?.address ?? ''));
    expect(await answers()).toMatchObject({ 'lise@example.org': 'NEEDS-ACTION', 'otto@example.org': 'NEEDS-ACTION' });

    /** Saves a change of the event as the form does. */
    const save = async (edit: (draft: EventDraft) => EventDraft): Promise<void> => {
      const started = await session.startEventChange((await read()).occurrence);
      if (started.status !== 'ready') throw new Error(started.reason);
      const { change } = started;
      expect(change).toMatchObject({ role: 'organizer', notified: { as: 'organizer' } });
      const draft = session.openEvent(change, 'all');
      if (draft === undefined) throw new Error('Nothing to edit.');
      const operations = eventOperations(draft, askedAgain(draft, draft, edit(draft)));
      const outcome = await session.saveEvent(collection, { base: change.object, target: { uid: change.uid, original: change.original, scope: 'all' }, operations, splitUid: 'unused' });
      expect(outcome.status).toBe('saved');
    };
    // The organiser notes the answer that reached them otherwise; a server that schedules may keep its own.
    await save((draft) => ({ ...draft, people: draft.people.map((person) => (person.address === GUEST.address ? { ...person, answer: 'ACCEPTED' } : person)) }));
    if (!schedules) expect(await answers()).toMatchObject({ 'lise@example.org': 'ACCEPTED' });
    await save((draft) => ({ ...draft, time: { ...draft.time, start: draft.time.start.add({ days: 1 }), end: draft.time.end.add({ days: 1 }) } }));
    expect(await answers()).toMatchObject({ 'lise@example.org': 'NEEDS-ACTION', 'otto@example.org': 'NEEDS-ACTION' });
    // Of the two, the server knows the time of its own user alone; the event is what fills it.
    const own = session.organizer()?.address ?? '';
    const instant = (text: string): Date => new Date(text);
    const busy = await session.busyPeople([own, GUEST.address], { from: instant('2027-05-05T00:00:00Z'), to: instant('2027-05-06T00:00:00Z') });
    const period = { start: instant('2027-05-05T08:00:00Z').getTime() / 1000, end: instant('2027-05-05T09:00:00Z').getTime() / 1000, tentative: false };
    expect(busy).toEqual(schedules ? [{ address: own, periods: [period] }] : undefined);
    await save((draft) => ({ ...draft, people: draft.people.filter(({ address }) => address !== OTHER.address) }));
    expect(Object.keys(await answers())).not.toContain('otto@example.org');
    if (schedules) {
      const [guest, other] = [messages(uid, 'lise@example.org'), messages(uid, 'otto@example.org')];
      expect(guest[0]).toBe('REQUEST');
      expect(guest).not.toContain('CANCEL');
      expect([other[0], other.at(-1)]).toEqual(['REQUEST', 'CANCEL']);
    }

    // The invitation as a file is that of the event as it is (R-DATA-29).
    const file = await session.exportInvitation(collection, id);
    expect(file?.text).toContain('\r\nMETHOD:REQUEST\r\n');
    expect(file?.text).not.toContain('SCHEDULE-STATUS');
    session.signOut();
  });
});
