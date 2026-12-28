// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M6: writing events on the server matrix, through the reference proxy
// (R-DATA-25, R-DATA-31, R-PROTO-30 to R-PROTO-34, R-PROTO-38). What the
// servers hold after each write is expanded and compared with what the edit
// meant; the corpus is edited as it is stored, and no line that the edit does
// not touch changes on the way there (R-DATA-3). Everything happens in two
// calendars created for the run.

import { readdirSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  AUTO_SCHEDULE,
  createEvent,
  createObject,
  DavTransport,
  deleteFromServer,
  emptyDraft,
  EventDirectory,
  type EventDraft,
  type EventEdit,
  eventOperations,
  type EventSaveOutcome,
  type EventTarget,
  type EventWrite,
  fetchObject,
  hrefKey,
  moveEvent,
  openDraft,
  parseComponent,
  productId,
  saveEvent,
  serverFeatures,
  type StoredObject,
  type Written,
  ZoneNames,
} from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';

const CORPUS = new URL('../fixtures/corpus/', import.meta.url);
const WRITE: EventWrite = { now: new Date('2026-12-24T10:00:00Z'), product: productId('0.1.0'), names: new ZoneNames(), me: ['mailto:dave@example.org'] };
/** Baïkal runs SabreDAV's scheduling plugin; Radicale has none. */
const SCHEDULES: Readonly<Record<string, boolean>> = { radicale: false, baikal: true };
const servers = inject('stack').servers;
const paris = { type: 'zoned', tzid: 'Europe/Paris' } as const;
const at = (iso: string): Temporal.PlainDateTime => Temporal.PlainDateTime.from(iso);

function stored(written: Written | undefined): StoredObject {
  if (written?.status !== 'stored') throw new Error(`Not read back: ${written?.cause.message ?? 'not written'}`);
  return written.object;
}

function saved(outcome: EventSaveOutcome): { readonly object: StoredObject; readonly created: Written | undefined } {
  if (outcome.status !== 'saved') throw new Error(`Not saved: ${outcome.status}`);
  return { object: stored(outcome.written), created: outcome.created };
}

/** The occurrences of objects in the first quarter of 2027, in Paris. */
function occurrences(...objects: readonly StoredObject[]) {
  const directory = new EventDirectory();
  directory.replace('calendar', new Map(objects.map((object) => [hrefKey(object.url), object])));
  return directory.occurrences({ from: Temporal.PlainDate.from('2027-01-01'), to: Temporal.PlainDate.from('2027-04-01'), timeZone: 'Europe/Paris' });
}
const listed = (...objects: readonly StoredObject[]): string[] => occurrences(...objects).map(({ start, summary }) => `${start.toString({ smallestUnit: 'minute' })} ${summary}`);

function edit(base: StoredObject, target: EventTarget, change: Partial<EventDraft>): EventEdit {
  const draft = openDraft(parseComponent(base.text), target, WRITE);
  if (draft === undefined) throw new Error('Nothing to edit');
  return { base, target, operations: eventOperations(draft, { ...draft, ...change }), splitUid: crypto.randomUUID() };
}

