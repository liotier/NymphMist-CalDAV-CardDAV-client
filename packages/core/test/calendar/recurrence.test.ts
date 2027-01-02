// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Recurrence (R-DATA-25, R-DATA-26, ADR 0018). The occurrences of the
// fixtures are compared with those of an independent implementation (9.3),
// which test/reference/occurrences.py writes to recurrence/expected.json.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { civilOf, DAY_SECONDS, dayOf, wallToDate, wallToDateTime, weekdayOf } from '../../src/calendar/civil.js';
import { expandRule } from '../../src/calendar/expand.js';
import { parseRule, RuleError } from '../../src/calendar/rule.js';
import { occurrencesOf, readEvents, RecurrenceSet, type EventSeries } from '../../src/calendar/series.js';
import { readTime } from '../../src/calendar/values.js';
import { MAX_OCCURRENCES } from '../../src/calendar/work.js';
import { UTC, ZoneNames } from '../../src/calendar/zones.js';
import { parseComponent } from '../../src/model/content-line.js';

const FIXTURES = new URL('../../../../test/fixtures/', import.meta.url);

interface Expected {
  readonly files: Readonly<Record<string, { readonly window: readonly [string, string]; readonly occurrences: Readonly<Record<string, readonly (readonly [string, string])[]>> }>>;
  readonly rules: Readonly<Record<string, readonly string[]>>;
}
const expected = JSON.parse(readFileSync(new URL('recurrence/expected.json', FIXTURES), 'utf8')) as Expected;

/** `2027-03-14T09:00:00`, or `20270314T090000`, as a wall time. */
function wall(text: string): number {
  const value = readTime(text.replaceAll(/[-:]/gu, '').replace('Z', ''), undefined);
  if (value === undefined) throw new Error(`Not a time: ${text}`);
  return value.wall;
}

const dateTime = (value: number): string => wallToDateTime(value).toString({ smallestUnit: 'second' });

function eventsOf(text: string): EventSeries[] {
  return readEvents(parseComponent(text), new ZoneNames());
}

