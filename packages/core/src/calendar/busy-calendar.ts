// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * A calendar whose owner shares when they are busy, and nothing more
 * (R-DATA-71). Each of its busy times is an object of the cache, as if the
 * server had given it as an event; what the last question to the server
 * gave is kept beside them.
 */

import { hrefKey } from '../dav/href.js';
import type { StoreChange, StoredObject } from '../sync/store.js';
import { busyEvents, type BusyPeriod } from './free-busy.js';

/**
 * Why the server did not tell the busy times: `refused`, it no longer lets
 * the user know them; `failed`, it answered with an error, or with something
 * else.
 */
export type BusyTimesFailure = 'refused' | 'failed';

/** What is known of the busy times of a calendar beside the times. */
export interface BusyTimesStatus {
  /** When the server last told them. */
  readonly fetchedAt: Date | undefined;
  /** Why it did not the last time; what it told before is still shown. */
  readonly failure: BusyTimesFailure | undefined;
}

/** What the busy times told now change in the cache of their collection; `undefined` when nothing. */
export function busyChange(collection: URL, periods: readonly BusyPeriod[], known: ReadonlyMap<string, StoredObject>): StoreChange | undefined {
  const directory = new URL(`${hrefKey(collection)}/`);
  const upserts: StoredObject[] = [];
  const present = new Set<string>();
  for (const { uid, text } of busyEvents(periods)) {
    const { href } = new URL(`./${uid}.ics`, directory);
    const key = hrefKey(href);
    present.add(key);
    // The name says all that there is to know of a busy time.
    if (!known.has(key)) upserts.push({ url: href, etag: uid, text });
  }
  const removals = [...known.keys()].filter((key) => !present.has(key));
  return upserts.length === 0 && removals.length === 0 ? undefined : { upserts, removals };
}

/** The status as the cache keeps it. */
export function readBusyTimesStatus(value: unknown): BusyTimesStatus | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { fetchedAt, failure } = value as Readonly<Record<string, unknown>>;
  return {
    fetchedAt: fetchedAt instanceof Date && !Number.isNaN(fetchedAt.getTime()) ? fetchedAt : undefined,
    failure: failure === 'refused' || failure === 'failed' ? failure : undefined,
  };
}
