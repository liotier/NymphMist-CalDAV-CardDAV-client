// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { epochDay } from '../src/dates.js';
import { daysTouched, fitRow, isLong, layOutDay, layOutRow, type Segment } from '../src/layout.js';
import type { CalendarEntry } from '../src/model.js';

/** "2027-03-01/2027-03-03" for whole days, "2027-03-01T09:00/2027-03-01T10:00" for times. */
function entry(id: string, when: string): CalendarEntry {
  const [start = '', end = ''] = when.split('/');
  return { id, title: id, start: Temporal.PlainDateTime.from(start), end: Temporal.PlainDateTime.from(end), allDay: !start.includes('T') };
}

const MONDAY = epochDay(Temporal.PlainDate.from('2027-03-01'));
const lanes = (segments: readonly Segment[]) => Object.fromEntries(segments.map((s) => [s.entry.id, `${String(s.from)}-${String(s.to)} @${String(s.lane)}`]));

describe('the days an entry touches', () => {
  it.each([
    ['one whole day', '2027-03-01/2027-03-02', 0, 0],
    ['two whole days', '2027-03-01/2027-03-03', 0, 1],
    ['an hour', '2027-03-01T09:00/2027-03-01T10:00', 0, 0],
    ['until midnight', '2027-03-01T22:00/2027-03-02T00:00', 0, 0],
    ['past midnight', '2027-03-01T22:00/2027-03-02T00:01', 0, 1],
    ['no length, at midnight', '2027-03-01T00:00/2027-03-01T00:00', 0, 0],
    ['a wall clock that runs backwards', '2027-03-01T02:30/2027-03-01T02:10', 0, 0],
  ])('%s', (_what, when, first, last) => {
    expect(daysTouched(entry('x', when))).toEqual({ first: MONDAY + first, last: MONDAY + last });
  });

  it('puts whole days, and 24 hours or more, above the time grid', () => {
    expect(isLong(entry('x', '2027-03-01/2027-03-02'))).toBe(true);
    expect(isLong(entry('x', '2027-03-01T09:00/2027-03-02T09:00'))).toBe(true);
    expect(isLong(entry('x', '2027-03-01T22:00/2027-03-02T06:00'))).toBe(false);
    expect(isLong(entry('x', '2027-03-01T22:00/2027-03-03T06:00'))).toBe(true);
  });
});

describe('the lanes of a week', () => {
  it('puts bars above, the longest first, and fills the lanes left free', () => {
    const segments = layOutRow(
      [
        entry('late', '2027-03-02T15:00/2027-03-02T16:00'),
        entry('early', '2027-03-02T08:00/2027-03-02T09:00'),
        entry('trip', '2027-03-02/2027-03-05'),
        entry('fair', '2027-03-02/2027-03-04'),
        entry('party', '2027-03-04T20:00/2027-03-05T02:00'),
      ],
      MONDAY,
      7,
    );
    expect(lanes(segments)).toEqual({ trip: '1-3 @0', fair: '1-2 @1', party: '3-4 @1', early: '1-1 @2', late: '1-1 @3' });
  });

  it('cuts at the edges of the week, and says so', () => {
    const [segment] = layOutRow([entry('long', '2027-02-20/2027-03-20')], MONDAY, 7);
    expect(segment).toMatchObject({ from: 0, to: 6, before: true, after: true });
    expect(layOutRow([entry('before', '2027-02-27/2027-03-01'), entry('after', '2027-03-08T00:00/2027-03-08T01:00')], MONDAY, 7)).toEqual([]);
  });

  it('puts thousands of entries of one day in order, in the time of a few (R-SEC-24)', () => {
    const count = 20_000;
    const start = Temporal.PlainDateTime.from('2027-03-02T00:00');
    const end = Temporal.PlainDateTime.from('2027-03-02T12:00');
    const entries = Array.from({ length: count }, (_, i): CalendarEntry => ({ id: String(i), title: '', start, end, allDay: false }));
    const began = performance.now();
    const segments = layOutRow([...entries, entry('trip', '2027-03-01/2027-03-04')], MONDAY, 7);
    // Each used to look for its place from the first lane on: two hundred million steps.
    expect(performance.now() - began).toBeLessThan(1_000);
    expect(segments.map(({ lane }) => lane)).toEqual(Array.from({ length: count + 1 }, (_, lane) => lane));
  });

  it('never gives two entries the same lane on the same day', () => {
    // A pseudo-random sequence, the same at every run (Park and Miller).
    let seed = 1;
    const random = (below: number) => (seed = (seed * 48_271) % 2_147_483_647) % below;
    const entries = Array.from({ length: 300 }, (_, i) => {
      const start = Temporal.PlainDateTime.from('2027-02-25').add({ hours: random(300) });
      const allDay = random(3) === 0;
      const from = allDay ? start.with({ hour: 0 }) : start;
      return { id: String(i), title: '', start: from, end: from.add(allDay ? { days: 1 + random(5) } : { hours: random(40) }), allDay };
    });
    const seen = new Set<string>();
    for (const segment of layOutRow(entries, MONDAY, 7)) {
      for (let day = segment.from; day <= segment.to; day++) {
        const place = `${String(day)}@${String(segment.lane)}`;
        expect(seen.has(place), place).toBe(false);
        seen.add(place);
      }
    }
  });
});

