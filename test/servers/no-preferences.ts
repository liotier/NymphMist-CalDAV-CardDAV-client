// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The server keeps the preferences of its accounts (R-PROTO-50), which the
// tests share: what one leaves must not decide what the next one sees.

import { expect } from 'vitest';
import { PREFERENCES_NAMESPACE, SETTING_NAMES } from '../../packages/core/src/index.js';
import { dav } from './dav.js';
import type { DavServer } from './stack.js';

const NAMES = SETTING_NAMES.map((name) => `<n:${name}/>`).join('');
const REMOVE = `<?xml version="1.0" encoding="utf-8"?><d:propertyupdate xmlns:d="DAV:" xmlns:n="${PREFERENCES_NAMESPACE}"><d:remove><d:prop>${NAMES}</d:prop></d:remove></d:propertyupdate>`;

/** Removes the preferences of every account of the servers, or of one user. */
export async function removePreferences(servers: readonly DavServer[], user?: string): Promise<void> {
  const answers = servers.flatMap(({ origin, accounts }) =>
    accounts.filter((account) => user === undefined || account.user === user).map(async (account) => dav(new URL(account.principal, origin).href, { method: 'PROPPATCH', credentials: account, body: REMOVE })),
  );
  for (const { status } of await Promise.all(answers)) expect(status).toBe(207);
}
