// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Coordination between the tabs of one deployment (R-ARCH-8): a refresh of
 * an account holds a lock that the same account's refresh in another tab
 * waits for, and a tab that changes the cache announces it, so that the
 * other tabs read it again.
 *
 * The browser objects are injected (R-ARCH-1): `navigator.locks` and a
 * `BroadcastChannel` in the application, a fake in tests.
 */

/** What one tab tells the others. */
export type TabMessage =
  /**
   * The cache named `cache` changed: the objects of `collections` (their
   * keys), and the local `preferences` of these keys. A message that names
   * neither, as those of an earlier version, says that anything may have.
   */
  | { readonly type: 'changed'; readonly cache: string; readonly collections?: readonly string[]; readonly preferences?: readonly string[] }
  /** Every cache was erased (R-SIGN-11): tabs still signed in sign out. */
  | { readonly type: 'forgotten' };

export interface TabCoordinator {
  /** Runs `task` while no other tab runs a task under the same name. */
  exclusive<T>(name: string, task: () => Promise<T>): Promise<T>;
  /** Tells the other tabs; never this one. */
  announce(message: TabMessage): void;
  /** Hears the other tabs; returns the function that stops listening. */
  listen(listener: (message: TabMessage) => void): () => void;
}

const LOCK_PREFIX = 'nymphmist:';

/**
 * Coordination through the Web Locks API and a `BroadcastChannel`. A browser
 * told to keep nothing for the site refuses its locks as well
 * (https://w3c.github.io/web-locks/#obtain-a-lock-manager): its tabs share no
 * cache then, and have nothing to take turns for.
 */
export function webTabs(locks: LockManager, channel: BroadcastChannel): TabCoordinator {
  return {
    exclusive: async (name, task) => {
      const turn = { came: false };
      try {
        return await locks.request(`${LOCK_PREFIX}${name}`, () => {
          turn.came = true;
          return task();
        });
      } catch (error) {
        if (turn.came || !(error instanceof DOMException && error.name === 'SecurityError')) throw error;
      }
      return task();
    },
    announce: (message) => {
      channel.postMessage(message);
    },
    listen: (listener) => {
      const heard = (event: MessageEvent) => {
        const message = readTabMessage(event.data);
        if (message !== undefined) {
          listener(message);
        }
      };
      channel.addEventListener('message', heard);
      return () => {
        channel.removeEventListener('message', heard);
      };
    },
  };
}

/** No other tab: tasks run at once, and nobody hears anything. */
export function singleTab(): TabCoordinator {
  return {
    exclusive: (_name, task) => task(),
    announce: () => undefined,
    listen: () => () => undefined,
  };
}

/** A message from another tab, or `undefined` if it is not one of ours. */
export function readTabMessage(data: unknown): TabMessage | undefined {
  if (typeof data !== 'object' || data === null) {
    return undefined;
  }
  const { type, cache, collections, preferences } = data as Record<'type' | 'cache' | 'collections' | 'preferences', unknown>;
  if (type === 'changed' && typeof cache === 'string') {
    return { type, cache, ...(areKeys(collections) ? { collections } : {}), ...(areKeys(preferences) ? { preferences } : {}) };
  }
  if (type === 'forgotten') {
    return { type };
  }
  return undefined;
}

function areKeys(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((key) => typeof key === 'string');
}
