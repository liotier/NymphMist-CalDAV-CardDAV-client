// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Events made to stop the application, each beside an ordinary one
// (R-SEC-24): whatever it asks for, the other is shown, found and rings, and
// nobody waits. Most of them once took seconds, or the memory of the page,
// or left the calendar empty.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EventDirectory, MAX_A_DAY, type Occurrence } from '../../src/calendar/directory.js';
import { hrefKey } from '../../src/dav/href.js';
import type { StoredObject } from '../../src/sync/store.js';

const WORK = '/dav/alice/work/';
const NOW = Date.parse('2027-01-02T12:00:00Z');
const ME = 'alice@example.org';
const MONTH = { from: Temporal.PlainDate.from('2027-01-01'), to: Temporal.PlainDate.from('2027-02-01'), timeZone: 'Europe/Paris' };

/** Generous, since test machines are slow: most take some milliseconds. */
const LIMIT_MS = 2_000;

function calendar(...lines: readonly string[]): string {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', ...lines, 'END:VCALENDAR', ''].join('\r\n');
}

function vevent(summary: string, ...lines: readonly string[]): string[] {
  return ['BEGIN:VEVENT', `UID:${summary}`, `SUMMARY:${summary}`, `ATTENDEE:mailto:${ME}`, ...lines, 'END:VEVENT'];
}

const valarm = (trigger: string): string[] => ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${trigger}`, 'END:VALARM'];
const fixture = (name: string): string => readFileSync(new URL(`../../../../test/fixtures/hostile/${name}.ics`, import.meta.url), 'utf8');
const object = (name: string, text: string): StoredObject => ({ url: `https://dav.example${WORK}${name}.ics`, etag: '"1"', text });
const times = (count: number, text: string): string => Array.from({ length: count }, () => text).join(',');
const upTo = (count: number): string => Array.from({ length: count }, (_, i) => String(i)).join(',');
/** A date of each year until 9999, as often as needed. */
const dates = (count: number): string => Array.from({ length: count }, (_, i) => `${String(1 + ((i * 7) % 9_998)).padStart(4, '0')}0615T120000`).join(',');

const TEN = 'DTSTART;TZID=Europe/Paris:20270106T100000';
const DENTIST = object('dentist', calendar(...vevent('Dentist', TEN, 'DURATION:PT1H', ...valarm('-PT15M'))));

/** A hostile event, its occurrences in the month and what is said of them. */
type Case = readonly [what: string, text: string, occurrences: number, issue?: string];

