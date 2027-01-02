// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The repetitions that the editor offers (5.1): what is read as a pattern and
// what stays custom (R-DATA-26), and how a pattern is written and follows
// its event (R-DATA-25).

import { describe, expect, it } from 'vitest';
import { wallToDate } from '../../src/calendar/civil.js';
import { expandRule } from '../../src/calendar/expand.js';
import { fitPattern, movePattern, readPattern, withRuleEnd, writePattern, type RepeatPattern } from '../../src/calendar/pattern.js';
import { parseRule } from '../../src/calendar/rule.js';
import { formatDuration, formatOffset, formatTime, readDuration, readTime, type TimeValue } from '../../src/calendar/values.js';
import { platformZone } from '../../src/calendar/zones.js';

const PARIS = platformZone('Europe/Paris');
const time = (text: string, tzid?: string): TimeValue => {
  const value = readTime(text, tzid);
  if (value === undefined) throw new Error(text);
  return value;
};
const TUESDAY = time('20270112T100000', 'Europe/Paris');
const read = (rule: string, start = TUESDAY): RepeatPattern | undefined => readPattern(parseRule(rule), start, PARIS);
const rewritten = (rule: string, start = TUESDAY): string | undefined => {
  const pattern = read(rule, start);
  return pattern === undefined ? undefined : writePattern(pattern, start, PARIS);
};

