// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { tabCredentialStore } from '../src/credential-store.js';

class MemoryStorage implements Storage {
  readonly #items = new Map<string, string>();
  failWrites = false;
  get length() {
    return this.#items.size;
  }
  clear() {
    this.#items.clear();
  }
  getItem(key: string) {
    return this.#items.get(key) ?? null;
  }
  key(index: number) {
    return [...this.#items.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.#items.delete(key);
  }
  setItem(key: string, value: string) {
    if (this.failWrites) {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    }
    this.#items.set(key, value);
  }
}

describe('tabCredentialStore (R-SEC-10, ADR 0014)', () => {
  it('keeps the credentials across a reload of the tab, and forgets them on clear', () => {
    const storage = new MemoryStorage();
    tabCredentialStore(() => storage).save({ username: 'alice', password: 'p' });
    const reloaded = tabCredentialStore(() => storage);
    expect(reloaded.load()).toEqual({ username: 'alice', password: 'p' });
    reloaded.clear();
    expect(reloaded.load()).toBeUndefined();
  });

  it('keeps with them the server that they belong to (R-SEC-12)', () => {
    const storage = new MemoryStorage();
    tabCredentialStore(() => storage).save({ username: 'alice', password: 'p', server: 'https://dav.example/alice/' });
    expect(tabCredentialStore(() => storage).load()).toEqual({ username: 'alice', password: 'p', server: 'https://dav.example/alice/' });
    storage.setItem('nymphmist.credentials', JSON.stringify({ username: 'alice', password: 'p', server: 7 }));
    expect(tabCredentialStore(() => storage).load()).toBeUndefined();
    expect(storage.length).toBe(0);
  });

  it('stores nothing else that the object carries', () => {
    const storage = new MemoryStorage();
    const credentials = { username: 'alice', password: 'p', extra: 'x' };
    tabCredentialStore(() => storage).save(credentials);
    expect(JSON.parse(storage.getItem(storage.key(0) ?? '') ?? '')).toEqual({ username: 'alice', password: 'p' });
  });

  it.each(['not json', '{"username": "alice"}', '[]', '{"username": 1, "password": "p"}'])('forgets an unreadable entry: %s', (raw) => {
    const storage = new MemoryStorage();
    storage.setItem('nymphmist.credentials', raw);
    expect(tabCredentialStore(() => storage).load()).toBeUndefined();
    expect(storage.length).toBe(0);
  });

  it('tolerates a storage that refuses to write', () => {
    const storage = new MemoryStorage();
    storage.failWrites = true;
    const store = tabCredentialStore(() => storage);
    expect(() => {
      store.save({ username: 'alice', password: 'p' });
    }).not.toThrow();
    expect(store.load()).toBeUndefined();
  });

  it('tolerates a browser that gives no storage at all: the property itself throws', () => {
    const store = tabCredentialStore(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    });
    expect(store.load()).toBeUndefined();
    expect(() => {
      store.save({ username: 'alice', password: 'p' });
      store.clear();
    }).not.toThrow();
  });
});
