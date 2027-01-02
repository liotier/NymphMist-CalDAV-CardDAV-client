// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// A cache in memory that notes what is asked of it, and refuses what the
// test says, as a browser does whose disk is full or whose user has just
// erased the data of the site.

import { DavError, memoryCacheProvider, type AccountCache, type CacheProvider } from '../../src/index.js';

export interface WatchedCache {
  readonly provider: CacheProvider;
  /** The methods that fail from now on. */
  readonly refused: Set<keyof AccountCache>;
  /** What was asked, each as the method and its first argument. */
  readonly calls: string[];
}

export function watchedCache(): WatchedCache {
  const inner = memoryCacheProvider();
  const refused = new Set<keyof AccountCache>();
  const calls: string[] = [];
  const watch = (cache: AccountCache): AccountCache =>
    new Proxy(cache, {
      get(target, name) {
        const value: unknown = Reflect.get(target, name);
        if (typeof value !== 'function') return value;
        return (...args: unknown[]): unknown => {
          calls.push(`${String(name)} ${String(args[0])}`);
          if (refused.has(name as keyof AccountCache)) return Promise.reject(new DavError('storage', 'QuotaExceededError'));
          return Reflect.apply(value, target, args);
        };
      },
    });
  return { provider: { open: async (base, username) => watch(await inner.open(base, username)), forgetAll: () => inner.forgetAll() }, refused, calls };
}
