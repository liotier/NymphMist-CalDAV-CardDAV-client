// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M7 acceptance on the server matrix: the invitations of Outlook, Google and
// Apple are imported at the right times, and a calendar and an address book
// exported, then imported into an empty collection, are equivalent to the
// originals (R-DATA-40 to R-DATA-47, R-DATA-50, R-DATA-51). Servers rewrite
// what they are given: what is compared is what each object says, and when its
// events take place.

import { readdirSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  contentKey,
  countPlan,
  EventDirectory,
  findComponents,
  firstProperty,
  hrefKey,
  parseComponent,
  parseComponents,
  readImportFile,
  Session,
  type Component,
  type ImportChoices,
  type ImportPlan,
  type ImportReport,
} from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';

const servers = inject('stack').servers;
const FIXTURES = new URL('../fixtures/', import.meta.url);
const SCHEDULES: Readonly<Record<string, boolean>> = { radicale: false, baikal: true };
/** Valid, from RFC 5545 itself (FREQ=YEARLY;BYDAY=20MO), and answered by HTTP 500. */
const FAILING: Readonly<Record<string, readonly string[]>> = { radicale: [], baikal: ['rfc5545-26@nymphmist.test'] };
const NEW: ImportChoices = { policy: 'skip', notify: false };

/** Broken on purpose, or written with what servers refuse, as Radicale does: an unquoted double quote in a parameter, dates given as periods. */
const REFUSED: ReadonlySet<string> = new Set(['broken.ics', 'broken.vcf', 'parameter-edge-cases.ics', 'recurrence-edge-cases.ics']);
const inside = (folder: string, extension: string): Uint8Array[] =>
  readdirSync(new URL(folder, FIXTURES))
    .filter((name) => name.endsWith(extension) && !REFUSED.has(name))
    .map((name) => readFileSync(new URL(`${folder}${name}`, FIXTURES)));

const uidOf = (component: Component): string => firstProperty(component, 'UID')?.value.trim() ?? '';

