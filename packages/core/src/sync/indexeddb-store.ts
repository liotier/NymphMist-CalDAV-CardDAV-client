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

import { DavError } from '../dav/errors.js';
import { hrefKey } from '../dav/href.js';
import type { CollectionState, StoreChange, StoredObject, SyncStore } from './store.js';

/** Local values: the copy of the user's preferences, which the server keeps where it can (R-PROTO-50). */
export interface PreferenceStore {
  preference(key: string): Promise<unknown>;
  /** Keeps a value; `undefined` removes the one kept. */
  setPreference(key: string, value: unknown): Promise<void>;
}

/** Every database of this application starts with this prefix. */
export const DATABASE_PREFIX = 'nymphmist:';
const VERSION = 1;
const OBJECTS = 'objects';
const COLLECTIONS = 'collections';
const PREFERENCES = 'preferences';
const BY_COLLECTION = 'by-collection';

/** The database of one account: one per DAV base and user name (2.5). */
export function databaseName(base: URL, username: string): string {
  return `${DATABASE_PREFIX}${encodeURIComponent(base.href)}:${encodeURIComponent(username)}`;
}

interface ObjectRecord extends StoredObject {
  readonly collection: string;
  readonly key: string;
}

export class IndexedDbStore implements SyncStore, PreferenceStore {
  readonly name: string;
  readonly #db: IDBDatabase;

  private constructor(name: string, db: IDBDatabase) {
    this.name = name;
    this.#db = db;
    // Another tab deleting the database ("forget data on this browser")
    // must not wait for this one: close at once.
    db.onversionchange = () => {
      db.close();
    };
  }

  /** Opens (and creates, the first time) the database `name`. */
  static async open(factory: IDBFactory, name: string): Promise<IndexedDbStore> {
    const request = allowed(() => factory.open(name, VERSION));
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
  static async forgetAll(factory: IDBFactory): Promise<number> {
    const names = await ownNames(factory);
    for (const name of names) await done(factory.deleteDatabase(name));
    return names.length;
  }

  close(): void {
    this.#db.close();
  }

  async collections(): Promise<readonly string[]> {
    const keys = await done(this.#store(COLLECTIONS, 'readonly').getAllKeys());
    return keys.filter((key): key is string => typeof key === 'string');
  }

  async state(collection: string): Promise<CollectionState | undefined> {
    return (await done(this.#store(COLLECTIONS, 'readonly').get(collection))) as CollectionState | undefined;
  }

  /** A record is read whole, its photo included: a few are found by their keys, and the others left where they are. */
  async etags(collection: string, members?: readonly string[]): Promise<ReadonlyMap<string, string>> {
    const records = await (members === undefined ? this.#records(collection) : this.#members(collection, members));
    return new Map(records.map((record) => [record.key, record.etag]));
  }

  async objects(collection: string): Promise<ReadonlyMap<string, StoredObject>> {
    const records = await this.#records(collection);
    return new Map(records.map((record) => [record.key, { url: record.url, etag: record.etag, text: record.text }]));
  }

  async object(collection: string, key: string): Promise<StoredObject | undefined> {
    const record = (await done(this.#store(OBJECTS, 'readonly').get([collection, key]))) as ObjectRecord | undefined;
    return record === undefined ? undefined : { url: record.url, etag: record.etag, text: record.text };
  }

  /** One transaction: members first, then the state that covers them. */
  async apply(collection: string, change: StoreChange): Promise<void> {
    // Keys are computed before the transaction: a bad href fails the change
    // before anything is written.
    const records: ObjectRecord[] = (change.upserts ?? []).map((object) => ({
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
      } else {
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

  async forget(collection: string): Promise<void> {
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

  async preference(key: string): Promise<unknown> {
    return done(this.#store(PREFERENCES, 'readonly').get(key));
  }

  async setPreference(key: string, value: unknown): Promise<void> {
    await this.#transact([PREFERENCES], (transaction) => {
      const preferences = transaction.objectStore(PREFERENCES);
      if (value === undefined) preferences.delete(key);
      else preferences.put(value, key);
    });
  }

  /**
   * A read-write transaction whose requests `issue` makes. If `issue`
   * throws (a value that cannot be cloned, for example), the transaction
   * is aborted, so that nothing of it is written.
   */
  #transact(names: readonly string[], issue: (transaction: IDBTransaction) => void): Promise<void> {
    const transaction = this.#begin(names, 'readwrite');
    const result = committed(transaction);
    try {
      issue(transaction);
    } catch (error) {
      result.catch(() => undefined);
      transaction.abort();
      throw error;
    }
    return result;
  }

  async #records(collection: string): Promise<ObjectRecord[]> {
    return (await done(this.#store(OBJECTS, 'readonly').index(BY_COLLECTION).getAll(collection))) as ObjectRecord[];
  }

  /** Those of the members that are held. */
  async #members(collection: string, members: readonly string[]): Promise<ObjectRecord[]> {
    const objects = this.#store(OBJECTS, 'readonly');
    const records = (await Promise.all(members.map((key) => done(objects.get([collection, key]))))) as (ObjectRecord | undefined)[];
    return records.filter((record) => record !== undefined);
  }

  #store(name: string, mode: IDBTransactionMode): IDBObjectStore {
    return this.#begin(name, mode).objectStore(name);
  }

  /** Once the browser has closed the database, such as when the user erases the data of the site, no transaction begins. */
  #begin(names: string | readonly string[], mode: IDBTransactionMode): IDBTransaction {
    return allowed(() => this.#db.transaction(names, mode));
  }
}

/** The databases of this application, in this browser profile. */
async function ownNames(factory: IDBFactory): Promise<string[]> {
  try {
    return (await factory.databases()).flatMap(({ name }) => (name?.startsWith(DATABASE_PREFIX) === true ? [name] : []));
  } catch (error) {
    throw failed(error);
  }
}

/** A failure of the browser's storage as an error of the core (7.4). */
function failed(cause: unknown): DavError {
  return new DavError('storage', cause instanceof Error ? String(cause) : 'The local copy cannot be read or written', { cause });
}

/** What the browser may refuse at once: where the user blocks the data of the site, Firefox throws, and Chromium answers the request with an error. */
function allowed<T>(ask: () => T): T {
  try {
    return ask();
  } catch (error) {
    throw failed(error);
  }
}

/** The result of a request. */
function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(failed(request.error));
    };
  });
}

/** The commit of a transaction. A request that fails aborts it, and only then does it say why. */
function committed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => {
      resolve();
    };
    transaction.onabort = () => {
      reject(failed(transaction.error));
    };
  });
}
