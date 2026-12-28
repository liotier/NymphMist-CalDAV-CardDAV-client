// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The feed fetcher behind the reference configurations (8.4, R-SEC-31): who
// may ask is decided by the DAV server, and the fetcher learns nothing of
// who asks.

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeAll, describe, expect, inject, it } from 'vitest';

const { servers, caddy, feeds } = inject('stack');
const radicale = servers.find(({ name }) => name === 'radicale');
const fronts = [
  ['nginx', radicale] as const,
  ['nginx, behind a proxy that compresses', radicale === undefined ? undefined : { ...radicale, origin: radicale.compressed }] as const,
  ['Caddy', caddy] as const,
];
const CALENDAR = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n';

beforeAll(async () => {
  await writeFile(join(feeds.directory, 'proxy.ics'), CALENDAR);
});

describe.each(fronts)('the feed fetcher behind %s', (_, server) => {
  const account = server?.accounts.find(({ user }) => user === 'bob');
  const authorization = `Basic ${Buffer.from(`${account?.user ?? ''}:${account?.password ?? ''}`).toString('base64')}`;
  const ask = (headers: Record<string, string>): Promise<Response> => fetch(`${server?.origin ?? ''}/feeds/`, { headers });

  it.runIf(server !== undefined)('gives a calendar to a user of the DAV server, then says that it has not changed', async () => {
    const response = await ask({ 'Feed-URL': `${feeds.origin}/proxy.ics`, Authorization: authorization });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(CALENDAR);
    expect(response.headers.get('content-type')).toContain('text/calendar');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-security-policy')).toContain("default-src 'none'");
    const etag = response.headers.get('etag') ?? '';
    expect(etag).not.toBe('');
    const again = await ask({ 'Feed-URL': `${feeds.origin}/proxy.ics`, Authorization: authorization, 'If-None-Match': etag });
    expect(again.status).toBe(304);
  });

  it.runIf(server !== undefined)('refuses everybody else, and opens no dialog in a browser', async () => {
    for (const headers of [{}, { Authorization: `Basic ${Buffer.from('bob:wrong').toString('base64')}` }]) {
      const response = await ask({ 'Feed-URL': `${feeds.origin}/proxy.ics`, ...headers });
      expect(response.status).toBe(401);
      expect(response.headers.get('www-authenticate')).toBeNull();
      expect(await response.text()).not.toContain('VCALENDAR');
    }
  });

  it.runIf(server !== undefined)('passes on why it refuses, and reaches nothing private', async () => {
    // Radicale itself, by the address that the web server uses.
    for (const [address, status, error] of [
      [server?.upstream ?? '', 403, 'scheme'],
      ['https://127.0.0.1/', 403, 'private'],
      ['https://localhost/', 403, 'private'],
      [`${feeds.origin}/none.ics`, 502, 'status'],
    ] as const) {
      const response = await ask({ 'Feed-URL': address, Authorization: authorization });
      expect(response.status).toBe(status);
      expect(await response.json()).toMatchObject({ error });
    }
    expect((await fetch(`${server?.origin ?? ''}/feeds/user`, { headers: { Authorization: authorization } })).status).toBe(404);
    expect((await fetch(`${server?.origin ?? ''}/feeds/`, { method: 'POST', body: 'x', headers: { Authorization: authorization } })).ok).toBe(false);
  });
});
