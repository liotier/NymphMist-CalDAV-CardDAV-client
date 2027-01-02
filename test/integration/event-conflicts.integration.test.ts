// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M6 acceptance: the conflict scenarios of the test plan (9.3) for events, on
// the server matrix, through the reference proxy. Another client, which
// shares no code with NymphMist, writes between the reading and the saving:
// nothing of what it wrote goes unless the user chose so (R-UX-2 to R-UX-7).
// The other half of the acceptance is here too: tasks and journals that live
// in the same calendar keep their text and their entity tag to the byte,
// whatever is done to the events beside them (R-DATA-21 to R-DATA-23).

import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  deleteFromServer,
  DavTransport,
  eventOperations,
  EventDirectory,
  fetchObject,
  hrefKey,
  moveEvent,
  openDraft,
  parseComponent,
  productId,
  recreateEvent,
  saveEvent,
  ZoneNames,
  type EventDraft,
  type EventEdit,
  type EventSaveOutcome,
  type EventTarget,
  type EventWrite,
  type StoredObject,
  type Written,
} from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';

const WRITE: EventWrite = { now: new Date('2026-12-24T10:00:00Z'), product: productId('0.1.0'), names: new ZoneNames(), me: ['mailto:dave@example.org'] };
/** Radicale 3.9.3 looks at If-Match for PUT and DELETE, not for MOVE (3.8). */
const CHECKS_IF_MATCH_ON_MOVE: Readonly<Record<string, boolean>> = { radicale: false, baikal: true };
const servers = inject('stack').servers;

