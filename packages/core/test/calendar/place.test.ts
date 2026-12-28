// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What moving an occurrence in a view does to the event (5.1, R-DATA-25,
// R-DATA-26, R-DATA-32).

import { describe, expect, it } from 'vitest';
import { EventDirectory, type Occurrence } from '../../src/calendar/directory.js';
import { editScopes, replayEvent, type EditScope, type EventWrite } from '../../src/calendar/edit.js';
import { placeOccurrence, type PlacedEdit, type Placement } from '../../src/calendar/place.js';
import { ZoneNames } from '../../src/calendar/zones.js';
import { parseComponent, serialise } from '../../src/model/content-line.js';

const write: EventWrite = { names: new ZoneNames(), me: [], now: new Date('2027-01-02T03:04:05Z'), product: '-//Test//Test//EN' };

function calendar(...events: string[][]): string {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Other//EN', ...events.flatMap((lines) => ['BEGIN:VEVENT', 'UID:one', 'DTSTAMP:20260101T000000Z', ...lines, 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
}

const paris = (start: string, end: string, ...more: string[]): string[] => [`DTSTART;TZID=Europe/Paris:${start}`, `DTEND;TZID=Europe/Paris:${end}`, ...more];

/** The occurrences of some days, as "2027-03-16T10:00/2027-03-16T11:00" on the wall clock of the display. */
function occurrences(texts: readonly string[], from: string, to: string, timeZone: string): Occurrence[] {
  const directory = new EventDirectory();
  directory.replace(
    'calendar',
    new Map(texts.map((text, n) => [`/${String(n)}.ics`, { url: `https://example.org/${String(n)}.ics`, etag: '"1"', text }])),
  );
  return [...directory.occurrences({ from: Temporal.PlainDate.from(from), to: Temporal.PlainDate.from(to), timeZone })];
}

function written({ start, end, allDay }: Placement): string {
  const text = (time: Temporal.PlainDateTime) => (allDay ? time.toPlainDate().toString() : time.toString({ smallestUnit: 'minute' }));
  return `${text(start)}/${text(end)}`;
}

function placement(text: string): Placement {
  const [start = '', end = ''] = text.split('/');
  return { start: Temporal.PlainDateTime.from(start), end: Temporal.PlainDateTime.from(end), allDay: !start.includes('T') };
}

interface Move {
  /** The occurrence as displayed, and where the user left it. */
  readonly from: string;
  readonly to: string;
  readonly timeZone?: string;
}

function place(text: string, { from, to, timeZone = 'Europe/Paris' }: Move): { readonly occurrence: Occurrence; readonly edits: readonly PlacedEdit[] } {
  const day = Temporal.PlainDate.from(from.slice(0, 10));
  const found = occurrences([text], day.toString(), day.add({ days: 1 }).toString(), timeZone);
  const occurrence = found.find((item) => written(item) === from);
  if (occurrence === undefined) throw new Error(`No occurrence ${from}, but ${found.map(written).join(', ')}`);
  const object = parseComponent(text);
  const scopes = editScopes(object, 'one', occurrence.original, write.names);
  return { occurrence, edits: placeOccurrence(object, occurrence, scopes, { ...placement(to), timeZone }, write) };
}

/** Applies the edit of a scope, and lists the occurrences of some days. */
function after(text: string, move: Move, scope: EditScope, from: string, to: string): string[] {
  const { occurrence, edits } = place(text, move);
  const edit = edits.find((item) => item.scope === scope);
  if (edit === undefined) throw new Error(`"${scope}" is not offered`);
  const object = parseComponent(text);
  const result = replayEvent(object, object, { target: { uid: 'one', original: occurrence.original, scope }, operations: edit.operations, splitUid: 'two' }, write);
  if (result.status !== 'replayed') throw new Error(result.status);
  const texts = [result.calendar, ...(result.created === undefined ? [] : [result.created])].map(serialise);
  return occurrences(texts, from, to, move.timeZone ?? 'Europe/Paris').map(written);
}

const scopesOf = (text: string, move: Move): EditScope[] => place(text, move).edits.map(({ scope }) => scope);

const SINGLE = calendar(paris('20270304T100000', '20270304T110000', 'SUMMARY:Lunch'));
const WEEKLY = calendar(paris('20270105T100000', '20270105T113000', 'RRULE:FREQ=WEEKLY;BYDAY=TU'));

