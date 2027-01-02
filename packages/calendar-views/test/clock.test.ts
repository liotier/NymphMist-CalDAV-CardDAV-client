// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { ReactiveControllerHost } from 'lit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Clock } from '../src/clock.js';

function clockOf(timeZone: string | undefined): Clock {
  const host: ReactiveControllerHost = { addController: () => undefined, removeController: () => undefined, requestUpdate: () => undefined, updateComplete: Promise.resolve(true) };
  return new Clock({ ...host, timeZone }, 'day');
}

describe('Clock', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('tells the time of the zone of its host', () => {
    vi.useFakeTimers({ now: new Date('2027-01-02T23:30:00Z'), toFake: ['Date'] });
    expect(clockOf('Asia/Tokyo').now.toString()).toBe('2027-01-03T08:30:00');
    expect(clockOf('America/Lima').today.toString()).toBe('2027-01-02');
  });

  it('tells the time of the browser where the host names no zone that exists', () => {
    vi.useFakeTimers({ now: new Date('2027-01-02T23:30:00Z'), toFake: ['Date'] });
    const own = Temporal.Now.plainDateTimeISO().toString();
    // Lit gives null for an attribute taken away.
    for (const zone of [undefined, 'Nowhere/Land', '', null]) expect(clockOf(zone as string | undefined).now.toString()).toBe(own);
  });
});
