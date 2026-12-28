// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { CollectionInfo } from '@nymphmist/core';

// `#RGB`, `#RGBA`, `#RRGGBB` and `#RRGGBBAA`, the forms that servers and
// clients store in calendar-color (Apple's namespace) and that CSS accepts.
const HEX_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/iu;

/**
 * A collection's colour if it is a plain hexadecimal colour, otherwise
 * undefined: a colour comes from the server, and nothing else from it may
 * reach a style (R-SEC-1).
 */
export function safeColor(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed !== undefined && HEX_COLOR.test(trimmed) ? trimmed : undefined;
}

/** The name to show: the display name, or else the last segment of the URL. */
export function collectionName(collection: CollectionInfo): string {
  const name = collection.displayName?.trim();
  if (name !== undefined && name !== '') {
    return name;
  }
  const segments = collection.url.pathname.split('/').filter((segment) => segment !== '');
  const last = segments.at(-1) ?? collection.url.pathname;
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

/** Collections in the order their owner chose (calendar-order), then by name. */
export function sortCollections(collections: readonly CollectionInfo[], locale: string): CollectionInfo[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  return [...collections].sort(
    (a, b) =>
      (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) ||
      collator.compare(collectionName(a), collectionName(b)),
  );
}

/**
 * A colour as an `<input type="color">` takes it, `#rrggbb`: `#RGB` and
 * `#RGBA` expanded, the alpha left out; undefined for no colour, or one that
 * is not hexadecimal.
 */
export function colorInput(value: string | undefined): string | undefined {
  const color = safeColor(value);
  if (color === undefined) return undefined;
  const hex = color.slice(1).toLowerCase();
  // Hexadecimal digits only, as safeColor checked.
  const full = hex.length <= 4 ? hex.slice(0, 3).replaceAll(/./gu, (digit) => digit + digit) : hex.slice(0, 6);
  return `#${full}`;
}

/** The colours proposed for new collections: each is seen on a light background as on a dark one. */
export const COLLECTION_COLORS = ['#3a7bd5', '#d9661f', '#2e8b4a', '#8e5bc7', '#a87c00', '#168f9e', '#cf4a4a', '#6e8030'] as const;

/** What the calendar draws the events in whose calendar has no colour. */
const UNCOLORED = '#0b57d0';

/** How far apart two colours `#rrggbb` look: a weighted distance (https://www.compuphase.com/cmetric.htm), close enough to choose among a few. */
function difference(one: string, other: string): number {
  const channels = (color: string) => [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));
  const [a, b] = [channels(one), channels(other)];
  return Math.hypot(...[2, 4, 3].map((weight, index) => Math.sqrt(weight) * ((a[index] ?? 0) - (b[index] ?? 0))));
}

/** The colour to propose for a new collection: of ours, the one that differs most from those of the collections beside it. */
export function freshColor(beside: readonly (string | undefined)[]): string {
  const others = beside.map((color) => colorInput(color) ?? UNCOLORED);
  let [chosen] = COLLECTION_COLORS as readonly [string, ...string[]];
  let most = -1;
  for (const color of COLLECTION_COLORS) {
    const nearest = Math.min(...others.map((other) => difference(color, other)));
    if (nearest > most) [chosen, most] = [color, nearest];
  }
  return chosen;
}
