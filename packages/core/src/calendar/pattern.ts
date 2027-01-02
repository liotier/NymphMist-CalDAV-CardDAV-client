// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The repetitions that an editor offers (5.1), relative to the start of the
// event: "every other week on Monday and Thursday", "every month on the
// second Tuesday". Every other rule is a custom one, shown and kept as
// written unless the user replaces it (R-DATA-26). Being relative, a pattern
// follows the event when its start moves.

import { civilOf, DAY_SECONDS, dayOf, dayOfWall, daysInMonth, modulo, wallOf, weekdayOf } from './civil.js';
import { WEEKDAYS, type RecurrenceRule } from './rule.js';
import { formatTime, type TimeValue } from './values.js';
import { UTC, type Zone } from './zones.js';

export type RepeatEnd =
  | { readonly type: 'never' }
  /** The number of occurrences, the first one included. */
  | { readonly type: 'count'; readonly count: number }
  /** The last day on which an occurrence may start. */
  | { readonly type: 'until'; readonly day: Temporal.PlainDate };

export interface RepeatPattern {
  readonly frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  /** Every how many days, weeks, months or years. */
  readonly interval: number;
  /** For WEEKLY, from 0 (Monday), in order; empty otherwise. */
  readonly weekdays: readonly number[];
  /** For WEEKLY, the day a week starts on: it matters every other week. */
  readonly weekStart: number;
  /**
   * For MONTHLY and YEARLY, what the start of the event stands for: its day
   * of the month, its weekday counted from the start of the month, the last
   * such weekday, or the last day.
   */
  readonly on: 'date' | 'weekday' | 'last-weekday' | 'last-day';
  readonly end: RepeatEnd;
}

function dateOf(day: number): Temporal.PlainDate {
  return Temporal.PlainDate.from(civilOf(day));
}

/** Which one of its weekday a day of the month is: the 15th is the third. */
export function ordinalOf(day: number): number {
  return Math.ceil(day / 7);
}

function readEnd(rule: RecurrenceRule, start: TimeValue, zone: Zone | undefined): RepeatEnd {
  if (rule.count !== undefined) return { type: 'count', count: rule.count };
  const { until } = rule;
  if (until === undefined) return { type: 'never' };
  const wall = until.type === 'utc' && start.type !== 'date' ? (zone ?? UTC).toWall(until.wall) : until.wall;
  const whole = start.type === 'date' || until.type === 'date';
  // An end before the time of the event on its day leaves that day out.
  const early = !whole && modulo(wall, DAY_SECONDS) < modulo(start.wall, DAY_SECONDS);
  return { type: 'until', day: dateOf(dayOfWall(wall) - (early ? 1 : 0)) };
}

/** The days of the week of a daily or weekly rule; `undefined` when it is a custom one. */
function readWeekdays({ frequency, interval, byDay, byMonthDay, byMonth }: RecurrenceRule, day: number): Pick<RepeatPattern, 'frequency' | 'weekdays'> | undefined {
  if (byMonthDay.length > 0 || byMonth.length > 0 || byDay.some(({ ordinal }) => ordinal !== 0)) return undefined;
  if (frequency === 'DAILY' && byDay.length === 0) return { frequency, weekdays: [] };
  // "Every day that is a weekday" is "every week, from Monday to Friday".
  if (frequency === 'DAILY' && interval !== 1) return undefined;
  const weekdays = byDay.length === 0 ? [weekdayOf(day)] : [...new Set(byDay.map(({ weekday }) => weekday))].sort((a, b) => a - b);
  return { frequency: 'WEEKLY', weekdays };
}

/** On which day of its month a monthly or yearly rule falls; `undefined` when it is a custom one. */
function readDayOfMonth({ byDay, byMonthDay, byMonth }: RecurrenceRule, yearly: boolean, day: number): RepeatPattern['on'] | undefined {
  const date = civilOf(day);
  const length = daysInMonth(date.year, date.month);
  if (byMonth.length > (yearly ? 1 : 0) || byMonth.some((month) => month !== String(date.month))) return undefined;
  // Without a month, BYMONTHDAY in a yearly rule names a day of every month, and an ordinal counts from the start of the year.
  if (yearly && byMonth.length === 0 && (byMonthDay.length > 0 || byDay.length > 0)) return undefined;
  if (byDay.length === 0) {
    if (byMonthDay.length === 0) return 'date';
    if (byMonthDay.length > 1) return undefined;
    if (byMonthDay[0] === date.day) return 'date';
    return !yearly && byMonthDay[0] === -1 && date.day === length ? 'last-day' : undefined;
  }
  const [only] = byDay;
  if (byMonthDay.length > 0 || byDay.length > 1 || only?.weekday !== weekdayOf(day)) return undefined;
  if (only.ordinal === ordinalOf(date.day) && only.ordinal < 5) return 'weekday';
  return only.ordinal === -1 && date.day > length - 7 ? 'last-weekday' : undefined;
}

