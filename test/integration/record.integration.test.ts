// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Records the exchanges of a discovery and an ETag-listing synchronisation
// with Radicale, for the unit tests of the ctag fallback (M1 acceptance).
// Runs only when asked:
//   NM_RECORD=1 npx vitest run --project integration test/integration/record.integration.test.ts
// The responses are written verbatim; tests edit them in code.

import { mkdir, rm, writeFile } from 'node:fs/promises';
import { describe, expect, inject, it } from 'vitest';
import { DavTransport, discover, MemoryStore, refresh } from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';

const server = inject('stack').servers.find((s) => s.name === 'radicale');
const TARGET = new URL('../fixtures/recorded/radicale/', import.meta.url);

interface Exchange {
  readonly file: string;
  readonly method: string;
  readonly path: string;
  readonly depth: string | null;
  readonly body: string | null;
  readonly status: number;
  readonly contentType: string | null;
}

describe.runIf(process.env['NM_RECORD'] === '1' && server !== undefined)('recording Radicale', () => {
  it('records discovery and an ETag-listing synchronisation of alice', async () => {
    if (server === undefined) return;
    const alice = server.accounts.find((a) => a.user === 'alice');
    if (alice === undefined) throw new Error('No account alice.');
    await rm(TARGET, { recursive: true, force: true });
    await mkdir(TARGET, { recursive: true });

    const exchanges: Exchange[] = [];
    const recording: typeof fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const response = await fetch(input, init);
      const text = await response.text();
      const method = init?.method ?? 'GET';
      const body = typeof init?.body === 'string' ? init.body : null;
      const file = `${String(exchanges.length + 1).padStart(2, '0')}-${method.toLowerCase()}.xml`;
      await writeFile(new URL(file, TARGET), text);
      exchanges.push({
        file,
        method,
        path: url.pathname,
        depth: new Headers(init?.headers).get('Depth'),
        body,
        status: response.status,
        contentType: response.headers.get('Content-Type'),
      });
      return new Response(text, { status: response.status, headers: response.headers });
    };
    const transport = new DavTransport({
      base: new URL(server.contextPath, server.origin),
      credentials: { username: alice.user, password: alice.password },
      fetch: recording,
      xml: nodeXmlParser,
    });
    const { principal } = await discover(transport);
    const result = await refresh(transport, new MemoryStore(), [...principal.calendarHomes, ...principal.addressbookHomes], {
      useSyncCollection: false,
    });
    expect(result.results.every((r) => r.method === 'etag-listing')).toBe(true);
    await writeFile(new URL('exchanges.json', TARGET), `${JSON.stringify(exchanges, null, 2)}\n`);
  });
});
