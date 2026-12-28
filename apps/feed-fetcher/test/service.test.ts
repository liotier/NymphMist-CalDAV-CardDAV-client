// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { once } from 'node:events';
import { createServer, type IncomingHttpHeaders, type RequestListener, type Server } from 'node:http';
import { pipeline, Readable } from 'node:stream';
import { setTimeout as sleep } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, type FeedOptions, readOptions } from '../src/options.js';
import { createFeedService, type Log } from '../src/service.js';

const CALENDAR = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n';

const servers: Server[] = [];
afterEach(() => {
  for (const server of servers.splice(0)) {
    server.close();
    server.closeAllConnections();
  }
});

async function listening(server: Server): Promise<string> {
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('No port');
  return `http://127.0.0.1:${String(address.port)}`;
}

const host = (listener: RequestListener): Promise<string> => listening(createServer(listener));

/** The service, which trusts `origin` alone, and what it logs. */
async function fetcher(origin: string | undefined, options: Partial<FeedOptions> = {}) {
  const events: Parameters<Log>[0][] = [];
  const service = createFeedService({ ...DEFAULT_OPTIONS, trusted: new Set(origin === undefined ? [] : [origin]), ...options }, (event) => events.push(event));
  const base = await listening(service);
  return {
    events,
    base,
    get: (address: string | undefined, headers: Record<string, string> = {}) =>
      fetch(`${base}/`, { headers: { ...(address === undefined ? {} : { 'Feed-URL': address }), ...headers } }),
  };
}

const calendar: RequestListener = (_, response) => {
  response.writeHead(200, { 'Content-Type': 'text/plain' }).end(CALENDAR);
};