/** Reads a rule as a pattern, `undefined` when it is a custom one. */
export function readPattern(rule: RecurrenceRule, start: TimeValue, zone: Zone | undefined): RepeatPattern | undefined {
  const beyond = [rule.bySecond, rule.byMinute, rule.byHour, rule.byYearDay, rule.byWeekNumber, rule.bySetPosition];
  if (rule.calendar !== undefined || rule.skip !== 'OMIT' || beyond.some((part) => part.length > 0)) return undefined;
  const { frequency, interval, weekStart } = rule;
  const day = dayOfWall(start.wall);
  const base = { interval, weekdays: [], weekStart, on: 'date', end: readEnd(rule, start, zone) } as const;
  if (frequency === 'DAILY' || frequency === 'WEEKLY') {
    const read = readWeekdays(rule, day);
    return read && { ...base, ...read };
  }
  if (frequency !== 'MONTHLY' && frequency !== 'YEARLY') return undefined;
  const on = readDayOfMonth(rule, frequency === 'YEARLY', day);
  return on && { ...base, frequency, on };
}

/** The pattern with nothing that the start contradicts: its weekday is among the days, and "the last Friday" is one. */
export function fitPattern(pattern: RepeatPattern, start: TimeValue): RepeatPattern {
  const day = dayOfWall(start.wall);
  const { year, month, day: number } = civilOf(day);
  if (pattern.frequency === 'WEEKLY') {
    const weekdays = [...new Set([...pattern.weekdays, weekdayOf(day)])].sort((a, b) => a - b);
    return { ...pattern, weekdays, on: 'date' };
  }
  let { on } = pattern;
  const length = daysInMonth(year, month);
  if (pattern.frequency === 'DAILY') on = 'date';
  else if (on === 'last-day' && (number !== length || pattern.frequency === 'YEARLY')) on = 'date';
  else if (on === 'last-weekday' && number <= length - 7) on = 'weekday';
  else if (on === 'weekday' && ordinalOf(number) === 5) on = 'last-weekday';
  return { ...pattern, weekdays: [], on };
}

/** The pattern of an event whose start moves: its weekdays and its last day move by as many days. */
export function movePattern(pattern: RepeatPattern, before: TimeValue, after: TimeValue): RepeatPattern {
  const days = dayOfWall(after.wall) - dayOfWall(before.wall);
  const weekdays = pattern.weekdays.map((weekday) => modulo(weekday + days, 7)).sort((a, b) => a - b);
  const end: RepeatEnd = pattern.end.type === 'until' ? { type: 'until', day: pattern.end.day.add({ days }) } : pattern.end;
  return fitPattern({ ...pattern, weekdays, end }, after);
}

/** Writes a pattern as a RECUR value, for an event that starts at `start` in `zone`. */
export function writePattern(pattern: RepeatPattern, start: TimeValue, zone: Zone | undefined): string {
  const { frequency, interval, weekdays, weekStart, on, end } = fitPattern(pattern, start);
  const day = dayOfWall(start.wall);
  const { month, day: number } = civilOf(day);
  const weekday = WEEKDAYS[weekdayOf(day)] ?? '';
  const parts = [`FREQ=${frequency}`];
  if (end.type === 'count') parts.push(`COUNT=${String(end.count)}`);
  if (end.type === 'until') {
    const last = dayOf(end.day.year, end.day.month, end.day.day);
    // The whole of that day, in UTC when the start has a zone (RFC 5545 section 3.3.10).
    const wall = wallOf(last, DAY_SECONDS - 1);
    if (start.type === 'date') parts.push(`UNTIL=${formatTime({ type: 'date', wall })}`);
    else if (start.type === 'floating') parts.push(`UNTIL=${formatTime({ type: 'floating', wall })}`);
    else parts.push(`UNTIL=${formatTime({ type: 'utc', wall: (zone ?? UTC).toInstant(wall) })}`);
  }
  if (interval !== 1) parts.push(`INTERVAL=${String(interval)}`);
  if (frequency === 'WEEKLY') {
    if (weekStart !== 0 && interval > 1 && weekdays.length > 1) parts.push(`WKST=${WEEKDAYS[weekStart] ?? 'MO'}`);
    parts.push(`BYDAY=${weekdays.map((index) => WEEKDAYS[index] ?? '').join(',')}`);
  } else if (frequency === 'MONTHLY' || (frequency === 'YEARLY' && on !== 'date')) {
    if (frequency === 'YEARLY') parts.push(`BYMONTH=${String(month)}`);
    if (on === 'date') parts.push(`BYMONTHDAY=${String(number)}`);
    else if (on === 'last-day') parts.push('BYMONTHDAY=-1');
    else parts.push(`BYDAY=${on === 'weekday' ? String(ordinalOf(number)) : '-1'}${weekday}`);
  }
  return parts.join(';');
}

/** A RECUR value with another end, its other parts as written. */
export function withRuleEnd(text: string, end: string | undefined): string {
  const parts = text.trim().split(';').filter((part) => part !== '');
  const isEnd = (part: string): boolean => /^\s*(?:until|count)\s*=/iu.test(part);
  const at = parts.findIndex(isEnd);
  const kept = parts.filter((part) => !isEnd(part));
  return (end === undefined ? kept : kept.toSpliced(at === -1 ? kept.length : at, 0, end)).join(';');
}
