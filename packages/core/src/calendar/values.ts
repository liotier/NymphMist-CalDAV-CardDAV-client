// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// DATE, DATE-TIME, DURATION and PERIOD values (RFC 5545 section 3.3,
// R-DATA-24). Linear scans, no regular expression (R-SEC-22).

import { civilOf, DAY_SECONDS, dayOf, dayOfWall, daysInMonth, modulo, wallOf } from './civil.js';

/** A DATE or DATE-TIME as written: its wall time, and what the wall time refers to. */
export interface TimeValue {
  readonly type: 'date' | 'floating' | 'utc' | 'zoned';
  /** The wall time, see civil.ts; midnight for a date. */
  readonly wall: number;
  /** The TZID, for `zoned`. */
  readonly tzid: string | undefined;
}

/** A DURATION: days are nominal (a day may have 23 or 25 hours), seconds exact (RFC 5545 section 3.3.6). */
export interface DurationValue {
  readonly days: number;
  readonly seconds: number;
}

export interface PeriodValue {
  readonly start: TimeValue;
  readonly end: TimeValue | undefined;
  readonly duration: DurationValue | undefined;
}

function digits(text: string, start: number, end: number): number | undefined {
  let value = 0;
  for (let i = start; i < end; i++) {
    const c = text.charCodeAt(i) - 48;
    if (Number.isNaN(c) || c < 0 || c > 9) return undefined;
    value = value * 10 + c;
  }
  return value;
}

/**
 * Reads a DATE (`20261224`) or a DATE-TIME (`20261224T093000`, with `Z` for
 * UTC). The form decides, not the VALUE parameter, which some producers
 * forget for dates. `undefined` when it is neither.
 */
export function readTime(text: string, tzid: string | undefined): TimeValue | undefined {
  const value = text.trim();
  const year = digits(value, 0, 4);
  const month = digits(value, 4, 6);
  const day = digits(value, 6, 8);
  if (year === undefined || month === undefined || day === undefined) return undefined;
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return undefined;
  const date = dayOf(year, month, day);
  if (value.length === 8) return { type: 'date', wall: wallOf(date), tzid: undefined };
  const separator = value.charAt(8);
  const utc = value.length === 16 && (value.charAt(15) === 'Z' || value.charAt(15) === 'z');
  if ((separator !== 'T' && separator !== 't') || (value.length !== 15 && !utc)) return undefined;
  const hour = digits(value, 9, 11);
  const minute = digits(value, 11, 13);
  const second = digits(value, 13, 15);
  if (hour === undefined || minute === undefined || second === undefined || hour > 23 || minute > 59 || second > 60) return undefined;
  const wall = wallOf(date, hour * 3600 + minute * 60 + Math.min(second, 59));
  if (utc) return { type: 'utc', wall, tzid: undefined };
  return tzid === undefined || tzid === '' ? { type: 'floating', wall, tzid: undefined } : { type: 'zoned', wall, tzid };
}

/**
 * From the first day that iCalendar can write to the last, 0001-01-01 to
 * 9999-12-31: nothing that is meant lasts longer, and the dates that it would
 * lead to are beyond those of the platform (R-SEC-24).
 */
const MAX_DAYS = 3_652_058;

/** Reads a DURATION such as `PT1H30M`, `P1DT12H`, `P2W` or `-PT15M`; `undefined` when it is none, or longer than time itself. */
export function readDuration(text: string): DurationValue | undefined {
  const value = text.trim().toUpperCase();
  let i = 0;
  let negative = false;
  if (value.charAt(0) === '-' || value.charAt(0) === '+') {
    negative = value.charAt(0) === '-';
    i = 1;
  }
  if (value.charAt(i) !== 'P') return undefined;
  i++;
  let days = 0;
  let seconds = 0;
  let inTime = false;
  let found = false;
  while (i < value.length) {
    if (value.charAt(i) === 'T' && !inTime) {
      inTime = true;
      i++;
      continue;
    }
    const start = i;
    while (i < value.length && value.charCodeAt(i) >= 48 && value.charCodeAt(i) <= 57) i++;
    const amount = i === start || i - start > 9 ? undefined : digits(value, start, i);
    if (amount === undefined) return undefined;
    const unit = value.charAt(i);
    i++;
    if (!inTime && unit === 'W') days += amount * 7;
    else if (!inTime && unit === 'D') days += amount;
    else if (inTime && unit === 'H') seconds += amount * 3600;
    else if (inTime && unit === 'M') seconds += amount * 60;
    else if (inTime && unit === 'S') seconds += amount;
    else return undefined;
    found = true;
  }
  if (!found || days + seconds / DAY_SECONDS > MAX_DAYS) return undefined;
  // Subtracted, since -1 * 0 is a negative zero.
  return negative ? { days: 0 - days, seconds: 0 - seconds } : { days, seconds };
}

