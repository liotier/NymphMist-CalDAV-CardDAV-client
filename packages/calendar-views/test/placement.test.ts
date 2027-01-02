// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { epochDay } from '../src/dates.js';
import type { CalendarPlacement } from '../src/model.js';
import { dragged, drawn, type Grip, type Place, pointed, samePlacement, type Step, stepped } from '../src/placement.js';

/** "2027-03-01/2027-03-03" for whole days, "2027-03-01T09:00/2027-03-01T10:00" for times. */
function at(when: string): CalendarPlacement {
  const [start = '', end = ''] = when.split('/');
  return { start: Temporal.PlainDateTime.from(start), end: Temporal.PlainDateTime.from(end), allDay: !start.includes('T') };
}

function text({ start, end, allDay }: CalendarPlacement): string {
  const write = (time: Temporal.PlainDateTime) => (allDay ? time.toPlainDate().toString() : time.toString({ smallestUnit: 'minute' }));
  return `${write(start)}/${write(end)}`;
}

/** "2027-03-01T09:10" among the hours, "2027-03-01" among the days. */
function place(where: string): Place {
  const [day = '', time] = where.split('T');
  const [hour = 0, minute = 0] = (time ?? '').split(':').map(Number);
  return { day: epochDay(Temporal.PlainDate.from(day)), minute: time === undefined ? undefined : hour * 60 + minute };
}

