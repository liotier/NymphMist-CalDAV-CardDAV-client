// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Free/busy (4.9): the busy times that a server tells (R-DATA-71), and the
// time that events take and leave (R-DATA-70).

import { describe, expect, it } from 'vitest';
import { busyEvents, freeSpans, readFreeBusy, takesTime } from '../../src/calendar/free-busy.js';

const at = (instant: string): number => Date.parse(instant) / 1000;
const answer = (...lines: readonly string[]): string => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VFREEBUSY', ...lines, 'END:VFREEBUSY', 'END:VCALENDAR', ''].join('\r\n');

describe('busy times of a server', () => {
  it('reads the periods of every line, by end or by duration, in the order of time', () => {
    // The example of RFC 4791 section 7.10.1, and a longer one.
    const text = answer('DTSTART:20060104T140000Z', 'FREEBUSY;FBTYPE=BUSY-TENTATIVE:20060104T150000Z/PT1H', 'FREEBUSY:20060104T190000Z/PT1H,20060103T080000Z/20060103T083000Z');
    expect(readFreeBusy(text)).toEqual([
      { start: at('2006-01-03T08:00:00Z'), end: at('2006-01-03T08:30:00Z'), tentative: false },
      { start: at('2006-01-04T15:00:00Z'), end: at('2006-01-04T16:00:00Z'), tentative: true },
      { start: at('2006-01-04T19:00:00Z'), end: at('2006-01-04T20:00:00Z'), tentative: false },
    ]);
  });

  it('leaves out free times, and takes a kind it does not know for busy', () => {
    const text = answer('FREEBUSY;FBTYPE=FREE:20270104T090000Z/PT1H', 'FREEBUSY;FBTYPE=X-GARDENING:20270104T100000Z/PT1H', 'FREEBUSY;FBTYPE=BUSY-UNAVAILABLE:20270104T120000Z/PT1H');
    expect(readFreeBusy(text).map(({ start, tentative }) => [start, tentative])).toEqual([
      [at('2027-01-04T10:00:00Z'), false],
      [at('2027-01-04T12:00:00Z'), false],
    ]);
  });

  it('leaves out what is no period: a local time, an end before the start, words', () => {
    expect(readFreeBusy(answer('FREEBUSY:20270104T090000/PT1H', 'FREEBUSY:20270104T090000Z/20270104T080000Z', 'FREEBUSY:always', 'FREEBUSY:'))).toEqual([]);
    expect(readFreeBusy(answer())).toEqual([]);
  });

  it('makes of each period an event without a title, the same at each reading', () => {
    const [sure, perhaps] = busyEvents(readFreeBusy(answer('FREEBUSY:20270104T090000Z/PT1H,20270104T090000Z/PT1H', 'FREEBUSY;FBTYPE=BUSY-TENTATIVE:20270105T090000Z/PT30M')));
    expect(sure).toEqual({
      uid: '20270104T090000Z-20270104T100000Z',
      text: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'UID:20270104T090000Z-20270104T100000Z', 'DTSTAMP:20270104T090000Z', 'DTSTART:20270104T090000Z', 'DTEND:20270104T100000Z', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'),
    });
    expect(perhaps?.text).toContain('STATUS:TENTATIVE');
    expect(busyEvents(readFreeBusy(answer('FREEBUSY:20270104T090000Z/PT1H,20270104T090000Z/PT1H')))).toHaveLength(1);
  });
});

describe('the user\'s own time (R-DATA-70)', () => {
  const time = (text: string) => Temporal.PlainDateTime.from(`2027-01-04T${text}`);
  const span = (from: string, to: string) => ({ start: time(from), end: time(to) });
  const free = (busy: readonly [string, string][], least = 30) => freeSpans(span('09:00', '18:00'), busy.map(([from, to]) => span(from, to)), least).map(({ start, end }) => `${start.toPlainTime().toString({ smallestUnit: 'minute' })}-${end.toPlainTime().toString({ smallestUnit: 'minute' })}`);

  it('is not taken by an event that is transparent or cancelled', () => {
    expect(takesTime({ transparent: false, status: undefined })).toBe(true);
    expect(takesTime({ transparent: false, status: 'tentative' })).toBe(true);
    expect(takesTime({ transparent: true, status: 'confirmed' })).toBe(false);
    expect(takesTime({ transparent: false, status: 'cancelled' })).toBe(false);
    expect(takesTime({ transparent: false, status: 'confirmed', answer: 'NEEDS-ACTION' })).toBe(true);
    expect(takesTime({ transparent: false, status: 'confirmed', answer: 'DECLINED' })).toBe(false);
  });

  it('is what events leave of a day, whatever their order and their overlaps', () => {
    expect(free([])).toEqual(['09:00-18:00']);
    expect(free([['14:00', '15:00'], ['10:00', '12:00'], ['11:00', '11:30']])).toEqual(['09:00-10:00', '12:00-14:00', '15:00-18:00']);
    expect(free([['08:00', '09:30'], ['17:00', '19:00'], ['07:00', '08:00'], ['20:00', '21:00']])).toEqual(['09:30-17:00']);
    expect(free([['00:00', '23:59']])).toEqual([]);
  });

  it('leaves out the rests that are too short', () => {
    expect(free([['09:20', '10:00'], ['10:30', '17:31']])).toEqual(['10:00-10:30']);
    expect(free([['09:20', '10:00'], ['10:30', '17:31']], 15)).toEqual(['09:00-09:20', '10:00-10:30', '17:31-18:00']);
  });
});
