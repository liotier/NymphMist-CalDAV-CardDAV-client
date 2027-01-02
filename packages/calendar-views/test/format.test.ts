// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it, vi } from 'vitest';
import { Formats, type HourCycle } from '../src/format.js';
import type { CalendarEntry } from '../src/model.js';

function entry(when: string): CalendarEntry {
  const [start = '', end = ''] = when.split('/');
  return { id: 'x', title: 'x', start: Temporal.PlainDateTime.from(start), end: Temporal.PlainDateTime.from(end), allDay: !start.includes('T') };
}

/** Punctuation and spaces around the dash and before "am" change with the version of the CLDR: left out. */
const plain = (text: string) => text.replaceAll(/[\s,]/gu, ' ').split(' ').filter(Boolean).join(' ').replaceAll('–', '-').replaceAll(' - ', '-');

describe('Formats (R-UX-21)', () => {
  const british = new Formats('en-GB');

  it('writes as the browser does where an attribute holds no locale, and on the clock of the locale where it holds no hour cycle', () => {
    const meeting = entry('2027-03-04T14:00/2027-03-04T15:30');
    const own = new Formats(navigator.language);
    for (const locale of ['en_GB', '', 'not a locale', undefined]) {
      const formats = new Formats(locale);
      expect(formats.locale).toBe(navigator.language);
      expect(formats.when(meeting)).toBe(own.when(meeting));
    }
    // Lit gives null for an attribute taken away.
    for (const cycle of ['24', 'H23', '', null]) {
      const formats = new Formats('en-GB', cycle as HourCycle);
      expect(formats.hourCycle).toBeUndefined();
      expect(formats.times(meeting)).toBe(british.times(meeting));
    }
  });

  it('writes in the locale of Intl where the browser itself names none', () => {
    vi.stubGlobal('navigator', { language: 'en-US@posix' });
    try {
      expect(new Formats(undefined).locale).toBe(new Intl.DateTimeFormat().resolvedOptions().locale);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('writes the times of an entry once each, and its day once', () => {
    expect(plain(british.when(entry('2027-03-04T09:00/2027-03-04T10:30')))).toBe('Thu 4 March 09:00-10:30');
    expect(plain(british.when(entry('2027-03-04T09:00/2027-03-04T09:00')))).toMatch(/^Thu 4 March (?:at )?09:00$/u);
    expect(plain(british.times(entry('2027-03-04T09:00/2027-03-04T10:30')))).toBe('09:00-10:30');
  });

  it('writes the times of an entry that ends on another day without numeric dates', () => {
    expect(plain(british.times(entry('2027-01-02T20:00/2027-01-03T00:00')))).toBe('20:00-00:00');
    expect(plain(new Formats('en-US', 'h12').times(entry('2027-01-02T20:00/2027-01-03T00:00')))).toBe('8:00 PM-12:00 AM');
    for (const locale of ['en-GB', 'en-US', 'fr-FR', 'de']) {
      const night = entry('2027-01-02T22:00/2027-01-03T06:00');
      const formats = new Formats(locale);
      expect(formats.times(night)).toBe(formats.when(night));
      expect(formats.times(night)).toMatch(/jan/iu);
    }
  });

  it('writes the last day of whole days, not the day after', () => {
    expect(plain(british.when(entry('2027-03-04/2027-03-05')))).toBe('Thu 4 March');
    expect(plain(british.when(entry('2027-03-04/2027-03-07')))).toMatch(/^Thu 4 (?:March ?)?-?Sat 6 March$/u);
  });

  it('follows the locale, unless an hour cycle is asked', () => {
    const time = Temporal.PlainDateTime.from('2027-03-04T15:00');
    expect(british.time(time)).toBe('15:00');
    expect(plain(new Formats('en-US').time(time))).toBe('3:00 PM');
    expect(new Formats('en-US', 'h23').time(time)).toBe('15:00');
    expect(new Formats('en-US', 'h23').time(time.with({ hour: 0 }))).toBe('00:00');
    expect(plain(new Formats('en-GB', 'h12').time(time))).toBe('3:00 pm');
  });

  it('writes Gregorian dates whatever the calendar of the locale, as the grid is laid out', () => {
    const day = Temporal.PlainDate.from('2027-03-04');
    expect(new Formats('th-TH').day(day)).toContain('2027');
    expect(new Formats('fr-FR').day(day)).toBe('jeudi 4 mars 2027');
  });

  it('joins a description, leaving out what is missing', () => {
    expect(british.list(['Lunch', undefined, '', 'Work'])).toBe('Lunch, Work');
  });
});
