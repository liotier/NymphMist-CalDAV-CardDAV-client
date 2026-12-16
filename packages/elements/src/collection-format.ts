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
