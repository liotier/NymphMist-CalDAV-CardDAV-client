// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { DEFAULT_CALENDAR_PREFERENCES, readCalendarPreferences } from '../../src/index.js';

describe('Stored calendar preferences (5.1)', () => {
  it('reads back what was stored', () => {
    const stored = { view: 'week', weeks: 6, timeZone: 'Asia/Tokyo', firstDay: 7, weekend: [5, 6], businessFrom: 9, businessTo: 17, hourCycle: 'h12', background: ['/dav/alice/holidays'], birthdays: true };
    expect(readCalendarPreferences(stored)).toEqual(stored);
    expect(readCalendarPreferences({ ...stored, weekend: [] }).weekend).toEqual([]);
  });

  it.each([undefined, null, 'week', {}, []])('takes the defaults for %j', (value) => {
    expect(readCalendarPreferences(value)).toEqual(DEFAULT_CALENDAR_PREFERENCES);
  });

  it.each([
    { view: 'year' },
    { weeks: 1 },
    { weeks: 2.5 },
    { weeks: '4' },
    { timeZone: 'Mars/Olympus' },
    { timeZone: 5 },
    { firstDay: 0 },
    { weekend: [6, 8] },
    { weekend: '67' },
    { businessFrom: 18, businessTo: 8 },
    { businessFrom: 9 },
    { hourCycle: 'h24' },
  ])('ignores %j', (value) => {
    expect(readCalendarPreferences(value)).toEqual(DEFAULT_CALENDAR_PREFERENCES);
  });
});
