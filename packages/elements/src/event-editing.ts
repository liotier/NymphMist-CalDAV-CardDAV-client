// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The event form (M6, R-DATA-28) without its elements: dates that follow
// each other, reminders as an amount and a unit, and the repetitions that a
// start allows. All of it works on the core's drafts.

import {
  movePattern,
  timeValue,
  wallClockIn,
  type DraftAlarm,
  type DraftTime,
  type DraftZone,
  type EventDraft,
  type Repeat,
  type RepeatPattern,
  type ZoneNames,
} from '@nymphmist/core';

type Trigger = DraftAlarm['trigger'];

// ----- Dates -----

const FLOATING: DraftZone = { type: 'floating' };

/** The zone of new events: that of the display. */
export function draftZone(timeZone: string): DraftZone {
  return timeZone === 'UTC' ? { type: 'utc' } : { type: 'zoned', tzid: timeZone };
}

/** A zone as the value of an option, and back. A TZID may be any text, "floating" included. */
export function zoneKey(zone: DraftZone): string {
  return zone.type === 'zoned' ? `zone:${zone.tzid}` : zone.type;
}

export function zoneOfKey(key: string): DraftZone {
  if (key.startsWith('zone:')) return { type: 'zoned', tzid: key.slice('zone:'.length) };
  return key === 'utc' ? { type: 'utc' } : FLOATING;
}

/** The value of `<input type="date">`; `undefined` while it is not a whole date. */
export function readDay(text: string): Temporal.PlainDate | undefined {
  try {
    return /^\d{4}-\d\d-\d\d$/u.test(text) ? Temporal.PlainDate.from(text) : undefined;
  } catch {
    return undefined;
  }
}

/** The value of `<input type="time">`; `undefined` while it is not a whole time. */
export function readTimeOfDay(text: string): Temporal.PlainTime | undefined {
  try {
    return /^\d\d:\d\d(?::\d\d)?$/u.test(text) ? Temporal.PlainTime.from(text) : undefined;
  } catch {
    return undefined;
  }
}

/** The value of `<input type="number">`: a whole number of at most four digits. */
export function readNumber(text: string, least: number): number | undefined {
  const value = /^\d{1,4}$/u.test(text.trim()) ? Number(text) : undefined;
  return value === undefined || value < least ? undefined : value;
}

/** A time as `<input type="time">` takes it, its seconds only when it has some. */
export function timeText(time: Temporal.PlainDateTime): string {
  return time.toPlainTime().toString({ smallestUnit: time.second === 0 ? 'minute' : 'second' });
}

function midnight(day: Temporal.PlainDate): Temporal.PlainDateTime {
  return day.toPlainDateTime();
}

/**
 * When a new event takes place until the user says otherwise: for an hour,
 * at the next full hour on the present day, or at the start of the business
 * hours on another day.
 */
export function newEventTime(day: Temporal.PlainDate, now: Temporal.PlainDateTime, businessFrom: number, zone: DraftZone): DraftTime {
  const next = now.round({ smallestUnit: 'hour', roundingMode: 'floor' }).add({ hours: 1 });
  // After 23:00, the next full hour is on another day.
  const today = day.equals(now.toPlainDate()) && next.toPlainDate().equals(day);
  const start = today ? next : day.toPlainDateTime({ hour: Math.min(businessFrom, 23) });
  return { allDay: false, start, end: start.add({ hours: 1 }), startZone: zone, endZone: zone };
}

/** A new start: the end follows, so that the event keeps its length. */
export function withStart(time: DraftTime, start: Temporal.PlainDateTime): DraftTime {
  return { ...time, start, end: start.add(time.start.until(time.end)) };
}

/** The last day of an event, included. */
export function lastDay({ allDay, start, end }: DraftTime): Temporal.PlainDate {
  const day = end.toPlainDate();
  return allDay && Temporal.PlainDateTime.compare(end, start) > 0 ? day.subtract({ days: 1 }) : day;
}

/** What a whole-day event does not say, and gets when it takes hours. */
export interface Hours {
  readonly from: Temporal.PlainTime;
  readonly to: Temporal.PlainTime;
  readonly startZone: DraftZone;
  readonly endZone: DraftZone;
}

/** The hours of an event that has some. */
export function hoursOf(time: DraftTime): Hours {
  return { from: time.start.toPlainTime(), to: time.end.toPlainTime(), startZone: time.startZone, endZone: time.endZone };
}

/** The same days as whole days. An event that ends at midnight does not take up the day that starts then. */
export function asWholeDays(time: DraftTime): DraftTime {
  if (time.allDay) return time;
  const from = time.start.toPlainDate();
  const end = time.end.toPlainDate();
  const atMidnight = time.end.equals(midnight(end));
  const last = atMidnight && Temporal.PlainDate.compare(end, from) > 0 ? end.subtract({ days: 1 }) : end;
  return { allDay: true, start: midnight(from), end: midnight(last.add({ days: 1 })), startZone: FLOATING, endZone: FLOATING };
}

/** The same days with hours; at least an hour when these do not fit. */
export function withHours(time: DraftTime, hours: Hours): DraftTime {
  if (!time.allDay) return time;
  const start = time.start.toPlainDate().toPlainDateTime(hours.from);
  const end = lastDay(time).toPlainDateTime(hours.to);
  const fits = Temporal.PlainDateTime.compare(end, start) > 0;
  return { allDay: false, start, end: fits ? end : start.add({ hours: 1 }), startZone: hours.startZone, endZone: hours.endZone };
}

