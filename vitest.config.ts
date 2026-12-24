// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { defineConfig } from 'vitest/config';

// The integration and end-to-end projects share one server stack per run
// (test/servers/): Radicale, Baïkal where installed, and nginx with the
// reference configuration in front of them.
const SERVER_STACK = './test/servers/global-setup.ts';
const TEMPORAL = './test/temporal.ts';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.ts'],
          environment: 'node',
          setupFiles: [TEMPORAL],
        },
      },
      {
        test: {
          name: 'integration',
          include: ['test/integration/**/*.integration.test.ts'],
          environment: 'node',
          setupFiles: [TEMPORAL],
          globalSetup: [SERVER_STACK],
          // Files share the seeded accounts and some write to them briefly:
          // run them one after another so that counts stay exact.
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
      {
        test: {
          name: 'e2e',
          include: ['test/e2e/**/*.e2e.test.ts'],
          environment: 'node',
          setupFiles: [TEMPORAL, './test/e2e/no-preferences.ts'],
          globalSetup: [SERVER_STACK],
          fileParallelism: false,
          testTimeout: 60_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
