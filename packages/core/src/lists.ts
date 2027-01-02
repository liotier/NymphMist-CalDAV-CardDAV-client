// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What is done with lists that the data of others makes as long as it likes
// (R-SEC-24).

/**
 * Adds items to the end of a list. A call that spreads them instead,
 * `list.push(...items)`, puts each of them on the stack, which overflows from
 * about a hundred thousand on.
 */
export function addAll<T>(list: T[], items: Iterable<T>): void {
  for (const item of items) list.push(item);
}

/** The index of the first item that `holds`, in a list where all those after it do too; its length when none does. */
export function firstIndex<T>(list: readonly T[], holds: (item: T) => boolean): number {
  let [low, high] = [0, list.length];
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (holds(list[middle] as T)) high = middle;
    else low = middle + 1;
  }
  return low;
}
