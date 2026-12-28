// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The birthdays of contacts, as the calendar shows them (R-DATA-72): read
// from the cards at each display, and written nowhere.

import type { PartialDate } from './values.js';
import type { Contact } from './vcard.js';

/** A birthday that falls on a day of the calendar. */
export interface Birthday {
  /** The `id` of the contact. */
  readonly contact: string;
  /** Its name, in the order that the user prefers. */
  readonly name: string | undefined;
  readonly date: Temporal.PlainDate;
  /** The age reached that day, when the year is known. */
  readonly age: number | undefined;
}

/** A day of the year, and perhaps the year in which it all began. */
export interface DayOfBirth {
  readonly year: number | undefined;
  readonly month: number;
  readonly day: number;
}

/** A year that has a 29 February. */
const LEAP_YEAR = 2000;

/** When a contact has its birthday: a day of a month at least, that exists, of someone who is not known to have died. */
export function dayOfBirth({ fields }: Pick<Contact, 'fields'>): DayOfBirth | undefined {
  const dated = (occasion: string): PartialDate | undefined => fields.find(({ kind, label }) => kind === 'date' && label.types.includes(occasion))?.date;
  if (fields.some(({ kind, label }) => kind === 'date' && label.types.includes('death'))) return undefined;
  const { year, month, day } = dated('birthday') ?? {};
  if (month === undefined || day === undefined || month < 1 || month > 12) return undefined;
  return day >= 1 && day <= Temporal.PlainYearMonth.from({ year: year ?? LEAP_YEAR, month }).daysInMonth ? { year, month, day } : undefined;
}

/**
 * The birthdays from a day, included, to another, excluded, of the days at
 * which they are celebrated: that of someone born on 29 February falls on
 * the 28th in the years that have no 29th, which keeps it in its month.
 */
export function* celebrations({ year, month, day }: DayOfBirth, from: Temporal.PlainDate, to: Temporal.PlainDate): Generator<{ readonly date: Temporal.PlainDate; readonly age: number | undefined }> {
  for (let current = Math.max(from.year, year ?? from.year); current <= to.year; current++) {
    const date = Temporal.PlainDate.from({ year: current, month, day }, { overflow: 'constrain' });
    if (Temporal.PlainDate.compare(date, from) >= 0 && Temporal.PlainDate.compare(date, to) < 0) yield { date, age: year === undefined ? undefined : current - year };
  }
}
