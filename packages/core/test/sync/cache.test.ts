// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import {
  DATABASE_PREFIX,
  databaseName,
  hrefKey,
  indexedDbCacheProvider,
  IndexedDbStore,
  MemoryCache,
  memoryCacheProvider,
} from '../../src/index.js';
import { card, describeAccountCache } from './store-contract.js';

const BASE = new URL('https://dav.example.org/dav/');
const BOOK = 'https://dav.example.org/dav/alice/book/';

describeAccountCache('MemoryCache', () => Promise.resolve(new MemoryCache('test')));
describeAccountCache('IndexedDbStore', () => IndexedDbStore.open(new IDBFactory(), databaseName(BASE, 'alice')));

describe('databaseName (2.5)', () => {
  it('names one database per DAV base and user, whatever characters they contain', () => {
    expect(databaseName(BASE, 'alice')).toBe(`${DATABASE_PREFIX}https%3A%2F%2Fdav.example.org%2Fdav%2F:alice`);
    expect(databaseName(BASE, 'a:b')).not.toBe(databaseName(new URL('https://dav.example.org/dav/a/'), 'b'));
    expect(databaseName(BASE, 'alice')).not.toBe(databaseName(BASE, 'Alice'));
  });
});

describe('IndexedDbStore', () => {
  it('finds the data again in a new connection, as after a reload (R-ARCH-7)', async () => {
    const factory = new IDBFactory();
    const name = databaseName(BASE, 'alice');
    const first = await IndexedDbStore.open(factory, name);
    await first.apply(hrefKey(BOOK), { upserts: [card(BOOK, 'ann')], state: { syncToken: 't', ctag: undefined } });
    await first.setPreference('shown-collections', [hrefKey(BOOK)]);
    first.close();

    const second = await IndexedDbStore.open(factory, name);
    expect(await second.collections()).toEqual([hrefKey(BOOK)]);
    expect((await second.objects(hrefKey(BOOK))).size).toBe(1);
    expect(await second.preference('shown-collections')).toEqual([hrefKey(BOOK)]);
    second.close();
  });

  it('writes nothing of a change that fails part-way', async () => {
    const store = await IndexedDbStore.open(new IDBFactory(), databaseName(BASE, 'alice'));
    const book = hrefKey(BOOK);
    // A function cannot be cloned into IndexedDB: the second upsert throws.
    const uncloneable = { ...card(BOOK, 'bob'), text: (() => 'text') as unknown as string };
    await expect(store.apply(book, { upserts: [card(BOOK, 'ann'), uncloneable], state: { syncToken: 't', ctag: undefined } })).rejects.toThrow();
    expect(await store.collections()).toEqual([]);
    expect(await store.objects(book)).toEqual(new Map());
    await expect(store.apply(book, { upserts: [{ url: 'not a URL', etag: '"1"', text: '' }] })).rejects.toThrow();
    expect(await store.collections()).toEqual([]);
    store.close();
  });

  it('forgets every database of the application, and only those, even while one is open (R-SIGN-11)', async () => {
    const factory = new IDBFactory();
    const open = await IndexedDbStore.open(factory, databaseName(BASE, 'alice'));
    await open.apply(hrefKey(BOOK), { upserts: [card(BOOK, 'ann')] });
    (await IndexedDbStore.open(factory, databaseName(BASE, 'bob'))).close();
    const foreign = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open('someone-else', 1);
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(request.error ?? new Error('open failed'));
      };
    });
    foreign.close();

    expect(await IndexedDbStore.forgetAll(factory)).toBe(2);
    expect((await factory.databases()).map((info) => info.name)).toEqual(['someone-else']);

    const reopened = await IndexedDbStore.open(factory, databaseName(BASE, 'alice'));
    expect(await reopened.collections()).toEqual([]);
    reopened.close();
  });
});

describe('a browser told to keep nothing for the site', () => {
  const denied = new DOMException('The operation is insecure.', 'SecurityError');

  it('says so of its storage, whether it refuses at once, as Firefox, or later, as Chromium (7.4)', async () => {
    const atOnce = {
      open: () => {
        throw denied;
      },
      databases: () => {
        throw denied;
      },
    } as unknown as IDBFactory;
    const later = {
      open: () => {
        const request = { error: denied, onerror: undefined as (() => void) | undefined };
        queueMicrotask(() => request.onerror?.());
        return request;
      },
      databases: () => Promise.reject(denied),
    } as unknown as IDBFactory;
    for (const factory of [atOnce, later]) {
      await expect(IndexedDbStore.open(factory, 'nymphmist:x')).rejects.toMatchObject({ kind: 'storage', cause: denied });
      await expect(IndexedDbStore.forgetAll(factory)).rejects.toMatchObject({ kind: 'storage', cause: denied });
    }
  });
});

describe('cache providers (2.5)', () => {
  it('open one cache per account and forget them all', async () => {
    for (const provider of [memoryCacheProvider(), indexedDbCacheProvider(new IDBFactory())]) {
      const alice = await provider.open(BASE, 'alice');
      expect(alice.name).toBe(databaseName(BASE, 'alice'));
      await alice.apply(hrefKey(BOOK), { upserts: [card(BOOK, 'ann')] });
      const bob = await provider.open(BASE, 'bob');
      expect(await bob.collections()).toEqual([]);
      alice.close();
      bob.close();

      await provider.forgetAll();
      const again = await provider.open(BASE, 'alice');
      expect(await again.collections()).toEqual([]);
      again.close();
    }
  });
});
