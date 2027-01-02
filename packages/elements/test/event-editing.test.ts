// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The event form without its elements (M6, R-DATA-28): dates that follow
// each other, reminders as an amount and a unit (R-DATA-27), the repetitions
// that a start allows (R-DATA-26), and addresses.

import { emptyDraft, ZoneNames, type DraftTime, type DraftZone, type RepeatPattern } from '@nymphmist/core';
import { describe, expect, it } from 'vitest';
import {
  ALARM_RELATIONS,
  ALARM_UNITS,
  alarmParts,
  alarmTrigger,
  asWholeDays,
  COLORS,
  completed,
  completeUrl,
  dayChoices,
  draftZone,
  endsTooEarly,
  hoursOf,
  lastDay,
  newEventTime,
  ordinalOf,
  patternOf,
  readDay,
  readNumber,
  readTimeOfDay,
  repeatAt,
  timeText,
  withHours,
  withStart,
  zoneKey,
  zoneOfKey,
} from '../src/event-editing.js';
import { en } from '../src/i18n/en.js';

const at = (text: string) => Temporal.PlainDateTime.from(text);
const day = (text: string) => Temporal.PlainDate.from(text);
const PARIS: DraftZone = { type: 'zoned', tzid: 'Europe/Paris' };
const FLOATING: DraftZone = { type: 'floating' };
const names = new ZoneNames();

function timed(start: string, end: string, startZone: DraftZone = PARIS, endZone = startZone): DraftTime {
  return { allDay: false, start: at(start), end: at(end), startZone, endZone };
}
function whole(start: string, end: string): DraftTime {
  return { allDay: true, start: at(start), end: at(end), startZone: FLOATING, endZone: FLOATING };
}
const text = ({ start, end }: DraftTime) => `${start.toString({ smallestUnit: 'minute' })}/${end.toString({ smallestUnit: 'minute' })}`;

describe('what is typed', () => {
  it('is a date, a time or a number, or nothing yet', () => {
    expect(readDay('2027-03-04')?.toString()).toBe('2027-03-04');
    expect(readDay('')).toBeUndefined();
    expect(readDay('2027-02-30')).toBeUndefined();
    expect(readDay('12027-03-04')).toBeUndefined();
    expect(readTimeOfDay('09:05')?.toString()).toBe('09:05:00');
    expect(readTimeOfDay('09:05:30')?.toString()).toBe('09:05:30');
    expect(readTimeOfDay('')).toBeUndefined();
    expect(readTimeOfDay('24:00')).toBeUndefined();
    expect(readNumber('12', 1)).toBe(12);
    expect(readNumber('0', 1)).toBeUndefined();
    expect(readNumber('0', 0)).toBe(0);
    for (const wrong of ['', '1.5', '-1', '1e3', '10000']) expect(readNumber(wrong, 0), wrong).toBeUndefined();
  });

  it('is shown again as it was, seconds only when there are some', () => {
    expect(timeText(at('2027-03-04T09:05'))).toBe('09:05');
    expect(timeText(at('2027-03-04T09:05:30'))).toBe('09:05:30');
  });
});

describe('the time of a new event', () => {
  const zone = draftZone('Europe/Paris');

  it('is the next full hour on the present day, the start of the business hours on another', () => {
    expect(text(newEventTime(day('2027-03-04'), at('2027-03-04T14:20'), 9, zone))).toBe('2027-03-04T15:00/2027-03-04T16:00');
    expect(text(newEventTime(day('2027-03-04'), at('2027-03-04T14:00'), 9, zone))).toBe('2027-03-04T15:00/2027-03-04T16:00');
    expect(text(newEventTime(day('2027-03-05'), at('2027-03-04T14:20'), 9, zone))).toBe('2027-03-05T09:00/2027-03-05T10:00');
    expect(newEventTime(day('2027-03-05'), at('2027-03-04T14:20'), 9, zone).startZone).toEqual(PARIS);
  });

  it('stays on the chosen day, late in the evening too', () => {
    expect(text(newEventTime(day('2027-03-04'), at('2027-03-04T23:20'), 9, zone))).toBe('2027-03-04T09:00/2027-03-04T10:00');
  });
});