describe('the feed fetcher (8.4, R-SEC-31)', () => {
  it('gives a calendar as a calendar, whatever its host calls it, and says nothing of the user', async () => {
    let asked: IncomingHttpHeaders = {};
    const origin = await host((request, response) => {
      asked = request.headers;
      response.writeHead(200, { 'Content-Type': 'text/html', ETag: '"1"', 'Last-Modified': 'Mon, 28 Dec 2026 00:00:00 GMT', 'Set-Cookie': 'a=b' }).end(CALENDAR);
    });
    const { get, events } = await fetcher(origin);
    const response = await get(`${origin}/secret/holidays.ics`, { Authorization: 'Basic c2VjcmV0', Cookie: 'c=d', 'X-Forwarded-For': '192.0.2.1' });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(CALENDAR);
    expect(Object.fromEntries(response.headers)).toMatchObject({
      'content-type': 'text/calendar',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      etag: '"1"',
      'last-modified': 'Mon, 28 Dec 2026 00:00:00 GMT',
    });
    expect(response.headers.has('set-cookie')).toBe(false);
    expect(Object.keys(asked).sort()).toEqual(['accept', 'accept-encoding', 'connection', 'host', 'user-agent']);
    // The log names the host, never the address, which may be a secret.
    expect(events).toMatchObject([{ host: new URL(origin).host, outcome: 'ok', bytes: CALENDAR.length }]);
    expect(JSON.stringify(events)).not.toContain('secret');
  });

  it.each([
    ['text/calendar; charset=ISO-8859-2; method=PUBLISH', 'text/calendar; charset=ISO-8859-2'],
    ['text/plain;Charset="windows-1250"', 'text/calendar; charset=windows-1250'],
    ['text/calendar; charset="a, b"', 'text/calendar'],
    [`text/calendar; charset=${'x'.repeat(41)}`, 'text/calendar'],
    ['text/calendar; component=VEVENT', 'text/calendar'],
  ])('says what the host says of the encoding: %s', async (type, expected) => {
    const origin = await host((_, response) => {
      response.writeHead(200, { 'Content-Type': type }).end(CALENDAR);
    });
    const { get } = await fetcher(origin);
    expect((await get(origin)).headers.get('content-type')).toBe(expected);
  });

  it('passes on what the browser has, and says that nothing changed', async () => {
    const origin = await host((request, response) => {
      const same = request.headers['if-none-match'] === '"1"' && request.headers['if-modified-since'] === 'Mon, 28 Dec 2026 00:00:00 GMT';
      response.writeHead(same ? 304 : 200, { ETag: '"1"' }).end(same ? undefined : CALENDAR);
    });
    const { get } = await fetcher(origin);
    const response = await get(origin, { 'If-None-Match': '"1"', 'If-Modified-Since': 'Mon, 28 Dec 2026 00:00:00 GMT' });
    expect(response.status).toBe(304);
    expect(response.headers.get('etag')).toBe('"1"');
    expect((await get(origin)).status).toBe(200);
  });

  it.each<[string, string | undefined, number, string]>([
    ['no address', undefined, 400, 'address'],
    ['what is no address', 'holidays', 400, 'address'],
    ['another scheme', 'file:///etc/passwd', 400, 'address'],
    ['credentials', 'https://user:password@feeds.example/a.ics', 400, 'address'],
    ['an endless address', `https://feeds.example/${'a'.repeat(5000)}`, 400, 'address'],
    ['plain HTTP', 'http://feeds.example/a.ics', 403, 'scheme'],
    ['another port', 'https://feeds.example:8443/a.ics', 403, 'port'],
    ['loopback', 'https://127.0.0.1/', 403, 'private'],
    ['loopback written otherwise', 'https://0x7f.1/', 403, 'private'],
    ['loopback as a number', 'https://2130706433/', 403, 'private'],
    ['IPv6 loopback', 'https://[::1]/', 403, 'private'],
    ['IPv4 inside IPv6', 'https://[::ffff:10.0.0.1]/', 403, 'private'],
    ['the metadata of clouds', 'https://169.254.169.254/latest/meta-data/', 403, 'private'],
    ['a name that stands for loopback', 'https://localhost/', 403, 'private'],
  ])('refuses %s', async (_, address, status, error) => {
    const { get } = await fetcher(undefined);
    const response = await get(address);
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
  });

  it('checks the target of each redirect', async () => {
    const origin = await host((request, response) => {
      const target = { '/inside': 'https://127.0.0.1/', '/named': 'https://localhost/', '/file': 'file:///etc/passwd', '/there': '/calendar' }[request.url ?? ''];
      if (target === undefined) response.end(CALENDAR);
      else response.writeHead(302, { Location: target }).end();
    });
    const { get } = await fetcher(origin);
    expect(await (await get(`${origin}/there`)).text()).toBe(CALENDAR);
    expect(await (await get(`${origin}/inside`)).json()).toEqual({ error: 'private' });
    expect(await (await get(`${origin}/named`)).json()).toEqual({ error: 'private' });
    expect(await (await get(`${origin}/file`)).json()).toEqual({ error: 'redirects' });
  });

  it('stops after five redirects', async () => {
    let asked = 0;
    const origin = await host((_, response) => {
      asked += 1;
      response.writeHead(301, { Location: `/${String(asked)}` }).end();
    });
    const { get } = await fetcher(origin);
    const response = await get(origin);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'redirects' });
    expect(asked).toBe(6);
  });

  it.each([
    ['a page', '<!DOCTYPE html><title>BEGIN:VCALENDAR</title>'],
    ['nothing', ''],
    ['a secret of the network', '{"AccessKeyId":"x"}'],
    ['another object', 'BEGIN:VCARD\r\nEND:VCARD\r\n'],
  ])('gives back no content but a calendar: %s', async (_, content) => {
    const origin = await host((_request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/calendar' }).end(content);
    });
    const { get } = await fetcher(origin);
    const response = await get(origin);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'not-a-calendar' });
  });

  it('accepts a byte order mark and blank lines before the calendar', async () => {
    const origin = await host((_, response) => {
      response.end(`\u{FEFF}\r\n\r\nbegin:vcalendar\r\nEND:VCALENDAR\r\n`);
    });
    const { get } = await fetcher(origin);
    expect((await get(origin)).status).toBe(200);
  });

  it('decompresses, within the limit of size', async () => {
    const long = `${CALENDAR}${' '.repeat(1_000_000)}`;
    const origin = await host((request, response) => {
      if (request.url === '/plain') response.end(long);
      else response.writeHead(200, { 'Content-Encoding': 'gzip' }).end(gzipSync(request.url === '/bomb' ? long : CALENDAR));
    });
    const { get } = await fetcher(origin, { maxBytes: 100_000 });
    expect(await (await get(`${origin}/small`)).text()).toBe(CALENDAR);
    expect(gzipSync(long).length).toBeLessThan(2000);
    expect(await (await get(`${origin}/bomb`)).json()).toEqual({ error: 'too-large' });
    expect(await (await get(`${origin}/plain`)).json()).toEqual({ error: 'too-large' });
  });

  it('says which status the host answered, and that it does not answer', async () => {
    const origin = await host((request, response) => {
      if (request.url === '/gone') response.writeHead(410).end();
      else request.socket.destroy();
    });
    const { get } = await fetcher(origin);
    const gone = await get(`${origin}/gone`);
    expect(gone.status).toBe(502);
    expect(await gone.json()).toEqual({ error: 'status', status: 410 });
    expect(await (await get(origin)).json()).toEqual({ error: 'unreachable' });
  });

  it('gives up in the time allowed, even when the host goes on sending', async () => {
    async function* endless(): AsyncGenerator<string> {
      yield CALENDAR;
      for (;;) {
        await sleep(20);
        yield ' ';
      }
    }
    const origin = await host((_, response) => pipeline(Readable.from(endless()), response, () => undefined));
    const { get } = await fetcher(origin, { timeoutMs: 200 });
    const response = await get(origin);
    expect(response.status).toBe(504);
    expect(await response.json()).toEqual({ error: 'timeout' });
  });

  it('asks one host no more than its share in a minute, and fetches few at once', async () => {
    const origin = await host(calendar);
    const { get } = await fetcher(origin, { perMinute: 2 });
    // Across the turn of a minute, a host has its share again: at most twice two.
    const statuses = await Promise.all(Array.from({ length: 6 }, async () => (await get(origin)).status));
    expect(statuses).toContain(200);
    expect(statuses).toContain(503);

    const slow = await host((_, response) => setTimeout(() => response.end(CALENDAR), 200));
    const few = await fetcher(slow, { concurrency: 1 });
    const [first, second] = await Promise.all([few.get(slow), few.get(slow)]);
    expect([first.status, second.status].sort()).toEqual([200, 503]);
    expect([first, second].find(({ status }) => status === 503)?.headers.get('retry-after')).toBe('60');
  });

  it('stops asking when the browser goes away', async () => {
    let left: () => void = () => undefined;
    const gone = new Promise<void>((resolve) => (left = resolve));
    const origin = await host((_, response) => {
      response.once('close', left);
    });
    const { base } = await fetcher(origin);
    const controller = new AbortController();
    const asked = fetch(`${base}/`, { headers: { 'Feed-URL': origin }, signal: controller.signal }).catch(() => undefined);
    setTimeout(() => {
      controller.abort();
    }, 100);
    await asked;
    await gone;
  });

  it('answers GET alone, at one address', async () => {
    const { base } = await fetcher(undefined);
    const posted = await fetch(`${base}/`, { method: 'POST', body: 'x' });
    expect([posted.status, posted.headers.get('allow')]).toEqual([405, 'GET']);
    expect((await fetch(`${base}/other`)).status).toBe(404);
    expect((await fetch(`${base}/health`)).status).toBe(204);
  });
});