const CASES: readonly Case[] = [
  ['a duration beyond time', fixture('duration-beyond-time'), 1, 'end'],
  ['a duration beyond time, in UTC', calendar(...vevent('Endless', 'DTSTART:20270106T090000Z', 'DURATION:P999999999D')), 1, 'end'],
  ['a duration beyond time, floating', calendar(...vevent('Endless', 'DTSTART:20270106T090000', 'DURATION:P999999999D')), 1, 'end'],
  ['a duration beyond time, for whole days', calendar(...vevent('Endless', 'DTSTART;VALUE=DATE:20270106', 'DURATION:P999999999D')), 1, 'end'],
  ['a duration of ten thousand years', calendar(...vevent('Endless', TEN, 'DURATION:P3650000D')), 1],
  ['a million years between two months', fixture('months-apart'), 1],
  ['a thousand million years between two', calendar(...vevent('Endless', TEN, 'RRULE:FREQ=YEARLY;INTERVAL=999999999')), 1],
  ['the same in another calendar', calendar(...vevent('Endless', TEN, 'RRULE:RSCALE=CHINESE;FREQ=MONTHLY;INTERVAL=999999999')), 1],
  ['every second of the year', fixture('every-second'), 0],
  ['every second', calendar(...vevent('Endless', TEN, 'RRULE:FREQ=SECONDLY')), MAX_A_DAY, 'incomplete'],
  ['the same value hundreds of times', calendar(...vevent('Endless', TEN, `RRULE:FREQ=MONTHLY;BYHOUR=${times(732, '10')};BYMINUTE=${times(732, '0')};BYSECOND=${times(732, '0')}`)), 1],
  ['one of all the seconds of each day', calendar(...vevent('Endless', TEN, `RRULE:FREQ=DAILY;BYHOUR=${upTo(24)};BYMINUTE=${upTo(60)};BYSECOND=${upTo(60)};BYSETPOS=1`)), 26],
  ['five hundred rules that match nothing', calendar(...vevent('Endless', TEN, ...Array.from({ length: 500 }, () => 'RRULE:FREQ=SECONDLY;BYMONTH=2;BYMONTHDAY=30'))), 1],
  ['dates in every year', calendar(...vevent('Endless', TEN, `RDATE;TZID=Europe/Paris:${dates(3_000)}`)), 1, 'incomplete'],
  ['more exceptions than are read', calendar(...vevent('Endless', TEN, 'RRULE:FREQ=DAILY', `EXDATE;TZID=Europe/Paris:${times(100_001, '20270107T100000')}`)), 0],
  ['alarms centuries apart', fixture('alarms-far-apart'), 27],
  ['a zone that changes every second', fixture('changing-zone'), 4, 'unknown-zone'],
  [
    'a zone that changes two thousand times',
    calendar(
      'BEGIN:VTIMEZONE',
      'TZID:Endless zone',
      ...Array.from({ length: 1_900 }, (_, i) => ['BEGIN:STANDARD', `DTSTART:${String(100 + i).padStart(4, '0')}0101T000000`, 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'END:STANDARD']).flat(),
      'END:VTIMEZONE',
      ...vevent('Endless', 'DTSTART;TZID=Endless zone:20270106T100000', `RDATE;TZID=Endless zone:${dates(30_000)}`),
    ),
    1,
    'incomplete',
  ],
  ['a zone for each of its dates', calendar(...vevent('Endless', TEN, ...Array.from({ length: 5_000 }, (_, i) => `RDATE;TZID=/nowhere/a/b/Zone${String(i)}:20270107T100000`))), 2],
];

describe('an event made to stop the application, beside an ordinary one (R-SEC-24)', () => {
  it.each(CASES.map(([what, text, count, issue]) => ({ what, text, count, issue })))('$what', ({ text, count, issue }) => {
    const events = new EventDirectory();
    const inTime = <T>(compute: () => T): T => {
      const began = performance.now();
      const result = compute();
      expect(performance.now() - began).toBeLessThan(LIMIT_MS);
      return result;
    };
    const parted = (occurrences: readonly Occurrence[]) => ({
      hostile: occurrences.filter(({ summary }) => summary.startsWith('Endless')),
      ordinary: occurrences.filter(({ summary }) => summary === 'Dentist').length,
    });

    inTime(() => events.apply(WORK, { upserts: [object('endless', text), DENTIST] }));

    const view = parted(inTime(() => events.occurrences(MONTH)));
    expect(view.ordinary).toBe(1);
    expect(view.hostile).toHaveLength(count);
    expect([...new Set(view.hostile.flatMap((occurrence) => [...occurrence.issues]))]).toEqual(issue === undefined ? [] : [issue]);
    // What is not there is counted above the view, not silently lost.
    expect(events.unreadable(WORK, MONTH).map(({ id }) => id)).toEqual(count === 0 ? [hrefKey(`https://dav.example${WORK}endless.ics`)] : []);

    const found = inTime(() => events.search({ text: 'e', timeZone: 'Europe/Paris', now: NOW }));
    expect(found.events).toBe(2);
    expect(parted(found.coming).ordinary).toBe(1);

    const ringing = inTime(() => events.reminders({ from: Date.parse('2027-01-06T08:00:00Z'), to: Date.parse('2027-01-06T09:00:00Z'), timeZone: 'Europe/Paris' }));
    expect(ringing.map(({ occurrence }) => occurrence.summary)).toContain('Dentist');

    const meetings = inTime(() => events.meetings({ addresses: [ME], timeZone: 'Europe/Paris', now: NOW, limit: 10 }));
    expect(parted(meetings.coming.map(({ occurrence }) => occurrence)).ordinary).toBe(1);
  });
});