describe.each(servers.map((server) => [server.name, server] as const))('import and export, on %s (M7)', (name, server) => {
  const found = server.accounts.find(({ user }) => user === 'dave');
  if (found === undefined) throw new Error('No account dave.');
  const dave = found;
  const run = Math.random().toString(36).slice(2, 10);
  const calendarUrl = (name: string): URL => new URL(`${dave.calendarHome}${name}-${run}/`, server.origin);
  const bookUrl = (name: string): URL => new URL(`${dave.addressbookHome}${name}-${run}/`, server.origin);
  const urls = { calendar: calendarUrl('io'), calendarCopy: calendarUrl('io-copy'), book: bookUrl('io-friends'), bookCopy: bookUrl('io-friends-copy') };
  const keys = { calendar: hrefKey(urls.calendar), calendarCopy: hrefKey(urls.calendarCopy), book: hrefKey(urls.book), bookCopy: hrefKey(urls.bookCopy) };
  const session = new Session({ base: new URL(server.contextPath, server.origin), fetch, xml: nodeXmlParser });

  beforeAll(async () => {
    await seedAccount(
      { origin: server.origin, calendarHome: dave.calendarHome, addressbookHome: dave.addressbookHome, credentials: dave },
      [
        { name: `io-${run}`, kind: 'calendar', displayName: 'Family, and friends', components: ['VEVENT', 'VTODO'], items: ['task-in-mixed-calendar.ics'] },
        { name: `io-copy-${run}`, kind: 'calendar', displayName: 'Copy', components: ['VEVENT', 'VTODO'], items: [] },
        { name: `io-friends-${run}`, kind: 'addressbook', displayName: 'Friends', items: [] },
        { name: `io-friends-copy-${run}`, kind: 'addressbook', displayName: 'Copy of friends', items: [] },
      ],
    );
    const state = await session.signIn({ username: dave.user, password: dave.password });
    if (state.status !== 'signed-in') throw new Error(`Not signed in: ${state.status}`);
    await session.setShown(Object.values(keys));
    await session.refresh();
  });

  afterAll(async () => {
    session.signOut();
    for (const url of Object.values(urls)) await dav(url.href, { method: 'DELETE', credentials: dave });
  });

  async function importInto(collection: string, bytes: Uint8Array, choices = NEW): Promise<{ readonly report: ImportReport; readonly plan: ImportPlan; readonly skipped: string[]; readonly failed: (string | undefined)[] }> {
    const file = readImportFile(bytes, session.importOptions());
    const plan = await session.planImport(file, collection);
    const report = await session.importItems(file, plan, choices);
    await session.refresh();
    return { report, plan, skipped: file.skipped.map(({ reason }) => reason), failed: report.failures.map(({ index }) => file.items[index]?.uid) };
  }
  const exported = async (collection: string): Promise<string> => (await session.exportCollection(collection)).text;
  const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

  it('imports the events of every client, invitations included', async () => {
    let created = 0;
    const refused: (string | undefined)[] = [];
    for (const bytes of [...inside('import/', '.ics'), ...inside('corpus/', '.ics'), ...inside('recurrence/', '.ics')]) {
      const { report, failed } = await importInto(keys.calendar, bytes);
      // One event that the server fails on does not keep the others out (R-DATA-45).
      expect(report).toMatchObject({ updated: 0, left: 0, ended: undefined });
      created += report.created;
      refused.push(...failed);
    }
    expect(refused).toEqual(FAILING[name]);
    expect(created).toBeGreaterThan(15);
    const text = await exported(keys.calendar);
    expect(text).not.toContain('METHOD');
    expect(text).toContain('X-WR-CALNAME:Family\\, and friends\r\n');
  });

  it('puts the invitations at the right times', () => {
    const listed = session.events?.occurrences({ from: Temporal.PlainDate.from('2027-01-01'), to: Temporal.PlainDate.from('2027-04-01'), timeZone: 'UTC' }) ?? [];
    const starts = (title: string): string[] => listed.filter(({ summary }) => summary === title).map(({ startsAt }) => new Date(startsAt).toISOString());
    // Wednesdays at 14:30 in Paris; the second one moved to Thursday at 10:00.
    expect(starts('Weekly review')).toEqual(['2027-01-06T13:30:00.000Z', '2027-01-14T09:00:00.000Z', '2027-01-20T13:30:00.000Z', '2027-01-27T13:30:00.000Z']);
    // 09:00 in New York, whose clocks have changed; and the night they change in Paris.
    expect(starts('Parity, one more time')).toEqual(['2027-03-15T13:00:00.000Z']);
    expect(starts('Night of the clock change')).toEqual(['2027-03-28T00:30:00.000Z']);
  });

  it('gives back an equivalent calendar when what it exports is imported into an empty one', async () => {
    const original = await exported(keys.calendar);
    const { report, skipped } = await importInto(keys.calendarCopy, bytesOf(original));
    expect(report).toMatchObject({ failures: [], left: 0 });
    // The task goes out with the calendar (R-DATA-52) and is not taken in (R-DATA-43).
    expect(original).toContain('BEGIN:VTODO');
    expect(skipped).toEqual(['task']);
    const copy = await exported(keys.calendarCopy);

    const events = (text: string): Map<string, string[]> => {
      const byUid = new Map<string, string[]>();
      for (const event of findComponents(parseComponent(text), 'VEVENT')) byUid.set(uidOf(event), [...(byUid.get(uidOf(event)) ?? []), contentKey(event)].sort());
      return byUid;
    };
    expect(events(copy)).toEqual(events(original));

    // Read as a whole, each file by its own definitions of the zones, the events take place at the same times.
    const listed = (text: string): string[] => {
      const directory = new EventDirectory();
      directory.replace('file', new Map([['file', { url: 'https://example.org/file', etag: '"1"', text }]]));
      return directory
        .occurrences({ from: Temporal.PlainDate.from('2026-01-01'), to: Temporal.PlainDate.from('2028-01-01'), timeZone: 'Europe/Paris' })
        .map(({ startsAt, endsAt, summary }) => `${String(startsAt)} ${String(endsAt)} ${summary}`);
    };
    expect(listed(copy).length).toBeGreaterThan(30);
    expect(listed(copy)).toEqual(listed(original));
  });

  it('finds nothing to do when the same file is imported again', async () => {
    const { report, plan } = await importInto(keys.calendarCopy, bytesOf(await exported(keys.calendar)), { policy: 'update', notify: false });
    expect(countPlan(plan)).toMatchObject({ added: 0, differing: 0 });
    expect(report).toMatchObject({ created: 0, updated: 0 });
  });

  it('gives back an equivalent address book, cards of vCard 2.1 included', async () => {
    let created = 0;
    for (const bytes of [...inside('import/', '.vcf'), ...inside('corpus/', '.vcf')]) {
      const { report } = await importInto(keys.book, bytes);
      expect(report).toMatchObject({ updated: 0, failures: [], left: 0, ended: undefined });
      created += report.created;
    }
    expect(created).toBeGreaterThan(10);
    const original = await exported(keys.book);
    const { report, skipped } = await importInto(keys.bookCopy, bytesOf(original));
    expect(report).toEqual({ created, updated: 0, failures: [], left: 0, ended: undefined });
    expect(skipped).toEqual([]);
    const cards = (text: string): Map<string, string> => new Map(parseComponents(text).map((card) => [uidOf(card), contentKey(card)]));
    expect(cards(original).size).toBe(created);
    expect(cards(await exported(keys.bookCopy))).toEqual(cards(original));
    expect(countPlan((await importInto(keys.bookCopy, bytesOf(original))).plan)).toMatchObject({ added: 0, differing: 0 });
  });

  it('recognises contacts without UID that were imported before', async () => {
    const [bytes = new Uint8Array()] = inside('import/', '.vcf');
    const { plan, report } = await importInto(keys.book, bytes);
    expect(countPlan(plan)).toMatchObject({ added: 0 });
    expect(report.created).toBe(0);
  });

  it('invites the people of an imported meeting only when the user wants it (R-DATA-47)', async () => {
    const { state } = session;
    const own = state.status === 'signed-in' ? state.principal.calendarUserAddresses.find((address) => address.toLowerCase().startsWith('mailto:')) : undefined;
    // Radicale neither schedules nor says what the user's addresses are.
    expect(own !== undefined).toBe(SCHEDULES[name]);
    if (own === undefined) return;
    const meeting = (uid: string): Uint8Array =>
      bytesOf(['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20261201T000000Z', 'DTSTART:20270501T100000Z', 'SUMMARY:Migrated', `ORGANIZER:${own}`, `ATTENDEE;PARTSTAT=ACCEPTED:${own}`, 'ATTENDEE:mailto:someone@example.com', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'));
    const outbox = server.outbox ?? '';
    const told = (): string[] => readdirSync(outbox).map((file) => readFileSync(`${outbox}/${file}`, 'utf8'));
    const about = (uid: string): number => told().filter((message) => message.includes(uid)).length;
    expect((await importInto(keys.calendar, meeting(`silent-${run}`))).report).toMatchObject({ created: 1, failures: [] });
    expect((await importInto(keys.calendar, meeting(`told-${run}`), { policy: 'skip', notify: true })).report).toMatchObject({ created: 1, failures: [] });
    expect(about(`told-${run}`)).toBe(1);
    expect(about(`silent-${run}`)).toBe(0);
    // Nor is either thought to differ from the file, whatever the import or the server noted beside the names.
    for (const uid of [`silent-${run}`, `told-${run}`]) expect(countPlan((await importInto(keys.calendar, meeting(uid))).plan)).toMatchObject({ added: 0, differing: 0 });
  });
});
