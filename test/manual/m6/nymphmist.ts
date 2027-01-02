// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// NymphMist's part of the M6 manual acceptance (docs/development/acceptance/m6.md,
// section 5), without its interface: the core Session that the interface
// drives signs in through the stack's /dav/, and makes the edits of N1 to N4
// as the editor, the views and the calendar dialogs do, or says what
// NymphMist lists after the edits of another client. The way from the
// interface to the Session is tested in the browsers
// (test/e2e/event-editing.e2e.test.ts). What the server holds afterwards is
// judged by m6.ts, which shares no code with NymphMist.
//
// Usage: node nymphmist.ts edit N1|N2|N3|N4 | read N1|N2|N3|N4|A|T | show [WEEKS]
// Environment: M4_ORIGIN (http://localhost by default), M4_USER (alice),
// M4_PASSWORD, M4_STATE, where m6.ts seed left the first day of the review.

import 'temporal-polyfill/full/global';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { join } from 'node:path';
import type { DraftAlarm, DraftTime, EventDraft, Occurrence, RepeatPattern } from '../../../packages/core/src/index.js';

// The core's sources name each other ".js", as compiled; Node.js runs them
// uncompiled, under ".ts".
registerHooks({
  resolve(specifier, context, next) {
    const source = specifier.startsWith('.') && context.parentURL?.endsWith('.ts') === true;
    return next(source ? specifier.replace(/\.js$/u, '.ts') : specifier, context);
  },
});
const { emptyDraft, eventOperations, hrefKey, memoryCacheProvider, Session } = await import('../../../packages/core/src/index.js');
const { nodeXmlParser } = await import('../../../packages/core/test/support/node-xml.js');

const PARIS = 'Europe/Paris';
const NEW_YORK = 'America/New_York';
const EVENTS = 'M6 events';
const CREATED = 'M6 created';

/** The first Monday of the review, which `m6.ts seed` chose. */
let monday: Temporal.PlainDate;
async function readMonday(): Promise<Temporal.PlainDate> {
  try {
    return Temporal.PlainDate.from((await readFile(join(process.env['M4_STATE'] ?? '/state', 'm6-monday'), 'utf8')).trim());
  } catch {
    throw new Error(`there is no review yet: run "${process.env['M4_PROGRAM'] ?? 'm6.sh'} seed" first.`);
  }
}
/** A day of the review: 0 for its first Monday. */
const day = (offset: number): Temporal.PlainDate => monday.add({ days: offset });
/** The last Friday of the month of the first Monday, or of the next one. */
function lastFriday(): Temporal.PlainDate {
  const of = (month: Temporal.PlainDate): Temporal.PlainDate => {
    const last = month.with({ day: month.daysInMonth });
    return last.subtract({ days: (last.dayOfWeek + 2) % 7 });
  };
  const first = of(monday);
  return Temporal.PlainDate.compare(first, monday) < 0 ? of(monday.add({ months: 1 }).with({ day: 1 })) : first;
}

const timed = (date: Temporal.PlainDate, from: string, to: string, tzid = PARIS): DraftTime => {
  const zone = { type: 'zoned', tzid } as const;
  return { allDay: false, start: date.toPlainDateTime(from), end: date.toPlainDateTime(to), startZone: zone, endZone: zone };
};
const reminder = (minutes: number): DraftAlarm => ({ origin: undefined, action: 'DISPLAY', trigger: { kind: 'relative', to: 'start', offset: { days: 0, seconds: -60 * minutes } } });
const pattern = (repeat: Partial<RepeatPattern> & Pick<RepeatPattern, 'frequency'>): EventDraft['repeat'] => ({
  type: 'pattern',
  pattern: { interval: 1, weekdays: [], weekStart: 0, on: 'date', end: { type: 'never' }, ...repeat },
});