/** Whether an event ends before it starts, or, for whole days, on the day it starts at the latest. */
export function endsTooEarly(time: DraftTime, names: ZoneNames): boolean {
  if (time.allDay) return Temporal.PlainDateTime.compare(time.end, time.start) <= 0;
  const { start, end } = (zoneKey(time.startZone) === zoneKey(time.endZone) ? undefined : wallClockIn(time, 'UTC', names)) ?? time;
  return Temporal.PlainDateTime.compare(end, start) < 0;
}

// ----- Reminders -----

export const ALARM_UNITS = ['minutes', 'hours', 'days', 'weeks'] as const;
export type AlarmUnit = (typeof ALARM_UNITS)[number];

export const ALARM_RELATIONS = ['before-start', 'after-start', 'before-end', 'after-end'] as const;
export type AlarmRelation = (typeof ALARM_RELATIONS)[number];

export interface AlarmParts {
  readonly amount: number;
  readonly unit: AlarmUnit;
  readonly relation: AlarmRelation;
}

/** The reminder that a new row starts with. */
export const USUAL_ALARM: AlarmParts = { amount: 15, unit: 'minutes', relation: 'before-start' };

const DAY = 86_400;

/**
 * A trigger as an amount and a unit; `undefined` for one at a given date, or
 * that does not fall on a minute, which the form shows but does not change.
 * "One day before" is a day of the calendar, "24 hours before" is not: each
 * keeps its unit.
 */
export function alarmParts(trigger: Trigger): AlarmParts | undefined {
  if (trigger.kind === 'absolute') return undefined;
  const { days, seconds } = trigger.offset;
  const total = days * DAY + seconds;
  const relation: AlarmRelation = total > 0 ? `after-${trigger.to}` : `before-${trigger.to}`;
  const size = Math.abs(total);
  if (size % 60 !== 0) return undefined;
  if (seconds === 0 && days !== 0) return days % 7 === 0 ? { amount: Math.abs(days) / 7, unit: 'weeks', relation } : { amount: Math.abs(days), unit: 'days', relation };
  return size !== 0 && size % 3600 === 0 ? { amount: size / 3600, unit: 'hours', relation } : { amount: size / 60, unit: 'minutes', relation };
}

export function alarmTrigger({ amount, unit, relation }: AlarmParts): Trigger {
  const signed = amount === 0 ? 0 : relation.startsWith('before') ? -amount : amount;
  const offset = {
    minutes: { days: 0, seconds: signed * 60 },
    hours: { days: 0, seconds: signed * 3600 },
    days: { days: signed, seconds: 0 },
    weeks: { days: signed * 7, seconds: 0 },
  }[unit];
  return { kind: 'relative', to: relation.endsWith('start') ? 'start' : 'end', offset };
}

// ----- Repetition -----

export const FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

/** From 0 (Monday), as rules count. */
export function weekdayOf(day: Temporal.PlainDate): number {
  return day.dayOfWeek - 1;
}

/** What the day an event starts on can stand for in a month or a year: always its date, and one or two others. */
export function dayChoices(frequency: Frequency, day: Temporal.PlainDate): readonly RepeatPattern['on'][] {
  if (frequency !== 'MONTHLY' && frequency !== 'YEARLY') return ['date'];
  const length = day.daysInMonth;
  return [
    'date',
    // The fifth of its kind is always the last.
    ...(day.day <= 28 ? (['weekday'] as const) : []),
    ...(day.day > length - 7 ? (['last-weekday'] as const) : []),
    ...(day.day === length && frequency === 'MONTHLY' ? (['last-day'] as const) : []),
  ];
}

/** Which one of its weekday a day is in its month: the second Tuesday is 2. */
export function ordinalOf(day: Temporal.PlainDate): number {
  return Math.ceil(day.day / 7);
}

/** The repetition that a choice of frequency starts with; the end of the former one stays. */
export function patternOf(frequency: Frequency, start: Temporal.PlainDate, firstDay: number, former: Repeat): RepeatPattern {
  return {
    frequency,
    interval: 1,
    weekdays: frequency === 'WEEKLY' ? [weekdayOf(start)] : [],
    weekStart: firstDay - 1,
    on: 'date',
    end: former.type === 'pattern' ? former.pattern.end : { type: 'never' },
  };
}

/** A repetition set when the event started at one time, now that it starts at another. */
export function repeatAt(repeat: Repeat, setAt: DraftTime, now: DraftTime): Repeat {
  return repeat.type === 'pattern' ? { type: 'pattern', pattern: movePattern(repeat.pattern, timeValue(setAt, 'start'), timeValue(now, 'start')) } : repeat;
}

// ----- Other fields -----

/** Some of the CSS colour names, the only ones that RFC 7986 allows (section 5.9), apart enough to tell calendars from events. */
export const COLORS = ['crimson', 'orange', 'gold', 'green', 'teal', 'skyblue', 'royalblue', 'navy', 'purple', 'hotpink', 'sienna', 'gray'] as const;

/** An address as typed, "example.org/meeting", made a URI: that is what the properties hold (RFC 5545 section 3.3.13). */
export function completeUrl(text: string): string {
  const typed = text.trim();
  return typed === '' || /^[a-z][a-z\d+.-]*:/iu.test(typed) ? typed : `https://${typed}`;
}

/** The draft to save: what the form holds, its addresses completed where the user changed them. */
export function completed(draft: EventDraft, base: EventDraft | undefined): EventDraft {
  const address = (field: 'url' | 'conference'): string => (draft[field] === base?.[field] ? draft[field] : completeUrl(draft[field]));
  return { ...draft, url: address('url'), conference: address('conference') };
}
