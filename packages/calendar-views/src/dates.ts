// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Dates of the views: the days each one shows, and what the locale says of
// the week.

import { usableLocale } from './format.js';
import type { CalendarRange, Weekday } from './model.js';

/** Days since 1 January 1970, negative before: comparing and subtracting these is much cheaper than Temporal's arithmetic. */
export function epochDay({ year, month, day }: { readonly year: number; readonly month: number; readonly day: number }): number {
  // Years counted from March, so that a leap day ends them; 400 of them
  // always have 146,097 days.
  const marchYear = month <= 2 ? year - 1 : year;
  const era = Math.floor(marchYear / 400);
  const yearOfEra = marchYear - era * 400;
  const dayOfYear = Math.floor((153 * (month > 2 ? month - 3 : month + 9) + 2) / 5) + day - 1;
  return era * 146_097 + yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear - 719_468;
}

/** The first day of the week of `day`, in weeks that start on `firstDay`. */
export function startOfWeek(day: Temporal.PlainDate, firstDay: Weekday): Temporal.PlainDate {
  return day.subtract({ days: (day.dayOfWeek - firstDay + 7) % 7 });
}

/** The whole weeks that hold the month of `day`: four to six. */
export function monthRange(day: Temporal.PlainDate, firstDay: Weekday): CalendarRange {
  const from = startOfWeek(day.with({ day: 1 }), firstDay);
  const last = startOfWeek(day.with({ day: day.daysInMonth }), firstDay);
  return { from, to: last.add({ weeks: 1 }) };
}

/**
 * `weeks` whole weeks that hold `day`. When `current` is the range shown,
 * it moves by as few weeks as it takes, so that stepping past its edge
 * scrolls by one week; without it, the week of `day` comes first.
 */
export function weeksRange(day: Temporal.PlainDate, weeks: number, firstDay: Weekday, current?: CalendarRange): CalendarRange {
  const first = startOfWeek(day, firstDay);
  let from = first;
  if (current !== undefined && current.from.dayOfWeek === firstDay) {
    const offset = (epochDay(first) - epochDay(current.from)) / 7;
    if (offset >= 0) from = offset < weeks ? current.from : first.subtract({ weeks: weeks - 1 });
  }
  return { from, to: from.add({ weeks }) };
}

export function daysRange(from: Temporal.PlainDate, days: number): CalendarRange {
  return { from, to: from.add({ days }) };
}

export function weekRange(day: Temporal.PlainDate, firstDay: Weekday): CalendarRange {
  return daysRange(startOfWeek(day, firstDay), 7);
}

/** The days of a range, in order. */
export function daysOf(range: CalendarRange): Temporal.PlainDate[] {
  return Array.from({ length: Math.max(0, epochDay(range.to) - epochDay(range.from)) }, (_, days) => range.from.add({ days }));
}

/** The first day of the week and the weekend, as the region of the locale has them. */
export function weekOf(locale: string): { readonly firstDay: Weekday; readonly weekend: readonly Weekday[] } {
  const { firstDay, weekend } = new Intl.Locale(usableLocale(locale)).getWeekInfo();
  return { firstDay: firstDay as Weekday, weekend: weekend as Weekday[] };
}

/** For Lit's `hasChanged`: a date equal to the last one is not a change. */
export function dateChanged(value: Temporal.PlainDate | undefined, old: Temporal.PlainDate | undefined): boolean {
  return value === undefined || old === undefined ? value !== old : !value.equals(old);
}