describe('a week without room for all', () => {
  const crowded = [
    entry('a', '2027-03-01/2027-03-04'),
    entry('b', '2027-03-01/2027-03-04'),
    entry('c', '2027-03-01/2027-03-04'),
    entry('d', '2027-03-02T09:00/2027-03-02T10:00'),
  ];

  it('keeps everything that fits', () => {
    const { shown, hidden } = fitRow(layOutRow(crowded, MONDAY, 7), 7, 4);
    expect(shown).toHaveLength(4);
    expect(hidden).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it('gives up the last lane to say how many are left out, in every day of the bar that was there', () => {
    // Tuesday has four lanes for three: "c" makes way for "2 more", on
    // Monday and Wednesday too, where it would have fitted.
    const { shown, hidden } = fitRow(layOutRow(crowded, MONDAY, 7), 7, 3);
    expect(shown.map((s) => s.entry.id)).toEqual(['a', 'b']);
    expect(hidden).toEqual([1, 2, 1, 0, 0, 0, 0]);
  });

  it('leaves out the background first, bars included', () => {
    const [a, b, c, d] = crowded.map((one) => (one.id === 'd' ? one : { ...one, background: true }));
    if (a === undefined || b === undefined || c === undefined || d === undefined) throw new Error('Four entries');
    const { shown, hidden } = fitRow(layOutRow([a, b, c, d], MONDAY, 7), 7, 2);
    expect(shown.map((s) => s.entry.id)).toEqual(['d']);
    expect(hidden).toEqual([3, 3, 3, 0, 0, 0, 0]);
  });

  it('says only how many when there is a single lane', () => {
    expect(fitRow(layOutRow(crowded, MONDAY, 7), 7, 1)).toEqual({ shown: [], hidden: [3, 4, 3, 0, 0, 0, 0] });
  });
});

describe('a day of the time grid', () => {
  const columns = (entries: CalendarEntry[]) =>
    Object.fromEntries(layOutDay(entries, MONDAY, 30).map((b) => [b.entry.id, `${String(b.column)}+${String(b.span)}/${String(b.of)}`]));

  it('gives the full width to entries that follow each other', () => {
    expect(columns([entry('a', '2027-03-01T09:00/2027-03-01T10:00'), entry('b', '2027-03-01T10:00/2027-03-01T11:00')])).toEqual({ a: '0+1/1', b: '0+1/1' });
  });

  it('shares the width between entries that overlap, and widens over free columns', () => {
    expect(
      columns([
        entry('long', '2027-03-01T09:00/2027-03-01T12:00'),
        entry('one', '2027-03-01T09:00/2027-03-01T10:00'),
        entry('two', '2027-03-01T09:30/2027-03-01T10:00'),
        entry('late', '2027-03-01T11:00/2027-03-01T12:00'),
      ]),
    ).toEqual({ long: '0+1/3', one: '1+1/3', two: '2+1/3', late: '1+2/3' });
  });

  it('cuts at midnight, in both days', () => {
    const night = entry('night', '2027-03-01T22:00/2027-03-02T06:00');
    expect(layOutDay([night], MONDAY, 30)[0]).toMatchObject({ top: 1320, bottom: 1440, before: false, after: true });
    expect(layOutDay([night], MONDAY + 1, 30)[0]).toMatchObject({ top: 0, bottom: 360, before: true, after: false });
    expect(layOutDay([night], MONDAY + 2, 30)).toEqual([]);
    expect(layOutDay([entry('evening', '2027-03-01T22:00/2027-03-02T00:00')], MONDAY, 30)[0]).toMatchObject({ top: 1320, bottom: 1440, after: false });
  });

  it('draws no entry shorter than the least length, nor past the end of the day', () => {
    const blocks = layOutDay([entry('call', '2027-03-01T09:00/2027-03-01T09:05'), entry('last', '2027-03-01T23:55/2027-03-01T23:59'), entry('back', '2027-03-01T02:30/2027-03-01T02:10')], MONDAY, 30);
    expect(blocks.map((b) => [b.entry.id, b.top, b.bottom])).toEqual([
      ['back', 150, 180],
      ['call', 540, 570],
      ['last', 1410, 1440],
    ]);
  });

  it('never draws two entries over each other', () => {
    let seed = 7;
    const random = (below: number) => (seed = (seed * 48_271) % 2_147_483_647) % below;
    const entries = Array.from({ length: 120 }, (_, i) => {
      const start = Temporal.PlainDateTime.from('2027-03-01').add({ minutes: random(1400) });
      return { id: String(i), title: '', start, end: start.add({ minutes: random(200) }), allDay: false };
    });
    const blocks = layOutDay(entries, MONDAY, 30);
    expect(blocks).toHaveLength(120);
    for (const [i, a] of blocks.entries()) {
      expect(a.column + a.span).toBeLessThanOrEqual(a.of);
      for (const b of blocks.slice(i + 1)) {
        const apart = a.bottom <= b.top || b.bottom <= a.top || (a.column + a.span) / a.of <= b.column / b.of || (b.column + b.span) / b.of <= a.column / a.of;
        expect(apart, `${a.entry.id} and ${b.entry.id}`).toBe(true);
      }
    }
  });
});
