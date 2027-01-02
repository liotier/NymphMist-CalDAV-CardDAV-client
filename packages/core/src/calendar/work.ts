// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What computing the occurrences of an event may cost (R-SEC-24). Rules,
// lists of dates and alarms come from other people. Whatever goes through
// them counts what it examines, where it examines it, and the count stops
// it: no loop has to remember a bound of its own. All that one event asks
// for draws on one count, so that five hundred rules cost no more than one.

/** Days, times and dates examined for one event in one range: some tens of milliseconds. */
export const MAX_WORK = 100_000;
/** Occurrences of one event in one range: every quarter of an hour for seven weeks. */
export const MAX_OCCURRENCES = 5_000;

/** What an event may cost whatever the others did: an ordinary one costs a few hundred. */
const OWN_WORK = 2_000;
/** What the events of one query may cost together, beyond that. */
const COMMON_WORK = 10 * MAX_WORK;

/** More is asked than is computed. What was found until then holds, and there may be more. */
export class OutOfWork extends Error {
  constructor() {
    super('The event asks for more than is computed');
    this.name = 'OutOfWork';
  }
}

/** The count of what is examined for one event. */
export class Work {
  readonly #allowed: number;
  #spent = 0;

  constructor(allowed = MAX_WORK) {
    this.#allowed = allowed;
  }

  get spent(): number {
    return Math.min(this.#spent, this.#allowed);
  }

  /** Counts what is about to be examined; `false` when it is more than what is left. */
  allows(units: number): boolean {
    this.#spent += units;
    return this.#spent <= this.#allowed;
  }

  /**
   * Counts what is about to be examined.
   *
   * @throws OutOfWork when it is more than what is left
   */
  spend(units = 1): void {
    if (!this.allows(units)) throw new OutOfWork();
  }
}

/**
 * The work of a query that goes through many events. Each may cost a little
 * whatever the others did, and the rest is taken from what they have in
 * common: a thousand events made to be slow do not make a view a thousand
 * times slower, and leave the ordinary ones what they need.
 */
export class SharedWork {
  #common = COMMON_WORK;

  /** Computes something for one event, which may cost at most `most`. */
  forEvent<T>(compute: (work: Work) => T, most = MAX_WORK): T {
    const work = new Work(Math.min(most, OWN_WORK + this.#common));
    try {
      return compute(work);
    } finally {
      this.#common -= Math.max(0, work.spent - OWN_WORK);
    }
  }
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
