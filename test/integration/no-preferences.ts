// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Every file of integration tests starts without preferences on the servers.

import { beforeAll, inject } from 'vitest';
import { removePreferences } from '../servers/no-preferences.js';

beforeAll(async () => {
  await removePreferences(inject('stack').servers);
});
