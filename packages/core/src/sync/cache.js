// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/**
 * Where a session keeps its local copy (2.5): IndexedDB in the application,
 * memory in tests and for embedders that keep nothing on disk. A provider
 * opens the cache of one account, and erases every account's cache on
 * request (R-SIGN-11).
 */
import { databaseName, IndexedDbStore } from './indexeddb-store.js';
import { MemoryStore } from './store.js';
/** A cache in memory, lost with the page. */
export class MemoryCache extends MemoryStore {
    name;
    #preferences = new Map();
    constructor(name) {
        super();
        this.name = name;
    }
    preference(key) {
        return Promise.resolve(this.#preferences.get(key));
    }
    setPreference(key, value) {
        if (value === undefined)
            this.#preferences.delete(key);
        else
            this.#preferences.set(key, structuredClone(value));
        return Promise.resolve();
    }
    close() {
        // Nothing to release.
    }
}
/** Caches in memory, one per account, shared by the sessions of one provider. */
export function memoryCacheProvider() {
    const caches = new Map();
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
export function indexedDbCacheProvider(factory) {
    return {
        open: (base, username) => IndexedDbStore.open(factory, databaseName(base, username)),
        forgetAll: async () => {
            await IndexedDbStore.forgetAll(factory);
        },
    };
}
