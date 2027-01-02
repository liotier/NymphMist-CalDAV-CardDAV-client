// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The demonstration page of packages/calendar-views, built and served without
// the rest of NymphMist (R-ARCH-10), under the content security policy of the
// reference deployment (R-SEC-4).

import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { SECURITY_HEADERS } from '../../apps/web/security-headers.js';

const DEMO = fileURLToPath(new URL('../../packages/calendar-views/demo', import.meta.url));
const TYPES: Readonly<Record<string, string>> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };

export interface Demo {
  readonly origin: string;
  readonly close: () => Promise<void>;
}

export async function serveDemo(): Promise<Demo> {
  const directory = await mkdtemp(join(tmpdir(), 'nymphmist-demo-'));
  await build({ root: DEMO, logLevel: 'error', build: { outDir: directory, emptyOutDir: true, modulePreload: { polyfill: false } } });
  const server = createServer((request, response) => {
    const path = normalize(new URL(request.url ?? '/', 'http://localhost').pathname);
    const file = path === '/' ? 'index.html' : path;
    readFile(join(directory, file)).then(
      (body) => response.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body),
      () => response.writeHead(404, SECURITY_HEADERS).end(),
    );
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    origin: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      await rm(directory, { recursive: true, force: true });
    },
  };
}