describe('an event moved in a view', () => {
  it.each<[string, Move]>([
    ['to another time', { from: '2027-03-04T10:00/2027-03-04T11:00', to: '2027-03-05T14:15/2027-03-05T15:15' }],
    ['made longer', { from: '2027-03-04T10:00/2027-03-04T11:00', to: '2027-03-04T10:00/2027-03-04T12:30' }],
    ['made to start earlier', { from: '2027-03-04T10:00/2027-03-04T11:00', to: '2027-03-04T09:00/2027-03-04T11:00' }],
    ['to the whole days', { from: '2027-03-04T10:00/2027-03-04T11:00', to: '2027-03-06/2027-03-07' }],
    ['over a change of the clocks', { from: '2027-03-04T10:00/2027-03-04T11:00', to: '2027-03-28T01:30/2027-03-28T04:00' }],
    ['in another zone than its own', { from: '2027-03-04T18:00/2027-03-04T19:00', to: '2027-03-20T18:00/2027-03-20T19:30', timeZone: 'Asia/Tokyo' }],
    ['to the whole days of another zone', { from: '2027-03-04T18:00/2027-03-04T19:00', to: '2027-03-06/2027-03-07', timeZone: 'Asia/Tokyo' }],
  ])('is where the user left it: %s', (_what, move) => {
    const [occurrence] = after(SINGLE, move, 'all', '2027-01-01', '2027-05-01');
    expect(occurrence).toBe(move.to);
  });

  it('keeps its zones, and takes that of the display when it gets hours (R-DATA-31, R-DATA-32)', () => {
    const tokyo = place(SINGLE, { from: '2027-03-04T18:00/2027-03-04T19:00', to: '2027-03-05T18:15/2027-03-05T19:15', timeZone: 'Asia/Tokyo' });
    expect(tokyo.edits[0]?.time).toMatchObject({ startZone: { type: 'zoned', tzid: 'Europe/Paris' } });
    expect(tokyo.edits[0]?.time.start.toString()).toBe('2027-03-05T10:15:00');
    const day = calendar(['DTSTART;VALUE=DATE:20270304', 'DTEND;VALUE=DATE:20270306']);
    const move = { from: '2027-03-04/2027-03-06', to: '2027-03-05T09:00/2027-03-05T10:00', timeZone: 'Asia/Tokyo' };
    expect(place(day, move).edits[0]?.time).toMatchObject({ allDay: false, startZone: { type: 'zoned', tzid: 'Asia/Tokyo' }, endZone: { type: 'zoned', tzid: 'Asia/Tokyo' } });
    expect(after(day, move, 'all', '2027-03-01', '2027-04-01')).toEqual([move.to]);
    expect(place(day, { ...move, timeZone: 'UTC' }).edits[0]?.time.startZone).toEqual({ type: 'utc' });
  });

  it('moves whole days, floating times, and times without an end', () => {
    const days = calendar(['DTSTART;VALUE=DATE:20270304', 'DURATION:P2D']);
    expect(after(days, { from: '2027-03-04/2027-03-06', to: '2027-03-01/2027-03-05' }, 'all', '2027-02-01', '2027-04-01')).toEqual(['2027-03-01/2027-03-05']);
    const floating = calendar(['DTSTART:20270304T100000', 'DTEND:20270304T110000']);
    expect(after(floating, { from: '2027-03-04T10:00/2027-03-04T11:00', to: '2027-03-04T12:00/2027-03-04T13:00', timeZone: 'Asia/Tokyo' }, 'all', '2027-03-01', '2027-04-01')).toEqual(['2027-03-04T12:00/2027-03-04T13:00']);
    const moment = calendar(['DTSTART;TZID=Europe/Paris:20270304T100000']);
    expect(after(moment, { from: '2027-03-04T10:00/2027-03-04T10:00', to: '2027-03-04T10:00/2027-03-04T10:30' }, 'all', '2027-03-01', '2027-04-01')).toEqual(['2027-03-04T10:00/2027-03-04T10:30']);
  });

  it('gives no operation when nothing changed', () => {
    expect(place(SINGLE, { from: '2027-03-04T10:00/2027-03-04T11:00', to: '2027-03-04T10:00/2027-03-04T11:00' }).edits).toEqual([expect.objectContaining({ scope: 'all', operations: [] })]);
  });

  it('leaves an end in another zone in its zone', () => {
    const flight = calendar(['DTSTART;TZID=Europe/Paris:20270304T100000', 'DTEND;TZID=America/New_York:20270304T120000']);
    const move = { from: '2027-03-04T10:00/2027-03-04T18:00', to: '2027-03-05T11:00/2027-03-05T19:00' };
    expect(after(flight, move, 'all', '2027-03-01', '2027-04-01')).toEqual([move.to]);
    expect(place(flight, move).edits[0]?.time).toMatchObject({ endZone: { type: 'zoned', tzid: 'America/New_York' } });
  });
});

