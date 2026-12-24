// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Pairs the items of a list with those of another version of it (R-UX-2): by
 * content first, then by position, among the other version's items that
 * match none - those it changed. An item left without a pair was removed by
 * the other version. Returns, for each base item, the index of its pair.
 */
export function matchItems<Item>(base: readonly Item[], other: readonly Item[], same: (a: Item, b: Item) => boolean): (number | undefined)[] {
  const pairs: (number | undefined)[] = base.map(() => undefined);
  const used = new Set<number>();
  base.forEach((item, i) => {
    const candidate = other[i];
    if (candidate !== undefined && same(candidate, item)) {
      pairs[i] = i;
      used.add(i);
    }
  });
  base.forEach((item, i) => {
    if (pairs[i] !== undefined) return;
    const j = other.findIndex((candidate, k) => !used.has(k) && same(candidate, item));
    if (j >= 0) {
      pairs[i] = j;
      used.add(j);
    }
  });
  base.forEach((_item, i) => {
    const candidate = other[i];
    if (pairs[i] !== undefined || candidate === undefined || used.has(i)) return;
    if (!base.some((item) => same(item, candidate))) {
      pairs[i] = i;
      used.add(i);
    }
  });
  return pairs;
}
