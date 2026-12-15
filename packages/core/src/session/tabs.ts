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
  /** The cache named `cache` changed: data or local preferences. */
  | { readonly type: 'changed'; readonly cache: string }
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

/** Coordination through the Web Locks API and a `BroadcastChannel`. */
export function webTabs(locks: LockManager, channel: BroadcastChannel): TabCoordinator {
  return {
    exclusive: (name, task) => locks.request(`${LOCK_PREFIX}${name}`, () => task()),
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
  const { type, cache } = data as { type?: unknown; cache?: unknown };
  if (type === 'changed' && typeof cache === 'string') {
    return { type, cache };
  }
  if (type === 'forgotten') {
    return { type };
  }
  return undefined;
}
