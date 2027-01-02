// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { defineConfig } from 'vitest/config';

// The integration and end-to-end projects share one server stack per run
// (test/servers/): Radicale, Baïkal where installed, and nginx with the
// reference configuration in front of them.
const SERVER_STACK = './test/servers/global-setup.ts';
const TEMPORAL = './test/temporal.ts';

/**
 * What the browser driver raises, outside any test, when a page is closed or
 * reloaded while Chrome holds one of its requests for interception: the
 * request is gone when chromium-bidi 157 lets it continue, and nothing in it
 * awaits the answer (NetworkRequest.onRequestPaused). Puppeteer tolerates
 * the same answer where it asks by itself (HTTPRequest, handleError).
 */
const CANCELLED_REQUEST = 'Protocol error (Fetch.continueRequest): Invalid InterceptionId.';

export default defineConfig({
  test: {
    onUnhandledError: (error) => (error.message === CANCELLED_REQUEST ? false : undefined),
    // What the unit tests execute, of every file of ours ("npm run
    // test:coverage"). Not by the provider "v8" (5.1.2): once two test files
    // load a class that has static fields and fields of its own, as every
    // element has, it takes the whole class for executed. It gave the elements
    // 90 %, where the truth was 15.
    coverage: {
      provider: 'istanbul',
      include: ['packages/*/src/**/*.ts', 'apps/web/src/**/*.ts'],
      reporter: ['html', 'json-summary'],
      // The core alone: the rest is tested in browsers, where nothing counts.
      thresholds: { 'packages/core/src/**/*.ts': { statements: 95, branches: 90, functions: 97, lines: 97 } },
    },
    projects: [
      {
        test: {
          name: 'unit',
          include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.ts', 'test/manual/*.test.ts'],
          environment: 'node',
          setupFiles: [TEMPORAL],
        },
      },
      {
        test: {
          name: 'integration',
          include: ['test/integration/**/*.integration.test.ts'],
          environment: 'node',
          setupFiles: [TEMPORAL, './test/integration/no-preferences.ts'],
          globalSetup: [SERVER_STACK],
          // Files share the seeded accounts and some write to them briefly:
          // run them one after another so that counts stay exact.
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
      {
        // On an Android phone or emulator that adb reaches (9.2).
        test: {
          name: 'android',
          include: ['test/android/**/*.android.test.ts'],
          environment: 'node',
          setupFiles: [TEMPORAL],
          globalSetup: [SERVER_STACK],
          testTimeout: 120_000,
          hookTimeout: 240_000,
        },
      },
      {
        // The website, once built (ADR 0021).
        test: {
          name: 'website',
          include: ['test/website/**/*.website.test.ts'],
          environment: 'node',
          testTimeout: 60_000,
          hookTimeout: 60_000,
        },
      },
      {
        // The pictures on it, taken on demand in front of the server stack.
        test: {
          name: 'pictures',
          include: ['test/website/**/*.pictures.test.ts'],
          environment: 'node',
          setupFiles: [TEMPORAL],
          globalSetup: [SERVER_STACK],
          fileParallelism: false,
          testTimeout: 120_000,
          hookTimeout: 120_000,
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
