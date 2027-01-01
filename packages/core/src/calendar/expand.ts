// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Expansion of a recurrence rule over a range (R-DATA-25, R-DATA-26,
// ADR 0018), in wall time: RFC 5545 section 3.3.10 defines rules on local
// time, and the event's time zone applies to each occurrence found.
//
// The rule's periods (years, months, weeks, days, or the hours, minutes and
// seconds of a day) are examined in order; the days of a period that match
// every BY part, combined with its times, are its occurrences. Without
// COUNT, the examination starts near the range instead of at DTSTART.
// Choices where the RFC leaves room:
// - DTSTART is always the first occurrence, even when the rule does not
//   match it, and counts as one (sections 3.6.1 and 3.3.10);
// - BYWEEKNO selects days by the week they belong to, within the calendar
//   year that the interval selects;
// - without BYDAY, BYWEEKNO takes the weekday of DTSTART.
//
// Rules come from other people (R-SEC-24): the work and the number of
// occurrences are bounded, and the result says when it is incomplete.

import { civilOf, DAY_SECONDS, dayOf, dayOfWall, daysInMonth, modulo, wallOf, weekdayOf } from './civil.js';
import { RuleError, type RecurrenceRule } from './rule.js';

/** Days and times examined for one rule and one range. */
export const MAX_WORK = 100_000;
/** What reading a year of a calendar of the platform counts for: milliseconds, not microseconds. */
const PLATFORM_YEAR_WORK = 500;
/** Occurrences of one rule in one range: every quarter of an hour for seven weeks. */
export const MAX_OCCURRENCES = 5_000;

export interface ExpandOptions {
  /** The range of wall times: `from` included, `to` excluded. */
  readonly from: number;
  readonly to: number;
  /** DTSTART is a date: BYHOUR, BYMINUTE and BYSECOND are ignored (RFC 5545 section 3.3.10). */
  readonly allDay: boolean;
  /** UNTIL in the wall time of DTSTART, included. */
  readonly until?: number | undefined;
}

export interface Expansion {
  /** The occurrences in the range, in order, without duplicates. */
  readonly walls: readonly number[];
  /** Occurrences may be missing: a bound was reached. */
  readonly incomplete: boolean;
}

interface Month {
  /** Its number, with "L" for a leap month. */
  readonly code: string;
  readonly start: number;
  readonly length: number;
}

interface Year {
  readonly number: number;
  readonly start: number;
  readonly length: number;
  readonly months: readonly Month[];
}

/** A calendar in which rules count years, months and days (RFC 7529). */
interface Calendar {
  readonly gregorian: boolean;
  year(number: number): Year;
  /** The number of the year a day falls in. */
  yearOf(day: number): number;
}

function gregorian(): Calendar {
  const years = new Map<number, Year>();
  return {
    gregorian: true,
    year(number) {
      let year = years.get(number);
      if (year === undefined) {
        const start = dayOf(number, 1, 1);
        const months: Month[] = [];
        let next = start;
        for (let month = 1; month <= 12; month++) {
          const length = daysInMonth(number, month);
          months.push({ code: String(month), start: next, length });
          next += length;
        }
        year = { number, start, length: next - start, months };
        years.set(number, year);
      }
      return year;
    },
    yearOf: (day) => civilOf(day).year,
  };
}

/** A calendar of the platform, by the name RSCALE gives it, which is CLDR's as in Temporal. */
function platformCalendar(name: string, spend: (work: number) => void): Calendar {
  const years = new Map<number, Year>();
  const at = (day: number): Temporal.PlainDate => Temporal.PlainDate.from(civilOf(day)).withCalendar(name);
  const dayFrom = (date: Temporal.PlainDate): number => {
    const iso = date.withCalendar('iso8601');
    return dayOf(iso.year, iso.month, iso.day);
  };
  try {
    at(0);
  } catch {
    throw new RuleError(`The calendar "${name.slice(0, 40)}" is not known`);
  }
  return {
    gregorian: false,
    year(number) {
      let year = years.get(number);
      if (year === undefined) {
        spend(PLATFORM_YEAR_WORK);
        const first = Temporal.PlainDate.from({ year: number, month: 1, day: 1, calendar: name });
        const start = dayFrom(first);
        const months: Month[] = [];
        let next = start;
        for (let month = 1; month <= first.monthsInYear; month++) {
          const date = first.with({ month });
          // Month codes are "M05", or "M05L" for the leap month after it.
          const code = `${String(Number(date.monthCode.slice(1, 3)))}${date.monthCode.endsWith('L') ? 'L' : ''}`;
          months.push({ code, start: next, length: date.daysInMonth });
          next += date.daysInMonth;
        }
        year = { number, start, length: next - start, months };
        years.set(number, year);
      }
      return year;
    },
    yearOf: (day) => at(day).year,
  };
}

