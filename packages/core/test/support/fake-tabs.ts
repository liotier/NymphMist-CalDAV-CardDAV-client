// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Tabs of one browser, in one process: exclusive locks by name, as the Web
 * Locks API grants them (in order of request), and messages delivered
 * asynchronously to every other tab, as a `BroadcastChannel` does.
 */

import type { TabCoordinator, TabMessage } from '../../src/index.js';

export interface FakeTabs {
  tab(): TabCoordinator;
  /** Every message announced, in order. */
  readonly announced: TabMessage[];
}

export function fakeTabs(): FakeTabs {
  const queues = new Map<string, Promise<void>>();
  const listeners = new Map<TabCoordinator, Set<(message: TabMessage) => void>>();
  const announced: TabMessage[] = [];

  return {
    announced,
    tab() {
      const own = new Set<(message: TabMessage) => void>();
      const coordinator: TabCoordinator = {
        async exclusive(name, task) {
          const previous = queues.get(name) ?? Promise.resolve();
          const held = Promise.withResolvers<undefined>();
          queues.set(name, previous.then(() => held.promise));
          await previous;
          try {
            return await task();
          } finally {
            held.resolve(undefined);
          }
        },
        announce(message) {
          announced.push(message);
          for (const [tab, others] of listeners) {
            if (tab !== coordinator) {
              for (const listener of others) {
                setTimeout(() => {
                  listener(structuredClone(message));
                }, 0);
              }
            }
          }
        },
        listen(listener) {
          own.add(listener);
          return () => {
            own.delete(listener);
          };
        },
      };
      listeners.set(coordinator, own);
      return coordinator;
    },
  };
}
