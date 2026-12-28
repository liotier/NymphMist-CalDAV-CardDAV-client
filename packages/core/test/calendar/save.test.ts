// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Saving events (3.5, 5.5): the write under the base's entity tag, merges and
// conflicts (R-UX-2 to R-UX-6), the two writes of a split and every way they
// can fail (R-DATA-25), objects with tasks never written (R-DATA-22,
// R-DATA-23), creation, deletion (R-UX-7), moves (R-PROTO-34), and whom a
// scheduling server tells (R-PROTO-38).

import { describe, expect, it } from 'vitest';
import {
  AUTO_SCHEDULE,
  createEvent,
  DavError,
  DavTransport,
  deleteFromServer,
  type EventDraft,
  type EventEdit,
  eventOperations,
  type EventTarget,
  type EventWrite,
  moveEvent,
  notifiedOf,
  openDraft,
  parseComponent,
  recreateEvent,
  SAVE_ATTEMPTS,
  saveEvent,
  serverFeatures,
  type StoredObject,
  SUBSCRIBED,
  ZoneNames,
} from '../../src/index.js';
import { occurrencesOf, readEvents } from '../../src/calendar/series.js';
import { readTime } from '../../src/calendar/values.js';
import { UTC } from '../../src/calendar/zones.js';
import { fakeFetch, type RecordedRequest } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { objectServer } from '../support/object-server.js';

const BASE = 'https://dav.example.org/dav/';
const CALENDAR = '/dav/alice/calendar/';
const PATH = `${CALENDAR}event.ics`;
const TAIL = `${CALENDAR}second-half.ics`;
const write: EventWrite = { now: new Date('2027-01-02T03:04:05Z'), product: '-//Test//EN', names: new ZoneNames(), me: ['mailto:me@example.org'] };

