// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { CredentialStore, KeptCredentials } from '@nymphmist/core';

const KEY = 'nymphmist.credentials';

/**
 * Credentials kept in `sessionStorage` for the lifetime of the tab, so that a
 * reload does not sign the user out (R-SEC-10, ADR 0014). A storage that
 * refuses to write (full, or blocked by the user) leaves the credentials in
 * memory only.
 *
 * @param storage asked for at each use: where the user blocks the data of the
 *   site, the property `sessionStorage` itself throws
 *   (https://html.spec.whatwg.org/multipage/webstorage.html#dom-sessionstorage)
 */
export function tabCredentialStore(storage: () => Storage): CredentialStore {
  return {
    load() {
      try {
        const value: unknown = JSON.parse(storage().getItem(KEY) ?? 'null');
        if (isCredentials(value)) {
          return kept(value);
        }
      } catch {
        // Unreadable: forgotten below.
      }
      this.clear();
      return undefined;
    },
    save(credentials) {
      try {
        storage().setItem(KEY, JSON.stringify(kept(credentials)));
      } catch {
        // Memory only for this tab.
      }
    },
    clear() {
      try {
        storage().removeItem(KEY);
      } catch {
        // Nothing stored.
      }
    },
  };
}

/** What is kept, and nothing else that an object may carry. */
function kept({ username, password, server }: KeptCredentials): KeptCredentials {
  return server === undefined ? { username, password } : { username, password, server };
}

function isCredentials(value: unknown): value is KeptCredentials {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record['username'] === 'string' && typeof record['password'] === 'string' && ['string', 'undefined'].includes(typeof record['server']);
}
