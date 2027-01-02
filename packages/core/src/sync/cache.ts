// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Where a session keeps its local copy (2.5): IndexedDB in the application,
 * memory in tests and for embedders that keep nothing on disk. A provider
 * opens the cache of one account, and erases every account's cache on
 * request (R-SIGN-11).
 */

import { databaseName, IndexedDbStore, type PreferenceStore } from './indexeddb-store.js';
import { MemoryStore, type SyncStore } from './store.js';

/** The cache of one account: synchronised data and local preferences. */
export interface AccountCache extends SyncStore, PreferenceStore {
  /** Identifies the account's cache across tabs (R-ARCH-8). */
  readonly name: string;
  close(): void;
}

export interface CacheProvider {
  open(base: URL, username: string): Promise<AccountCache>;
  /** Erases the cache of every account (R-SIGN-11, R-SEC-43). */
  forgetAll(): Promise<void>;
}

/** A cache in memory, lost with the page. */
export class MemoryCache extends MemoryStore implements AccountCache {
  readonly name: string;
  readonly #preferences = new Map<string, unknown>();

  constructor(name: string) {
    super();
    this.name = name;
  }

  preference(key: string): Promise<unknown> {
    return Promise.resolve(this.#preferences.get(key));
  }

  setPreference(key: string, value: unknown): Promise<void> {
    if (value === undefined) this.#preferences.delete(key);
    else this.#preferences.set(key, structuredClone(value));
    return Promise.resolve();
  }

  close(): void {
    // Nothing to release.
  }
}

/** Caches in memory, one per account, shared by the sessions of one provider. */
export function memoryCacheProvider(): CacheProvider {
  const caches = new Map<string, MemoryCache>();
  return {
    open(base, username) {
      const name = databaseName(base, username);
      let cache = caches.get(name);
      if (cache === undefined) {
        cache = new MemoryCache(name);
        caches.set(name, cache);
      }
      return Promise.resolve(cache);
    },
    forgetAll() {
      caches.clear();
      return Promise.resolve();
    },
  };
}

/** Caches in IndexedDB, one database per account (2.5). */
export function indexedDbCacheProvider(factory: IDBFactory): CacheProvider {
  return {
    open: (base, username) => IndexedDbStore.open(factory, databaseName(base, username)),
    forgetAll: async () => {
      await IndexedDbStore.forgetAll(factory);
    },
  };
}