describe('an entry dragged (R-UX-10)', () => {
  it.each<[string, string, Grip, string, string, string]>([
    ['to another time, by quarters of an hour', '2027-03-01T09:00/2027-03-01T10:00', 'whole', '2027-03-01T09:20', '2027-03-01T11:02', '2027-03-01T10:45/2027-03-01T11:45'],
    ['to another day, a little askew: its odd minutes stay', '2027-03-01T09:10/2027-03-01T10:00', 'whole', '2027-03-01T09:20', '2027-03-03T09:26', '2027-03-03T09:10/2027-03-03T10:00'],
    ['to another time: its odd minutes go, its length stays', '2027-03-01T09:10/2027-03-01T10:00', 'whole', '2027-03-01T09:20', '2027-03-01T09:30', '2027-03-01T09:15/2027-03-01T10:05'],
    ['above midnight: it starts with the day', '2027-03-02T01:00/2027-03-02T02:00', 'whole', '2027-03-02T01:50', '2027-03-02T00:10', '2027-03-02T00:00/2027-03-02T01:00'],
    ['below midnight: it ends on the next day', '2027-03-01T22:00/2027-03-01T23:00', 'whole', '2027-03-01T22:10', '2027-03-01T23:59', '2027-03-01T23:45/2027-03-02T00:45'],
    ['by its second day', '2027-03-01T22:00/2027-03-02T07:00', 'whole', '2027-03-02T03:00', '2027-03-04T04:00', '2027-03-03T23:00/2027-03-04T08:00'],
    ['from the hours to the whole days', '2027-03-01T09:00/2027-03-01T10:00', 'whole', '2027-03-01T09:20', '2027-03-02', '2027-03-02/2027-03-03'],
    ['from the hours of two days to the whole days', '2027-03-01T22:00/2027-03-02T07:00', 'whole', '2027-03-02T03:00', '2027-03-04', '2027-03-03/2027-03-05'],
    ['from the whole days to the hours', '2027-03-01/2027-03-04', 'whole', '2027-03-02', '2027-03-02T14:20', '2027-03-02T14:15/2027-03-02T15:15'],
    ['from the whole days to the last hour', '2027-03-01/2027-03-02', 'whole', '2027-03-01', '2027-03-01T23:50', '2027-03-01T23:00/2027-03-02T00:00'],
    ['among whole days', '2027-03-01/2027-03-04', 'whole', '2027-03-02', '2027-02-28', '2027-02-27/2027-03-02'],
    ['among days, with its times', '2027-03-01T09:10/2027-03-01T10:00', 'whole', '2027-03-01', '2027-04-02', '2027-04-02T09:10/2027-04-02T10:00'],
    ['of more than a day, to the hours: its times stay', '2027-03-01T09:00/2027-03-03T10:00', 'whole', '2027-03-01', '2027-03-02T14:20', '2027-03-02T09:00/2027-03-04T10:00'],
    ['by its end', '2027-03-01T09:00/2027-03-01T10:00', 'end', '2027-03-01T09:58', '2027-03-01T11:28', '2027-03-01T09:00/2027-03-01T11:30'],
    ['by its end, which was at midnight', '2027-03-01T22:00/2027-03-02T00:00', 'end', '2027-03-01T23:55', '2027-03-01T23:26', '2027-03-01T22:00/2027-03-01T23:30'],
    ['by its end, to the next day', '2027-03-01T22:00/2027-03-01T23:00', 'end', '2027-03-01T23:00', '2027-03-02T01:00', '2027-03-01T22:00/2027-03-02T01:00'],
    ['by its end, above its start: a quarter of an hour is left', '2027-03-01T09:00/2027-03-01T10:00', 'end', '2027-03-01T09:58', '2027-03-01T07:00', '2027-03-01T09:00/2027-03-01T09:15'],
    ['by its start', '2027-03-01T09:00/2027-03-01T10:00', 'start', '2027-03-01T09:02', '2027-03-01T08:20', '2027-03-01T08:15/2027-03-01T10:00'],
    ['by its start, above the hours: from midnight', '2027-03-01T09:00/2027-03-01T10:00', 'start', '2027-03-01T09:02', '2027-03-01', '2027-03-01T00:00/2027-03-01T10:00'],
    ['by its start, below its end', '2027-03-01T09:00/2027-03-01T10:00', 'start', '2027-03-01T09:02', '2027-03-01T14:00', '2027-03-01T09:45/2027-03-01T10:00'],
    ['by its last day', '2027-03-01/2027-03-04', 'end', '2027-03-03', '2027-03-05', '2027-03-01/2027-03-06'],
    ['by its last day, before the first: one day is left', '2027-03-03/2027-03-05', 'end', '2027-03-04', '2027-03-01', '2027-03-03/2027-03-04'],
    ['by its first day', '2027-03-03/2027-03-05', 'start', '2027-03-03', '2027-03-02', '2027-03-02/2027-03-05'],
    ['by its first day, after the last', '2027-03-03/2027-03-05', 'start', '2027-03-03', '2027-03-08', '2027-03-04/2027-03-05'],
    ['by its last day, with times: it still ends after it starts', '2027-03-01T22:00/2027-03-03T07:00', 'end', '2027-03-03', '2027-03-01', '2027-03-01T22:00/2027-03-02T07:00'],
    ['by its last day, down to one', '2027-03-01T09:00/2027-03-03T10:00', 'end', '2027-03-03', '2027-02-28', '2027-03-01T09:00/2027-03-01T10:00'],
  ])('%s', (_what, entry, grip, from, to, expected) => {
    expect(text(dragged(at(entry), grip, place(from), place(to)))).toBe(expected);
  });

  it.each<[string, Grip, string]>([
    ['2027-03-01T09:10/2027-03-01T09:15', 'whole', '2027-03-01T09:12'],
    // Shorter than what a drag leaves: pressed without moving, it does not grow.
    ['2027-03-01T09:10/2027-03-01T09:15', 'end', '2027-03-01T09:14'],
    ['2027-03-01T09:10/2027-03-01T09:15', 'start', '2027-03-01T09:11'],
    ['2027-03-01T09:00/2027-03-01T09:00', 'end', '2027-03-01T09:00'],
    ['2027-03-01/2027-03-02', 'end', '2027-03-01'],
  ])('stays as it is where it was: %s by %s', (entry, grip, from) => {
    expect(samePlacement(dragged(at(entry), grip, place(from), place(from)), at(entry))).toBe(true);
  });
});