/** The occurrences of a series between two dates, written as the reference writes them, UTC being the zone of the display. */
function list(series: EventSeries, from: string, to: string): [string, string][] {
  const { occurrences } = occurrencesOf(series, { from: wall(from), to: wall(to), display: UTC });
  return occurrences
    .map(({ version, allDay, start, end }): [string, string] => {
      const write = (value: number): string => (allDay ? wallToDate(value).toString() : `${dateTime(value)}${version.start.type === 'floating' ? '' : 'Z'}`);
      return [write(start), write(end)];
    })
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

/** One event as a calendar object. */
function event(...lines: string[]): EventSeries {
  const [series] = eventsOf(['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:one', ...lines, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'));
  if (series === undefined) throw new Error('No event');
  return series;
}

/** The first occurrences of a rule. */
function first(rule: string, start: string, count: number, until = '20991231T000000'): string[] {
  const allDay = start.length === 8;
  const { walls } = expandRule(parseRule(rule), wall(start), { from: wall(start), to: wall(until), allDay });
  return walls.slice(0, count).map((value) => (allDay ? wallToDate(value).toString() : dateTime(value)));
}

describe('days', () => {
  it('agree with Temporal, leap years and centuries included', () => {
    for (let day = dayOf(1890, 1, 1); day < dayOf(2110, 1, 1); day += 13) {
      const date = Temporal.PlainDate.from({ year: 1970, month: 1, day: 1 }).add({ days: day });
      expect(civilOf(day)).toEqual({ year: date.year, month: date.month, day: date.day });
      expect(dayOf(date.year, date.month, date.day)).toBe(day);
      expect(weekdayOf(day)).toBe(date.dayOfWeek - 1);
    }
  });
});

describe('the occurrences of recurring fixtures match the independent reference (9.3, R-DATA-25)', () => {
  for (const [name, { window, occurrences }] of Object.entries(expected.files)) {
    it(name, () => {
      const events = new Map(eventsOf(readFileSync(new URL(name, FIXTURES), 'utf8')).map((series) => [series.uid, series]));
      expect([...events.keys()].sort()).toEqual(Object.keys(occurrences).sort());
      for (const [uid, reference] of Object.entries(occurrences)) {
        const series = events.get(uid);
        const to = uid.startsWith('short-') ? '1997-09-05' : window[1];
        expect(series === undefined ? [] : list(series, window[0], to), uid).toEqual(reference);
      }
    });
  }

  it('and so do those of rules drawn at random, whole or from the middle', () => {
    const entries = Object.entries(expected.rules);
    expect(entries.length).toBeGreaterThan(500);
    for (const [text, others] of entries) {
      const [start = '', rule = ''] = text.split(' ');
      const all = [start, ...others].map(wall);
      const to = (all.at(-1) ?? 0) + 1;
      expect(expandRule(parseRule(rule), wall(start), { from: wall(start), to, allDay: false }), text).toEqual({ walls: all, incomplete: false });
      const middle = all[Math.floor(all.length / 2)] ?? 0;
      expect(expandRule(parseRule(rule), wall(start), { from: middle, to, allDay: false }).walls, text).toEqual(all.filter((value) => value >= middle));
    }
  });
});

describe('where the reference departs from RFC 5545', () => {
  const paris = (time: string): string => `;TZID=Europe/Paris:${time}`;

  it('DTEND gives every occurrence the same exact duration, across a change of offset (section 3.8.5.3)', () => {
    const night = event(`DTSTART${paris('20270326T220000')}`, `DTEND${paris('20270327T060000')}`, 'RRULE:FREQ=DAILY;COUNT=3');
    expect(list(night, '2027-01-01', '2028-01-01')).toEqual([
      ['2027-03-26T21:00:00Z', '2027-03-27T05:00:00Z'],
      ['2027-03-27T21:00:00Z', '2027-03-28T05:00:00Z'],
      ['2027-03-28T20:00:00Z', '2027-03-29T04:00:00Z'],
    ]);
  });

  it('DURATION in days is nominal: a day may last 23 hours (section 3.3.6)', () => {
    const day = event(`DTSTART${paris('20270327T220000')}`, 'DURATION:P1D');
    expect(list(day, '2027-01-01', '2028-01-01')).toEqual([['2027-03-27T21:00:00Z', '2027-03-28T20:00:00Z']]);
  });

  it('a time that a clock change skips takes the offset before it, and never ends before it starts (section 3.3.5)', () => {
    const early = event(`DTSTART${paris('20270327T023000')}`, `DTEND${paris('20270327T030000')}`, 'RRULE:FREQ=DAILY;COUNT=2');
    expect(list(early, '2027-01-01', '2028-01-01')[1]).toEqual(['2027-03-28T01:30:00Z', '2027-03-28T02:00:00Z']);
  });

  it('DTSTART is the first occurrence and counts as one, even where the rule does not match it (section 3.3.10)', () => {
    // 2027-03-01 is a Monday.
    expect(first('FREQ=WEEKLY;BYDAY=TU;COUNT=3', '20270301T100000', 9)).toEqual(['2027-03-01T10:00:00', '2027-03-02T10:00:00', '2027-03-09T10:00:00']);
  });

  it('BYWEEKNO alone takes the weekday of DTSTART (section 3.3.10)', () => {
    expect(first('FREQ=YEARLY;BYWEEKNO=1', '20270106', 4)).toEqual(['2027-01-06', '2028-01-05', '2029-01-03', '2030-01-02']);
  });

  it('BYWEEKNO follows ISO 8601 at the turn of the year', () => {
    for (const week of [1, 52, 53]) {
      const found = new Set(first(`FREQ=YEARLY;BYWEEKNO=${String(week)};BYDAY=MO,TU,WE,TH,FR,SA,SU`, '20000101', 5000, '20990101').slice(1));
      for (let date = Temporal.PlainDate.from('2000-01-02'); date.year < 2099; date = date.add({ days: 1 })) {
        expect(found.has(date.toString()), `${date.toString()} in week ${String(week)}`).toBe(date.weekOfYear === week);
      }
    }
  });

  it('a series of times whose UNTIL or EXDATE is a date counts, or excludes, that whole day', () => {
    const series = event(`DTSTART${paris('20270301T100000')}`, 'RRULE:FREQ=DAILY;UNTIL=20270303', 'EXDATE;VALUE=DATE:20270302');
    expect(list(series, '2027-01-01', '2028-01-01').map(([start]) => start)).toEqual(['2027-03-01T09:00:00Z', '2027-03-03T09:00:00Z']);
  });
});

describe('RSCALE and SKIP (RFC 7529, R-DATA-26)', () => {
  it('an invalid date is left out, or moves back or forward', () => {
    const rule = (skip: string): string => `RSCALE=GREGORIAN;FREQ=MONTHLY;SKIP=${skip};COUNT=4`;
    expect(first(rule('OMIT'), '20140131', 4)).toEqual(['2014-01-31', '2014-03-31', '2014-05-31', '2014-07-31']);
    expect(first(rule('BACKWARD'), '20140131', 4)).toEqual(['2014-01-31', '2014-02-28', '2014-03-31', '2014-04-30']);
    expect(first(rule('FORWARD'), '20140131', 4)).toEqual(['2014-01-31', '2014-03-01', '2014-03-31', '2014-05-01']);
  });

  it('a 29 February goes on every year', () => {
    expect(first('RSCALE=GREGORIAN;FREQ=YEARLY;SKIP=BACKWARD', '20240229', 5)).toEqual(['2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
    expect(first('RSCALE=GREGORIAN;FREQ=YEARLY;SKIP=FORWARD', '20240229', 3)).toEqual(['2024-02-29', '2025-03-01', '2026-03-01']);
  });

  it('the Chinese New Year (section 4.3)', () => {
    expect(first('RSCALE=CHINESE;FREQ=YEARLY', '20130210', 5)).toEqual(['2013-02-10', '2014-01-31', '2015-02-19', '2016-02-08', '2017-01-28']);
  });

  it('a leap month: the Hebrew Adar I, which common years do not have', () => {
    // 5774, 5776 and 5779 are leap years; the month before Adar I is Shevat.
    expect(first('RSCALE=HEBREW;FREQ=YEARLY;BYMONTH=5L;BYMONTHDAY=8;SKIP=OMIT', '20140208', 3)).toEqual(['2014-02-08', '2016-02-17', '2019-02-13']);
    expect(first('RSCALE=HEBREW;FREQ=YEARLY;BYMONTH=5L;BYMONTHDAY=8;SKIP=FORWARD', '20140208', 3)).toEqual(['2014-02-08', '2015-02-27', '2016-02-17']);
    expect(first('RSCALE=HEBREW;FREQ=YEARLY;BYMONTH=5L;BYMONTHDAY=8;SKIP=BACKWARD', '20140208', 2)).toEqual(['2014-02-08', '2015-01-28']);
  });

  it('the corpus: RSCALE, an RDATE of periods, two EXDATE and a moved occurrence', () => {
    const [series] = eventsOf(readFileSync(new URL('corpus/recurrence-edge-cases.ics', FIXTURES), 'utf8'));
    // The 31 January, 1 March, 31 March, 1 May, 31 May and 1 July, less 31 March; 30 April and 28 February are not occurrences.
    expect(series === undefined ? [] : list(series, '2027-01-01', '2028-01-01')).toEqual([
      ['2027-01-31T09:00:00Z', '2027-01-31T10:00:00Z'],
      ['2027-03-01T08:00:00Z', '2027-03-01T10:00:00Z'],
      ['2027-03-01T09:00:00Z', '2027-03-01T10:00:00Z'],
      ['2027-04-15T08:00:00Z', '2027-04-15T10:00:00Z'],
      ['2027-04-16T08:00:00Z', '2027-04-16T11:00:00Z'],
      ['2027-05-01T08:00:00Z', '2027-05-01T09:00:00Z'],
      ['2027-05-31T08:00:00Z', '2027-05-31T09:00:00Z'],
      ['2027-07-01T08:00:00Z', '2027-07-01T09:00:00Z'],
    ]);
  });

  it('an unknown calendar shows the first occurrence, and says so', () => {
    const series = event('DTSTART:20270301T100000Z', 'RRULE:RSCALE=KLINGON;FREQ=YEARLY');
    const { occurrences, issues } = occurrencesOf(series, { from: wall('20270101'), to: wall('20300101'), display: UTC });
    expect(occurrences).toHaveLength(1);
    expect([...issues]).toEqual(['rule']);
  });
});

describe('rules that cannot be read', () => {
  it.each([
    '',
    'FREQ=FORTNIGHTLY',
    'COUNT=3',
    'FREQ=DAILY;COUNT=0',
    'FREQ=DAILY;INTERVAL=-1',
    'FREQ=DAILY;INTERVAL=1e9',
    'FREQ=DAILY;BYHOUR=24',
    'FREQ=MONTHLY;BYMONTHDAY=0',
    'FREQ=MONTHLY;BYMONTHDAY=32',
    'FREQ=MONTHLY;BYDAY=1XX',
    'FREQ=YEARLY;BYMONTH=-1',
    'FREQ=DAILY;UNTIL=tomorrow',
    'FREQ=DAILY;FREQ=WEEKLY',
    'FREQ=DAILY;COUNT',
    `FREQ=YEARLY;BYYEARDAY=${Array.from({ length: 1000 }, () => '1').join(',')}`,
  ])('%s', (text) => {
    expect(() => parseRule(text)).toThrow(RuleError);
  });

  it('leave the first occurrence, and say so (5.4)', () => {
    const series = event('DTSTART:20270301T100000Z', 'RRULE:FREQ=NEVER');
    expect([...series.issues]).toEqual(['rule']);
    expect(list(series, '2027-01-01', '2030-01-01')).toEqual([['2027-03-01T10:00:00Z', '2027-03-01T10:00:00Z']]);
  });

  it('unknown parts are ignored', () => {
    expect(first('FREQ=DAILY;X-WHATEVER=1;COUNT=2', '20270301', 5)).toEqual(['2027-03-01', '2027-03-02']);
  });
});

describe('pathological rules are bounded (R-SEC-24)', () => {
  const month = { from: wall('20261130T000000'), to: wall('20270111T000000'), allDay: false };
  const upTo = (count: number): string => Array.from({ length: count }, (_, i) => String(i)).join(',');
  const times = (count: number, value: string): string => Array.from({ length: count }, () => value).join(',');
  const everySecond = `BYHOUR=${upTo(24)};BYMINUTE=${upTo(60)};BYSECOND=${upTo(60)}`;
  const RULES: readonly (readonly [rule: string, start: string, count: number, incomplete: boolean])[] = [
    ['FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30', '20200101T090000', 0, false],
    ['FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30;COUNT=5', '00010101T090000', 0, true],
    ['FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=31', '20200101T090000', 0, false],
    ['FREQ=SECONDLY', '20200101T090000', MAX_OCCURRENCES, true],
    ['FREQ=SECONDLY;COUNT=999999999', '20200101T090000', MAX_OCCURRENCES, true],
    ['FREQ=SECONDLY;BYMINUTE=0;COUNT=999999999', '20200101T090000', 0, true],
    ['FREQ=MINUTELY;BYMONTH=2;BYMONTHDAY=31', '19700101T000000', 0, false],
    ['FREQ=YEARLY;INTERVAL=999999999', '20200101T000000', 0, false],
    ['FREQ=MONTHLY;INTERVAL=12000000', '20200101T000000', 0, false],
    ['FREQ=MONTHLY;INTERVAL=999999999', '20200101T000000', 0, false],
    ['RSCALE=CHINESE;FREQ=MONTHLY;COUNT=999999', '00010101T000000', 0, true],
    // The years of this calendar have twelve months or thirteen, which have to be counted.
    ['RSCALE=CHINESE;FREQ=MONTHLY;INTERVAL=3', '00010101T000000', 0, true],
    ['RSCALE=CHINESE;FREQ=MONTHLY;INTERVAL=5000', '20200101T000000', 0, false],
    ['RSCALE=CHINESE;FREQ=MONTHLY;INTERVAL=999999999', '20200101T000000', 0, false],
    ['RSCALE=CHINESE;FREQ=YEARLY;INTERVAL=999999999', '20200101T000000', 0, false],
    // Not one of thirty million times is made before it is asked for.
    [`FREQ=YEARLY;BYDAY=MO,TU,WE,TH,FR,SA,SU;${everySecond}`, '20200101T000000', MAX_OCCURRENCES, true],
    [`FREQ=DAILY;${everySecond};BYSETPOS=1,-1`, '20200101T000000', 84, false],
    [`FREQ=MONTHLY;BYHOUR=${times(732, '9')};BYMINUTE=${times(732, '+5')};BYSECOND=${times(732, '60')}`, '20200101T000000', 2, false],
  ];
  it.each(RULES.map((row) => [`${row[0].slice(0, 60)} from ${row[1]}`, ...row] as const))('%s', (_what, rule, start, count, incomplete) => {
    const began = performance.now();
    const found = expandRule(parseRule(rule), wall(start), month);
    expect({ count: found.walls.length, incomplete: found.incomplete }).toEqual({ count, incomplete });
    // The bound is generous: the aim is to catch a rule that never ends.
    expect(performance.now() - began).toBeLessThan(2_000);
  });

  it('a value repeated in a list counts once', () => {
    const { byHour, bySecond, byMonth, byDay } = parseRule('FREQ=YEARLY;BYHOUR=7,+7,07;BYSECOND=59,60;BYMONTH=3,03;BYDAY=MO,1MO,MO');
    expect({ byHour, bySecond, byMonth, byDay: byDay.length }).toEqual({ byHour: [7], bySecond: [59], byMonth: ['3'], byDay: 2 });
  });

  it('an old daily event costs no more than a new one', () => {
    const { walls } = expandRule(parseRule('FREQ=DAILY'), wall('19000101T090000'), month);
    expect(walls).toHaveLength(42);
    expect(walls[0]).toBe(month.from + 9 * 3600);
    expect((walls.at(-1) ?? 0) + DAY_SECONDS).toBeGreaterThan(month.to);
  });
});

describe('what an edit asks of a recurrence set', () => {
  const set = (...lines: string[]): RecurrenceSet => new RecurrenceSet(event('DTSTART:20200101T090000', ...lines));

  it('whether it holds a time, and whether it certainly lacks it', () => {
    const daily = set('RRULE:FREQ=DAILY', 'RDATE:20270102T120000');
    expect(['20270102T090000', '20270102T120000', '20270102T100000'].map((text) => [daily.holds(wall(text)), daily.lacks(wall(text))])).toEqual([[true, false], [true, false], [false, true]]);
  });

  it('a rule that takes too much to follow is not said to lack anything, and costs no more when it is asked again (R-SEC-24)', () => {
    const began = performance.now();
    const endless = set('RRULE:FREQ=SECONDLY;BYMINUTE=0;BYSECOND=0;COUNT=999999999');
    for (let hour = 10; hour < 24; hour++) {
      const time = wall(`20270102T${String(hour)}3000`);
      expect([endless.holds(time), endless.lacks(time)]).toEqual([false, false]);
    }
    expect(endless.countBefore(wall('20270102T000000'))).toBeUndefined();
    expect(endless.remains()).toBe(true);
    expect(endless.endsBefore(wall('20270102T000000'))).toBe(false);
    expect(performance.now() - began).toBeLessThan(2_000);
  });
});