describe.each(servers.map((server) => [server.name, server] as const))('writing events on %s (M6)', (name, server) => {
  const dave = server.accounts.find(({ user }) => user === 'dave');
  if (dave === undefined) throw new Error('No account dave.');
  const run = Math.random().toString(36).slice(2, 10);
  const names = { events: `events-${run}`, other: `events-other-${run}` };
  const calendar = new URL(`${dave.calendarHome}${names.events}/`, server.origin);
  const other = new URL(`${dave.calendarHome}${names.other}/`, server.origin);
  const transport = new DavTransport({ base: new URL(server.contextPath, server.origin), credentials: { username: dave.user, password: dave.password }, fetch, xml: nodeXmlParser });

  beforeAll(async () => {
    await seedAccount(
      { origin: server.origin, calendarHome: dave.calendarHome, addressbookHome: dave.addressbookHome, credentials: dave },
      [
        { name: names.events, kind: 'calendar', displayName: 'Events', components: ['VEVENT', 'VTODO', 'VJOURNAL'], items: [] },
        { name: names.other, kind: 'calendar', displayName: 'Other events', components: ['VEVENT'], items: [] },
      ],
    );
  });

  afterAll(async () => {
    for (const url of [calendar, other]) await dav(url.href, { method: 'DELETE', credentials: dave });
  });

  const weekly = async (): Promise<StoredObject> => {
    const draft: EventDraft = {
      ...emptyDraft({ allDay: false, start: at('2027-01-05T10:00'), end: at('2027-01-05T11:00'), startZone: paris, endZone: paris }),
      summary: 'Stand-up',
      location: 'Café; "1, rue X"',
      repeat: { type: 'pattern', pattern: { frequency: 'WEEKLY', interval: 1, weekdays: [1], weekStart: 0, on: 'date', end: { type: 'count', count: 6 } } },
      alarms: [{ origin: undefined, action: 'DISPLAY', trigger: { kind: 'relative', to: 'start', offset: { days: 0, seconds: -900 } } }],
    };
    return stored(await createEvent(transport, calendar, draft, WRITE));
  };
  const WEEKS = ['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26', '2027-02-02', '2027-02-09'].map((day) => `${day}T10:00 Stand-up`);
  const third = (object: StoredObject, scope: EventTarget['scope']): EventTarget => {
    const found = occurrences(object)[2];
    if (found === undefined) throw new Error('No third occurrence');
    return { uid: found.uid, original: found.original, scope };
  };

  it('creates an event that repeats, with its zone and its reminder (R-PROTO-30, R-DATA-27, R-DATA-31)', async () => {
    const object = await weekly();
    expect(listed(object)).toEqual(WEEKS);
    expect(object.text).toContain('BEGIN:VTIMEZONE');
    const draft = openDraft(parseComponent(object.text), { ...third(object, 'all') }, WRITE);
    expect(draft).toMatchObject({ location: 'Café; "1, rue X"', alarms: [{ action: 'DISPLAY' }], repeat: { type: 'pattern', pattern: { end: { count: 6 } } } });
  });

  it('changes one occurrence, then all of them, then one and those that follow (R-DATA-25)', async () => {
    const object = await weekly();
    const one = saved(await saveEvent(transport, edit(object, third(object, 'this'), { summary: 'Demo' }), WRITE)).object;
    expect(listed(one)).toEqual(WEEKS.with(2, '2027-01-19T10:00 Demo'));

    const later = { allDay: false, start: at('2027-01-06T14:00'), end: at('2027-01-06T15:30'), startZone: paris, endZone: paris };
    const all = saved(await saveEvent(transport, edit(one, third(one, 'all'), { time: later }), WRITE)).object;
    const moved = ['2027-01-06', '2027-01-13', '2027-01-20', '2027-01-27', '2027-02-03', '2027-02-10'].map((day, i) => `${day}T14:00 ${i === 2 ? 'Demo' : 'Stand-up'}`);
    expect(listed(all)).toEqual(moved);

    const { object: head, created } = saved(await saveEvent(transport, edit(all, third(all, 'following'), { summary: 'Review' }), WRITE));
    const tail = stored(created);
    expect(listed(head)).toEqual(moved.slice(0, 2));
    expect(listed(tail)).toEqual(moved.slice(2).map((line) => line.replace('Stand-up', 'Review')));
    // What the server lists is what the write read back.
    for (const half of [head, tail]) expect((await fetchObject(transport, half.url)).text).toBe(half.text);
  });

  it('deletes one occurrence, those that follow, and the event (R-DATA-25, R-PROTO-33)', async () => {
    const object = await weekly();
    const one = await deleteFromServer(transport, object, third(object, 'this'), WRITE);
    if (one.status !== 'saved') throw new Error(one.status);
    const thinned = stored(one.written);
    expect(listed(thinned)).toEqual(WEEKS.toSpliced(2, 1));
    const rest = await deleteFromServer(transport, thinned, third(thinned, 'following'), WRITE);
    if (rest.status !== 'saved') throw new Error(rest.status);
    const head = stored(rest.written);
    expect(listed(head)).toEqual(WEEKS.slice(0, 2));
    expect(await deleteFromServer(transport, head, { ...third(object, 'all') }, WRITE)).toEqual({ status: 'deleted' });
    expect((await dav(object.url, { method: 'GET', credentials: dave })).status).toBe(404);
  });

  it('merges what another client wrote meanwhile (R-UX-3), and moves to another calendar (R-PROTO-34)', async () => {
    const object = await weekly();
    const theirs = saved(await saveEvent(transport, edit(object, third(object, 'all'), { summary: 'Theirs' }), WRITE)).object;
    const outcome = await saveEvent(transport, edit(object, third(object, 'all'), { url: 'https://example.org/' }), WRITE);
    expect(outcome).toMatchObject({ status: 'saved', merged: true });
    const merged = saved(outcome).object;
    expect(listed(merged)).toEqual(listed(theirs));
    expect(merged.text).toContain('URL');
    const move = await moveEvent(transport, merged, other);
    expect(move).toMatchObject({ status: 'moved', copied: false });
    if (move.status === 'moved') expect(listed(stored(move.written))).toEqual(listed(merged));
  });

  it('says whether it schedules (R-PROTO-38)', async () => {
    expect((await serverFeatures(transport, calendar))?.has(AUTO_SCHEDULE)).toBe(SCHEDULES[name]);
  });

  describe('the corpus, stored and edited (R-DATA-3)', () => {
    /** Made to test the parser: Radicale refuses both with 400. The dialects of real products must all be stored, and edited. */
    const MAY_BE_REFUSED = ['parameter-edge-cases.ics', 'recurrence-edge-cases.ics'];
    const WITHOUT_EVENT = ['journal.ics', 'tasks-org-task.ics'];
    const files = readdirSync(CORPUS).filter((file) => file.endsWith('.ics')).sort();
    const MAINTAINED = /^(?:PRODID|DTSTAMP|LAST-MODIFIED)[:;]/u;

    it.each(files)('%s', async (file) => {
      const text = readFileSync(new URL(file, CORPUS), 'utf8').replaceAll(/\r?\n/gu, '\r\n');
      let object: StoredObject;
      try {
        object = stored(await createObject(transport, calendar, 'icalendar', text));
      } catch (error) {
        // Refused as it is: there is nothing to edit there.
        expect(error).toMatchObject({ name: 'DavError' });
        expect(MAY_BE_REFUSED).toContain(file);
        return;
      }
      const directory = new EventDirectory();
      directory.replace('calendar', new Map([[hrefKey(object.url), object]]));
      const entry = directory.get('calendar', hrefKey(object.url));
      const uid = entry?.series.find(({ master }) => master !== undefined)?.uid;
      if (entry === undefined || uid === undefined) {
        expect(WITHOUT_EVENT).toContain(file);
        return;
      }
      const change = edit(object, { uid, original: undefined, scope: 'all' }, { url: 'https://example.org/edited' });
      if (entry.foreign) {
        expect(await saveEvent(transport, change, WRITE)).toMatchObject({ status: 'foreign' });
        return;
      }
      const sent: string[] = [];
      const recording = new DavTransport({
        base: new URL(server.contextPath, server.origin),
        credentials: { username: dave.user, password: dave.password },
        fetch: (input, init) => {
          if (init?.method === 'PUT' && typeof init.body === 'string') sent.push(init.body);
          return fetch(input, init);
        },
        xml: nodeXmlParser,
      });
      const after = saved(await saveEvent(recording, change, WRITE)).object;
      // Whole content lines, with their folds: some servers keep these, and a maintained property may have some.
      const lines = (text: string): string[] => text.split(/\r?\n(?![ \t])/u);
      const remaining = lines(sent[0] ?? '');
      const lost = lines(object.text).filter((line) => {
        const index = remaining.indexOf(line);
        if (index !== -1) remaining.splice(index, 1);
        return index === -1 && !MAINTAINED.test(line) && !/^URL[:;]/u.test(line);
      });
      expect(lost).toEqual([]);
      expect(after.text).toContain('https://example.org/edited');
      await deleteFromServer(transport, after, { uid, original: undefined, scope: 'all' }, WRITE);
    });
  });
});
