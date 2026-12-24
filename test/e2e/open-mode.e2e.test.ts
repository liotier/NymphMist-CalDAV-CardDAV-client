// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Open mode (7.2) with a DAV server on another origin (8.3): Radicale
// behind the nginx files of deploy/nginx that answer CORS. The document is
// served by interception, with connect-src widened to that origin, as the
// administrator of the application would.

import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { once } from 'node:events';
import type { Browser, Page } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { accessibilityProblems } from './accessibility.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, multistatus, outcome, prepare, propstat, submitForm } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const { cors } = inject('stack');
const alice = server.accounts.find((a) => a.user === 'alice');
if (alice === undefined) throw new Error('No account alice.');
const { user: username, password } = alice;
const SIGN_IN = 'nm-shell >>> nm-sign-in:not([reauthenticate]) >>> ';

const config = (servers: unknown) => ({ dav: { mode: 'open', servers }, sourceUrl: 'https://source.example/' });

/** A DAV server that says nothing but what the test gives, to any site: `Access-Control-Allow-Origin: *`. */
async function smallServer(answer: (request: IncomingMessage, response: ServerResponse) => void): Promise<{ origin: string; server: Server; authorizations: (string | undefined)[] }> {
  const authorizations: (string | undefined)[] = [];
  const small = createServer((request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    if (request.method === 'OPTIONS') {
      response.writeHead(204, { 'Access-Control-Allow-Methods': 'PROPFIND, REPORT', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, Depth' }).end();
      return;
    }
    if (request.method === 'PROPFIND') authorizations.push(request.headers.authorization);
    answer(request, response);
  });
  small.listen(0, '127.0.0.1');
  await once(small, 'listening');
  const address = small.address();
  if (address === null || typeof address === 'string') throw new Error('No port.');
  return { origin: `http://127.0.0.1:${String(address.port)}`, server: small, authorizations };
}

describe.each(targets)('$label, open mode (7.2, 8.3)', (target) => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launch(target, { withoutLocalNetworkChecks: true });
  });
  afterAll(async () => {
    await browser.close();
  });

  const openWith = async (servers: unknown, connectTo: string): Promise<Page> =>
    (await openApplication(browser, applicationUrl, { prepare: prepare([], { config: config(servers), connectTo }) })).page;

  it('signs in to a server on another origin, reads and writes there, and comes back after a reload', async () => {
    const page = await openWith([cors.origin], cors.origin);
    // One server only: its address is there already.
    const field = await page.waitForSelector(`${SIGN_IN}input[name="server"]`);
    expect(await field?.evaluate((input) => (input).value)).toBe(cors.origin);
    expect(await accessibilityProblems(page)).toEqual([]);

    const synchronised = page.waitForResponse((response) => response.request().method() === 'REPORT' && response.url().startsWith(cors.origin));
    await submitForm(page, { username, password });
    const screen = await outcome(page);
    expect(screen.alert).toEqual([]);
    expect(screen.account).toBe(`Signed in as ${username} on ${new URL(cors.origin).host}`);
    expect(Object.keys(screen.collections)).toContain('Address books');
    // The events themselves: REPORT, which needs a preflight too.
    expect((await synchronised).status()).toBe(207);

    // A preference is written to the principal: PROPPATCH, one of the methods that need a preflight.
    const written = page.waitForResponse((response) => response.request().method() === 'PROPPATCH');
    await page.evaluate(() => {
      const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector<HTMLElement>('.view-week');
      view?.click();
    });
    const response = await written;
    expect(new URL(response.url()).origin).toBe(cors.origin);
    expect(response.status()).toBe(207);

    await page.reload({ waitUntil: 'load' });
    expect((await outcome(page)).account).toBe(`Signed in as ${username} on ${new URL(cors.origin).host}`);
    expect(await violations(page)).toEqual([]);
    await page.close();
  });

  it('says that a password is wrong without a dialog of the browser (R-SIGN-2)', async () => {
    const page = await openWith([cors.origin], cors.origin);
    await submitForm(page, { username, password: 'wrong password' });
    expect((await outcome(page)).alert).toEqual(['User name or password incorrect.', 'Check them and try again.']);
    await page.close();
  });

  it('refuses a server that is not listed, and an address without encryption, before sending anything', async () => {
    const page = await openWith(['https://dav.example.org', 'https://dav.example.net'], cors.origin);
    expect(await page.$eval(`${SIGN_IN}#server-hint`, (hint) => hint.textContent)).toContain('https://dav.example.org, https://dav.example.net');
    await submitForm(page, { username, password, server: 'elsewhere.example' });
    expect((await outcome(page)).alert).toEqual(['This application may not be used with this server.']);
    await submitForm(page, { username, password, server: 'http://dav.example.org/' });
    await page.waitForFunction(
      (selector) => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sign-in')?.shadowRoot?.querySelector(selector)?.textContent.includes('https') === true,
      {},
      '[role="alert"]',
    );
    expect(await violations(page)).toEqual([]);
    await page.close();
  });

  it('proposes an e-mail address as user name', async () => {
    const page = await openWith('any', cors.origin);
    const field = await page.waitForSelector(`${SIGN_IN}input[name="server"]`);
    await field?.type('alice@example.org');
    await page.keyboard.press('Tab');
    expect(await page.$eval(`${SIGN_IN}input[name="username"]`, (input) => (input).value)).toBe('alice@example.org');
    await page.close();
  });

  it("names the page's policy when it does not allow the server (8.3)", async () => {
    // The administrator allowed the server in config.json, and forgot connect-src.
    const page = await openWith([cors.origin], 'https://dav.example.org');
    await submitForm(page, { username, password });
    expect((await outcome(page)).alert).toEqual(['This application is not set up to reach this server.', 'Tell the administrator of this site.']);
    expect((await violations(page)).map((violation) => violation.directive)).toContain('connect-src');
    await page.close();
  });

  it('asks before the password follows the service to another server (R-SEC-12)', async () => {
    const principal = multistatus(propstat('/alice/', '<d:current-user-principal><d:href>/alice/</d:href></d:current-user-principal><d:resourcetype><d:collection/></d:resourcetype>')).body ?? '';
    const hosting = await smallServer((request, response) => {
      if (request.headers.authorization === undefined) response.writeHead(401, { 'WWW-Authenticate': 'Basic realm="hosting"' }).end();
      else response.writeHead(207, { 'Content-Type': 'application/xml; charset=utf-8' }).end(principal);
    });
    const domain = await smallServer((_request, response) => {
      response.writeHead(301, { Location: `${hosting.origin}/dav/` }).end();
    });
    try {
      const page = await openWith('any', `${domain.origin} ${hosting.origin}`);
      await submitForm(page, { username, password, server: domain.origin });
      expect((await outcome(page)).alert).toEqual([
        `This server says that its calendars and contacts are on another one, ${hosting.origin}. Your user name and password have not been sent there.`,
        'Continue only if you know that server.',
      ]);
      expect(domain.authorizations.every((value) => value !== undefined)).toBe(true);
      expect(hosting.authorizations.length).toBeGreaterThan(0);
      expect(hosting.authorizations.every((value) => value === undefined)).toBe(true);

      const button = await page.waitForSelector(`${SIGN_IN}.continue`);
      await button?.click();
      await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('.account') != null);
      expect((await outcome(page)).account).toBe(`Signed in as ${username} on ${new URL(hosting.origin).host}`);
      expect(hosting.authorizations.at(-1)).toBeDefined();
      await page.close();
    } finally {
      domain.server.close();
      hosting.server.close();
    }
  });
});
