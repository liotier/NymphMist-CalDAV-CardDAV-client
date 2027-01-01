// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/**
 * The local copy of the server's collections. Synchronisation writes it;
 * everything in it can be rebuilt from the server (R-ARCH-7). The interface
 * is asynchronous so that an IndexedDB store can implement it; collections
 * and members are keyed by `hrefKey` (R-PROTO-5).
 */
import { hrefKey } from '../dav/href.js';
/** A store in memory, for tests and for sessions that keep nothing on disk. */
export class MemoryStore {
    #entries = new Map();
    collections() {
        return Promise.resolve([...this.#entries.keys()]);
    }
    state(collection) {
        return Promise.resolve(this.#entries.get(collection)?.state);
    }
    etags(collection) {
        const objects = this.#entries.get(collection)?.objects ?? new Map();
        return Promise.resolve(new Map([...objects].map(([key, object]) => [key, object.etag])));
    }
    objects(collection) {
        return Promise.resolve(new Map(this.#entries.get(collection)?.objects ?? []));
    }
    object(collection, key) {
        return Promise.resolve(this.#entries.get(collection)?.objects.get(key));
    }
    apply(collection, change) {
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
    forget(collection) {
        this.#entries.delete(collection);
        return Promise.resolve();
    }
}
