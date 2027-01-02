// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Every end-to-end test starts without preferences on the server.

import { beforeEach, inject } from 'vitest';
import { removePreferences } from '../servers/no-preferences.js';

beforeEach(async () => {
  await removePreferences(inject('stack').servers.filter(({ name }) => name === 'radicale'));
});
