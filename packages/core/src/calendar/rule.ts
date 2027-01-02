// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Reading of recurrence rules: RECUR values (RFC 5545 section 3.3.10) with
// RSCALE and SKIP (RFC 7529).

import { readTime, type TimeValue } from './values.js';

export type Frequency = 'SECONDLY' | 'MINUTELY' | 'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface RuleDay {
  /** From 0 (Monday) to 6 (Sunday). */
  readonly weekday: number;
  /** The nth such day of the month or year, from the end when negative; 0 for every one. */
  readonly ordinal: number;
}

export interface RecurrenceRule {
  readonly frequency: Frequency;
  readonly interval: number;
  readonly count: number | undefined;
  readonly until: TimeValue | undefined;
  /** The first day of the week, from 0 (Monday). */
  readonly weekStart: number;
  readonly bySecond: readonly number[];
  readonly byMinute: readonly number[];
  readonly byHour: readonly number[];
  readonly byDay: readonly RuleDay[];
  readonly byMonthDay: readonly number[];
  readonly byYearDay: readonly number[];
  readonly byWeekNumber: readonly number[];
  /** Month numbers, with "L" after that of a leap month (RFC 7529 section 4.2). */
  readonly byMonth: readonly string[];
  readonly bySetPosition: readonly number[];
  /** RSCALE, in lower case, `undefined` for the Gregorian calendar. */
  readonly calendar: string | undefined;
  readonly skip: 'OMIT' | 'BACKWARD' | 'FORWARD';
}

/** The rule breaks the grammar, or asks for what cannot be expanded. */
export class RuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}

const FREQUENCIES: readonly string[] = ['SECONDLY', 'MINUTELY', 'HOURLY', 'DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] satisfies readonly Frequency[];
export const WEEKDAYS: readonly string[] = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
/** No list of a sensible rule is longer: BYSETPOS and BYYEARDAY may name each day of a year from both ends. */
const MAX_LIST = 732;

function isFrequency(text: string): text is Frequency {
  return FREQUENCIES.includes(text);
}

/** A decimal integer with an optional sign, `undefined` for anything else. */
function integer(text: string): number | undefined {
  const signed = text.startsWith('+') || text.startsWith('-');
  const digits = signed ? text.slice(1) : text;
  if (digits.length === 0 || digits.length > 9) return undefined;
  for (const c of digits) if (c < '0' || c > '9') return undefined;
  const value = Number(digits);
  return text.startsWith('-') ? -value : value;
}

/** The values of a list, each once: a value repeated says nothing more, and lists multiply each other (R-SEC-24). */
function items(name: string, text: string): string[] {
  const list = text.split(',').map((item) => item.trim().toUpperCase());
  if (list.length > MAX_LIST) throw new RuleError(`${name} lists too many values`);
  return unique(list);
}

function unique<T>(list: readonly T[]): T[] {
  return [...new Set(list)];
}

/** A list of integers whose absolute values lie between `min` and `max`; negative ones only when `signed`. */
function integers(name: string, text: string, min: number, max: number, signed: boolean): number[] {
  const values = items(name, text).map((item) => {
    const value = integer(item);
    if (value === undefined || (value < 0 && !signed) || Math.abs(value) < min || Math.abs(value) > max) {
      throw new RuleError(`${name} does not take "${item.slice(0, 20)}"`);
    }
    return value;
  });
  // "7", "+7" and "07" are one.
  return unique(values);
}

function weekday(text: string): number {
  const index = WEEKDAYS.indexOf(text);
  if (index === -1) throw new RuleError(`"${text.slice(0, 20)}" is not a weekday`);
  return index;
}

function positive(name: string, text: string): number {
  const value = integer(text);
  if (value === undefined || value < 1) throw new RuleError(`${name} must be a positive number`);
  return value;
}

/** Reads a RECUR value; rule parts it does not know are ignored. */
export function parseRule(value: string): RecurrenceRule {
  const parts = new Map<string, string>();
  for (const part of value.trim().split(';')) {
    if (part === '') continue;
    const equals = part.indexOf('=');
    if (equals === -1) throw new RuleError('A rule part has no value');
    const name = part.slice(0, equals).trim().toUpperCase();
    if (parts.has(name)) throw new RuleError(`${name.slice(0, 20)} is given twice`);
    parts.set(name, part.slice(equals + 1).trim());
  }
  const frequency = parts.get('FREQ')?.toUpperCase() ?? '';
  if (!isFrequency(frequency)) throw new RuleError('The rule has no known frequency');
  const list = (name: string, min: number, max: number, signed = false): number[] => {
    const text = parts.get(name);
    return text === undefined ? [] : integers(name, text, min, max, signed);
  };
  const interval = parts.get('INTERVAL');
  const count = parts.get('COUNT');
  const until = parts.get('UNTIL');
  const untilTime = until === undefined ? undefined : readTime(until, undefined);
  if (until !== undefined && untilTime === undefined) throw new RuleError('UNTIL is not a date');
  const skip = parts.get('SKIP')?.toUpperCase() ?? 'OMIT';
  if (skip !== 'OMIT' && skip !== 'BACKWARD' && skip !== 'FORWARD') throw new RuleError('SKIP is not known');
  const calendar = parts.get('RSCALE')?.toLowerCase();
  const byMonth = parts.get('BYMONTH');
  const byDay = parts.get('BYDAY');
  const weekStart = parts.get('WKST');
  return {
    frequency,
    interval: interval === undefined ? 1 : positive('INTERVAL', interval),
    count: count === undefined ? undefined : positive('COUNT', count),
    until: untilTime,
    weekStart: weekStart === undefined ? 0 : weekday(weekStart.toUpperCase()),
    // A leap second is the second before it (RFC 5545 section 3.3.12).
    bySecond: unique(list('BYSECOND', 0, 60).map((second) => Math.min(second, 59))),
    byMinute: list('BYMINUTE', 0, 59),
    byHour: list('BYHOUR', 0, 23),
    byDay:
      byDay === undefined
        ? []
        : items('BYDAY', byDay).map((item) => {
            const ordinal = item.length === 2 ? 0 : integer(item.slice(0, -2));
            if (ordinal === undefined || Math.abs(ordinal) > 53) throw new RuleError(`BYDAY does not take "${item.slice(0, 20)}"`);
            return { weekday: weekday(item.slice(-2)), ordinal };
          }),
    byMonthDay: list('BYMONTHDAY', 1, 31, true),
    byYearDay: list('BYYEARDAY', 1, 385, true),
    byWeekNumber: list('BYWEEKNO', 1, 55, true),
    byMonth:
      byMonth === undefined
        ? []
        : unique(
            items('BYMONTH', byMonth).map((item) => {
              const leap = item.endsWith('L');
              const [month] = integers('BYMONTH', leap ? item.slice(0, -1) : item, 1, 13, false);
              return `${String(month)}${leap ? 'L' : ''}`;
            }),
          ),
    bySetPosition: list('BYSETPOS', 1, 385, true),
    calendar: calendar === undefined || calendar === '' || calendar === 'gregorian' || calendar === 'gregory' ? undefined : calendar,
    // Without RSCALE, SKIP has no meaning (RFC 7529 section 4.1).
    skip: calendar === undefined ? 'OMIT' : skip,
  };
}
