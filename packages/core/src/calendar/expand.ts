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
// Rules come from other people (R-SEC-24): each day and each time is counted
// when it is examined, and made only when it is asked for, since a period
// may hold one for every second of a year.

import { civilOf, DAY_SECONDS, dayOf, dayOfWall, daysInMonth, modulo, wallOf, weekdayOf } from './civil.js';
import { RuleError, type RecurrenceRule } from './rule.js';
import { MAX_OCCURRENCES, OutOfWork, Work } from './work.js';

/** What a rule counts for before anything is examined. */
const RULE_WORK = 20;
/** What reading a year of a calendar of the platform counts for, and finding the year of a day: microseconds, not fractions of one. */
const PLATFORM_YEAR_WORK = 200;
const PLATFORM_DAY_WORK = 10;
/** No year of any calendar has more months. */
const MOST_MONTHS = 14;
const WEEK = [0, 1, 2, 3, 4, 5, 6] as const;

export interface ExpandOptions {
  /** The range of wall times: `from` included, `to` excluded. */
  readonly from: number;
  readonly to: number;
  /** DTSTART is a date: BYHOUR, BYMINUTE and BYSECOND are ignored (RFC 5545 section 3.3.10). */
  readonly allDay: boolean;
  /** UNTIL in the wall time of DTSTART, included. */
  readonly until?: number | undefined;
  /** What the rule may cost, with everything else that draws on the same count; by itself otherwise. */
  readonly work?: Work | undefined;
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
function platformCalendar(name: string, work: Work): Calendar {
  const years = new Map<number, Year>();
  const at = (day: number): Temporal.PlainDate => Temporal.PlainDate.from(civilOf(day)).withCalendar(name);
  const dayFrom = (date: Temporal.PlainDate): number => {
    const iso = date.withCalendar('iso8601');
    return dayOf(iso.year, iso.month, iso.day);
  };
  const firstOf = (year: number): Temporal.PlainDate | undefined => {
    try {
      return Temporal.PlainDate.from({ year, month: 1, day: 1, calendar: name });
    } catch {
      return undefined;
    }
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
        work.spend(PLATFORM_YEAR_WORK);
        const first = firstOf(number);
        // Beyond what the platform knows, and hence after any range.
        if (first === undefined) return { number, start: Number.POSITIVE_INFINITY, length: 0, months: [] };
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
    yearOf(day) {
      work.spend(PLATFORM_DAY_WORK);
      return at(day).year;
    },
  };
}

/** Whether a position counted from 1, of `length`, is listed from the start or from the end. */
function listed(list: ReadonlySet<number>, position: number, length: number): boolean {
  return list.has(position) || list.has(position - length - 1);
}

/**
 * The times of a day that some hours, minutes and seconds make with each
 * other, in order. There may be one for every second: they are counted, and
 * made one by one.
 */
class Times {
  readonly #hours: readonly number[];
  readonly #minutes: readonly number[];
  readonly #seconds: readonly number[];
  readonly count: number;

  constructor(hours: readonly number[], minutes: readonly number[], seconds: readonly number[]) {
    const inOrder = (list: readonly number[]): readonly number[] => list.toSorted((a, b) => a - b);
    this.#hours = inOrder(hours);
    this.#minutes = inOrder(minutes);
    this.#seconds = inOrder(seconds);
    this.count = hours.length * minutes.length * seconds.length;
  }

  /** The time at a position counted from 0, in seconds. */
  at(position: number): number {
    const minutes = this.#minutes.length;
    const seconds = this.#seconds.length;
    const minute = Math.floor(position / seconds);
    return (this.#hours[Math.floor(minute / minutes)] ?? 0) * 3600 + (this.#minutes[minute % minutes] ?? 0) * 60 + (this.#seconds[position % seconds] ?? 0);
  }
}

/** A period of the rule: where it starts, and its occurrences, in order, each found when it is asked for. */
interface Period {
  readonly start: number;
  readonly walls: Iterable<number>;
}

class Expander {
  readonly #rule: RecurrenceRule;
  readonly #start: number;
  readonly #startDay: number;
  readonly #calendar: Calendar;
  readonly #work: Work;
  /** The BY parts, completed from DTSTART where the rule leaves a choice open. */
  readonly #byMonth: ReadonlySet<string>;
  readonly #byMonthDay: ReadonlySet<number>;
  readonly #byYearDay: ReadonlySet<number>;
  readonly #byWeekNumber: ReadonlySet<number>;
  /** For each weekday from Monday, which ones of it count, 0 for all; empty without BYDAY. */
  readonly #byDay: readonly (ReadonlySet<number> | undefined)[];
  /** Times of day, for frequencies of a day or more. */
  readonly #times: Times;
  /** The days before it hold nothing that is asked for, nor do those from the end on. */
  #firstDay = Number.NEGATIVE_INFINITY;
  #endDay = Number.POSITIVE_INFINITY;
  /** The year of the last day located: the next one is most often in it. */
  #year: Year | undefined;

