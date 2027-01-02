// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { CalendarPlacement } from './model.js';

export type HourCycle = 'h12' | 'h23';

const HOUR_CYCLES: ReadonlySet<unknown> = new Set<HourCycle>(['h12', 'h23']);

function isLocale(tag: string): boolean {
  try {
    return Intl.getCanonicalLocales(tag).length > 0;
  } catch {
    return false;
  }
}

/**
 * The locale wished for, unless it is none, like the "en_GB" that an
 * attribute may hold; else that of the browser. What is written for another
 * region can be read, an element that does not draw cannot.
 */
export function usableLocale(wished: string | undefined): string {
  return [wished, navigator.language].find((tag) => tag !== undefined && isLocale(tag)) ?? new Intl.DateTimeFormat().resolvedOptions().locale;
}

/**
 * Dates and times as the views write them, in one locale. Formatters are
 * slow to build, so each is built once, on first use. The views are laid
 * out on the Gregorian calendar, so dates are written in it whatever the
 * locale's own.
 */
export class Formats {
  readonly locale: string;
  readonly hourCycle: HourCycle | undefined;
  readonly #formats = new Map<string, Intl.DateTimeFormat>();
  readonly #list: Intl.ListFormat;
  readonly #number: Intl.NumberFormat;
  /** On a 24-hour clock the hour always has two digits, alone as in a range; some locales write "9:00" for one and "09:00" for the other. */
  readonly #hour: 'numeric' | '2-digit';

  /** Without a locale, that of the browser applies, and without an hour cycle, the locale's own; what is none counts as absent. */
  constructor(wished: string | undefined, hourCycle?: HourCycle) {
    const locale = usableLocale(wished);
    this.locale = locale;
    this.hourCycle = HOUR_CYCLES.has(hourCycle) ? hourCycle : undefined;
    this.#list = new Intl.ListFormat(locale, { type: 'unit', style: 'long' });
    this.#number = new Intl.NumberFormat(locale, { useGrouping: false });
    const cycle = this.hourCycle ?? new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hourCycle;
    this.#hour = cycle === 'h23' || cycle === 'h24' ? '2-digit' : 'numeric';
  }

  /** "Thursday 4 March 2027" */
  day(date: Temporal.PlainDate): string {
    return this.#format('day', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  }

  /** "March 2027" */
  month(date: Temporal.PlainDate): string {
    return this.#format('month', { month: 'long', year: 'numeric' }).format(date);
  }

  /** "1 Apr" */
  dayAndMonth(date: Temporal.PlainDate): string {
    return this.#format('day-month', { day: 'numeric', month: 'short' }).format(date);
  }

  /** "Thu 4" */
  weekdayAndDay(date: Temporal.PlainDate): string {
    return this.#format('weekday-day', { weekday: 'short', day: 'numeric' }).format(date);
  }

  weekday(date: Temporal.PlainDate, width: 'long' | 'short' | 'narrow'): string {
    return this.#format(`weekday-${width}`, { weekday: width }).format(date);
  }

  /** The number of a day of the month, in the digits of the locale. */
  number(value: number): string {
    return this.#number.format(value);
  }

  /** "09:00" */
  time(time: Temporal.PlainDateTime): string {
    return this.#format('time', { hour: this.#hour, minute: '2-digit' }).format(time);
  }

  /** "09" or "9 am", beside the lines of the time grid. */
  hour(hour: number): string {
    return this.#format('hour', { hour: this.#hour }).format(new Temporal.PlainTime(hour));
  }

  /** The days from `from` to `to`, included: "1 - 7 March 2027"; the names of two months are short: "29 Mar - 4 Apr 2027". */
  days(from: Temporal.PlainDate, to: Temporal.PlainDate): string {
    const month = from.toPlainYearMonth().equals(to.toPlainYearMonth()) ? 'long' : 'short';
    return this.#range(this.#format(`days-${month}`, { day: 'numeric', month, year: 'numeric' }), from, to, Temporal.PlainDate.compare(from, to) < 0);
  }

  /** When an entry is: "Thu, 4 March, 09:00 - 10:00", or its days alone. */
  when(entry: CalendarPlacement, options: { readonly year?: boolean } = {}): string {
    const { start, end } = entry;
    const year = options.year === true;
    const days: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}) };
    if (entry.allDay) {
      const from = start.toPlainDate();
      const to = end.toPlainDate().subtract({ days: 1 });
      return this.#range(this.#format(`when-days-${String(year)}`, days), from, to, Temporal.PlainDate.compare(from, to) < 0);
    }
    const format = this.#format(`when-times-${String(year)}`, { ...days, hour: this.#hour, minute: '2-digit' });
    return this.#range(format, start, end, Temporal.PlainDateTime.compare(start, end) < 0);
  }

  /**
   * The times of an entry: "09:00 - 10:00". Midnight at its end is 00:00;
   * any other end on another day is written with both days. Intl alone
   * would put numeric dates before the times, "02/01/2027", which English
   * reads in two ways.
   */
  times(entry: CalendarPlacement): string {
    const { start, end } = entry;
    const day = start.toPlainDate();
    if (day.equals(end.toPlainDate())) {
      return this.#range(this.#format('time', { hour: this.#hour, minute: '2-digit' }), start, end, Temporal.PlainDateTime.compare(start, end) < 0);
    }
    if (!end.equals(day.add({ days: 1 }).toPlainDateTime())) return this.when(entry);
    return `${this.time(start)}${this.#timeSeparator()}${this.time(end)}`;
  }

  /** What the locale writes between two times. */
  #timeSeparator(): string {
    const noon = Temporal.PlainDateTime.from('2027-03-04T12:00');
    const parts = this.#format('time', { hour: this.#hour, minute: '2-digit' }).formatRangeToParts(noon.subtract({ hours: 1 }), noon);
    const end = parts.findIndex((part) => part.source === 'endRange');
    return parts.slice(0, end).findLast((part) => part.source === 'shared')?.value ?? ' - ';
  }

  /** Joins the parts of a description as the locale does; empty ones are left out. */
  list(parts: readonly (string | undefined)[]): string {
    return this.#list.format(parts.filter((part) => part !== undefined && part !== '') as string[]);
  }

  #range<T extends Temporal.PlainDate | Temporal.PlainDateTime>(format: Intl.DateTimeFormat, from: T, to: T, several: boolean): string {
    return several ? format.formatRange(from, to) : format.format(from);
  }

  #format(key: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    let format = this.#formats.get(key);
    if (format === undefined) {
      const cycle = options.hour === undefined || this.hourCycle === undefined ? {} : { hourCycle: this.hourCycle };
      format = new Intl.DateTimeFormat(this.locale, { ...options, ...cycle, calendar: 'gregory' });
      this.#formats.set(key, format);
    }
    return format;
  }
}
