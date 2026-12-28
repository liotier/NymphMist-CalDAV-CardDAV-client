// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { CollectionInfo } from '@nymphmist/core';
import { describe, expect, it } from 'vitest';
import { COLLECTION_COLORS, collectionName, colorInput, freshColor, safeColor, sortCollections } from '../src/collection-format.js';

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

describe('freshColor (5.1, R-UX-13)', () => {
  it('proposes another colour each time, until all are there', () => {
    const beside: string[] = [];
    for (const [index] of COLLECTION_COLORS.entries()) {
      const color = freshColor(beside);
      expect(beside, String(index)).not.toContain(color);
      beside.push(color);
    }
    expect(new Set(beside)).toEqual(new Set(COLLECTION_COLORS));
    expect(COLLECTION_COLORS).toContain(freshColor(beside));
  });

  it('starts with blue, unless what is there looks blue already', () => {
    expect(freshColor([])).toBe('#3a7bd5');
    // One without a colour is drawn in blue too.
    for (const blue of ['#1565C0', '#3b7cd6ff', undefined]) expect(freshColor([blue]), blue).not.toBe('#3a7bd5');
    expect(freshColor(['#D50000', '#1565C0'])).not.toBe('#cf4a4a');
  });

  it('is seen on a light background as on a dark one', () => {
    const luminance = (color: string) =>
      [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
        const channel = Number.parseInt(color.slice(1 + 2 * index, 3 + 2 * index), 16) / 255;
        return sum + weight * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
      }, 0);
    const contrast = (one: string, other: string) => {
      const [darker = 0, lighter = 0] = [luminance(one), luminance(other)].sort((a, b) => a - b);
      return (lighter + 0.05) / (darker + 0.05);
    };
    // The page and the tinted frame, light; the page of Firefox, dark.
    for (const color of COLLECTION_COLORS) for (const background of ['#ffffff', '#f0f1f5', '#1c1b22']) expect(contrast(color, background), `${color} on ${background}`).toBeGreaterThan(3);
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
