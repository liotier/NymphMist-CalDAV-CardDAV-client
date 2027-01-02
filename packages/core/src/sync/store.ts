// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The local copy of the server's collections. Synchronisation writes it;
 * everything in it can be rebuilt from the server (R-ARCH-7). The interface
 * is asynchronous so that an IndexedDB store can implement it; collections
 * and members are keyed by `hrefKey` (R-PROTO-5).
 */

import { hrefKey } from '../dav/href.js';

/** An object as last received from the server (R-DATA-1). */
export interface StoredObject {
  /** The resolved href, used for requests. */
  readonly url: string;
  readonly etag: string;
  /** The text as received, the source of truth for edits. */
  readonly text: string;
}

export interface CollectionState {
  readonly syncToken: string | undefined;
  readonly ctag: string | undefined;
}

/** Changes applied together; the state is written last, after the members it covers. */
export interface StoreChange {
  readonly upserts?: readonly StoredObject[];
  /** Keys of members to remove. */
  readonly removals?: readonly string[];
  readonly state?: CollectionState;
}

export interface SyncStore {
  /** Keys of the collections held. */
  collections(): Promise<readonly string[]>;
  /** The state of a collection, `undefined` if it was never synchronised. */
  state(collection: string): Promise<CollectionState | undefined>;
  /** ETags of a collection's members, by key: of all of them, or of those held among `members`. */
  etags(collection: string, members?: readonly string[]): Promise<ReadonlyMap<string, string>>;
  /** The members of a collection, by key. */
  objects(collection: string): Promise<ReadonlyMap<string, StoredObject>>;
  /** One member of a collection, `undefined` if it is not held. */
  object(collection: string, key: string): Promise<StoredObject | undefined>;
  /** Applies a change atomically. */
  apply(collection: string, change: StoreChange): Promise<void>;
  /** Removes a collection and its members. */
  forget(collection: string): Promise<void>;
}

interface Entry {
  state: CollectionState | undefined;
  readonly objects: Map<string, StoredObject>;
}

/** A store in memory, for tests and for sessions that keep nothing on disk. */
export class MemoryStore implements SyncStore {
  readonly #entries = new Map<string, Entry>();

  collections(): Promise<readonly string[]> {
    return Promise.resolve([...this.#entries.keys()]);
  }

  state(collection: string): Promise<CollectionState | undefined> {
    return Promise.resolve(this.#entries.get(collection)?.state);
  }

  etags(collection: string, members?: readonly string[]): Promise<ReadonlyMap<string, string>> {
    const objects = this.#entries.get(collection)?.objects ?? new Map<string, StoredObject>();
    const held = members === undefined ? [...objects] : members.flatMap((key) => [[key, objects.get(key)] as const]);
    return Promise.resolve(new Map(held.flatMap(([key, object]) => (object === undefined ? [] : [[key, object.etag]]))));
  }

  objects(collection: string): Promise<ReadonlyMap<string, StoredObject>> {
    return Promise.resolve(new Map(this.#entries.get(collection)?.objects ?? []));
  }

  object(collection: string, key: string): Promise<StoredObject | undefined> {
    return Promise.resolve(this.#entries.get(collection)?.objects.get(key));
  }

  apply(collection: string, change: StoreChange): Promise<void> {
    let entry = this.#entries.get(collection);
    if (entry === undefined) {
      entry = { state: undefined, objects: new Map() };
      this.#entries.set(collection, entry);
    }
    for (const object of change.upserts ?? []) {
      entry.objects.set(hrefKey(object.url), object);
    }
    for (const key of change.removals ?? []) {
      entry.objects.delete(key);
    }
    if (change.state !== undefined) {
      entry.state = change.state;
    }
    return Promise.resolve();
  }

  forget(collection: string): Promise<void> {
    this.#entries.delete(collection);
    return Promise.resolve();
  }
}