const calendar = (...events: string[][]): string => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events.flatMap((lines) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
const DAILY = calendar(['UID:one', 'DTSTAMP:20260101T000000Z', 'DTSTART:20270105T100000Z', 'DTEND:20270105T110000Z', 'RRULE:FREQ=DAILY;COUNT=6', 'SUMMARY:Stand-up', 'LOCATION:Room 1']);
const TODO = ['BEGIN:VTODO', 'UID:task', 'END:VTODO', 'END:VCALENDAR'].join('\r\n');
const wall = (text: string): number => readTime(text, undefined)?.wall ?? Number.NaN;
const all: EventTarget = { uid: 'one', original: undefined, scope: 'all' };
const following: EventTarget = { uid: 'one', original: wall('20270108T100000'), scope: 'following' };

function setup(text = DAILY) {
  const server = objectServer();
  const fake = fakeFetch((request) => server.handle(request) ?? new Response(null, { status: 405 }));
  const transport = new DavTransport({ base: BASE, fetch: fake.fetch, xml: nodeXmlParser, diagnoseCors: false });
  const etag = server.put(PATH, text);
  const base: StoredObject = { url: `https://dav.example.org${PATH}`, etag, text };
  const requests = () => fake.requests.map(({ method, url }) => `${method} ${new URL(url).pathname.slice(CALENDAR.length)}`);
  /** All the starts and titles that the server holds, whichever object gives them. */
  const starts = () =>
    [...server.objects.values()]
      .flatMap((object) => readEvents(parseComponent(object.text), write.names))
      .flatMap((series) => occurrencesOf(series, { from: wall('20270101'), to: wall('20270201'), display: UTC }).occurrences)
      .sort((a, b) => a.start - b.start)
      .map(({ start, version }) => `${String(new Date(start * 1000).getUTCDate())} ${version.summary.summary}`);
  return { server, fake, transport, base, requests, starts };
}

function edit(base: StoredObject, target: EventTarget, change: Partial<EventDraft>): EventEdit {
  const draft = openDraft(parseComponent(base.text), target, write);
  if (draft === undefined) throw new Error('Nothing to edit');
  return { base, target, operations: eventOperations(draft, { ...draft, ...change }), splitUid: 'second-half' };
}

const isPut = (request: RecordedRequest, path: string): boolean => request.method === 'PUT' && new URL(request.url).pathname === path;
const WHOLE = ['5 Stand-up', '6 Stand-up', '7 Stand-up', '8 Stand-up', '9 Stand-up', '10 Stand-up'];
const SPLIT = ['5 Stand-up', '6 Stand-up', '7 Stand-up', '8 Review', '9 Review', '10 Review'];
const DOUBLED = ['5 Stand-up', '6 Stand-up', '7 Stand-up', '8 Stand-up', '8 Review', '9 Stand-up', '9 Review', '10 Stand-up', '10 Review'];

describe('saveEvent', () => {
  it("writes under the base's entity tag and reads back (R-PROTO-31, R-PROTO-32, R-PROTO-36)", async () => {
    const { transport, base, fake, requests } = setup();
    const outcome = await saveEvent(transport, edit(base, all, { summary: 'Review' }), write);
    expect(outcome).toMatchObject({ status: 'saved', merged: false, created: undefined, written: { status: 'stored' } });
    expect(requests()).toEqual(['PUT event.ics', 'GET event.ics']);
    expect(fake.requests[0]?.headers.get('If-Match')).toBe(base.etag);
    expect(fake.requests[0]?.headers.get('Content-Type')).toBe('text/calendar; charset=utf-8');
  });

  it('merges a change made elsewhere, and says so (R-UX-3)', async () => {
    const { transport, base, server } = setup();
    server.put(PATH, DAILY.replace('Room 1', 'Room 2'));
    expect(await saveEvent(transport, edit(base, all, { summary: 'Review' }), write)).toMatchObject({ status: 'saved', merged: true });
    expect(server.objects.get(PATH)?.text).toContain('SUMMARY:Review\r\nLOCATION:Room 2');
  });

  it('writes nothing on a conflict, and saves once it is settled (R-UX-4, R-UX-6)', async () => {
    const { transport, base, server } = setup();
    server.put(PATH, DAILY.replace('Stand-up', 'Theirs'));
    const mine = edit(base, all, { summary: 'Mine' });
    const outcome = await saveEvent(transport, mine, write);
    expect(outcome).toMatchObject({ status: 'conflict', conflicts: [{ field: 'summary', base: 'Stand-up', mine: 'Mine', theirs: 'Theirs' }] });
    expect(server.objects.get(PATH)?.text).toContain('Theirs');
    if (outcome.status !== 'conflict') return;
    expect(await saveEvent(transport, { ...mine, theirs: outcome.theirs, choices: new Map([[0, 'mine']]) }, write)).toMatchObject({ status: 'saved' });
    expect(server.objects.get(PATH)?.text).toContain('SUMMARY:Mine');
  });

  it('asks again when the field in question changed once more while the user chose (R-UX-4, R-UX-6)', async () => {
    const { transport, base, server, requests } = setup();
    server.put(PATH, DAILY.replace('Stand-up', 'Theirs'));
    const mine = edit(base, all, { summary: 'Mine' });
    const first = await saveEvent(transport, mine, write);
    if (first.status !== 'conflict') throw new Error(first.status);
    const chosen: EventEdit = { ...mine, theirs: first.theirs, choices: new Map([[0, 'mine']]) };
    const later = DAILY.replace('Stand-up', 'Later still');
    server.put(PATH, later);
    const second = await saveEvent(transport, chosen, write);
    expect(second).toMatchObject({ status: 'conflict', conflicts: [{ field: 'summary', mine: 'Mine', theirs: 'Later still' }] });
    expect(server.objects.get(PATH)?.text).toBe(later);
    if (second.status !== 'conflict') return;
    // Another field changed: the choice holds, and that change is kept.
    server.put(PATH, later.replace('Room 1', 'Room 2'));
    expect(await saveEvent(transport, { ...chosen, theirs: second.theirs }, write)).toMatchObject({ status: 'saved', merged: true });
    expect(server.objects.get(PATH)?.text).toContain('SUMMARY:Mine\r\nLOCATION:Room 2');
    expect(requests().filter((request) => request.startsWith('PUT'))).toHaveLength(4);
  });

  it('gives up a field for good where the user chose theirs, whatever becomes of it (R-UX-4)', async () => {
    const { transport, base, server } = setup();
    server.put(PATH, DAILY.replace('Stand-up', 'Theirs').replace('Room 1', 'Room 2'));
    const mine = edit(base, all, { summary: 'Mine', location: 'Room 3' });
    const first = await saveEvent(transport, mine, write);
    expect(first).toMatchObject({ status: 'conflict', conflicts: [{ field: 'summary' }, { field: 'location' }] });
    if (first.status !== 'conflict') return;
    const chosen: EventEdit = { ...mine, theirs: first.theirs, choices: new Map([[0, 'theirs'], [1, 'mine']]) };
    // The title goes back to what it was, which "Mine" would then replace without anyone seeing.
    server.put(PATH, DAILY.replace('Room 1', 'Room 2'));
    expect(await saveEvent(transport, chosen, write)).toMatchObject({ status: 'saved' });
    expect(server.objects.get(PATH)?.text).toContain('SUMMARY:Stand-up\r\nLOCATION:Room 3');
  });

  it('keeps a choice about an alarm that only changed its place, not its time (R-UX-4)', async () => {
    const alarm = (trigger: string): string => ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${trigger}`, 'DESCRIPTION:D', 'END:VALARM', ''].join('\r\n');
    const holding = (...triggers: string[]): string => DAILY.replace('END:VEVENT', `${triggers.map(alarm).join('')}END:VEVENT`);
    const { transport, base, server } = setup(holding('-PT15M'));
    server.put(PATH, holding('-PT30M'));
    const [held] = openDraft(parseComponent(base.text), all, write)?.alarms ?? [];
    if (held === undefined) throw new Error('No alarm');
    const mine = edit(base, all, { alarms: [{ ...held, trigger: { kind: 'relative', to: 'start', offset: { days: 0, seconds: -300 } } }] });
    const first = await saveEvent(transport, mine, write);
    if (first.status !== 'conflict') throw new Error(first.status);
    const chosen: EventEdit = { ...mine, theirs: first.theirs, choices: new Map([[0, 'mine']]) };
    server.put(PATH, holding('-PT30M', '-P1D'));
    expect(await saveEvent(transport, chosen, write)).toMatchObject({ status: 'saved' });
    expect(server.objects.get(PATH)?.text.match(/TRIGGER.*/gu)).toEqual(['TRIGGER:-PT5M', 'TRIGGER:-P1D']);
    server.put(PATH, holding('-PT45M'));
    expect(await saveEvent(transport, chosen, write)).toMatchObject({ status: 'conflict', conflicts: [{ field: 'alarms', theirs: { trigger: { offset: { seconds: -2700 } } } }] });
  });

  it('says that the event was deleted, and re-creates it when asked (R-UX-5)', async () => {
    const { transport, base, server, starts } = setup();
    server.remove(PATH);
    const mine = edit(base, all, { summary: 'Mine' });
    expect(await saveEvent(transport, mine, write)).toEqual({ status: 'deleted' });
    expect(server.objects.size).toBe(0);
    expect(await recreateEvent(transport, mine, write)).toMatchObject({ status: 'saved', merged: false });
    expect(starts()).toHaveLength(6);
  });

  it('says that the occurrence was deleted (R-UX-5)', async () => {
    const { transport, base, server } = setup();
    server.put(PATH, DAILY.replace('SUMMARY', 'EXDATE:20270107T100000Z\r\nSUMMARY'));
    const mine = edit(base, { uid: 'one', original: wall('20270107T100000'), scope: 'this' }, { summary: 'Mine' });
    expect(await saveEvent(transport, mine, write)).toMatchObject({ status: 'gone' });
  });

  it('asks before occurrences changed on their own go (R-DATA-25)', async () => {
    const changed = DAILY.replace('END:VCALENDAR', ['BEGIN:VEVENT', 'UID:one', 'RECURRENCE-ID:20270107T100000Z', 'DTSTART:20270107T120000Z', 'SUMMARY:Late', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'));
    const { transport, base, server, requests } = setup(changed);
    const mine = edit(base, all, { repeat: { type: 'none' } });
    expect(await saveEvent(transport, mine, write)).toMatchObject({ status: 'drops', count: 1 });
    expect(requests()).toEqual([]);
    expect(await saveEvent(transport, { ...mine, mayDrop: 1 }, write)).toMatchObject({ status: 'saved' });
    expect(server.objects.get(PATH)?.text).not.toContain('Late');
  });

  it('never writes an object that holds a task, from the start or since (R-DATA-22, R-DATA-23)', async () => {
    const mixed = DAILY.replace('END:VCALENDAR', TODO);
    const first = setup(mixed);
    expect(await saveEvent(first.transport, edit(first.base, all, { summary: 'Mine' }), write)).toMatchObject({ status: 'foreign' });
    await expect(deleteFromServer(first.transport, first.base, all, write)).rejects.toMatchObject({ kind: 'forbidden' });
    expect(() => moveEvent(first.transport, first.base, '/dav/alice/other/')).toThrow(DavError);
    expect(first.requests()).toEqual([]);
    const second = setup();
    second.server.put(PATH, mixed);
    expect(await saveEvent(second.transport, edit(second.base, all, { summary: 'Mine' }), write)).toMatchObject({ status: 'foreign' });
    expect(second.server.objects.get(PATH)?.text).toBe(mixed);
  });

  it('gives up on a version that keeps changing', async () => {
    const { transport, base, server, requests } = setup();
    server.before = (request) => {
      if (request.method === 'PUT') server.put(PATH, DAILY.replace('Room 1', `Room ${String(server.objects.get(PATH)?.etag.length)}${String(Math.random())}`));
      return undefined;
    };
    await expect(saveEvent(transport, edit(base, all, { summary: 'Mine' }), write)).rejects.toMatchObject({ kind: 'precondition-failed' });
    expect(requests().filter((request) => request.startsWith('PUT'))).toHaveLength(SAVE_ATTEMPTS);
  });
});

describe('an occurrence and those that follow, in two objects (R-DATA-25)', () => {
  const review = (base: StoredObject) => edit(base, following, { summary: 'Review' });

  it('are written before the series is shortened', async () => {
    const { transport, base, requests, starts } = setup();
    expect(await saveEvent(transport, review(base), write)).toMatchObject({ status: 'saved', written: { status: 'stored' }, created: { status: 'stored', object: { url: `https://dav.example.org${TAIL}` } } });
    expect(requests()).toEqual(['REPORT ', 'PUT second-half.ics', 'GET second-half.ics', 'PUT event.ics', 'GET event.ics']);
    expect(starts()).toEqual(SPLIT);
  });

  it('are not said to be merged with a change that nobody made, for a base read by REPORT (R-UX-3)', async () => {
    const { transport, base } = setup();
    // XML 1.0, section 2.11: a parser gives line feeds alone.
    const reported = { ...base, text: base.text.replaceAll('\r\n', '\n') };
    expect(await saveEvent(transport, review(reported), write)).toMatchObject({ status: 'saved', merged: false });
  });

  it('are said to be merged with a change made meanwhile', async () => {
    const { transport, base, server } = setup();
    server.put(PATH, base.text.replace('SUMMARY:', 'LOCATION:Elsewhere\r\nSUMMARY:'));
    expect(await saveEvent(transport, review(base), write)).toMatchObject({ status: 'saved', merged: true });
  });

  it('leave everything as it was when the second half is refused', async () => {
    const { transport, base, server, starts } = setup();
    server.before = (request) => (isPut(request, TAIL) ? new Response(null, { status: 403 }) : undefined);
    await expect(saveEvent(transport, review(base), write)).rejects.toMatchObject({ kind: 'forbidden' });
    expect(starts()).toEqual(WHOLE);
  });

  it.each([403, 500])('take the second half back when the server answers %d to the first', async (status) => {
    const { transport, base, server, starts } = setup();
    server.before = (request) => (isPut(request, PATH) ? new Response(null, { status }) : undefined);
    await expect(saveEvent(transport, review(base), write)).rejects.toMatchObject({ status });
    expect(starts()).toEqual(WHOLE);
  });

  it('are complete when the first half was written although the server failed after it', async () => {
    const { transport, base, server, starts } = setup();
    server.before = (request) => {
      if (!isPut(request, PATH)) return undefined;
      server.put(PATH, request.body ?? '');
      return new Response(null, { status: 502 });
    };
    expect(await saveEvent(transport, review(base), write)).toMatchObject({ status: 'saved' });
    expect(starts()).toEqual(SPLIT);
  });

  it('are complete when only the answer was lost', async () => {
    const { transport, base, server, starts } = setup();
    server.before = (request) => {
      if (!isPut(request, PATH)) return undefined;
      server.put(PATH, request.body ?? '');
      throw new TypeError('Failed to fetch');
    };
    expect(await saveEvent(transport, review(base), write)).toMatchObject({ status: 'saved' });
    expect(starts()).toEqual(SPLIT);
  });

  it('stay when no answer came, since the write may still happen; saving again completes them', async () => {
    const { transport, base, server, starts } = setup();
    server.before = (request) => {
      if (isPut(request, PATH)) throw new TypeError('Failed to fetch');
      return undefined;
    };
    expect(await saveEvent(transport, review(base), write)).toMatchObject({ status: 'partial', created: { status: 'stored' }, cause: { kind: 'network' } });
    // Twice, and not lost.
    expect(starts()).toEqual(DOUBLED);
    server.before = undefined;
    expect(await saveEvent(transport, review(base), write)).toMatchObject({ status: 'saved' });
    expect(starts()).toEqual(SPLIT);
    expect(server.objects.size).toBe(2);
  });

  it('are made again from a version written meanwhile', async () => {
    const { transport, base, server, starts } = setup();
    let once = true;
    server.before = (request) => {
      if (once && isPut(request, PATH)) {
        once = false;
        server.put(PATH, DAILY.replace('Room 1', 'Room 2'));
      }
      return undefined;
    };
    expect(await saveEvent(transport, review(base), write)).toMatchObject({ status: 'saved', merged: true });
    expect(starts()).toEqual(SPLIT);
    expect(server.objects.get(TAIL)?.text).toContain('Room 2');
  });

  it.each([
    ['changed so that the user must choose', DAILY.replace('Stand-up', 'Theirs'), 'conflict'],
    ['shortened', DAILY.replace('COUNT=6', 'COUNT=2'), 'gone'],
    ['deleted', undefined, 'deleted'],
  ])('leave no half behind when the series was %s meanwhile', async (_, text, status) => {
    const { transport, base, server } = setup();
    let once = true;
    server.before = (request) => {
      if (once && isPut(request, PATH)) {
        once = false;
        if (text === undefined) server.remove(PATH);
        else server.put(PATH, text);
      }
      return undefined;
    };
    expect(await saveEvent(transport, review(base), write)).toMatchObject({ status });
    expect(server.objects.has(TAIL)).toBe(false);
    expect(server.objects.get(PATH)?.text).toBe(text);
  });

  it('follow no choice made on a value that has changed since (R-UX-4)', async () => {
    const { transport, base, server } = setup();
    server.put(PATH, DAILY.replace('Stand-up', 'Theirs'));
    const first = await saveEvent(transport, review(base), write);
    if (first.status !== 'conflict') throw new Error(first.status);
    const later = DAILY.replace('Stand-up', 'Later still');
    server.put(PATH, later);
    expect(await saveEvent(transport, { ...review(base), theirs: first.theirs, choices: new Map([[0, 'mine']]) }, write)).toMatchObject({ status: 'conflict', conflicts: [{ theirs: 'Later still' }] });
    expect(server.objects.get(PATH)?.text).toBe(later);
    expect(server.objects.has(TAIL)).toBe(false);
  });

  it('tell when the half could not be taken back', async () => {
    const { transport, base, server, starts } = setup();
    server.before = (request) => (isPut(request, PATH) || request.method === 'DELETE' ? new Response(null, { status: 403 }) : undefined);
    expect(await saveEvent(transport, review(base), write)).toMatchObject({ status: 'partial', cause: { kind: 'forbidden' } });
    expect(starts()).toEqual(DOUBLED);
  });

  it('are re-created with the first half after a deletion (R-UX-5)', async () => {
    const { transport, base, server, starts } = setup();
    server.remove(PATH);
    expect(await saveEvent(transport, review(base), write)).toEqual({ status: 'deleted' });
    expect(server.objects.size).toBe(0);
    expect(await recreateEvent(transport, review(base), write)).toMatchObject({ status: 'saved' });
    expect(starts()).toEqual(SPLIT);
  });
});

describe('creating, deleting and moving', () => {
  it('creates under a name of its own (R-PROTO-30), as a copy or not', async () => {
    const { transport, base, server, starts } = setup();
    const draft = openDraft(parseComponent(DAILY), { ...following, scope: 'this' }, write);
    if (draft === undefined) throw new Error('No draft');
    const written = await createEvent(transport, `https://dav.example.org${CALENDAR}`, { ...draft, summary: 'Copy' }, write, { id: 'copy', copyOf: { object: base, target: { ...following, scope: 'this' } } });
    expect(written).toMatchObject({ status: 'stored', object: { url: `https://dav.example.org${CALENDAR}copy.ics` } });
    expect(server.objects.get(`${CALENDAR}copy.ics`)?.text).toContain('UID:copy');
    expect(starts()).toContain('8 Copy');
  });

  it('deletes one occurrence, those that follow, or the object (R-DATA-25, R-PROTO-33)', async () => {
    const { transport, base, starts, requests } = setup();
    const one = await deleteFromServer(transport, base, { ...following, scope: 'this' }, write);
    expect(starts()).toEqual(WHOLE.filter((start) => !start.startsWith('8 ')));
    if (one.status !== 'saved' || one.written.status !== 'stored') throw new Error(one.status);
    const rest = await deleteFromServer(transport, one.written.object, { ...following, original: wall('20270107T100000') }, write);
    expect(starts()).toEqual(['5 Stand-up', '6 Stand-up']);
    if (rest.status !== 'saved' || rest.written.status !== 'stored') throw new Error(rest.status);
    expect(await deleteFromServer(transport, rest.written.object, all, write)).toEqual({ status: 'deleted' });
    expect(starts()).toEqual([]);
    expect(requests().at(-1)).toBe('DELETE event.ics');
  });

  it('deletes nothing from a version the user has not seen (R-UX-7)', async () => {
    const { transport, base, server, starts } = setup();
    const theirs = DAILY.replace('Stand-up', 'Theirs');
    server.put(PATH, theirs);
    for (const target of [all, following, { ...following, scope: 'this' } as const]) {
      expect(await deleteFromServer(transport, base, target, write)).toMatchObject({ status: 'changed', current: { text: expect.stringContaining('SUMMARY:Theirs') as string } });
    }
    expect(starts()).toHaveLength(6);
  });

  it('created again after an answer that was lost, is written over what the first attempt left (R-PROTO-30)', async () => {
    const { transport, base, server, starts, requests } = setup();
    const draft = openDraft(parseComponent(DAILY), { ...following, scope: 'this' }, write);
    if (draft === undefined) throw new Error('No draft');
    const options = { id: 'copy', copyOf: { object: base, target: { ...following, scope: 'this' } as const } };
    const collection = `https://dav.example.org${CALENDAR}`;
    let lost = false;
    server.before = (request) => {
      if (lost || !isPut(request, `${CALENDAR}copy.ics`)) return undefined;
      lost = true;
      server.put(`${CALENDAR}copy.ics`, request.body ?? '');
      return new Response(null, { status: 504 });
    };
    await expect(createEvent(transport, collection, { ...draft, summary: 'Copy' }, write, options)).rejects.toMatchObject({ status: 504 });
    expect(await createEvent(transport, collection, { ...draft, summary: 'Copy, amended' }, write, options)).toMatchObject({ status: 'stored' });
    expect(starts().filter((start) => start.includes('Copy'))).toEqual(['8 Copy, amended']);
    expect(requests()).toEqual(['PUT copy.ics', 'PUT copy.ics', 'REPORT ', 'PUT copy.ics', 'GET copy.ics']);
  });

  it('asks the server not to answer the organiser, only when told so (R-PROTO-38)', async () => {
    const { transport, base, fake } = setup();
    await deleteFromServer(transport, base, all, write, { scheduleReply: false });
    expect(fake.requests[0]?.headers.get('Schedule-Reply')).toBe('F');
    const other = setup();
    await deleteFromServer(other.transport, other.base, all, write);
    expect(other.fake.requests[0]?.headers.has('Schedule-Reply')).toBe(false);
  });

  it('moves with all its occurrences (R-PROTO-34)', async () => {
    const { transport, base, server } = setup();
    expect(await moveEvent(transport, base, 'https://dav.example.org/dav/alice/other/')).toMatchObject({ status: 'moved', copied: false });
    expect([...server.objects.keys()]).toEqual(['/dav/alice/other/event.ics']);
  });
});

describe('what the server advertises (R-PROTO-38, R-DATA-60)', () => {
  it.each([
    ['1, 3, calendar-access, Calendar-Auto-Schedule', new Set(['1', '3', 'calendar-access', AUTO_SCHEDULE])],
    ['1,calendarserver-subscribed', new Set(['1', SUBSCRIBED])],
    [undefined, undefined],
  ])('is read from the DAV header "%s"', async (header, expected) => {
    const fake = fakeFetch(() => new Response(null, { status: 200, headers: header === undefined ? {} : { DAV: header } }));
    const transport = new DavTransport({ base: BASE, fetch: fake.fetch, xml: nodeXmlParser });
    expect(await serverFeatures(transport, CALENDAR)).toEqual(expected);
    expect(fake.requests[0]?.method).toBe('OPTIONS');
  });

  it('names the people told: those invited, or the organiser', () => {
    const event = (...lines: string[]) => {
      const [child] = parseComponent(calendar(['UID:one', 'DTSTART:20270105T100000Z', ...lines])).children.filter((item) => item.kind === 'component');
      if (child === undefined) throw new Error('No event');
      return child;
    };
    const [me, ada, bob] = ['ATTENDEE:mailto:me@example.org', 'ATTENDEE;CN="Lovelace, Ada":mailto:ada@example.org', 'ATTENDEE;SCHEDULE-AGENT=CLIENT:mailto:bob@example.org'];
    expect(notifiedOf(event('ORGANIZER:mailto:ME@example.org', me, ada, bob), write.me)).toEqual({ as: 'organizer', people: [{ name: 'Lovelace, Ada', address: 'mailto:ada@example.org' }] });
    expect(notifiedOf(event('ORGANIZER:mailto:ada@example.org', me, bob), write.me)).toEqual({ as: 'attendee', people: [{ name: 'ada@example.org', address: 'mailto:ada@example.org' }] });
    expect(notifiedOf(event('ORGANIZER:mailto:ada@example.org', bob), write.me)).toBeUndefined();
    expect(notifiedOf(event('ORGANIZER:mailto:me@example.org', me), write.me)).toBeUndefined();
    expect(notifiedOf(event(), write.me)).toBeUndefined();
  });
});