describe('rules read as patterns', () => {
  it.each([
    ['FREQ=DAILY', 'FREQ=DAILY'],
    ['FREQ=DAILY;INTERVAL=3;COUNT=5', 'FREQ=DAILY;COUNT=5;INTERVAL=3'],
    ['FREQ=WEEKLY', 'FREQ=WEEKLY;BYDAY=TU'],
    ['FREQ=WEEKLY;INTERVAL=2;BYDAY=TH,TU;WKST=SU', 'FREQ=WEEKLY;INTERVAL=2;WKST=SU;BYDAY=TU,TH'],
    ['FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR', 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'],
    ['FREQ=MONTHLY', 'FREQ=MONTHLY;BYMONTHDAY=12'],
    ['FREQ=MONTHLY;BYDAY=2TU', 'FREQ=MONTHLY;BYDAY=2TU'],
    ['FREQ=YEARLY', 'FREQ=YEARLY'],
    ['FREQ=YEARLY;BYMONTH=1;BYMONTHDAY=12', 'FREQ=YEARLY'],
    ['FREQ=YEARLY;BYMONTH=1;BYDAY=2TU', 'FREQ=YEARLY;BYMONTH=1;BYDAY=2TU'],
  ])('%s', (rule, written) => {
    expect(rewritten(rule)).toBe(written);
    const range = { from: TUESDAY.wall, to: TUESDAY.wall + 5 * 366 * 86_400, allDay: false };
    expect(expandRule(parseRule(written), TUESDAY.wall, range)).toEqual(expandRule(parseRule(rule), TUESDAY.wall, range));
  });

  it('counted from the end of the month', () => {
    expect(rewritten('FREQ=MONTHLY;BYDAY=-1SU', time('20270131T100000', 'Europe/Paris'))).toBe('FREQ=MONTHLY;BYDAY=-1SU');
    expect(rewritten('FREQ=MONTHLY;BYMONTHDAY=-1', time('20270131'))).toBe('FREQ=MONTHLY;BYMONTHDAY=-1');
    // The 29th and later are left out in short months, which "the last day" is not.
    expect(rewritten('FREQ=MONTHLY', time('20270131'))).toBe('FREQ=MONTHLY;BYMONTHDAY=31');
  });

  it.each([
    'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1',
    'FREQ=MONTHLY;BYMONTHDAY=1,15',
    'FREQ=MONTHLY;BYDAY=3TU',
    'FREQ=MONTHLY;BYDAY=TU',
    'FREQ=YEARLY;BYDAY=2TU',
    'FREQ=YEARLY;BYMONTHDAY=12',
    'FREQ=YEARLY;BYMONTH=1,6',
    'FREQ=YEARLY;BYWEEKNO=20',
    'FREQ=DAILY;INTERVAL=2;BYDAY=TU',
    'FREQ=DAILY;BYHOUR=9,17',
    'FREQ=HOURLY;INTERVAL=6',
    'RSCALE=GREGORIAN;FREQ=MONTHLY;SKIP=BACKWARD',
  ])('%s is a custom one (R-DATA-26)', (rule) => {
    expect(read(rule)).toBeUndefined();
  });

  it('end on a day in the zone of the event', () => {
    const until = (rule: string, start = TUESDAY) => {
      const end = read(rule, start)?.end;
      return end?.type === 'until' ? end.day.toString() : end?.type;
    };
    expect(until('FREQ=DAILY;UNTIL=20270120T225959Z')).toBe('2027-01-20');
    expect(until('FREQ=DAILY;UNTIL=20270120T230000Z')).toBe('2027-01-20');
    // Before 10:00 in Paris: the 20th is not in the series any more.
    expect(until('FREQ=DAILY;UNTIL=20270120T085959Z')).toBe('2027-01-19');
    expect(until('FREQ=DAILY;UNTIL=20270120T090000Z')).toBe('2027-01-20');
    expect(until('FREQ=DAILY;UNTIL=20270120', time('20270112'))).toBe('2027-01-20');
    expect(rewritten('FREQ=DAILY;UNTIL=20270720T090000Z')).toBe('FREQ=DAILY;UNTIL=20270720T215959Z');
    expect(rewritten('FREQ=DAILY;UNTIL=20270120', time('20270112'))).toBe('FREQ=DAILY;UNTIL=20270120');
    expect(rewritten('FREQ=DAILY;UNTIL=20270120T100000', time('20270112T100000'))).toBe('FREQ=DAILY;UNTIL=20270120T235959');
  });
});

describe('patterns and the start of their event', () => {
  const pattern = (change: Partial<RepeatPattern>): RepeatPattern => ({ frequency: 'WEEKLY', interval: 1, weekdays: [], weekStart: 0, on: 'date', end: { type: 'never' }, ...change });

  it('keep the weekday of the start among theirs', () => {
    expect(fitPattern(pattern({ weekdays: [0, 4] }), TUESDAY).weekdays).toEqual([0, 1, 4]);
    expect(fitPattern(pattern({ frequency: 'MONTHLY', weekdays: [0] }), TUESDAY).weekdays).toEqual([]);
  });

  it('say nothing of the month that the start contradicts', () => {
    const on = (value: RepeatPattern['on'], start: string, frequency: RepeatPattern['frequency'] = 'MONTHLY') => fitPattern(pattern({ frequency, on: value }), time(start)).on;
    expect(on('last-day', '20270131')).toBe('last-day');
    expect(on('last-day', '20270130')).toBe('date');
    expect(on('last-weekday', '20270125')).toBe('last-weekday');
    expect(on('last-weekday', '20270124')).toBe('weekday');
    // There is no fifth Friday in most months.
    expect(on('weekday', '20270129')).toBe('last-weekday');
    expect(on('weekday', '20270129', 'DAILY')).toBe('date');
  });

  it('follow it by as many days, their end too', () => {
    const moved = movePattern(pattern({ weekdays: [1, 6], end: { type: 'until', day: wallToDate(time('20270131').wall) } }), TUESDAY, { ...TUESDAY, wall: TUESDAY.wall + 2 * 86_400 });
    expect(moved.weekdays).toEqual([1, 3]);
    expect(moved.end).toMatchObject({ type: 'until' });
    expect(moved.end.type === 'until' && moved.end.day.toString()).toBe('2027-02-02');
  });

  it('get another end without touching what a custom rule says besides', () => {
    expect(withRuleEnd('FREQ=MONTHLY;COUNT=3;BYSETPOS=-1;BYDAY=MO,TU', 'COUNT=2')).toBe('FREQ=MONTHLY;COUNT=2;BYSETPOS=-1;BYDAY=MO,TU');
    expect(withRuleEnd('FREQ=DAILY;until=20270101', undefined)).toBe('FREQ=DAILY');
    expect(withRuleEnd('FREQ=DAILY', 'UNTIL=20270101')).toBe('FREQ=DAILY;UNTIL=20270101');
  });
});

describe('values written', () => {
  it('are read back the same', () => {
    for (const text of ['20270112T100000Z', '20270112T100000', '20270112', '19690101T000001Z']) expect(formatTime(time(text))).toBe(text);
    for (const text of ['PT15M', '-PT15M', 'P1D', '-P1DT2H', 'PT0S', 'P1DT1H1M1S', 'PT36H']) {
      const value = readDuration(text);
      if (value === undefined) throw new Error(text);
      expect(formatDuration(value)).toBe(text);
    }
    expect(readDuration('P2W')).toEqual({ days: 14, seconds: 0 });
  });

  it('write offsets of zones', () => {
    expect([3600, -12_600, 0, -1172].map(formatOffset)).toEqual(['+0100', '-0330', '+0000', '-001932']);
  });
});
