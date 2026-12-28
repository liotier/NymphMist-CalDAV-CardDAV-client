// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The feed fetcher behind the reference configurations (8.4, R-SEC-31): who
// may ask is decided by the DAV server, and the fetcher learns nothing of
// who asks. Then the subscriptions that it serves (4.8).

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, inject, it, vi } from 'vitest';
import { Session } from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';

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
  await writeFile(join(feeds.directory, 'latin-2.ics'), CALENDAR);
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
    // What its host says of the encoding goes all the way (R-DATA-63).
    const other = await ask({ 'Feed-URL': `${feeds.origin}/latin-2.ics`, Authorization: authorization });
    expect(other.headers.get('content-type')).toBe('text/calendar; charset=iso-8859-2');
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

// What the server keeps of a subscription (R-DATA-60), read back by a request
// of our own, as another client would.
describe.runIf(radicale !== undefined)('subscriptions with Radicale (4.8)', () => {
  const server = radicale ?? servers[0];
  if (server === undefined) return;
  const { user = '', password = '' } = server.accounts.find((account) => account.user === 'bob') ?? {};
  const address = `${feeds.origin}/subscribed.ics`;
  const publish = (titles: readonly string[]): Promise<void> =>
    writeFile(
      join(feeds.directory, 'subscribed.ics'),
      ['BEGIN:VCALENDAR', 'VERSION:2.0', 'X-WR-CALNAME:Holidays', ...titles.flatMap((title) => ['BEGIN:VEVENT', `UID:${title}`, 'DTSTART;VALUE=DATE:20270106', `SUMMARY:${title}`, 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n'),
    );
  const sessions: Session[] = [];

  const browser = async (): Promise<Session> => {
    const session = new Session({ base: new URL(server.contextPath, server.origin), fetch, xml: nodeXmlParser, feedFetcher: new URL('/feeds/', server.origin) });
    sessions.push(session);
    await session.signIn({ username: user, password });
    await session.refresh();
    return session;
  };

  const signedIn = (session: Session) => {
    if (session.state.status !== 'signed-in') throw new Error(`The session is ${session.state.status}`);
    return session.state;
  };
  const subscribed = (session: Session) => signedIn(session).collections.filter(({ source }) => source !== undefined);
  const titles = (session: Session): string[] =>
    (session.events?.occurrences({ from: Temporal.PlainDate.from('2027-01-06'), to: Temporal.PlainDate.from('2027-01-07'), timeZone: 'UTC' }) ?? []).map(({ summary }) => summary).toSorted();
  const stored = async (url: string): Promise<string> =>
    (await dav(url, { method: 'PROPFIND', credentials: { user, password }, headers: { Depth: '0' }, body: '<d:propfind xmlns:d="DAV:" xmlns:cs="http://calendarserver.org/ns/"><d:prop><d:resourcetype/><d:displayname/><cs:source/></d:prop></d:propfind>' })).text();

  afterAll(() => {
    for (const session of sessions) session.signOut();
  });

  it('are collections of the server, which another browser finds and reads', async () => {
    await publish(['Epiphany']);
    const session = await browser();
    const { key } = await session.addSubscription(address, '', '#1badf8');
    expect(titles(session)).toEqual(['Epiphany']);
    const own = await stored(`${key}/`);
    expect(own).toMatch(/subscribed/u);
    expect(own).toContain('Holidays');
    expect(own).toContain(address);

    const other = await browser();
    expect(subscribed(other)).toMatchObject([{ displayName: 'Holidays', readOnly: true }]);
    expect(subscribed(other)[0]?.color?.toLowerCase()).toMatch(/^#1badf8/u);
    await vi.waitFor(() => {
      expect(titles(other)).toEqual(['Epiphany']);
    });

    // A second later: nginx dates a file to the second.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await publish(['Epiphany', 'Twelfth Night']);
    await other.refresh({ asked: true });
    await vi.waitFor(() => {
      expect(titles(other)).toEqual(['Epiphany', 'Twelfth Night']);
    });

    await other.updateCollection(key, { displayName: 'Days off' });
    expect(await stored(`${key}/`)).toContain('Days off');
    expect(await stored(`${key}/`)).toContain(address);
    await other.removeSubscription(key);
    expect((await dav(`${key}/`, { method: 'PROPFIND', credentials: { user, password }, headers: { Depth: '0' } })).status).toBe(404);
    await session.refresh();
    expect(subscribed(session)).toEqual([]);
    expect(titles(session)).toEqual([]);
  });

  it('are refused, with the reason, when the address gives no calendar', async () => {
    const session = await browser();
    await expect(session.addSubscription(`${feeds.origin}/none.ics`, '', undefined)).rejects.toMatchObject({ kind: 'status', status: 404 });
    await expect(session.addSubscription('https://127.0.0.1/a.ics', '', undefined)).rejects.toMatchObject({ kind: 'private' });
    expect(subscribed(session)).toEqual([]);
  });
});