describe('what the administrator decides (8.4)', () => {
  it('has safe defaults', () => {
    expect(readOptions({})).toMatchObject({ host: '127.0.0.1', port: 8090, http: false, trusted: new Set(), maxBytes: 10_000_000, perMinute: 60 });
  });

  it('reads the environment', () => {
    expect(
      readOptions({ FEEDS_HOST: '0.0.0.0', FEEDS_PORT: '9000', FEEDS_ALLOW_HTTP: 'true', FEEDS_TRUSTED_ORIGINS: 'http://cloud.lan, https://b.example:8443', FEEDS_MAX_MEGABYTES: '2', FEEDS_PER_MINUTE: '5' }),
    ).toMatchObject({ host: '0.0.0.0', port: 9000, http: true, trusted: new Set(['http://cloud.lan', 'https://b.example:8443']), maxBytes: 2_000_000, perMinute: 5 });
  });

  it.each([{ FEEDS_PORT: 'http' }, { FEEDS_ALLOW_HTTP: 'yes' }, { FEEDS_TRUSTED_ORIGINS: 'cloud.lan' }, { FEEDS_TRUSTED_ORIGINS: 'https://a.example/path' }, { FEEDS_MAX_MEGABYTES: '0' }])(
    'does not start on what it does not understand: %j',
    (environment) => {
      expect(() => readOptions(environment)).toThrow(Object.keys(environment)[0] ?? '');
    },
  );
});