  constructor(rule: RecurrenceRule, start: number, allDay: boolean, work: Work) {
    this.#rule = rule;
    this.#start = start;
    this.#startDay = dayOfWall(start);
    this.#work = work;
    this.#calendar = rule.calendar === undefined ? gregorian() : platformCalendar(rule.calendar, work);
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
    this.#byMonth = new Set(byMonth);
    this.#byMonthDay = new Set(byMonthDay);
    this.#byYearDay = new Set(rule.byYearDay);
    this.#byWeekNumber = new Set(rule.byWeekNumber);
    const byWeekday = Map.groupBy(byDay, ({ weekday }) => weekday);
    this.#byDay = byDay.length === 0 ? [] : WEEK.map((weekday) => (byWeekday.has(weekday) ? new Set(byWeekday.get(weekday)?.map(({ ordinal }) => ordinal)) : undefined));
    const time = modulo(start, DAY_SECONDS);
    const given = (list: readonly number[], own: number): readonly number[] => (allDay || list.length === 0 ? [own] : list);
    this.#times = new Times(given(rule.byHour, Math.floor(time / 3600)), given(rule.byMinute, Math.floor(time / 60) % 60), given(rule.bySecond, time % 60));
  }

  /**
   * The occurrences after DTSTART in order, from shortly before `from` if it
   * is given, until the range ends.
   *
   * @throws OutOfWork when the work allowed is spent before
   */
  *following(from: number | undefined, { to, until }: { readonly to: number; readonly until: number }): Generator<number, void> {
    if (from !== undefined) this.#firstDay = dayOfWall(from);
    this.#endDay = dayOfWall(Math.min(to, until)) + 1;
    let previous = this.#start;
    for (const period of this.#periods(from)) {
      if (period.start >= to || period.start > until) return;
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
    const { interval } = this.#rule;
    let { year, index } = this.#locate(this.#startDay);
    if (this.#calendar.gregorian) {
      // Every year has twelve months: the next one is found at once, however far (R-SEC-24).
      const to = this.#locate(target);
      const first = year.number * 12 + index;
      for (let month = first + this.#skipped(to.year.number * 12 + to.index - first); ; month += interval) {
        year = this.#calendar.year(Math.floor(month / 12));
        yield* this.#month(year, modulo(month, 12));
      }
    }
    // The years of other calendars have more months or fewer: they are counted, unless every month is wanted.
    if (interval === 1) ({ year, index } = this.#locate(this.#locate(target).month.start - 1));
    for (;;) {
      yield* this.#month(year, index);
      index += interval;
      // At the soonest, when it is a matter of centuries: nobody counts the months up to a year that is not asked for (R-SEC-24).
      if (index >= 100 * MOST_MONTHS && this.#calendar.year(year.number + Math.floor(index / MOST_MONTHS)).start >= this.#endDay) return;
      while (index >= year.months.length) {
        this.#work.spend();
        index -= year.months.length;
        year = this.#calendar.year(year.number + 1);
      }
    }
  }

  *#month(year: Year, index: number): Generator<Period, void> {
    const month = year.months[index];
    if (month !== undefined) yield this.#select(this.#daysOf(year, [month]), month.start);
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

  /** The times within an hour, a minute or a second at which the rule gives occurrences. */
  #timesWithin(units: number): Times {
    const { byMinute, bySecond } = this.#rule;
    const time = modulo(this.#start, DAY_SECONDS);
    const given = (list: readonly number[], own: number): readonly number[] => (list.length === 0 ? [own] : list);
    return new Times([0], units === 24 ? given(byMinute, Math.floor(time / 60) % 60) : [0], units === DAY_SECONDS ? [0] : given(bySecond, time % 60));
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
    const within = this.#timesWithin(units);
    for (let day = target; ; day++) {
      // The day itself, so that the end of the range is noticed on a day without occurrence.
      yield { start: wallOf(day), walls: [] };
      if (!this.#matches(day)) continue;
      // The first unit of the day that a whole number of intervals separates from DTSTART's.
      const elapsed = (day - this.#startDay) * units - startUnit;
      for (let unit = elapsed < 0 ? -elapsed : modulo(-elapsed, interval); unit < units; unit += interval) {
        this.#work.spend();
        const base = unit * length;
        if (this.#isUnit(base, units)) yield { start: wallOf(day, base), walls: this.#walls([day], within, base) };
      }
    }
  }

  #locate(day: number): { readonly year: Year; readonly month: Month; readonly index: number } {
    const last = this.#year;
    const year = last !== undefined && day >= last.start && day < last.start + last.length ? last : this.#calendar.year(this.#calendar.yearOf(day));
    this.#year = year;
    let index = year.months.length - 1;
    while (index > 0 && day < (year.months[index]?.start ?? 0)) index--;
    const month = year.months[index];
    if (month === undefined) throw new RuleError('The calendar has a year without months');
    return { year, month, index };
  }

  /** The matching days of some months of a year, in order. */
  #daysOf(year: Year, months: readonly Month[]): number[] {
    if (this.#rule.skip !== 'OMIT' && this.#byMonthDay.size > 0) return this.#skipping(year, months);
    const days: number[] = [];
    for (const month of months) {
      this.#work.spend();
      if (this.#byMonth.size > 0 && !this.#byMonth.has(month.code)) continue;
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
        this.#work.spend();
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
    const chosen = new Set(months.filter((month) => this.#byMonth.size === 0 || this.#byMonth.has(month.code)));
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
    this.#work.spend();
    if (this.#byDay.length > 0 && this.#byDay[weekdayOf(day)] === undefined) return false;
    if (this.#byMonth.size === 0 && this.#byMonthDay.size === 0 && this.#byYearDay.size === 0 && this.#byWeekNumber.size === 0) return true;
    const { year, month } = this.#locate(day);
    if (this.#byMonth.size > 0 && !this.#byMonth.has(month.code)) return false;
    return this.#matchesIn(day, year, month);
  }

  #matchesIn(day: number, year: Year, month: Month): boolean {
    this.#work.spend();
    return (this.#byMonthDay.size === 0 || listed(this.#byMonthDay, day - month.start + 1, month.length)) && this.#matchesWeek(day, year, month);
  }

  /** BYYEARDAY, BYWEEKNO and BYDAY. */
  #matchesWeek(day: number, year: Year, month: Month): boolean {
    const { frequency } = this.#rule;
    if (this.#byYearDay.size > 0 && !listed(this.#byYearDay, day - year.start + 1, year.length)) return false;
    if (this.#byWeekNumber.size > 0 && !this.#inWeek(day, year)) return false;
    if (this.#byDay.length === 0) return true;
    const ordinals = this.#byDay[weekdayOf(day)];
    if (ordinals === undefined) return false;
    if ((frequency !== 'MONTHLY' && frequency !== 'YEARLY') || this.#byWeekNumber.size > 0 || ordinals.has(0)) return true;
    // "2MO" counts within the month for monthly rules and those with BYMONTH, else within the year.
    const scope = frequency === 'MONTHLY' || this.#byMonth.size > 0 ? month : year;
    const last = scope.start + scope.length - 1;
    return ordinals.has(Math.floor((day - scope.start) / 7) + 1) || ordinals.has(-(Math.floor((last - day) / 7) + 1));
  }

  /** BYWEEKNO: week 1 is the first with four days in its year (RFC 5545 section 3.3.10). */
  #inWeek(day: number, year: Year): boolean {
    // The fourth day of the week decides which year the week belongs to.
    const fourth = day - modulo(weekdayOf(day) - this.#rule.weekStart, 7) + 3;
    const own = fourth < year.start ? this.#calendar.year(year.number - 1) : fourth >= year.start + year.length ? this.#calendar.year(year.number + 1) : year;
    const position = Math.floor((fourth - own.start) / 7) + 1;
    const fromEnd = Math.floor((own.start + own.length - 1 - fourth) / 7) + 1;
    return this.#byWeekNumber.has(position) || this.#byWeekNumber.has(-fromEnd);
  }

  /** A period and its occurrences, from its days. */
  #select(days: readonly number[], start: number): Period {
    this.#work.spend();
    return { start: wallOf(start), walls: this.#walls(days, this.#times) };
  }

  /** Each of some days at each of some times, counted from `base` in the day; with BYSETPOS, those that it counts among them. */
  *#walls(days: readonly number[], times: Times, base = 0): Generator<number, void> {
    const count = days.length * times.count;
    const at = (position: number): number => wallOf(days[Math.floor(position / times.count)] ?? 0, base + times.at(position % times.count));
    const { bySetPosition } = this.#rule;
    if (bySetPosition.length === 0) {
      const skipped = days.findIndex((day) => day >= this.#firstDay);
      for (let position = (skipped === -1 ? days.length : skipped) * times.count; position < count; position++) {
        this.#work.spend();
        yield at(position);
      }
      return;
    }
    this.#work.spend(bySetPosition.length);
    const positions = new Set(bySetPosition.map((position) => (position > 0 ? position - 1 : count + position)));
    for (const position of [...positions].sort((a, b) => a - b)) if (position >= 0 && position < count) yield at(position);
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

/** The occurrences that come every `step` seconds: the first one wanted is found at once. */
function* atIntervals(step: number, start: number, { from, to }: ExpandOptions, { limit, until, work }: { readonly limit: number; readonly until: number; readonly work: Work }): Generator<number, void> {
  for (let index = Math.max(0, Math.ceil((from - start) / step)); index < limit; index++) {
    const wall = start + index * step;
    if (wall >= to || (wall > until && index > 0)) return;
    work.spend();
    yield wall;
  }
}

/**
 * The occurrences of a rule in a range, in order, without duplicates, each
 * found when it is asked for. `start` is DTSTART's wall time.
 *
 * @throws RuleError when the rule counts in a calendar the platform does not
 *   know, or repeats a date within a day
 * @throws OutOfWork when the work allowed is spent before the range ends
 */
export function* recur(rule: RecurrenceRule, start: number, options: ExpandOptions): Generator<number, void> {
  const { from, to, allDay, work = new Work() } = options;
  const until = options.until ?? Number.POSITIVE_INFINITY;
  const limit = rule.count ?? Number.POSITIVE_INFINITY;
  if (allDay && (rule.frequency === 'HOURLY' || rule.frequency === 'MINUTELY' || rule.frequency === 'SECONDLY')) {
    throw new RuleError('A date cannot recur within a day');
  }
  work.spend(RULE_WORK);
  const step = fixedStep(rule);
  if (step !== undefined) {
    yield* atIntervals(step, start, options, { limit, until, work });
    return;
  }
  if (start >= from && start < to) yield start;
  if (limit === 1 || start >= to) return;
  const expander = new Expander(rule, start, allDay, work);
  let count = 1;
  // With COUNT, every occurrence since DTSTART has to be counted.
  for (const wall of expander.following(rule.count === undefined ? from : undefined, { to, until })) {
    if (wall >= from) yield wall;
    count++;
    if (count >= limit) return;
  }
}

/**
 * The occurrences of a rule in a range, as far as they are computed.
 *
 * @throws RuleError as `recur` does
 */
export function expandRule(rule: RecurrenceRule, start: number, options: ExpandOptions): Expansion {
  const walls: number[] = [];
  try {
    for (const wall of recur(rule, start, options)) {
      if (walls.length === MAX_OCCURRENCES) return { walls, incomplete: true };
      walls.push(wall);
    }
  } catch (error) {
    if (!(error instanceof OutOfWork)) throw error;
    return { walls, incomplete: true };
  }
  return { walls, incomplete: false };
}