const crlf = (...lines: string[]): string => [...lines, ''].join('\r\n');
const event = (uid: string): string =>
  crlf(
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Another client//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    'DTSTAMP:20261201T000000Z',
    'DTSTART:20270104T100000Z',
    'DTEND:20270104T110000Z',
    'RRULE:FREQ=DAILY;COUNT=6',
    'SUMMARY:Stand-up',
    'LOCATION:Room 1',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Reminder',
    'TRIGGER:-PT15M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  );

function stored(written: Written | undefined): StoredObject {
  if (written?.status !== 'stored') throw new Error(`Not read back: ${written?.cause.message ?? 'not written'}`);
  return written.object;
}

function saved(outcome: EventSaveOutcome): StoredObject {
  if (outcome.status !== 'saved') throw new Error(`Not saved: ${outcome.status}`);
  return stored(outcome.written);
}

function edit(base: StoredObject, target: EventTarget, change: (draft: EventDraft) => Partial<EventDraft>): EventEdit {
  const draft = openDraft(parseComponent(base.text), target, WRITE);
  if (draft === undefined) throw new Error('Nothing to edit');
  return { base, target, operations: eventOperations(draft, { ...draft, ...change(draft) }), splitUid: crypto.randomUUID() };
}

/** What the user reads in the object: the start and title of each occurrence. */
function listed(...objects: readonly StoredObject[]): string[] {
  const directory = new EventDirectory();
  directory.replace('calendar', new Map(objects.map((object) => [hrefKey(object.url), object])));
  return directory
    .occurrences({ from: Temporal.PlainDate.from('2027-01-01'), to: Temporal.PlainDate.from('2027-02-01'), timeZone: 'UTC' })
    .map(({ start, summary }) => `${String(start.day)} ${summary}`);
}
const days = (title: string, ...numbers: number[]): string[] => numbers.map((day) => `${String(day)} ${title}`);

describe.each(servers.map((server) => [server.name, server] as const))('an event that another client changes meanwhile, on %s (M6, 9.3)', (name, server) => {
  const found = server.accounts.find(({ user }) => user === 'dave');
  if (found === undefined) throw new Error('No account dave.');
  const dave = found;
  const run = Math.random().toString(36).slice(2, 10);
  const names = { events: `conflicts-${run}`, other: `conflicts-other-${run}` };
  const calendar = new URL(`${dave.calendarHome}${names.events}/`, server.origin);
  const other = new URL(`${dave.calendarHome}${names.other}/`, server.origin);
  const transport = new DavTransport({ base: new URL(server.contextPath, server.origin), credentials: { username: dave.user, password: dave.password }, fetch, xml: nodeXmlParser });

  beforeAll(async () => {
    await seedAccount(
      { origin: server.origin, calendarHome: dave.calendarHome, addressbookHome: dave.addressbookHome, credentials: dave },
      [
        { name: names.events, kind: 'calendar', displayName: 'Conflicts', components: ['VEVENT', 'VTODO', 'VJOURNAL'], items: [] },
        { name: names.other, kind: 'calendar', displayName: 'Other', components: ['VEVENT'], items: [] },
      ],
    );
  });

  afterAll(async () => {
    for (const url of [calendar, other]) await dav(url.href, { method: 'DELETE', credentials: dave });
  });

  // The other client, by plain requests.
  async function put(url: string, text: string): Promise<void> {
    const response = await dav(url, { method: 'PUT', credentials: dave, headers: { 'Content-Type': 'text/calendar; charset=utf-8' }, body: text });
    if (!response.ok) throw new Error(`PUT: HTTP ${String(response.status)} ${await response.text()}`);
  }
  async function get(url: string): Promise<{ readonly text: string; readonly etag: string | null }> {
    const response = await dav(url, { method: 'GET', credentials: dave });
    if (!response.ok) throw new Error(`GET: HTTP ${String(response.status)}`);
    return { text: await response.text(), etag: response.headers.get('ETag') };
  }
  async function otherWrites(url: string, from: string, to: string): Promise<void> {
    const { text } = await get(url);
    if (!text.includes(from)) throw new Error(`The object holds no "${from}"`);
    await put(url, text.replace(from, to));
  }
  const gone = async (url: string): Promise<boolean> => (await dav(url, { method: 'GET', credentials: dave })).status === 404;

  async function created(): Promise<{ readonly base: StoredObject; readonly all: EventTarget; readonly third: (scope: EventTarget['scope']) => EventTarget }> {
    const uid = crypto.randomUUID();
    const url = new URL(`${uid}.ics`, calendar).href;
    await put(url, event(uid));
    const base = await fetchObject(transport, url);
    const original = Date.UTC(2027, 0, 6, 10) / 1000;
    return { base, all: { uid, original: undefined, scope: 'all' }, third: (scope) => ({ uid, original, scope }) };
  }

  it('merges changes of different fields, and the items that each side added (R-UX-3)', async () => {
    const { base, all } = await created();
    await otherWrites(base.url, 'LOCATION:Room 1', 'LOCATION:Room 2\r\nCATEGORIES:Theirs');
    const mine = edit(base, all, ({ alarms }) => ({ summary: 'Review', categories: ['Mine'], alarms: [...alarms, { origin: undefined, action: 'DISPLAY', trigger: { kind: 'relative', to: 'start', offset: { days: 0, seconds: -3600 } } }] }));
    const outcome = await saveEvent(transport, mine, WRITE);
    expect(outcome).toMatchObject({ status: 'saved', merged: true });
    const after = openDraft(parseComponent(saved(outcome).text), all, WRITE);
    expect(after).toMatchObject({ summary: 'Review', location: 'Room 2', categories: ['Theirs', 'Mine'] });
    expect(after?.alarms.map(({ trigger }) => (trigger.kind === 'relative' ? trigger.offset.seconds : undefined))).toEqual([-900, -3600]);
  });

  it('writes nothing where both made the same change', async () => {
    const { base, all } = await created();
    await otherWrites(base.url, 'SUMMARY:Stand-up', 'SUMMARY:Review');
    const before = await get(base.url);
    expect(await saveEvent(transport, edit(base, all, () => ({ summary: 'Review' })), WRITE)).toMatchObject({ status: 'saved' });
    expect(await get(base.url)).toEqual(before);
  });

  it('writes nothing on a conflict; asks again when the field changes once more; keeps the choice when another one does (R-UX-4, R-UX-6)', async () => {
    const { base, all } = await created();
    await otherWrites(base.url, 'SUMMARY:Stand-up', 'SUMMARY:Theirs');
    const mine = edit(base, all, () => ({ summary: 'Mine' }));
    const untouched = await get(base.url);
    const first = await saveEvent(transport, mine, WRITE);
    expect(first).toMatchObject({ status: 'conflict', conflicts: [{ field: 'summary', base: 'Stand-up', mine: 'Mine', theirs: 'Theirs' }] });
    expect(await get(base.url)).toEqual(untouched);
    if (first.status !== 'conflict') return;

    // The user chose against a title that has changed once more since.
    const chosen: EventEdit = { ...mine, choices: new Map([[0, 'mine']]) };
    await otherWrites(base.url, 'SUMMARY:Theirs', 'SUMMARY:Later still');
    const later = await get(base.url);
    const second = await saveEvent(transport, { ...chosen, theirs: first.theirs }, WRITE);
    expect(second).toMatchObject({ status: 'conflict', conflicts: [{ field: 'summary', mine: 'Mine', theirs: 'Later still' }] });
    expect(await get(base.url)).toEqual(later);
    if (second.status !== 'conflict') return;

    await otherWrites(base.url, 'LOCATION:Room 1', 'LOCATION:Room 2');
    expect(await saveEvent(transport, { ...chosen, theirs: second.theirs }, WRITE)).toMatchObject({ status: 'saved', merged: true });
    expect(openDraft(parseComponent((await get(base.url)).text), all, WRITE)).toMatchObject({ summary: 'Mine', location: 'Room 2' });
  });

  it('asks about an alarm that both changed, and keeps both when told to (R-UX-4)', async () => {
    const { base, all } = await created();
    await otherWrites(base.url, 'TRIGGER:-PT15M', 'TRIGGER:-PT30M');
    const mine = edit(base, all, ({ alarms }) => ({ alarms: alarms.map((alarm) => ({ ...alarm, trigger: { kind: 'relative', to: 'start', offset: { days: 0, seconds: -300 } } })) }));
    const outcome = await saveEvent(transport, mine, WRITE);
    expect(outcome).toMatchObject({ status: 'conflict', conflicts: [{ field: 'alarms', several: true }] });
    if (outcome.status !== 'conflict') return;
    const after = saved(await saveEvent(transport, { ...mine, theirs: outcome.theirs, choices: new Map([[0, 'both']]) }, WRITE));
    expect(after.text.match(/(?<=^TRIGGER[^:]*:)-PT\d+M/gmu)).toEqual(['-PT30M', '-PT5M']);
  });

  it('says that the event was deleted, and re-creates it only when asked (R-UX-5)', async () => {
    const { base, all } = await created();
    await dav(base.url, { method: 'DELETE', credentials: dave });
    const mine = edit(base, all, () => ({ summary: 'Mine' }));
    expect(await saveEvent(transport, mine, WRITE)).toEqual({ status: 'deleted' });
    expect(await gone(base.url)).toBe(true);
    expect(listed(saved(await recreateEvent(transport, mine, WRITE)))).toEqual(days('Mine', 4, 5, 6, 7, 8, 9));
  });

  it('says that the occurrence was deleted, and writes nothing (R-UX-5)', async () => {
    const { base, third } = await created();
    await otherWrites(base.url, 'SUMMARY:Stand-up', 'EXDATE:20270106T100000Z\r\nSUMMARY:Stand-up');
    const before = await get(base.url);
    expect(await saveEvent(transport, edit(base, third('this'), () => ({ summary: 'Mine' })), WRITE)).toMatchObject({ status: 'gone' });
    expect(await get(base.url)).toEqual(before);
  });

  it('splits the version that the other client left, not the one the user read (R-DATA-25, R-UX-3)', async () => {
    const { base, third } = await created();
    await otherWrites(base.url, 'LOCATION:Room 1', 'LOCATION:Room 2');
    const outcome = await saveEvent(transport, edit(base, third('following'), () => ({ summary: 'Review' })), WRITE);
    expect(outcome).toMatchObject({ status: 'saved', merged: true });
    if (outcome.status !== 'saved') return;
    const [head, tail] = [stored(outcome.written), stored(outcome.created)];
    expect(listed(head, tail)).toEqual([...days('Stand-up', 4, 5), ...days('Review', 6, 7, 8, 9)]);
    for (const half of [head, tail]) expect(half.text).toContain('LOCATION:Room 2');
  });

  it.each(['this', 'following', 'all'] as const)('deletes nothing of a version the user has not seen: %s (R-PROTO-33, R-UX-7)', async (scope) => {
    const { base, all, third } = await created();
    await otherWrites(base.url, 'LOCATION:Room 1', 'LOCATION:Room 2');
    const before = await get(base.url);
    const target = scope === 'all' ? all : third(scope);
    const outcome = await deleteFromServer(transport, base, target, WRITE);
    expect(outcome).toMatchObject({ status: 'changed' });
    expect(await get(base.url)).toEqual(before);
    // The user, shown that version, confirms again.
    if (outcome.status !== 'changed') return;
    const again = await deleteFromServer(transport, outcome.current, target, WRITE);
    if (scope === 'all') expect([again.status, await gone(base.url)]).toEqual(['deleted', true]);
    else expect(again.status === 'saved' ? listed(stored(again.written)) : again.status).toEqual(days('Stand-up', ...(scope === 'this' ? [4, 5, 7, 8, 9] : [4, 5])));
  });

  it('moves the version seen, or the newer one where the server ignores If-Match on MOVE, never losing it (R-PROTO-34)', async () => {
    const { base } = await created();
    await otherWrites(base.url, 'LOCATION:Room 1', 'LOCATION:Room 2');
    const before = await get(base.url);
    const outcome = await moveEvent(transport, base, other);
    if (CHECKS_IF_MATCH_ON_MOVE[name] === true) {
      expect(outcome).toMatchObject({ status: 'changed', current: { text: expect.stringContaining('LOCATION:Room 2') as string } });
      expect(await get(base.url)).toEqual(before);
    } else {
      expect(outcome.status === 'moved' ? stored(outcome.written).text : outcome.status).toContain('LOCATION:Room 2');
    }
  });

  it('leaves the tasks and journals of the calendar as they are, to the byte (R-DATA-21, R-DATA-22)', async () => {
    const [task, journal] = [crypto.randomUUID(), crypto.randomUUID()];
    const neighbours = [
      [task, crlf('BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Another client//EN', 'BEGIN:VTODO', `UID:${task}`, 'DTSTAMP:20261201T000000Z', 'DUE;VALUE=DATE:20270106', 'SUMMARY:Task', 'PERCENT-COMPLETE:40', 'X-APPLE-SORT-ORDER:612', 'END:VTODO', 'END:VCALENDAR')],
      [journal, crlf('BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Another client//EN', 'BEGIN:VJOURNAL', `UID:${journal}`, 'DTSTAMP:20261201T000000Z', 'DTSTART;VALUE=DATE:20270106', 'SUMMARY:Minutes', 'END:VJOURNAL', 'END:VCALENDAR')],
    ].map(([uid, text]) => ({ url: new URL(`${uid ?? ''}.ics`, calendar).href, text: text ?? '' }));
    for (const { url, text } of neighbours) await put(url, text);
    const read = (): Promise<unknown[]> => Promise.all(neighbours.map(({ url }) => get(url)));
    const before = await read();

    const { base, all, third } = await created();
    const one = saved(await saveEvent(transport, edit(base, third('this'), () => ({ summary: 'One' })), WRITE));
    const whole = saved(await saveEvent(transport, edit(one, all, () => ({ location: 'Elsewhere' })), WRITE));
    const split = await saveEvent(transport, edit(whole, third('following'), () => ({ summary: 'Later' })), WRITE);
    const move = await moveEvent(transport, saved(split), other);
    expect(move.status).toBe('moved');
    if (split.status === 'saved') await deleteFromServer(transport, stored(split.created), { ...all, uid: /^UID:(.*)$/mu.exec(stored(split.created).text)?.[1]?.trim() ?? '' }, WRITE);

    // Nor when asked to write one of them, as no interface does.
    for (const { url } of neighbours) {
      const object = await fetchObject(transport, url);
      await expect(deleteFromServer(transport, object, all, WRITE)).rejects.toMatchObject({ kind: 'forbidden' });
      expect(() => moveEvent(transport, object, other)).toThrow();
      expect(openDraft(parseComponent(object.text), { ...all, uid: /^UID:(.*)$/mu.exec(object.text)?.[1]?.trim() ?? '' }, WRITE)).toBeUndefined();
    }
    expect(await read()).toEqual(before);
  });

  it('writes no object that holds a task beside its event, where a server stores one (R-DATA-23)', async () => {
    const uid = crypto.randomUUID();
    const url = new URL(`${uid}.ics`, calendar).href;
    const text = event(uid).replace('END:VCALENDAR', crlf('BEGIN:VTODO', `UID:${uid}`, 'DTSTAMP:20261201T000000Z', 'SUMMARY:Task', 'END:VTODO', 'END:VCALENDAR').trimEnd());
    const response = await dav(url, { method: 'PUT', credentials: dave, headers: { 'Content-Type': 'text/calendar; charset=utf-8' }, body: text });
    if (!response.ok) {
      // The rule of RFC 4791 section 4.1, kept by the server itself.
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.status).toBeLessThan(500);
      return;
    }
    const before = await get(url);
    const object = await fetchObject(transport, url);
    const all: EventTarget = { uid, original: undefined, scope: 'all' };
    expect(await saveEvent(transport, edit(object, all, () => ({ summary: 'Mine' })), WRITE)).toMatchObject({ status: 'foreign' });
    await expect(deleteFromServer(transport, object, all, WRITE)).rejects.toMatchObject({ kind: 'forbidden' });
    expect(() => moveEvent(transport, object, other)).toThrow();
    expect(await get(url)).toEqual(before);
  });
});
