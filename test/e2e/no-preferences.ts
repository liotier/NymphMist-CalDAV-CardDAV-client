// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The server keeps the preferences of its accounts (R-PROTO-50), which the
// tests share: every end-to-end test starts without any.

import { expect, inject, beforeEach } from 'vitest';
import { PREFERENCES_NAMESPACE, SETTING_NAMES } from '../../packages/core/src/index.js';
import { dav } from '../servers/dav.js';

const NAMES = SETTING_NAMES.map((name) => `<n:${name}/>`).join('');
const REMOVE = `<?xml version="1.0" encoding="utf-8"?><d:propertyupdate xmlns:d="DAV:" xmlns:n="${PREFERENCES_NAMESPACE}"><d:remove><d:prop>${NAMES}</d:prop></d:remove></d:propertyupdate>`;

beforeEach(async () => {
  const server = inject('stack').servers.find(({ name }) => name === 'radicale');
  const answers = (server?.accounts ?? []).map(async (account) => dav(new URL(account.principal, server?.origin).href, { method: 'PROPPATCH', credentials: account, body: REMOVE }));
  for (const { status } of await Promise.all(answers)) expect(status).toBe(207);
});