describe('dates that follow each other', () => {
  it('the end follows the start, so that the length stays', () => {
    expect(text(withStart(timed('2027-03-04T09:00', '2027-03-04T10:30'), at('2027-03-05T14:00')))).toBe('2027-03-05T14:00/2027-03-05T15:30');
    expect(text(withStart(whole('2027-03-04T00:00', '2027-03-07T00:00'), at('2027-04-01T00:00')))).toBe('2027-04-01T00:00/2027-04-04T00:00');
  });

  it('the last of whole days is included', () => {
    expect(lastDay(whole('2027-03-04T00:00', '2027-03-05T00:00')).toString()).toBe('2027-03-04');
    expect(lastDay(whole('2027-03-04T00:00', '2027-03-07T00:00')).toString()).toBe('2027-03-06');
    expect(lastDay(timed('2027-03-04T09:00', '2027-03-06T10:00')).toString()).toBe('2027-03-06');
  });

  it('an event made whole days, and back, has its hours and zones again', () => {
    const time = timed('2027-03-04T09:00', '2027-03-05T17:30', PARIS, { type: 'utc' });
    const days = asWholeDays(time);
    expect(text(days)).toBe('2027-03-04T00:00/2027-03-06T00:00');
    expect(days.startZone).toEqual(FLOATING);
    expect(withHours(days, hoursOf(time))).toEqual(time);
  });

  it('an event that ends at midnight does not take up the next day', () => {
    expect(text(asWholeDays(timed('2027-03-04T20:00', '2027-03-05T00:00')))).toBe('2027-03-04T00:00/2027-03-05T00:00');
    expect(text(asWholeDays(timed('2027-03-04T00:00', '2027-03-04T00:00')))).toBe('2027-03-04T00:00/2027-03-05T00:00');
  });

  it('hours that do not fit the days leave an hour', () => {
    const hours = hoursOf(timed('2027-03-04T22:00', '2027-03-05T02:00'));
    expect(text(withHours(whole('2027-03-04T00:00', '2027-03-05T00:00'), hours))).toBe('2027-03-04T22:00/2027-03-04T23:00');
  });

  it('an end before the start is found, across zones too', () => {
    expect(endsTooEarly(timed('2027-03-04T09:00', '2027-03-04T08:59'), names)).toBe(true);
    expect(endsTooEarly(timed('2027-03-04T09:00', '2027-03-04T09:00'), names)).toBe(false);
    expect(endsTooEarly(whole('2027-03-04T00:00', '2027-03-04T00:00'), names)).toBe(true);
    // From Paris to New York: it lands before it left, on the clocks alone.
    const flight = timed('2027-03-04T10:00', '2027-03-04T09:30', PARIS, { type: 'zoned', tzid: 'America/New_York' });
    expect(endsTooEarly(flight, names)).toBe(false);
    expect(endsTooEarly({ ...flight, startZone: flight.endZone, endZone: PARIS }, names)).toBe(true);
  });

  it('a zone goes through the value of an option, whatever its name', () => {
    for (const zone of [FLOATING, PARIS, { type: 'utc' }, { type: 'zoned', tzid: 'floating' }, { type: 'zoned', tzid: 'Romance Standard Time' }] satisfies DraftZone[]) {
      expect(zoneOfKey(zoneKey(zone))).toEqual(zone);
    }
    expect(draftZone('UTC')).toEqual({ type: 'utc' });
  });
});

describe('reminders (R-DATA-27)', () => {
  const relative = (days: number, seconds: number, to: 'start' | 'end' = 'start') => ({ kind: 'relative', to, offset: { days, seconds } }) as const;

  it('are an amount and a unit, a day of the calendar and 24 hours staying apart', () => {
    expect(alarmParts(relative(0, -900))).toEqual({ amount: 15, unit: 'minutes', relation: 'before-start' });
    expect(alarmParts(relative(0, -7200))).toEqual({ amount: 2, unit: 'hours', relation: 'before-start' });
    expect(alarmParts(relative(-1, 0))).toEqual({ amount: 1, unit: 'days', relation: 'before-start' });
    expect(alarmParts(relative(0, -86_400))).toEqual({ amount: 24, unit: 'hours', relation: 'before-start' });
    expect(alarmParts(relative(-14, 0))).toEqual({ amount: 2, unit: 'weeks', relation: 'before-start' });
    expect(alarmParts(relative(0, 600, 'end'))).toEqual({ amount: 10, unit: 'minutes', relation: 'after-end' });
    expect(alarmParts(relative(-1, -3600))).toEqual({ amount: 25, unit: 'hours', relation: 'before-start' });
    expect(alarmParts(relative(0, 0))).toEqual({ amount: 0, unit: 'minutes', relation: 'before-start' });
  });

  it('that the form does not offer have no parts: at a date, or off the minute', () => {
    expect(alarmParts({ kind: 'absolute', at: { type: 'utc', wall: 0, tzid: undefined } })).toBeUndefined();
    expect(alarmParts(relative(0, -90))).toBeUndefined();
  });

  it('come back from every choice of the form', () => {
    for (const unit of ALARM_UNITS) {
      for (const relation of ALARM_RELATIONS) {
        const parts = { amount: 5, unit, relation };
        expect(alarmParts(alarmTrigger(parts))).toEqual(parts);
      }
    }
    expect(alarmTrigger({ amount: 0, unit: 'days', relation: 'before-start' })).toEqual(relative(0, 0));
  });
});

