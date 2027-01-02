// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M0b acceptance: the reference nginx configuration (deploy/nginx/, 8.2)
// serves the application with the headers of R-SEC-4 and R-SEC-5, and
// exposes each DAV server of the matrix under /dav/ on the same origin:
// hrefs carry the prefix, the well-known paths redirect, and 401 responses
// carry no WWW-Authenticate (R-SEC-30, R-SIGN-2). Nothing else of the DAV
// server is there: neither its web interface (R-SEC-32) nor its own security
// headers (R-SEC-5). The reference Caddyfile (deploy/caddy/) passes the same
// tests in front of Radicale, when Caddy is installed.

import { readFile } from 'node:fs/promises';
import { request } from 'node:http';
import { describe, expect, inject, it } from 'vitest';
import { CONTENT_SECURITY_POLICY, DAV_POLICY, SECURITY_HEADERS } from '../../apps/web/security-headers.js';
import { dav, elementTexts, hrefs, PROPFIND_HOMES } from '../servers/dav.js';
import { UPSTREAM_HEADERS, type Account, type DavServer } from '../servers/stack.js';

const { servers, caddy } = inject('stack');

interface Front {
  readonly proxy: 'nginx' | 'caddy';
  readonly server: DavServer;
}

/** Every DAV server behind nginx, and Radicale behind Caddy. */
const fronts: readonly Front[] = [
  ...servers.map((server): Front => ({ proxy: 'nginx', server })),
  ...(caddy === undefined ? [] : [{ proxy: 'caddy', server: caddy } satisfies Front]),
];
/** One front per proxy, for what does not depend on the DAV server. */
const applicationFronts = fronts.filter((front, index) => fronts.findIndex((other) => other.proxy === front.proxy) === index);
const SERVER_HEADER = { nginx: 'nginx', caddy: 'Caddy' } as const;
const STRICT_TRANSPORT_SECURITY = 'max-age=63072000';
const PROPFIND_LISTING = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:displayname/></d:prop></d:propfind>`;

function account(server: DavServer, user: string): Account {
  const found = server.accounts.find((a) => a.user === user);
  if (found === undefined) throw new Error(`No account ${user} on ${server.name}.`);
  return found;
}

/** Each of them once: a second value would show after a comma. */
function expectSecurityHeaders(response: Response, policies = [CONTENT_SECURITY_POLICY]): void {
  for (const [name, value] of Object.entries({ ...SECURITY_HEADERS, 'Content-Security-Policy': policies.join(', ') })) {
    expect(response.headers.get(name), name).toBe(value);
  }
  expect(response.headers.get('Strict-Transport-Security')).toBe(STRICT_TRANSPORT_SECURITY);
}

/** On what the DAV server sends: a second policy, and nothing of its own (R-SEC-5, R-SEC-32). */
function expectDavHeaders(response: Response): void {
  expectSecurityHeaders(response, [CONTENT_SECURITY_POLICY, DAV_POLICY]);
}

/** GET of a path sent as it is written, which fetch() would tidy up first. */
function getRaw(origin: string, path: string): Promise<{ readonly status: number; readonly body: string }> {
  const { hostname, port } = new URL(origin);
  return new Promise((resolve, reject) => {
    request({ hostname, port, path, timeout: 15_000 }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk: string) => (body += chunk));
      response.on('end', () => {
        resolve({ status: response.statusCode ?? 0, body });
      });
      response.on('error', reject);
    })
      .on('error', reject)
      .end();
  });
}

describe.each(applicationFronts)('the application served by the reference $proxy configuration (R-SEC-4, R-SEC-5)', ({ proxy, server }) => {
  const { origin } = server;

  it('sends every security header on the entry point, which is revalidated at each load', async () => {
    const response = await fetch(`${origin}/`);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toMatch(/^text\/html/);
    expectSecurityHeaders(response);
    expect(response.headers.get('Cache-Control')).toBe('no-cache');
    expect(response.headers.get('Server')).toBe(SERVER_HEADER[proxy]);
  });

  it('marks hashed assets immutable and sends the headers on them too', async () => {
    const html = await (await fetch(`${origin}/`)).text();
    const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
    expect(assets.length).toBeGreaterThan(0);
    for (const asset of assets) {
      const response = await fetch(`${origin}${String(asset)}`);
      expect(response.status, asset).toBe(200);
      expect(response.headers.get('Cache-Control'), asset).toBe('public, max-age=31536000, immutable');
      expectSecurityHeaders(response);
    }
  });

  it('sends the headers on errors as well', async () => {
    const response = await fetch(`${origin}/does-not-exist`);
    expect(response.status).toBe(404);
    expectSecurityHeaders(response);
  });

  // A browser that asks for an asset in the middle of an update must not
  // remember for a year that there is none.
  it('has an asset that is missing asked for again', async () => {
    const response = await fetch(`${origin}/assets/index-missing.js`);
    expect(response.status).toBe(404);
    expect(response.headers.get('Cache-Control')).toBe('no-cache');
    expectSecurityHeaders(response);
  });

  it('serves config.json, revalidated at each load', async () => {
    const response = await fetch(`${origin}/config.json`);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toMatch(/^application\/json/);
    expect(response.headers.get('Cache-Control')).toBe('no-cache');
    expectSecurityHeaders(response);
  });

  it('builds an entry point without inline script, style or event handler', async () => {
    const html = await readFile(new URL('../../apps/web/dist/index.html', import.meta.url), 'utf8');
    expect(html).not.toMatch(/<script(?![^>]*\ssrc=)[^>]*>/i);
    expect(html).not.toMatch(/<style[\s>]/i);
    expect(html).not.toMatch(/\sstyle=/i);
    expect(html).not.toMatch(/\son[a-z]+=/i);
  });
});

describe.each(fronts)('$server.name behind the reference $proxy configuration', ({ server }) => {
  const alice = account(server, 'alice');
  const bob = account(server, 'bob');
  const url = (path: string): string => new URL(path, server.origin).href;

  it.each(['caldav', 'carddav'])('redirects /.well-known/%s to the context path (RFC 6764)', async (service) => {
    for (const method of ['GET', 'PROPFIND']) {
      const response = await dav(url(`/.well-known/${service}`), { method });
      expect(response.status, method).toBe(301);
      expect(response.headers.get('Location'), method).toBe(server.contextPath);
      expectSecurityHeaders(response);
    }
  });

  it('removes WWW-Authenticate from 401 responses, which the DAV server itself sends (R-SEC-30)', async () => {
    const anonymous = await dav(url(server.contextPath), { method: 'PROPFIND', headers: { Depth: '0' } });
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers.get('WWW-Authenticate')).toBeNull();
    expectDavHeaders(anonymous);

    const wrong = await dav(url(server.contextPath), {
      method: 'PROPFIND',
      headers: { Depth: '0' },
      credentials: { user: alice.user, password: `${alice.password}-wrong` },
    });
    expect(wrong.status).toBe(401);
    expect(wrong.headers.get('WWW-Authenticate')).toBeNull();

    // Control: without the proxy, the browser would be asked for a password.
    const direct = await dav(server.upstream, { method: 'PROPFIND', headers: { Depth: '0' } });
    expect(direct.status).toBe(401);
    expect(direct.headers.get('WWW-Authenticate')).toMatch(/^Basic /);
  });

  it('returns the principal and the home sets under /dav/', async () => {
    const response = await dav(url(server.contextPath), {
      method: 'PROPFIND',
      headers: { Depth: '0' },
      credentials: alice,
      body: PROPFIND_HOMES,
    });
    expect(response.status).toBe(207);
    const xml = await response.text();
    expect(hrefs(xml)).toContain(server.contextPath);

    const principal = await dav(url(alice.principal), { method: 'PROPFIND', headers: { Depth: '0' }, credentials: alice, body: PROPFIND_HOMES });
    expect(principal.status).toBe(207);
    const principalXml = await principal.text();
    expect(hrefs(principalXml)).toEqual(expect.arrayContaining([alice.principal, alice.calendarHome, alice.addressbookHome]));
    expect(hrefs(xml)).toContain(alice.principal);
    for (const href of [...hrefs(xml), ...hrefs(principalXml)]) {
      expect(href).toMatch(/^\/dav\//);
    }
  });

  it('lists the seeded collections with hrefs under /dav/', async () => {
    const calendars = await dav(url(alice.calendarHome), { method: 'PROPFIND', headers: { Depth: '1' }, credentials: alice, body: PROPFIND_LISTING });
    expect(calendars.status).toBe(207);
    const calendarsXml = await calendars.text();
    expect(hrefs(calendarsXml)).toEqual(expect.arrayContaining([`${alice.calendarHome}personal/`, `${alice.calendarHome}tasks/`]));
    expect(elementTexts(calendarsXml, 'displayname')).toEqual(expect.arrayContaining(['Personal', 'Tasks']));

    const books = await dav(url(alice.addressbookHome), { method: 'PROPFIND', headers: { Depth: '1' }, credentials: alice, body: PROPFIND_LISTING });
    expect(books.status).toBe(207);
    expect(hrefs(await books.text())).toContain(`${alice.addressbookHome}contacts/`);

    const items = await dav(url(`${alice.calendarHome}personal/`), { method: 'PROPFIND', headers: { Depth: '1' }, credentials: alice, body: PROPFIND_LISTING });
    expect(items.status).toBe(207);
    const itemHrefs = hrefs(await items.text());
    expect(itemHrefs).toEqual(
      expect.arrayContaining(['event-single.ics', 'event-recurring.ics', 'task-in-mixed-calendar.ics'].map((name) => `${alice.calendarHome}personal/${name}`)),
    );
    for (const href of itemHrefs) expect(href.startsWith(`${alice.calendarHome}personal/`), href).toBe(true);
  });

  it('serves a seeded resource unchanged in content through the proxy', async () => {
    const response = await dav(url(`${alice.addressbookHome}contacts/contact-v4.vcf`), { method: 'GET', credentials: alice });
    expect(response.status).toBe(200);
    expect(response.headers.get('ETag')).not.toBeNull();
    expectDavHeaders(response);
    const text = await response.text();
    expect(text).toContain('FN:Ada Lovelace');
    expect(text).toContain('UID:urn:uuid:3e7b1c9a-2d4f-4a6e-8b0c-1f5d7a9e3b05');
  });

  it('keeps the caching headers of the DAV server on DAV responses', async () => {
    const path = `${alice.addressbookHome}contacts/contact-v4.vcf`;
    const proxied = await dav(url(path), { method: 'GET', credentials: alice });
    const direct = await dav(new URL(path.replace(server.contextPath, ''), server.upstream).href, { method: 'GET', credentials: alice });
    expect(direct.status).toBe(200);
    expect(proxied.headers.get('Cache-Control')).toBe(direct.headers.get('Cache-Control'));
  });

  it("does not let one account read another's data", async () => {
    // Radicale refuses the request (403); SabreDAV answers 207 with every
    // property under a 403 propstat. Either way, nothing of the data leaks.
    const listing = await dav(url(`${bob.addressbookHome}contacts/`), { method: 'PROPFIND', headers: { Depth: '1' }, credentials: alice, body: PROPFIND_LISTING });
    expect([207, 403, 404]).toContain(listing.status);
    expect(await listing.text()).not.toContain('Bob contacts');
    const card = await dav(url(`${bob.addressbookHome}contacts/contact-bob.vcf`), { method: 'GET', credentials: alice });
    expect([403, 404]).toContain(card.status);
    expect(await card.text()).not.toContain('Grace Hopper');

    // Control: the owner reads both.
    const own = await dav(url(`${bob.addressbookHome}contacts/`), { method: 'PROPFIND', headers: { Depth: '1' }, credentials: bob, body: PROPFIND_LISTING });
    expect(own.status).toBe(207);
    expect(await own.text()).toContain('Bob contacts');
    const ownCard = await dav(url(`${bob.addressbookHome}contacts/contact-bob.vcf`), { method: 'GET', credentials: bob });
    expect(await ownCard.text()).toContain('Grace Hopper');
  });
});

describe.each(fronts.filter((front) => front.server.name === 'radicale'))("what Radicale has besides DAV, behind $proxy", ({ server }) => {
  const INTERFACE = '<title>Radicale Web Interface</title>';

  // Every way of writing that address, those that the web server tidies up
  // and those that it passes on as they are.
  it.each([
    '/dav/.web',
    '/dav/.web/',
    '/dav/.web/js/main.js',
    '/dav//.web/',
    '//dav/.web/',
    '/dav/./.web/',
    '/dav/alice/../.web/',
    '/dav/alice/%2E%2E/.web/',
    '/dav/%2Eweb/',
    '/dav%2F.web/',
    '/dav/.web%2F',
    '/dav/.web/?/',
  ])('does not serve its web interface at %s (R-SEC-32)', async (path) => {
    expect((await getRaw(server.origin, path)).status).toBe(404);
  });

  it.each(['/dav/.WEB/', '/dav/%252Eweb/', '/dav/.web;/', '/dav/.%77eb/'])('nor at %s, whoever answers', async (path) => {
    const { status, body } = await getRaw(server.origin, path);
    expect(status).toBeGreaterThanOrEqual(400);
    expect(body).not.toContain(INTERFACE);
  });

  it('serves it on its own host (control)', async () => {
    const own = await dav(new URL('.web/', server.upstream).href, { method: 'GET' });
    expect(own.status).toBe(200);
    expect(await own.text()).toContain(INTERFACE);
  });

  it('replaces its security headers by those of the application (R-SEC-5)', async () => {
    const alice = account(server, 'alice');
    const proxied = await dav(new URL(alice.principal, server.origin).href, { method: 'PROPFIND', headers: { Depth: '0' }, credentials: alice });
    expect(proxied.status).toBe(207);
    expectDavHeaders(proxied);

    // Control: without the proxy, those are the ones that arrive.
    const direct = await dav(new URL('alice/', server.upstream).href, { method: 'PROPFIND', headers: { Depth: '0' }, credentials: alice });
    for (const [name, value] of Object.entries(UPSTREAM_HEADERS)) expect(direct.headers.get(name), name).toBe(value);
  });
});

describe.each(fronts.filter((front) => front.server.name === 'radicale'))('Radicale mount point behind $proxy', ({ server }) => {
  it('ignores an X-Script-Name sent by the client', async () => {
    const alice = account(server, 'alice');
    const response = await dav(new URL(server.contextPath, server.origin).href, {
      method: 'PROPFIND',
      headers: { Depth: '0', 'X-Script-Name': '/elsewhere' },
      credentials: alice,
      body: PROPFIND_HOMES,
    });
    expect(response.status).toBe(207);
    for (const href of hrefs(await response.text())) expect(href).toMatch(/^\/dav\//);
  });

  // Radicale 3.5.0 and later, when told it is behind a proxy (X-Forwarded-*),
  // remove the mount point from the path as a string prefix: "/dave/" became
  // "e/" behind a proxy that had already removed it, and failed with 500 (3.8).
  it.each([
    ['', {}],
    [', even when the client sends X-Forwarded-For', { 'X-Forwarded-For': '192.0.2.1', 'X-Forwarded-Proto': 'https' }],
  ])('serves an account whose name begins with the mount point%s', async (_case, sent) => {
    const dave = account(server, 'dave');
    const response = await dav(new URL(dave.principal, server.origin).href, {
      method: 'PROPFIND',
      headers: { Depth: '0', ...sent },
      credentials: dave,
      body: PROPFIND_HOMES,
    });
    expect(response.status).toBe(207);
    const found = hrefs(await response.text());
    expect(found).toContain(dave.principal);
    for (const href of found) expect(href).toMatch(/^\/dav\/dave\//);
  });
});

describe.runIf(caddy !== undefined)('the host for native clients in the reference Caddyfile', () => {
  it('serves Radicale at the root, whatever X-Script-Name the client sends, and keeps WWW-Authenticate', async () => {
    if (caddy === undefined) return;
    const alice = account(caddy, 'alice');
    const response = await dav(`${caddy.nativeOrigin}/`, {
      method: 'PROPFIND',
      headers: { Depth: '0', 'X-Script-Name': '/elsewhere' },
      credentials: alice,
      body: PROPFIND_HOMES,
    });
    expect(response.status).toBe(207);
    expect(response.headers.get('Strict-Transport-Security')).toBe(STRICT_TRANSPORT_SECURITY);
    const found = hrefs(await response.text());
    expect(found).toContain('/alice/');
    for (const href of found) expect(href).not.toMatch(/elsewhere/);

    // Native clients need the challenge to ask for a password.
    const anonymous = await dav(`${caddy.nativeOrigin}/`, { method: 'PROPFIND', headers: { Depth: '0' } });
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers.get('WWW-Authenticate')).toMatch(/^Basic /);
  });
});
