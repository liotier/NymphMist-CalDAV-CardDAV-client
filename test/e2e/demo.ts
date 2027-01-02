// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The demonstration page of packages/calendar-views, built and served without
// the rest of NymphMist (R-ARCH-10), under the content security policy of the
// reference deployment (R-SEC-4).

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { SECURITY_HEADERS } from '../../apps/web/security-headers.js';
import { serveFolder, type StaticServer } from './static.js';

const DEMO = fileURLToPath(new URL('../../packages/calendar-views/demo', import.meta.url));

export type Demo = StaticServer;

export async function serveDemo(): Promise<Demo> {
  const directory = await mkdtemp(join(tmpdir(), 'nymphmist-demo-'));
  await build({ root: DEMO, logLevel: 'error', build: { outDir: directory, emptyOutDir: true, modulePreload: { polyfill: false } } });
  const server = await serveFolder(directory, SECURITY_HEADERS);
  return {
    origin: server.origin,
    close: async () => {
      await server.close();
      await rm(directory, { recursive: true, force: true });
    },
  };
}
