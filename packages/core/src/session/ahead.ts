// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { hrefKey } from '../dav/href.js';
import type { StoreChange, StoredObject } from '../sync/store.js';

interface Entry {
  /** What the server held after the write; `undefined` for what was deleted there. */
  readonly object: StoredObject | undefined;
  /** The cache is still to take it; else it could not. */
  waiting: boolean;
  /** A refresh brought another version meanwhile, which may be older or newer. */
  contested: boolean;
}

/**
 * What the server holds since the writes of a session, for as long as the
 * cache does not (R-PROTO-32, R-ARCH-8). A write goes into the cache behind
 * the refresh in progress, which may take minutes the first time; nobody is
 * to wait for that. Until then this is what is read, and what a refresh that
 * read an earlier version does not hide.
 */
export class WritesAhead {
  readonly #collections = new Map<string, Map<string, Entry>>();

  /** Notes what a write left, for the cache to take. */
  add(collection: string, change: StoreChange): void {
    const entries = this.#collections.get(collection) ?? new Map<string, Entry>();
    this.#collections.set(collection, entries);
    for (const [key, object] of objectsOf(change)) entries.set(key, { object, waiting: true, contested: false });
  }

  /** What was written of an object, `object` being `undefined` if it was deleted; `undefined` where the cache is to be asked. */
  get(collection: string, key: string): { readonly object: StoredObject | undefined } | undefined {
    return this.#collections.get(collection)?.get(key);
  }

  /** The objects of a collection, as read from the cache, with what was written since. */
  over(collection: string, cached: ReadonlyMap<string, StoredObject>): ReadonlyMap<string, StoredObject> {
    const entries = this.#collections.get(collection);
    if (entries === undefined) return cached;
    const objects = new Map(cached);
    for (const [key, { object }] of entries) {
      if (object === undefined) objects.delete(key);
      else objects.set(key, object);
    }
    return objects;
  }

  /** What is to be seen of a change that a refresh brought: all of it, but for the objects whose last write waits here. */
  seen(collection: string, change: StoreChange): StoreChange {
    const entries = this.#collections.get(collection);
    if (entries === undefined) return change;
    const shown = (key: string, etag: string | undefined): boolean => {
      const entry = entries.get(key);
      if (entry?.waiting !== true) return entries.delete(key) || true;
      entry.contested ||= entry.object?.etag !== etag;
      return false;
    };
    return {
      ...change,
      upserts: (change.upserts ?? []).filter(({ url, etag }) => shown(hrefKey(url), etag)),
      removals: (change.removals ?? []).filter((key) => shown(key, undefined)),
    };
  }

  /** Whether a refresh brought another version of something in a change that waits: which is the later, only the server can say. */
  contested(collection: string, change: StoreChange): boolean {
    return objectsOf(change).some(([key]) => this.#collections.get(collection)?.get(key)?.contested === true);
  }

  /**
   * The cache took a change; or could not, and what was written stays here
   * until a refresh brings the object again. A later write of the same object
   * is left alone.
   */
  settle(collection: string, change: StoreChange, taken: boolean): void {
    const entries = this.#collections.get(collection);
    for (const [key, object] of objectsOf(change)) {
      const entry = entries?.get(key);
      if (entry === undefined || entry.object !== object) continue;
      if (taken) entries?.delete(key);
      else entry.waiting = false;
    }
  }

  /** Another tab brought a collection up to date in the cache: what the cache could not take is no longer held against it. */
  yield(collection: string): void {
    const entries = this.#collections.get(collection);
    for (const [key, { waiting }] of entries ?? []) if (!waiting) entries?.delete(key);
  }
}

function objectsOf({ upserts = [], removals = [] }: StoreChange): readonly (readonly [key: string, object: StoredObject | undefined])[] {
  return [...upserts.map((object) => [hrefKey(object.url), object] as const), ...removals.map((key) => [key, undefined] as const)];
}
