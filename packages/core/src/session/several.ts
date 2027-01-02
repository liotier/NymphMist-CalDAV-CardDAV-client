// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// An action on several contacts (R-PROTO-45): no method of CardDAV changes
// several resources as one operation, so that it is as many writes, a few at
// a time, each of which succeeds or fails by itself.

import { asDavError, DavError, meetsAll } from '../dav/errors.js';

/** Writes under way together: a browser opens six connections to a server that speaks HTTP/1.1, and others need some. */
export const WRITES_AT_ONCE = 4;

export interface SeveralProgress {
  readonly done: number;
  readonly total: number;
}

export interface SeveralOptions {
  /** Starts no further write; those under way end, so that what they did is known. */
  readonly signal?: AbortSignal;
  readonly onProgress?: (progress: SeveralProgress) => void;
}

/** Why one of several contacts was left alone. */
export type LeftReason =
  /** Someone changed it since: the cache has what is there now (R-UX-7). */
  | 'changed'
  /** Someone deleted it. */
  | 'missing'
  | 'read-only'
  /** Its last write could not be read back: the next refresh brings it. */
  | 'stale'
  /** Moved, but it could not be deleted where it was: both address books have it. */
  | 'copied'
  /** The server refused it, for the reason `cause`. */
  | 'refused';

export interface LeftAlone {
  readonly id: string;
  readonly reason: LeftReason;
  readonly cause?: DavError;
}

/** How an action on several contacts ended. Each of them is in one of the three lists, in the order given. */
export interface SeveralReport {
  readonly done: readonly string[];
  readonly left: readonly LeftAlone[];
  /** Not tried, or tried without an answer, which the next refresh gives. */
  readonly untried: readonly string[];
  /** What stopped it before its end: a failure that every other write would have met, or the user (`aborted`). */
  readonly ended: DavError | undefined;
}

export interface SeveralOutcome<T> {
  /** What failed by itself. */
  readonly failures: ReadonlyMap<T, DavError>;
  readonly untried: readonly T[];
  readonly ended: DavError | undefined;
}

/**
 * Runs `task` for every item, a few at a time. A failure that would meet all
 * the others, such as a lost connection, a refused password or a full disk,
 * ends the run; any other is noted, and the rest go on.
 */
export async function severalAtOnce<T>(items: readonly T[], task: (item: T) => Promise<void>, { signal, onProgress }: SeveralOptions = {}): Promise<SeveralOutcome<T>> {
  const failures = new Map<T, DavError>();
  const tried = new Set<T>();
  const waiting = items.values();
  let ended: DavError | undefined;
  const worker = async (): Promise<void> => {
    for (const item of waiting) {
      if (signal?.aborted === true) ended ??= new DavError('aborted', 'Stopped by the user');
      if (ended !== undefined) return;
      try {
        await task(item);
      } catch (error) {
        const failure = asDavError(error);
        if (meetsAll(failure)) {
          ended ??= failure;
          return;
        }
        failures.set(item, failure);
      }
      tried.add(item);
      onProgress?.({ done: tried.size, total: items.length });
    }
  };
  await Promise.all(Array.from({ length: Math.min(WRITES_AT_ONCE, items.length) }, worker));
  return { failures, untried: items.filter((item) => !tried.has(item)), ended };
}