/** Whether a position counted from 1, of `length`, is listed from the start or from the end. */
function listed(list: readonly number[], position: number, length: number): boolean {
  return list.includes(position) || list.includes(position - length - 1);
}

/** A period of the rule, examined: its occurrences, in order, and where it starts. */
interface Period {
  readonly start: number;
  readonly walls: readonly number[];
}

class Expander {
  readonly #rule: RecurrenceRule;
  readonly #start: number;
  readonly #startDay: number;
  readonly #calendar: Calendar;
  /** The BY parts, completed from DTSTART where the rule leaves a choice open. */
  readonly #byDay: RecurrenceRule['byDay'];
  readonly #byMonthDay: readonly number[];
  readonly #byMonth: readonly string[];
  /** Times of day, in seconds, for frequencies of a day or more. */
  readonly #times: readonly number[];
  #work = 0;
  #gaveUp = false;

  constructor(rule: RecurrenceRule, start: number, allDay: boolean) {
    this.#rule = rule;
    this.#start = start;
    this.#startDay = dayOfWall(start);
    this.#calendar = rule.calendar === undefined
        ? gregorian()
        : platformCalendar(rule.calendar, (work) => {
            this.#work += work;
          });
    const { frequency } = rule;
    let { byDay, byMonthDay, byMonth } = rule;
    const free = byDay.length === 0 && byMonthDay.length === 0 && rule.byYearDay.length === 0;
    if (free && ((frequency === 'WEEKLY') || (frequency === 'YEARLY' && rule.byWeekNumber.length > 0))) {
      byDay = [{ weekday: weekdayOf(this.#startDay), ordinal: 0 }];
    } else if (free && rule.byWeekNumber.length === 0 && (frequency === 'MONTHLY' || frequency === 'YEARLY')) {
      const { month } = this.#locate(this.#startDay);
      byMonthDay = [this.#startDay - month.start + 1];
      if (frequency === 'YEARLY' && byMonth.length === 0) byMonth = [month.code];
    }
    this.#byDay = byDay;
    this.#byMonthDay = byMonthDay;
    this.#byMonth = byMonth;
    const time = modulo(start, DAY_SECONDS);
    const times = new Set<number>();
    for (const hour of allDay || rule.byHour.length === 0 ? [Math.floor(time / 3600)] : rule.byHour) {
      for (const minute of allDay || rule.byMinute.length === 0 ? [Math.floor(time / 60) % 60] : rule.byMinute) {
        for (const second of allDay || rule.bySecond.length === 0 ? [time % 60] : rule.bySecond) {
          times.add(hour * 3600 + minute * 60 + second);
        }
      }
    }
    this.#times = [...times].sort((a, b) => a - b);
  }

  /** Whether the occurrences stop for want of work allowed. */
  get gaveUp(): boolean {
    return this.#gaveUp;
  }

  /** The occurrences after DTSTART in order, from shortly before `from` if it is given, until the range ends or the work allowed is spent. */
  *following(from: number | undefined, { to, until }: { readonly to: number; readonly until: number }): Generator<number, void> {
    let previous = this.#start;
    for (const period of this.#periods(from)) {
      if (period.start >= to || period.start > until) return;
      this.#gaveUp = this.#work > MAX_WORK;
      if (this.#gaveUp) return;
      for (const wall of period.walls) {
        // Before DTSTART, or found twice (SKIP=FORWARD reaches into the next month).
        if (wall <= previous) continue;
        if (wall >= to || wall > until) return;
        previous = wall;
        yield wall;
      }
    }
  }

  /**
   * The rule's periods, without end, from that of DTSTART or, when `from` is
   * given, from one shortly before it. The occurrences of the first periods
   * may precede DTSTART.
   */
  #periods(from: number | undefined): Generator<Period, void> {
    const target = from === undefined ? this.#startDay : Math.max(this.#startDay, dayOfWall(from) - 1);
    switch (this.#rule.frequency) {
      case 'YEARLY':
        return this.#years(target);
      case 'MONTHLY':
        return this.#months(target);
      case 'WEEKLY':
        return this.#weeks(target);
      case 'DAILY':
        return this.#days(target);
      case 'HOURLY':
        return this.#withinDays(target, 24);
      case 'MINUTELY':
        return this.#withinDays(target, 1440);
      case 'SECONDLY':
        return this.#withinDays(target, DAY_SECONDS);
    }
  }

  /** How many units lie before the one that holds the target, or the one before it, in whole intervals. */
  #skipped(units: number): number {
    const { interval } = this.#rule;
    return Math.max(0, Math.floor(units / interval) - 1) * interval;
  }

  *#years(target: number): Generator<Period, void> {
    const first = this.#calendar.yearOf(this.#startDay);
    for (let number = first + this.#skipped(this.#calendar.yearOf(target) - first); ; number += this.#rule.interval) {
      const year = this.#calendar.year(number);
      yield this.#select(this.#daysOf(year, year.months), year.start);
    }
  }

  *#months(target: number): Generator<Period, void> {
    let { year, index } = this.#locate(this.#startDay);
    if (this.#calendar.gregorian) {
      const to = this.#locate(target);
      index += this.#skipped((to.year.number - year.number) * 12 + to.index - index);
      year = this.#calendar.year(year.number + Math.floor(index / 12));
      index = modulo(index, 12);
    }
    for (;;) {
      const month = year.months[index];
      if (month !== undefined) yield this.#select(this.#daysOf(year, [month]), month.start);
      index += this.#rule.interval;
      while (index >= year.months.length) {
        this.#work++;
        index -= year.months.length;
        year = this.#calendar.year(year.number + 1);
      }
    }
  }

  *#weeks(target: number): Generator<Period, void> {
    const first = this.#startDay - modulo(weekdayOf(this.#startDay) - this.#rule.weekStart, 7);
    for (let start = first + this.#skipped(Math.floor((target - first) / 7)) * 7; ; start += 7 * this.#rule.interval) {
      const days = Array.from({ length: 7 }, (_, day) => start + day).filter((day) => this.#matches(day));
      yield this.#select(days, start);
    }
  }

  *#days(target: number): Generator<Period, void> {
    for (let day = this.#startDay + this.#skipped(target - this.#startDay); ; day += this.#rule.interval) {
      yield this.#select(this.#matches(day) ? [day] : [], day);
    }
  }

