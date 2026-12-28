// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { CollectionInfo } from '@nymphmist/core';
import { describe, expect, it } from 'vitest';
import { collectionName, colorInput, safeColor, sortCollections } from '../src/collection-format.js';

function collection(path: string, extra: Partial<CollectionInfo> = {}): CollectionInfo {
  return {
    url: new URL(path, 'https://calendar.example/'),
    kind: 'calendar',
    displayName: undefined,
    description: undefined,
    color: undefined,
    order: undefined,
    components: undefined,
    eventCalendar: true,
    addressData: [],
    privileges: undefined,
    busyOnly: false,
    readOnly: false,
    syncToken: undefined,
    ctag: undefined,
    syncCollection: false,
    maxResourceSize: undefined,
    timezone: undefined,
    ...extra,
  };
}

describe('colorInput (3.6)', () => {
  it.each([
    ['#ABC', '#aabbcc'],
    ['#abcd', '#aabbcc'],
    ['#1A2B3C', '#1a2b3c'],
    ['#1A2B3CFF', '#1a2b3c'],
  ])('gives %s to a colour input as %s', (value, expected) => {
    expect(colorInput(value)).toBe(expected);
  });

  it.each([undefined, 'red', '#12345'])('gives no colour for %s', (value) => {
    expect(colorInput(value)).toBeUndefined();
  });
});

describe('safeColor (R-SEC-1)', () => {
  it.each(['#abc', '#ABCD', '#a1b2c3', '#A1B2C3FF', ' #ff0000 '])('accepts the hexadecimal colour %s', (value) => {
    expect(safeColor(value)).toBe(value.trim());
  });

  it.each([undefined, '', 'red', '#12', '#12345', 'url(https://evil.example/)', '#fff;background:url(x)', 'var(--x)', '#ff0000 x'])(
    'refuses %s',
    (value) => {
      expect(safeColor(value)).toBeUndefined();
    },
  );
});

describe('collectionName', () => {
  it('prefers the display name', () => {
    expect(collectionName(collection('/dav/alice/work/', { displayName: ' Work ' }))).toBe('Work');
  });

  it('falls back to the decoded last segment of the URL', () => {
    expect(collectionName(collection('/dav/alice/caf%C3%A9/'))).toBe(`caf${String.fromCodePoint(0xe9)}`);
    expect(collectionName(collection('/dav/alice/%E0%A4%A/', { displayName: '  ' }))).toBe('%E0%A4%A');
  });
});

describe('sortCollections', () => {
  it('orders by calendar-order, then by name in the locale, numbers in numeric order', () => {
    const sorted = sortCollections(
      [
        collection('/c/', { displayName: 'Team 10' }),
        collection('/a/', { displayName: 'team 9' }),
        collection('/b/', { displayName: 'Zeta', order: 1 }),
        collection('/d/', { displayName: 'alpha' }),
      ],
      'en',
    );
    expect(sorted.map((c) => c.displayName)).toEqual(['Zeta', 'alpha', 'team 9', 'Team 10']);
  });
});