/** Reads a PERIOD: a start, and an end or a duration. */
export function readPeriod(text: string, tzid: string | undefined): PeriodValue | undefined {
  const slash = text.indexOf('/');
  if (slash === -1) return undefined;
  const start = readTime(text.slice(0, slash), tzid);
  if (start === undefined || start.type === 'date') return undefined;
  const rest = text.slice(slash + 1);
  const duration = readDuration(rest);
  if (duration !== undefined) return { start, end: undefined, duration };
  const end = readTime(rest, tzid);
  return end === undefined || end.type === 'date' ? undefined : { start, end, duration: undefined };
}

/** Reads a UTC-OFFSET such as `+0100` or `-023000`, in seconds. */
export function readOffset(text: string): number | undefined {
  const value = text.trim();
  const sign = value.charAt(0) === '-' ? -1 : value.charAt(0) === '+' ? 1 : undefined;
  if (sign === undefined || (value.length !== 5 && value.length !== 7)) return undefined;
  const hours = digits(value, 1, 3);
  const minutes = digits(value, 3, 5);
  const seconds = value.length === 7 ? digits(value, 5, 7) : 0;
  if (hours === undefined || minutes === undefined || seconds === undefined) return undefined;
  const offset = hours * 3600 + minutes * 60 + seconds;
  if (minutes > 59 || seconds > 59 || offset >= DAY_SECONDS) return undefined;
  return sign === 1 ? offset : 0 - offset;
}

function padded(value: number, length: number): string {
  return String(value).padStart(length, '0');
}

/** Writes a DATE or a DATE-TIME, `Z` included for UTC. */
export function formatTime(value: Pick<TimeValue, 'type' | 'wall'>): string {
  const { year, month, day } = civilOf(dayOfWall(value.wall));
  const date = `${padded(year, 4)}${padded(month, 2)}${padded(day, 2)}`;
  if (value.type === 'date') return date;
  const seconds = modulo(value.wall, DAY_SECONDS);
  const time = `${padded(Math.floor(seconds / 3600), 2)}${padded(Math.floor(seconds / 60) % 60, 2)}${padded(seconds % 60, 2)}`;
  return `${date}T${time}${value.type === 'utc' ? 'Z' : ''}`;
}

/** Writes a DURATION; both parts have the same sign, or one is zero. */
export function formatDuration({ days, seconds }: DurationValue): string {
  const negative = days < 0 || seconds < 0;
  const d = Math.abs(days);
  const s = Math.abs(seconds);
  // Weeks stand alone (RFC 5545 section 3.3.6).
  if (s === 0 && d > 0 && d % 7 === 0) return `${negative ? '-' : ''}P${String(d / 7)}W`;
  const time = [
    [Math.floor(s / 3600), 'H'],
    [Math.floor(s / 60) % 60, 'M'],
    [s % 60, 'S'],
  ] as const;
  // Hours and seconds never without the minutes between them (the same section's grammar).
  const first = time.findIndex(([amount]) => amount > 0);
  const last = time.findLastIndex(([amount]) => amount > 0);
  const clock = first === -1 ? '' : time.slice(first, last + 1).map(([amount, unit]) => `${String(amount)}${unit}`).join('');
  if (d === 0 && clock === '') return 'PT0S';
  return `${negative ? '-' : ''}P${d === 0 ? '' : `${String(d)}D`}${clock === '' ? '' : `T${clock}`}`;
}

/** Writes a UTC-OFFSET. */
export function formatOffset(offset: number): string {
  const s = Math.abs(offset);
  return `${offset < 0 ? '-' : '+'}${padded(Math.floor(s / 3600), 2)}${padded(Math.floor(s / 60) % 60, 2)}${s % 60 === 0 ? '' : padded(s % 60, 2)}`;
}