  /** The seconds of an hour, a minute or a second at which the rule gives occurrences. */
  #secondsWithin(units: number): number[] {
    const { byMinute, bySecond } = this.#rule;
    const time = modulo(this.#start, DAY_SECONDS);
    const given = (list: readonly number[], own: number): readonly number[] => (list.length === 0 ? [own] : list);
    const minutes = units === 24 ? given(byMinute, Math.floor(time / 60) % 60) : [0];
    const seconds = units === DAY_SECONDS ? [0] : given(bySecond, time % 60);
    return [...new Set(minutes.flatMap((minute) => seconds.map((second) => minute * 60 + second)))].sort((a, b) => a - b);
  }

  /** Whether the hour, minute or second of a day that begins at `time` may hold occurrences. */
  #isUnit(time: number, units: number): boolean {
    const { byHour, byMinute, bySecond } = this.#rule;
    const allows = (list: readonly number[], value: number): boolean => list.length === 0 || list.includes(value);
    if (!allows(byHour, Math.floor(time / 3600))) return false;
    if (units > 24 && !allows(byMinute, Math.floor(time / 60) % 60)) return false;
    return units !== DAY_SECONDS || allows(bySecond, time % 60);
  }

  /** Frequencies shorter than a day: the hours, minutes or seconds of each matching day, `units` a day. */
  *#withinDays(target: number, units: number): Generator<Period, void> {
    const { interval } = this.#rule;
    const length = DAY_SECONDS / units;
    const startUnit = Math.floor(modulo(this.#start, DAY_SECONDS) / length);
    const within = this.#secondsWithin(units);
    for (let day = target; ; day++) {
      // The day itself, so that the end of the range is noticed on a day without occurrence.
      yield { start: wallOf(day), walls: [] };
      if (!this.#matches(day)) continue;
      // The first unit of the day that a whole number of intervals separates from DTSTART's.
      const elapsed = (day - this.#startDay) * units - startUnit;
      for (let unit = elapsed < 0 ? -elapsed : modulo(-elapsed, interval); unit < units; unit += interval) {
        this.#work++;
        const base = unit * length;
        if (this.#isUnit(base, units)) yield { start: wallOf(day, base), walls: this.#positions(within.map((second) => wallOf(day, base + second))) };
      }
    }
  }

  #locate(day: number): { readonly year: Year; readonly month: Month; readonly index: number } {
    const year = this.#calendar.year(this.#calendar.yearOf(day));
    let index = year.months.length - 1;
    while (index > 0 && day < (year.months[index]?.start ?? 0)) index--;
    const month = year.months[index];
    if (month === undefined) throw new RuleError('The calendar has a year without months');
    return { year, month, index };
  }

  /** The matching days of some months of a year, in order. */
  #daysOf(year: Year, months: readonly Month[]): number[] {
    if (this.#rule.skip !== 'OMIT' && this.#byMonthDay.length > 0) return this.#skipping(year, months);
    const days: number[] = [];
    for (const month of months) {
      this.#work++;
      if (this.#byMonth.length > 0 && !this.#byMonth.includes(month.code)) continue;
      for (let day = month.start; day < month.start + month.length; day++) if (this.#matchesIn(day, year, month)) days.push(day);
    }
    return days;
  }

  /**
   * With SKIP, a month or a day that does not exist becomes the one before
   * or after it, before BYDAY and BYYEARDAY apply (RFC 7529 section 4.1).
   */
  #skipping(year: Year, months: readonly Month[]): number[] {
    const days = new Set<number>();
    for (const month of this.#chosenMonths(year, months)) {
      for (const number of this.#byMonthDay) {
        this.#work++;
        const position = number > 0 ? number : month.length + number + 1;
        if (position < 1) continue;
        const beyond = this.#backward ? month.length - 1 : month.length;
        const day = month.start + (position <= month.length ? position - 1 : beyond);
        const { year: ownYear, month: ownMonth } = this.#locate(day);
        if (this.#matchesWeek(day, ownYear, ownMonth)) days.add(day);
      }
    }
    return [...days].sort((a, b) => a - b);
  }

  get #backward(): boolean {
    return this.#rule.skip === 'BACKWARD';
  }

  /** The months that BYMONTH names, and the neighbours of the leap months that the year does not have. */
  #chosenMonths(year: Year, months: readonly Month[]): ReadonlySet<Month> {
    const chosen = new Set(months.filter((month) => this.#byMonth.length === 0 || this.#byMonth.includes(month.code)));
    if (months.length <= 1) return chosen;
    for (const code of this.#byMonth) {
      if (!code.endsWith('L') || year.months.some((month) => month.code === code)) continue;
      const before = year.months.findIndex((month) => month.code === code.slice(0, -1));
      const month = year.months[this.#backward ? before : before + 1];
      if (month !== undefined) chosen.add(month);
    }
    return chosen;
  }

  /** Whether a day matches every BY part on days, for frequencies where they only limit. */
  #matches(day: number): boolean {
    this.#work++;
    const rule = this.#rule;
    if (this.#byDay.length > 0 && !this.#byDay.some(({ weekday }) => weekday === weekdayOf(day))) return false;
    if (this.#byMonth.length === 0 && this.#byMonthDay.length === 0 && rule.byYearDay.length === 0 && rule.byWeekNumber.length === 0) return true;
    const { year, month } = this.#locate(day);
    if (this.#byMonth.length > 0 && !this.#byMonth.includes(month.code)) return false;
    return this.#matchesIn(day, year, month);
  }

  #matchesIn(day: number, year: Year, month: Month): boolean {
    this.#work++;
    return (this.#byMonthDay.length === 0 || listed(this.#byMonthDay, day - month.start + 1, month.length)) && this.#matchesWeek(day, year, month);
  }

  /** BYYEARDAY, BYWEEKNO and BYDAY. */
  #matchesWeek(day: number, year: Year, month: Month): boolean {
    const { byYearDay, byWeekNumber, frequency } = this.#rule;
    if (byYearDay.length > 0 && !listed(byYearDay, day - year.start + 1, year.length)) return false;
    if (byWeekNumber.length > 0 && !this.#inWeek(day, year)) return false;
    if (this.#byDay.length === 0) return true;
    // "2MO" counts within the month for monthly rules and those with BYMONTH, else within the year.
    const scope = frequency === 'MONTHLY' || (frequency === 'YEARLY' && this.#byMonth.length > 0) ? month : year;
    const ordinals = (frequency === 'MONTHLY' || frequency === 'YEARLY') && byWeekNumber.length === 0;
    return this.#byDay.some(({ weekday, ordinal }) => {
      if (weekday !== weekdayOf(day)) return false;
      if (ordinal === 0 || !ordinals) return true;
      const last = scope.start + scope.length - 1;
      return ordinal > 0 ? Math.floor((day - scope.start) / 7) + 1 === ordinal : Math.floor((last - day) / 7) + 1 === -ordinal;
    });
  }

  /** BYWEEKNO: week 1 is the first with four days in its year (RFC 5545 section 3.3.10). */
  #inWeek(day: number, year: Year): boolean {
    // The fourth day of the week decides which year the week belongs to.
    const fourth = day - modulo(weekdayOf(day) - this.#rule.weekStart, 7) + 3;
    const own = fourth < year.start ? this.#calendar.year(year.number - 1) : fourth >= year.start + year.length ? this.#calendar.year(year.number + 1) : year;
    const position = Math.floor((fourth - own.start) / 7) + 1;
    const fromEnd = Math.floor((own.start + own.length - 1 - fourth) / 7) + 1;
    return this.#rule.byWeekNumber.some((number) => (number > 0 ? number === position : -number === fromEnd));
  }

  /** The occurrences of a period, from its days. */
  #select(days: readonly number[], start: number): Period {
    this.#work++;
    return { start: wallOf(start), walls: this.#positions(days.flatMap((day) => this.#times.map((time) => wallOf(day, time)))) };
  }

  #positions(walls: readonly number[]): readonly number[] {
    const { bySetPosition } = this.#rule;
    return bySetPosition.length === 0 ? walls : walls.filter((_, index) => listed(bySetPosition, index + 1, walls.length));
  }
}

/**
 * The seconds between two occurrences of a rule made of a frequency and an
 * interval only, for frequencies of fixed length; `undefined` for others.
 */
function fixedStep(rule: RecurrenceRule): number | undefined {
  const lists = [rule.byMonth, rule.byWeekNumber, rule.byYearDay, rule.byMonthDay, rule.byDay, rule.byHour, rule.byMinute, rule.bySecond, rule.bySetPosition];
  if (lists.some((list) => list.length > 0)) return undefined;
  const lengths = { SECONDLY: 1, MINUTELY: 60, HOURLY: 3600, DAILY: DAY_SECONDS, WEEKLY: 7 * DAY_SECONDS, MONTHLY: undefined, YEARLY: undefined };
  const length = lengths[rule.frequency];
  return length === undefined ? undefined : length * rule.interval;
}

/** The occurrences that come every `step` seconds: there is nothing to examine. */
function atIntervals(step: number, start: number, { from, to, until, limit }: { readonly from: number; readonly to: number; readonly until: number; readonly limit: number }): Expansion {
  const walls: number[] = [];
  for (let index = Math.max(0, Math.ceil((from - start) / step)); index < limit; index++) {
    const wall = start + index * step;
    if (wall >= to || (wall > until && index > 0)) break;
    if (walls.length === MAX_OCCURRENCES) return { walls, incomplete: true };
    walls.push(wall);
  }
  return { walls, incomplete: false };
}

/**
 * The occurrences of a rule in a range. `start` is DTSTART's wall time.
 *
 * @throws RuleError when the rule counts in a calendar the platform does not
 *   know, or repeats a date within a day
 */
export function expandRule(rule: RecurrenceRule, start: number, options: ExpandOptions): Expansion {
  const { from, to, allDay } = options;
  const until = options.until ?? Number.POSITIVE_INFINITY;
  const limit = rule.count ?? Number.POSITIVE_INFINITY;
  if (allDay && (rule.frequency === 'HOURLY' || rule.frequency === 'MINUTELY' || rule.frequency === 'SECONDLY')) {
    throw new RuleError('A date cannot recur within a day');
  }
  const step = fixedStep(rule);
  if (step !== undefined) return atIntervals(step, start, { from, to, until, limit });
  const walls: number[] = start >= from && start < to ? [start] : [];
  if (limit === 1 || start >= to) return { walls, incomplete: false };
  const expander = new Expander(rule, start, allDay);
  let count = 1;
  // With COUNT, every occurrence since DTSTART has to be counted.
  for (const wall of expander.following(rule.count === undefined ? from : undefined, { to, until })) {
    if (wall >= from) {
      if (walls.length === MAX_OCCURRENCES) return { walls, incomplete: true };
      walls.push(wall);
    }
    count++;
    if (count >= limit) return { walls, incomplete: false };
  }
  return { walls, incomplete: expander.gaveUp };
}