async function signIn() {
  const password = process.env['M4_PASSWORD'] ?? '';
  if (password === '') throw new Error('M4_PASSWORD is not set.');
  const session = new Session({ base: `${process.env['M4_ORIGIN'] ?? 'http://localhost'}/dav/`, fetch, xml: nodeXmlParser, cache: memoryCacheProvider(), version: '0.0.0' });
  const state = await session.signIn({ username: process.env['M4_USER'] ?? 'alice', password });
  if (state.status !== 'signed-in') throw new Error(`NymphMist could not sign in (${state.status}).`);
  await session.refresh();
  const calendars = (name: string): string[] => (session.state.status === 'signed-in' ? session.state.collections.filter((c) => c.displayName === name).map(({ url }) => hrefKey(url)) : []);
  const key = (name: string): string => {
    const [found] = calendars(name);
    if (found === undefined) throw new Error(`NymphMist finds no calendar named "${name}".`);
    return found;
  };
  /** What the calendar shows of the two calendars of the review, in the time of Paris. */
  const listed = (from: Temporal.PlainDate, to: Temporal.PlainDate): Occurrence[] => {
    const keys = [EVENTS, CREATED].flatMap(calendars);
    return (session.events?.occurrences({ from, to, timeZone: PARIS }) ?? []).filter(({ collection }) => keys.includes(collection));
  };
  /** The occurrence of that title on that day. */
  const found = (title: string, date: Temporal.PlainDate): Occurrence => {
    const [occurrence, ...others] = listed(date, date.add({ days: 1 })).filter(({ summary }) => summary === title);
    if (occurrence === undefined || others.length > 0) throw new Error(`NymphMist lists ${occurrence === undefined ? 'no event' : 'several events'} named "${title}" on ${date.toString()}.`);
    return occurrence;
  };
  return { session, key, listed, found };
}
type Signed = Awaited<ReturnType<typeof signIn>>;

/** Edits an occurrence, or more with it, as the editor does. */
async function change({ session, found }: Signed, title: string, date: Temporal.PlainDate, scope: 'this' | 'following' | 'all', fields: (draft: EventDraft) => Partial<EventDraft>): Promise<void> {
  const start = await session.startEventChange(found(title, date));
  if (start.status !== 'ready') throw new Error(`"${title}" cannot be changed (${start.reason}).`);
  const draft = session.openEvent(start.change, scope);
  if (draft === undefined) throw new Error(`"${title}" cannot be changed for "${scope}".`);
  const { object, uid, original, collection } = start.change;
  const outcome = await session.saveEvent(collection, { base: object, target: { uid, original, scope }, operations: eventOperations(draft, { ...draft, ...fields(draft) }), splitUid: crypto.randomUUID() });
  if (outcome.status !== 'saved') throw new Error(`"${title}" was not saved (${outcome.status}).`);
}