describe('an occurrence moved in a view (R-DATA-25)', () => {
  const move: Move = { from: '2027-03-16T10:00/2027-03-16T11:30', to: '2027-03-17T11:00/2027-03-17T12:30' };

  it('moves alone, with those that follow, or with all of them', () => {
    expect(scopesOf(WEEKLY, move)).toEqual(['this', 'following', 'all']);
    expect(after(WEEKLY, move, 'this', '2027-03-08', '2027-03-29')).toEqual(['2027-03-09T10:00/2027-03-09T11:30', '2027-03-17T11:00/2027-03-17T12:30', '2027-03-23T10:00/2027-03-23T11:30']);
    expect(after(WEEKLY, move, 'following', '2027-03-08', '2027-03-29')).toEqual(['2027-03-09T10:00/2027-03-09T11:30', '2027-03-17T11:00/2027-03-17T12:30', '2027-03-24T11:00/2027-03-24T12:30']);
    // The clocks change on 28 March: the wall clock of the event is what stays.
    expect(after(WEEKLY, move, 'all', '2027-03-08', '2027-04-05')).toEqual(['2027-03-10T11:00/2027-03-10T12:30', '2027-03-17T11:00/2027-03-17T12:30', '2027-03-24T11:00/2027-03-24T12:30', '2027-03-31T11:00/2027-03-31T12:30']);
  });

  it('takes the series along in the zone of the event, not in that of the display', () => {
    // 09:00 in New York is 15:00 in Paris, but 14:00 from 14 to 28 March, when only New York has changed its clocks.
    const newYork = calendar(['DTSTART;TZID=America/New_York:20270105T090000', 'DTEND;TZID=America/New_York:20270105T100000', 'RRULE:FREQ=WEEKLY;BYDAY=TU']);
    const shown = { from: '2027-03-16T14:00/2027-03-16T15:00', to: '2027-03-16T15:00/2027-03-16T16:00' };
    expect(after(newYork, shown, 'all', '2027-03-08', '2027-03-29')).toEqual(['2027-03-09T16:00/2027-03-09T17:00', '2027-03-16T15:00/2027-03-16T16:00', '2027-03-23T15:00/2027-03-23T16:00']);
  });

  it.each<[string, string, Move, string[]]>([
    [
      'the third Thursday becomes the third Friday, though the first occurrence is on another day of its month',
      calendar(paris('20270121T100000', '20270121T110000', 'RRULE:FREQ=MONTHLY;BYDAY=3TH')),
      { from: '2027-03-18T10:00/2027-03-18T11:00', to: '2027-03-19T10:00/2027-03-19T11:00' },
      ['2027-01-15', '2027-02-19', '2027-03-19', '2027-04-16'],
    ],
    [
      'the last Thursday becomes the last Friday',
      calendar(paris('20270128T100000', '20270128T110000', 'RRULE:FREQ=MONTHLY;BYDAY=-1TH')),
      { from: '2027-02-25T10:00/2027-02-25T11:00', to: '2027-02-26T10:00/2027-02-26T11:00' },
      ['2027-01-29', '2027-02-26', '2027-03-26', '2027-04-30'],
    ],
    [
      'the 15th becomes the 3rd of the next month',
      calendar(paris('20270115T100000', '20270115T110000', 'RRULE:FREQ=MONTHLY')),
      { from: '2027-02-15T10:00/2027-02-15T11:00', to: '2027-03-03T10:00/2027-03-03T11:00' },
      ['2027-02-03', '2027-03-03', '2027-04-03'],
    ],
    [
      'every other week',
      calendar(paris('20270105T100000', '20270105T110000', 'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH')),
      { from: '2027-01-21T10:00/2027-01-21T11:00', to: '2027-01-22T10:00/2027-01-22T11:00' },
      ['2027-01-06', '2027-01-08', '2027-01-20', '2027-01-22'],
    ],
    [
      'a list of dates',
      calendar(paris('20270105T100000', '20270105T110000', 'RDATE;TZID=Europe/Paris:20270107T100000,20270113T100000')),
      { from: '2027-01-07T10:00/2027-01-07T11:00', to: '2027-01-08T10:00/2027-01-08T11:00' },
      ['2027-01-06', '2027-01-08', '2027-01-14'],
    ],
  ])('takes the whole series: %s', (_what, text, moved, days) => {
    const from = days[0] ?? '';
    const to = Temporal.PlainDate.from(days.at(-1) ?? '').add({ days: 1 });
    expect(after(text, moved, 'all', from, to.toString()).map((item) => item.slice(0, 10))).toEqual(days);
  });

  it('is made longer with the whole series, or for a series to become one of whole days', () => {
    expect(after(WEEKLY, { from: move.from, to: '2027-03-16T10:00/2027-03-16T12:00' }, 'all', '2027-03-08', '2027-03-22')).toEqual(['2027-03-09T10:00/2027-03-09T12:00', '2027-03-16T10:00/2027-03-16T12:00']);
    expect(after(WEEKLY, { from: move.from, to: '2027-03-17/2027-03-18' }, 'all', '2027-03-08', '2027-03-22')).toEqual(['2027-03-10/2027-03-11', '2027-03-17/2027-03-18']);
  });

  it('moves alone when its rule is one that the editor cannot move (R-DATA-26), unless the day stays', () => {
    const custom = calendar(paris('20270105T100000', '20270105T110000', 'RRULE:FREQ=MONTHLY;BYDAY=TU,WE,TH;BYSETPOS=1'));
    expect(scopesOf(custom, { from: '2027-03-02T10:00/2027-03-02T11:00', to: '2027-03-04T10:00/2027-03-04T11:00' })).toEqual(['this']);
    expect(scopesOf(custom, { from: '2027-03-02T10:00/2027-03-02T11:00', to: '2027-03-02T12:00/2027-03-02T13:00' })).toEqual(['this', 'following', 'all']);
    const hours = calendar(paris('20270105T100000', '20270105T110000', 'RRULE:FREQ=DAILY;BYHOUR=10,15'));
    expect(scopesOf(hours, { from: '2027-03-02T10:00/2027-03-02T11:00', to: '2027-03-02T12:00/2027-03-02T13:00' })).toEqual(['this']);
    expect(scopesOf(hours, { from: '2027-03-02T10:00/2027-03-02T11:00', to: '2027-03-02T10:00/2027-03-02T13:00' })).toEqual(['this', 'following', 'all']);
  });

  it('says how many occurrences changed on their own the series would lose (R-DATA-25)', () => {
    // September 2027 begins on a Wednesday: its third Tuesday is the 21st, its third Wednesday the 15th, not the 22nd.
    const text = calendar(paris('20270119T100000', '20270119T110000', 'RRULE:FREQ=MONTHLY;BYDAY=3TU'), ['RECURRENCE-ID;TZID=Europe/Paris:20270921T100000', ...paris('20270921T100000', '20270921T110000', 'SUMMARY:Special')]);
    const from = '2027-03-16T10:00/2027-03-16T11:00';
    const lost = (to: string) => place(text, { from, to }).edits.map(({ scope, drops }) => [scope, drops]);
    expect(lost('2027-03-16T12:00/2027-03-16T13:00')).toEqual([['this', 0], ['following', 0], ['all', 0]]);
    expect(lost('2027-03-17T10:00/2027-03-17T11:00')).toEqual([['this', 0], ['following', 1], ['all', 1]]);
  });

  it('moves alone when it was already moved on its own', () => {
    const text = calendar(paris('20270105T100000', '20270105T113000', 'RRULE:FREQ=WEEKLY;BYDAY=TU'), ['RECURRENCE-ID;TZID=Europe/Paris:20270316T100000', ...paris('20270316T150000', '20270316T163000')]);
    const own = { from: '2027-03-16T15:00/2027-03-16T16:30', to: '2027-03-18T15:00/2027-03-18T16:30' };
    expect(scopesOf(text, own)).toEqual(['this']);
    expect(after(text, own, 'this', '2027-03-08', '2027-03-29')).toEqual(['2027-03-09T10:00/2027-03-09T11:30', '2027-03-18T15:00/2027-03-18T16:30', '2027-03-23T10:00/2027-03-23T11:30']);
  });
});

describe('people asked again (R-DATA-29)', () => {
  it('are so by a move, which gives them another time', () => {
    const invited = calendar(['UID:one', ...paris('20270316T100000', '20270316T110000'), 'ORGANIZER:mailto:me@example.org', 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:lise@example.org', 'ATTENDEE:mailto:otto@example.org']);
    const { edits } = place(invited, { from: '2027-03-16T10:00/2027-03-16T11:00', to: '2027-03-17T10:00/2027-03-17T11:00' });
    expect(edits.map(({ operations }) => operations.map(({ kind }) => kind))).toEqual([['set', 'person']]);
  });
});