describe('repetitions (R-DATA-26)', () => {
  it('offer what the day of the start is in its month', () => {
    expect(dayChoices('MONTHLY', day('2027-03-09'))).toEqual(['date', 'weekday']);
    expect(dayChoices('MONTHLY', day('2027-03-25'))).toEqual(['date', 'weekday', 'last-weekday']);
    expect(dayChoices('MONTHLY', day('2027-03-30'))).toEqual(['date', 'last-weekday']);
    expect(dayChoices('MONTHLY', day('2027-03-31'))).toEqual(['date', 'last-weekday', 'last-day']);
    expect(dayChoices('YEARLY', day('2027-03-31'))).toEqual(['date', 'last-weekday']);
    expect(dayChoices('WEEKLY', day('2027-03-31'))).toEqual(['date']);
    expect(ordinalOf(day('2027-03-09'))).toBe(2);
  });

  it('start with the weekday of the event, and keep the end chosen before', () => {
    const weekly = patternOf('WEEKLY', day('2027-03-04'), 1, { type: 'none' });
    expect(weekly).toEqual({ frequency: 'WEEKLY', interval: 1, weekdays: [3], weekStart: 0, on: 'date', end: { type: 'never' } });
    const counted: RepeatPattern = { ...weekly, end: { type: 'count', count: 5 } };
    expect(patternOf('MONTHLY', day('2027-03-04'), 7, { type: 'pattern', pattern: counted })).toMatchObject({ weekdays: [], weekStart: 6, end: { type: 'count', count: 5 } });
  });

  it('follow the start from where they were set, by however many steps it moved', () => {
    const set = timed('2027-03-04T09:00', '2027-03-04T10:00');
    const pattern: RepeatPattern = { ...patternOf('WEEKLY', day('2027-03-04'), 1, { type: 'none' }), weekdays: [0, 3], end: { type: 'until', day: day('2027-04-01') } };
    const moved = withStart(withStart(set, at('0002-03-05T09:00')), at('2027-03-05T09:00'));
    expect(repeatAt({ type: 'pattern', pattern }, set, moved)).toEqual({ type: 'pattern', pattern: { ...pattern, weekdays: [1, 4], end: { type: 'until', day: day('2027-04-02') } } });
    const custom = { type: 'custom', text: 'FREQ=HOURLY' } as const;
    expect(repeatAt(custom, set, moved)).toBe(custom);
  });
});

describe('addresses and colours', () => {
  it('an address typed without a scheme is one of the web', () => {
    expect(completeUrl(' example.org/meeting ')).toBe('https://example.org/meeting');
    expect(completeUrl('http://example.org')).toBe('http://example.org');
    expect(completeUrl('tel:+33100000001')).toBe('tel:+33100000001');
    expect(completeUrl('  ')).toBe('');
  });

  it('an address that the user left alone stays as it is written (R-DATA-1)', () => {
    const base = { ...emptyDraft(timed('2027-03-04T09:00', '2027-03-04T10:00')), url: 'example.org', conference: 'example.org' };
    expect(completed({ ...base, conference: 'example.net' }, base)).toMatchObject({ url: 'example.org', conference: 'https://example.net' });
    expect(completed(base, undefined).url).toBe('https://example.org');
  });

  it('every colour has a name in the catalogue', () => {
    for (const color of COLORS) expect(Object.keys(en)).toContain(`event-editor.color.${color}`);
  });
});
