// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Credentials, CredentialStore } from '@nymphmist/core';

const KEY = 'nymphmist.credentials';

/**
 * Credentials kept in `sessionStorage` for the lifetime of the tab, so that a
 * reload does not sign the user out (R-SEC-10, ADR 0014). A storage that
 * refuses to write (disabled, full) leaves the credentials in memory only.
 */
export function tabCredentialStore(storage: Storage): CredentialStore {
  return {
    load() {
      try {
        const value: unknown = JSON.parse(storage.getItem(KEY) ?? 'null');
        if (isCredentials(value)) {
          return { username: value.username, password: value.password };
        }
      } catch {
        // Unreadable: forgotten below.
      }
      this.clear();
      return undefined;
    },
    save(credentials) {
      try {
        storage.setItem(KEY, JSON.stringify({ username: credentials.username, password: credentials.password }));
      } catch {
        // Memory only for this tab.
      }
    },
    clear() {
      try {
        storage.removeItem(KEY);
      } catch {
        // Nothing stored.
      }
    },
  };
}

function isCredentials(value: unknown): value is Credentials {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record['username'] === 'string' && typeof record['password'] === 'string';
}
