// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { daysOf, daysRange, epochDay, monthRange, startOfWeek, weekRange, weeksRange } from '../src/dates.js';
import type { CalendarRange } from '../src/model.js';

const date = (text: string) => Temporal.PlainDate.from(text);
const written = (range: CalendarRange) => `${range.from.toString()}/${range.to.toString()}`;

describe('epochDay', () => {
  it('counts days as Temporal does, over leap years, centuries and the years before 1970', () => {
    const origin = date('1970-01-01');
    for (const text of ['1970-01-01', '1969-12-31', '1900-03-01', '2000-02-29', '2000-03-01', '2027-03-04', '2100-02-28', '2100-03-01', '0001-01-01', '-000004-02-29']) {
      expect(epochDay(date(text)), text).toBe(origin.until(date(text), { largestUnit: 'days' }).days);
    }
  });
});

// weekOf() asks Intl.Locale.getWeekInfo(), which Node.js 22 lacks: it is
// tested in the browsers (test/e2e/calendar-views.e2e.test.ts).
describe('the days a view shows', () => {
  it('starts the week on the day asked', () => {
    // 4 March 2027 is a Thursday.
    expect(startOfWeek(date('2027-03-04'), 1).toString()).toBe('2027-03-01');
    expect(startOfWeek(date('2027-03-04'), 7).toString()).toBe('2027-02-28');
    expect(startOfWeek(date('2027-03-04'), 6).toString()).toBe('2027-02-27');
    expect(startOfWeek(date('2027-03-04'), 4).toString()).toBe('2027-03-04');
  });

  it('shows the whole weeks of a month: four, five or six', () => {
    expect(written(monthRange(date('2027-02-15'), 1))).toBe('2027-02-01/2027-03-01');
    expect(written(monthRange(date('2027-03-31'), 1))).toBe('2027-03-01/2027-04-05');
    expect(written(monthRange(date('2027-08-01'), 1))).toBe('2027-07-26/2027-09-06');
  });

  it('starts several weeks with that of the day, then moves by as little as it takes', () => {
    const first = weeksRange(date('2027-03-04'), 4, 1);
    expect(written(first)).toBe('2027-03-01/2027-03-29');
    expect(written(weeksRange(date('2027-03-28'), 4, 1, first))).toBe('2027-03-01/2027-03-29');
    expect(written(weeksRange(date('2027-03-29'), 4, 1, first))).toBe('2027-03-08/2027-04-05');
    expect(written(weeksRange(date('2027-02-28'), 4, 1, first))).toBe('2027-02-22/2027-03-22');
  });

  it('starts again when the weeks do not start on the same day any more', () => {
    const first = weeksRange(date('2027-03-04'), 4, 1);
    expect(written(weeksRange(date('2027-03-20'), 4, 7, first))).toBe('2027-03-14/2027-04-11');
  });

  it('shows a week, or some days', () => {
    expect(written(weekRange(date('2027-03-04'), 1))).toBe('2027-03-01/2027-03-08');
    expect(daysOf(daysRange(date('2027-02-27'), 3)).map(String)).toEqual(['2027-02-27', '2027-02-28', '2027-03-01']);
  });
});
