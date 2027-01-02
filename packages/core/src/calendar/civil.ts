// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Arithmetic on dates and local ("wall clock") times, for recurrence rules
// (R-DATA-25). A day is a count of days since 1970-01-01; a wall time a
// count of seconds since 1970-01-01T00:00:00 as a clock on the wall would
// show it, without time zone. Both use the proleptic Gregorian calendar, as
// iCalendar does. Plain numbers, because a rule may examine thousands of
// days to find one; Temporal takes over once an occurrence is found.

export const DAY_SECONDS = 86_400;

export interface CivilDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** The remainder with the sign of the divisor. */
export function modulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

/** The day of a Gregorian date; `month` counts from 1. */
export function dayOf(year: number, month: number, day: number): number {
  // Years start in March, so that the leap day comes last.
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146_097 + dayOfEra - 719_468;
}

/** The Gregorian date of a day. */
export function civilOf(day: number): CivilDate {
  const shifted = day + 719_468;
  const era = Math.floor(shifted / 146_097);
  const dayOfEra = shifted - era * 146_097;
  const yearOfEra = Math.floor((dayOfEra - Math.floor(dayOfEra / 1460) + Math.floor(dayOfEra / 36_524) - Math.floor(dayOfEra / 146_096)) / 365);
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const shiftedMonth = Math.floor((5 * dayOfYear + 2) / 153);
  const month = shiftedMonth < 10 ? shiftedMonth + 3 : shiftedMonth - 9;
  return {
    year: yearOfEra + era * 400 + (month <= 2 ? 1 : 0),
    month,
    day: dayOfYear - Math.floor((153 * shiftedMonth + 2) / 5) + 1,
  };
}

/** The weekday of a day, from 0 (Monday) to 6 (Sunday). */
export function weekdayOf(day: number): number {
  return modulo(day + 3, 7);
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/** The day a wall time falls on. */
export function dayOfWall(wall: number): number {
  return Math.floor(wall / DAY_SECONDS);
}

export function wallOf(day: number, seconds = 0): number {
  return day * DAY_SECONDS + seconds;
}

export function wallToDate(wall: number): Temporal.PlainDate {
  return Temporal.PlainDate.from(civilOf(dayOfWall(wall)));
}

export function wallToDateTime(wall: number): Temporal.PlainDateTime {
  const seconds = modulo(wall, DAY_SECONDS);
  return Temporal.PlainDateTime.from({
    ...civilOf(dayOfWall(wall)),
    hour: Math.floor(seconds / 3600),
    minute: Math.floor(seconds / 60) % 60,
    second: seconds % 60,
  });
}

export function dateTimeToWall(value: { year: number; month: number; day: number; hour: number; minute: number; second: number }): number {
  return wallOf(dayOf(value.year, value.month, value.day), value.hour * 3600 + value.minute * 60 + value.second);
}
