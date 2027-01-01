// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/**
 * The local cache in IndexedDB (2.5, R-ARCH-7): one database per DAV base
 * and user, holding the state of each collection, the objects as received,
 * and local preferences. Everything in it can be rebuilt from the server.
 *
 * The IndexedDB factory is injected, as every platform service of the core
 * is (R-ARCH-1): `indexedDB` in a window or a worker, an implementation in
 * memory in tests.
 */
import { hrefKey } from '../dav/href.js';
/** Every database of this application starts with this prefix. */
export const DATABASE_PREFIX = 'nymphmist:';
const VERSION = 1;
const OBJECTS = 'objects';
const COLLECTIONS = 'collections';
const PREFERENCES = 'preferences';
const BY_COLLECTION = 'by-collection';
/** The database of one account: one per DAV base and user name (2.5). */
export function databaseName(base, username) {
    return `${DATABASE_PREFIX}${encodeURIComponent(base.href)}:${encodeURIComponent(username)}`;
}
export class IndexedDbStore {
    name;
    #db;
    constructor(name, db) {
        this.name = name;
        this.#db = db;
        // Another tab deleting the database ("forget data on this browser")
        // must not wait for this one: close at once.
        db.onversionchange = () => {
            db.close();
        };
    }
    /** Opens (and creates, the first time) the database `name`. */
    static async open(factory, name) {
        const request = factory.open(name, VERSION);
        request.onupgradeneeded = () => {
            const db = request.result;
            const objects = db.createObjectStore(OBJECTS, { keyPath: ['collection', 'key'] });
            objects.createIndex(BY_COLLECTION, 'collection');
            db.createObjectStore(COLLECTIONS);
            db.createObjectStore(PREFERENCES);
        };
        return new IndexedDbStore(name, await done(request));
    }
    /** Deletes every database of this application, in this browser profile (R-SIGN-11). */
    static async forgetAll(factory) {
        const names = (await factory.databases()).map((info) => info.name).filter((name) => name?.startsWith(DATABASE_PREFIX) === true);
        for (const name of names) {
            if (name !== undefined) {
                await done(factory.deleteDatabase(name));
            }
        }
        return names.length;
    }
    close() {
        this.#db.close();
    }
    async collections() {
        const keys = await done(this.#store(COLLECTIONS, 'readonly').getAllKeys());
        return keys.filter((key) => typeof key === 'string');
    }
    async state(collection) {
        return (await done(this.#store(COLLECTIONS, 'readonly').get(collection)));
    }
    async etags(collection) {
        const records = await this.#records(collection);
        return new Map(records.map((record) => [record.key, record.etag]));
    }
    async objects(collection) {
        const records = await this.#records(collection);
        return new Map(records.map((record) => [record.key, { url: record.url, etag: record.etag, text: record.text }]));
    }
    async object(collection, key) {
        const record = (await done(this.#store(OBJECTS, 'readonly').get([collection, key])));
        return record === undefined ? undefined : { url: record.url, etag: record.etag, text: record.text };
    }
    /** One transaction: members first, then the state that covers them. */
    async apply(collection, change) {
        // Keys are computed before the transaction: a bad href fails the change
        // before anything is written.
        const records = (change.upserts ?? []).map((object) => ({
            collection,
            key: hrefKey(object.url),
            url: object.url,
            etag: object.etag,
            text: object.text,
        }));
        await this.#transact([OBJECTS, COLLECTIONS], (transaction) => {
            const objects = transaction.objectStore(OBJECTS);
            for (const record of records) {
                objects.put(record);
            }
            for (const key of change.removals ?? []) {
                objects.delete([collection, key]);
            }
            const collections = transaction.objectStore(COLLECTIONS);
            if (change.state !== undefined) {
                collections.put({ syncToken: change.state.syncToken, ctag: change.state.ctag }, collection);
            }
            else {
                // A collection becomes known with its first change, as in
                // MemoryStore. Requests are chained in callbacks, never awaited:
                // a transaction commits when it has no request left.
                const known = collections.getKey(collection);
                known.onsuccess = () => {
                    if (known.result === undefined) {
                        collections.put(undefined, collection);
                    }
                };
            }
        });
    }
    async forget(collection) {
        await this.#transact([OBJECTS, COLLECTIONS], (transaction) => {
            const objects = transaction.objectStore(OBJECTS);
            const keys = objects.index(BY_COLLECTION).getAllKeys(collection);
            keys.onsuccess = () => {
                for (const key of keys.result) {
                    objects.delete(key);
                }
            };
            transaction.objectStore(COLLECTIONS).delete(collection);
        });
    }
    async preference(key) {
        return done(this.#store(PREFERENCES, 'readonly').get(key));
    }
    async setPreference(key, value) {
        await this.#transact([PREFERENCES], (transaction) => {
            const preferences = transaction.objectStore(PREFERENCES);
            if (value === undefined)
                preferences.delete(key);
            else
                preferences.put(value, key);
        });
    }
    /**
     * A read-write transaction whose requests `issue` makes. If `issue`
     * throws (a value that cannot be cloned, for example), the transaction
     * is aborted, so that nothing of it is written.
     */
    #transact(names, issue) {
        const transaction = this.#db.transaction(names, 'readwrite');
        const result = committed(transaction);
        try {
            issue(transaction);
        }
        catch (error) {
            result.catch(() => undefined);
            transaction.abort();
            throw error;
        }
        return result;
    }
    async #records(collection) {
        return (await done(this.#store(OBJECTS, 'readonly').index(BY_COLLECTION).getAll(collection)));
    }
    #store(name, mode) {
        return this.#db.transaction(name, mode).objectStore(name);
    }
}
/** The result of a request. */
function done(request) {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => {
            resolve(request.result);
        };
        request.onerror = () => {
            reject(request.error ?? new Error('IndexedDB request failed'));
        };
    });
}
/** The commit of a transaction. */
function committed(transaction) {
    return new Promise((resolve, reject) => {
        transaction.oncomplete = () => {
            resolve();
        };
        transaction.onerror = () => {
            reject(transaction.error ?? new Error('IndexedDB transaction failed'));
        };
        transaction.onabort = () => {
            reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
        };
    });
}
