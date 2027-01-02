// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// DATE, DATE-TIME, DURATION, PERIOD and UTC-OFFSET (R-DATA-24).

import { describe, expect, it } from 'vitest';
import { wallToDateTime } from '../../src/calendar/civil.js';
import { readDuration, readOffset, readPeriod, readTime } from '../../src/calendar/values.js';

describe('dates and times', () => {
  it.each([
    ['20261224', undefined, 'date', '2026-12-24T00:00:00'],
    ['20261224', 'Europe/Paris', 'date', '2026-12-24T00:00:00'],
    ['20261224T093005', undefined, 'floating', '2026-12-24T09:30:05'],
    ['20261224T093005Z', undefined, 'utc', '2026-12-24T09:30:05'],
    // UTC prevails over a TZID, which RFC 5545 section 3.2.19 forbids there.
    ['20261224T093005Z', 'Europe/Paris', 'utc', '2026-12-24T09:30:05'],
    ['20261224T093005', 'Europe/Paris', 'zoned', '2026-12-24T09:30:05'],
    ['20161231T235960Z', undefined, 'utc', '2016-12-31T23:59:59'],
    [' 20240229 ', undefined, 'date', '2024-02-29T00:00:00'],
  ])('%s with TZID %s', (text, tzid, type, written) => {
    const value = readTime(text, tzid);
    expect(value?.type).toBe(type);
    expect(value === undefined ? undefined : wallToDateTime(value.wall).toString({ smallestUnit: 'second' })).toBe(written);
  });

  it.each(['', '2026', '20260229', '20261301', '20261232', '00000101', '20261224T', '20261224T0930', '20261224T250000', '20261224 093005', '20261224T093005+0100', '2026-12-24', 'abcdefgh'])(
    '%s is none',
    (text) => {
      expect(readTime(text, undefined)).toBeUndefined();
    },
  );
});

describe('durations', () => {
  it.each([
    ['PT1H', 0, 3600],
    ['P1D', 1, 0],
    ['P2W', 14, 0],
    ['P15DT5H0M20S', 15, 18_020],
    ['-PT15M', 0, -900],
    ['+P1DT12H', 1, 43_200],
    ['pt30s', 0, 30],
    // From the first day that can be written to the last.
    ['P3652058D', 3_652_058, 0],
  ])('%s', (text, days, seconds) => {
    expect(readDuration(text)).toEqual({ days, seconds });
  });

  it.each(['P3652059D', 'P3652058DT1S', '-P521723W', 'P999999999D', 'PT999999999H', 'PT315537811201S'])('%s is longer than time (R-SEC-24)', (text) => {
    expect(readDuration(text)).toBeUndefined();
  });

  it.each(['', 'P', 'PT', '1H', 'P1H', 'PT1D', 'P1', 'PTH', 'P1Y', 'PT1HT1M', 'P99999999999D'])('%s is none', (text) => {
    expect(readDuration(text)).toBeUndefined();
  });
});

it('periods have an end or a duration, never dates', () => {
  expect(readPeriod('20270415T080000Z/20270415T100000Z', undefined)?.end?.type).toBe('utc');
  expect(readPeriod('20270415T080000/PT3H', 'Europe/Paris')).toMatchObject({ start: { type: 'zoned' }, duration: { seconds: 10_800 } });
  for (const text of ['20270415T080000Z', '20270415/P1D', '20270415T080000Z/20270416', '/']) expect(readPeriod(text, undefined)).toBeUndefined();
});

it('offsets', () => {
  expect(['+0100', '-0330', '+023045', '-0000'].map(readOffset)).toEqual([3600, -12_600, 9045, 0]);
  expect(['0100', '+01', '+01:00', '+2400', '+0160', ''].map(readOffset)).toEqual([undefined, undefined, undefined, undefined, undefined, undefined]);
});
