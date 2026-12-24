// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { defineConfig } from 'vite';
import { SECURITY_HEADERS } from './security-headers.js';

export default defineConfig({
  build: {
    // Only engines that ship ES modules natively are supported (ADR 0006):
    // the module-preload polyfill would be dead code.
    modulePreload: { polyfill: false },
    // Never inline assets as data: URLs into scripts or styles; keep every
    // asset a file served from 'self'.
    assetsInlineLimit: 0,
  },
  // The worker of the imports is a module, like the application.
  worker: { format: 'es' },
  // The built application is what the end-to-end tests exercise (9.3); the
  // development server injects scripts that the policy forbids, so it gets
  // no policy.
  preview: {
    headers: SECURITY_HEADERS,
  },
});