async function edit(step: string): Promise<void> {
  const signed = await signIn();
  const { session, key, found } = signed;
  switch (step) {
    case 'N1': {
      const create = async (summary: string, draft: Partial<EventDraft> & Pick<EventDraft, 'time'>): Promise<void> => {
        await session.createEvent(key(EVENTS), { ...emptyDraft(draft.time), summary, ...draft });
        console.log(`NymphMist: "${summary}" created.`);
      };
      await create('Call with New York', { time: timed(day(0), '09:00', '10:00', NEW_YORK), location: 'https://meet.example.org/new-york', alarms: [reminder(30)] });
      await create('Stand-up', { time: timed(day(0), '09:30', '09:45'), repeat: pattern({ frequency: 'WEEKLY', weekdays: [0, 1, 2, 3, 4], end: { type: 'count', count: 20 } }), alarms: [reminder(5)] });
      const midnight = (date: Temporal.PlainDate): Temporal.PlainDateTime => date.toPlainDateTime();
      await create('Conference', { time: { allDay: true, start: midnight(day(2)), end: midnight(day(5)), startZone: { type: 'floating' }, endZone: { type: 'floating' } }, location: 'Lyon' });
      await create('Report, last Friday', { time: timed(lastFriday(), '17:00', '18:00'), repeat: pattern({ frequency: 'MONTHLY', on: 'last-weekday' }) });
      return;
    }
    case 'N2': {
      await change(signed, 'Weekly meeting', day(8), 'this', () => ({ summary: 'Weekly meeting, later', time: timed(day(8), '11:30', '12:30') }));
      console.log('NymphMist: the second "Weekly meeting" is at 11:30, under another title.');
      await change(signed, 'Weekly meeting', day(29), 'following', () => ({ summary: 'Planning', location: 'Room 2' }));
      console.log('NymphMist: "Weekly meeting" is "Planning", in Room 2, from the fifth on.');
      await change(signed, 'Choir', day(2), 'all', () => ({ summary: 'Choir rehearsal', location: 'Church' }));
      console.log('NymphMist: every "Choir" is a "Choir rehearsal", at the church.');
      const third = await session.startEventChange(found('Swimming', day(18)));
      if (third.status !== 'ready') throw new Error(`"Swimming" cannot be deleted (${third.reason}).`);
      const outcome = await session.deleteEvent(third.change, 'this');
      if (outcome.status !== 'saved') throw new Error(`"Swimming" was not deleted (${outcome.status}).`);
      console.log('NymphMist: the third "Swimming" is deleted.');
      return;
    }
    case 'N3': {
      // As a drag to Friday, then of its lower edge.
      const dentist = found('Dentist', day(3));
      const start = await session.startEventChange(dentist);
      if (start.status !== 'ready') throw new Error(`"Dentist" cannot be moved (${start.reason}).`);
      const [placed] = session.placeEvent(start.change, dentist, { start: day(4).toPlainDateTime('16:00'), end: day(4).toPlainDateTime('17:30'), allDay: false, timeZone: PARIS });
      if (placed === undefined) throw new Error('"Dentist" has no place on Friday.');
      const { object, uid, original, collection } = start.change;
      const outcome = await session.saveEvent(collection, { base: object, target: { uid, original, scope: placed.scope }, operations: placed.operations, splitUid: crypto.randomUUID() });
      if (outcome.status !== 'saved') throw new Error(`"Dentist" was not moved (${outcome.status}).`);
      console.log('NymphMist: "Dentist" is dragged to Friday, from 16:00 to 17:30.');
      await session.createCollection('calendar', CREATED, '#6a1b9a');
      console.log(`NymphMist: the calendar "${CREATED}" is created, in purple.`);
      const choir = await session.startEventChange(found('Choir rehearsal', day(2)));
      if (choir.status !== 'ready') throw new Error(`"Choir rehearsal" cannot be moved (${choir.reason}).`);
      const move = await session.moveEvent(choir.change, key(CREATED));
      if (move.status !== 'moved') throw new Error(`"Choir rehearsal" was not moved (${move.status}).`);
      console.log(`NymphMist: "Choir rehearsal" is moved to "${CREATED}".`);
      return;
    }
    case 'N4':
      // The guide may come back to this step.
      if (signed.listed(day(0), day(1)).some(({ summary }) => summary === 'Daily stand-up')) {
        console.log('NymphMist: every "Stand-up" is a "Daily stand-up" already.');
        return;
      }
      await change(signed, 'Stand-up', day(0), 'all', () => ({ summary: 'Daily stand-up' }));
      console.log('NymphMist: every "Stand-up" is a "Daily stand-up".');
      return;
    default:
      throw new Error(`NymphMist makes no edit in step "${step}"; it does in N1, N2, N3 and N4.`);
  }
}

const line = ({ allDay, start, end, summary }: Pick<Occurrence, 'allDay' | 'start' | 'end' | 'summary'>): string => {
  const date = (at: Temporal.PlainDateTime): string => at.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const last = end.subtract({ days: 1 });
  const when = allDay ? `${date(start)}${last.equals(start) ? '' : ` to ${date(last)}`}, all day` : `${date(start)}, ${start.toPlainTime().toString({ smallestUnit: 'minute' })} to ${end.toPlainTime().toString({ smallestUnit: 'minute' })}`;
  return `${when}: ${summary}`;
};