describe('a new entry drawn on free time', () => {
  it.each<[string, string, string, string]>([
    ['by quarters of an hour, the nearest to the pointer', '2027-03-01T09:56', '2027-03-01T11:34', '2027-03-01T10:00/2027-03-01T11:30'],
    ['upwards', '2027-03-01T11:34', '2027-03-01T09:56', '2027-03-01T10:00/2027-03-01T11:30'],
    ['for a quarter of an hour at least', '2027-03-01T10:02', '2027-03-01T10:04', '2027-03-01T10:00/2027-03-01T10:15'],
    ['to the end of a day', '2027-03-01T22:00', '2027-03-01T24:00', '2027-03-01T22:00/2027-03-02T00:00'],
    ['at the end of a day, not on the next one', '2027-03-01T23:55', '2027-03-01T23:59', '2027-03-01T23:45/2027-03-02T00:00'],
    ['at the start of a day, not on the one before', '2027-03-01T00:04', '2027-03-01T00:00', '2027-03-01T00:00/2027-03-01T00:15'],
    ['over a night', '2027-03-01T22:00', '2027-03-02T07:00', '2027-03-01T22:00/2027-03-02T07:00'],
    ['over a night, from its end', '2027-03-02T07:00', '2027-03-01T22:00', '2027-03-01T22:00/2027-03-02T07:00'],
    ['over days', '2027-03-01', '2027-03-03', '2027-03-01/2027-03-04'],
    ['over days, backwards', '2027-03-03', '2027-03-01', '2027-03-01/2027-03-04'],
    ['on one day', '2027-03-01', '2027-03-01', '2027-03-01/2027-03-02'],
    ['from the hours to the whole days', '2027-03-01T10:00', '2027-03-02', '2027-03-01/2027-03-03'],
    ['from the whole days, a little too low', '2027-03-01', '2027-03-02T00:20', '2027-03-01/2027-03-03'],
  ])('%s', (_what, from, to, expected) => {
    expect(text(drawn(place(from), place(to)))).toBe(expected);
  });

  it.each<[string, string, string]>([
    ['an hour, from the half hour that holds the place', '2027-03-01T10:44', '2027-03-01T10:30/2027-03-01T11:30'],
    ['the last hour of a day', '2027-03-01T23:50', '2027-03-01T23:00/2027-03-02T00:00'],
    ['the day, where it has no hours', '2027-03-01', '2027-03-01/2027-03-02'],
  ])('takes %s', (_what, where, expected) => {
    expect(text(pointed(place(where)))).toBe(expected);
  });
});

describe('an entry moved with the keyboard (R-UX-10)', () => {
  it.each<[string, string, 'whole' | 'end', Step, string]>([
    ['a day later', '2027-03-31T09:10/2027-03-31T10:00', 'whole', { days: 1 }, '2027-04-01T09:10/2027-04-01T10:00'],
    ['a week earlier', '2027-03-01/2027-03-03', 'whole', { days: -7 }, '2027-02-22/2027-02-24'],
    ['to the next quarter', '2027-03-01T09:10/2027-03-01T10:00', 'whole', { minutes: 1 }, '2027-03-01T09:15/2027-03-01T10:05'],
    ['to the quarter before', '2027-03-01T09:10/2027-03-01T10:00', 'whole', { minutes: -1 }, '2027-03-01T09:00/2027-03-01T09:50'],
    ['from one quarter to the next', '2027-03-01T09:15/2027-03-01T10:15', 'whole', { minutes: 1 }, '2027-03-01T09:30/2027-03-01T10:30'],
    ['from midnight to the day before', '2027-03-01T00:00/2027-03-01T01:00', 'whole', { minutes: -1 }, '2027-02-28T23:45/2027-03-01T00:45'],
    ['whole days: no quarters', '2027-03-01/2027-03-02', 'whole', { minutes: 1 }, '2027-03-01/2027-03-02'],
    ['longer', '2027-03-01T09:00/2027-03-01T10:00', 'end', { minutes: 1 }, '2027-03-01T09:00/2027-03-01T10:15'],
    ['shorter', '2027-03-01T09:00/2027-03-01T10:00', 'end', { minutes: -1 }, '2027-03-01T09:00/2027-03-01T09:45'],
    ['not shorter than a quarter of an hour', '2027-03-01T09:00/2027-03-01T09:15', 'end', { minutes: -1 }, '2027-03-01T09:00/2027-03-01T09:15'],
    ['shorter still, longer', '2027-03-01T09:00/2027-03-01T09:05', 'end', { minutes: 1 }, '2027-03-01T09:00/2027-03-01T09:15'],
    ['a day longer', '2027-03-01/2027-03-02', 'end', { days: 1 }, '2027-03-01/2027-03-03'],
    ['not shorter than a day', '2027-03-01/2027-03-02', 'end', { days: -1 }, '2027-03-01/2027-03-02'],
  ])('%s', (_what, entry, grip, step, expected) => {
    expect(text(stepped(at(entry), grip, step))).toBe(expected);
  });
});