/** What NymphMist must list after each step: title, days from the first Monday, times. A day that must hold none has no times. */
type Expected = readonly [title: string, offset: number, from?: string, to?: string];
const LISTED: Readonly<Record<string, readonly Expected[]>> = {
  N1: [
    ['Call with New York', 0, '15:00', '16:00'],
    ['Stand-up', 0, '09:30', '09:45'],
    ['Stand-up', 5],
    ['Stand-up', 25, '09:30', '09:45'],
    ['Stand-up', 28],
  ],
  N2: [
    ['Weekly meeting', 1, '10:00', '11:00'],
    ['Weekly meeting', 8],
    ['Weekly meeting, later', 8, '11:30', '12:30'],
    ['Weekly meeting', 22, '10:00', '11:00'],
    ['Weekly meeting', 29],
    ['Planning', 29, '10:00', '11:00'],
    ['Planning', 50, '10:00', '11:00'],
    ['Planning', 57],
    ['Choir rehearsal', 2, '19:30', '21:30'],
    ['Swimming', 11, '07:30', '08:30'],
    ['Swimming', 18],
    ['Swimming', 25, '07:30', '08:30'],
  ],
  N3: [
    ['Dentist', 3],
    ['Dentist', 4, '16:00', '17:30'],
    ['Choir rehearsal', 9, '19:30', '21:30'],
  ],
  N4: [
    ['Stand-up', 0],
    ['Daily stand-up', 0, '09:30', '09:45'],
    ['Daily stand-up', 25, '09:30', '09:45'],
  ],
  A: [
    ['Stand-up', 1, '09:30', '09:45'],
    ['Stand-up', 2, '11:00', '11:15'],
    ['Stand-up', 3],
    ['Stand-up', 4, '09:30', '09:45'],
    ['Call with New York', 0],
    ['Call with Boston', 0, '15:00', '16:00'],
  ],
  T: [
    ['Stand-up', 8, '09:30', '09:45'],
    ['Stand-up', 9, '11:00', '11:15'],
    ['Stand-up', 10],
    ['Stand-up', 11, '09:30', '09:45'],
    ['Swimming', 4],
    ['Swimming lesson', 4, '07:30', '08:30'],
    ['Swimming lesson', 18],
  ],
};

async function read(step: string): Promise<boolean> {
  const expected = LISTED[step];
  if (expected === undefined) throw new Error(`Nothing for NymphMist to read in step "${step}".`);
  const { listed } = await signIn();
  let ok = true;
  for (const [title, offset, from, to] of expected) {
    const date = day(offset);
    const found = listed(date, date.add({ days: 1 })).filter(({ summary }) => summary === title);
    const seen = found.map(line).join('; ');
    const wanted = from === undefined || to === undefined ? undefined : line({ allDay: false, start: date.toPlainDateTime(from), end: date.toPlainDateTime(to), summary: title });
    const right = seen === (wanted ?? '');
    ok &&= right;
    const say = seen === '' ? `no "${title}" on ${date.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}` : seen;
    console.log(`  ${right ? 'PASS' : 'FAIL'}  NymphMist lists ${say}${right ? '' : ` - expected ${wanted ?? 'none'}`}`);
  }
  return ok;
}

async function show(weeks: number): Promise<void> {
  const { listed } = await signIn();
  for (let week = 0; week < weeks; week++) {
    console.log(`${week === 0 ? '' : '\n'}The week of ${day(7 * week).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}, in the time of Paris:`);
    for (const occurrence of listed(day(7 * week), day(7 * week + 7))) console.log(`  ${line(occurrence)}`);
  }
}

try {
  const [command, step] = process.argv.slice(2);
  monday = await readMonday();
  if (command === 'edit' && step !== undefined) await edit(step);
  else if (command === 'read' && step !== undefined) process.exitCode = (await read(step)) ? 0 : 1;
  else if (command === 'show') await show(Number(step ?? 2));
  else throw new Error('Usage: node nymphmist.ts edit N1|N2|N3|N4 | read N1|N2|N3|N4|A|T | show [WEEKS]');
} catch (error) {
  const cause = error instanceof Error && error.cause instanceof Error ? ` (${error.cause.message})` : '';
  console.error(error instanceof Error ? `NymphMist: ${error.message}${cause}` : String(error));
  process.exitCode = 2;
}
