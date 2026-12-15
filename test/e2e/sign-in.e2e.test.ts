// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M2 acceptance: a user signs in to the reference deployment by typing a
// user name and a password and sees the collections found; each row of the
// diagnostics table (7.4) is reproduced; no native authentication dialog
// appears (R-SIGN-2); no write request is issued (R-PROTO-21).
//
// Rows that need a misbehaving server are produced by intercepting the
// browser's requests; the CORS and unreachable rows need a DAV base on
// another origin, which the page's policy must allow (8.3), so the document
// is served with connect-src widened to that origin.

import { createServer } from 'node:net';
import type { Browser, HTTPRequest, Page } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';

const targets = await browserTargets();
const server = referenceServer();
const applicationUrl = `${server.origin}/`;
const alice = server.accounts.find((a) => a.user === 'alice');
if (alice === undefined) throw new Error('No account alice.');

const WRITE_METHODS = new Set(['PUT', 'DELETE', 'MOVE', 'COPY', 'PROPPATCH', 'MKCOL', 'MKCALENDAR', 'POST', 'PATCH', 'LOCK', 'UNLOCK']);

interface Canned {
  readonly status: number;
  readonly contentType?: string;
  readonly body?: string;
}

interface Interception {
  /** Replaces config.json. */
  readonly config?: object;
  /** Answers DAV requests in place of the server; undefined lets one through. */
  readonly dav?: (method: string, path: string, depth: string | undefined) => Canned | undefined;
  /** An origin added to connect-src in the document's policy. */
  readonly connectTo?: string;
}

/** Records the methods of every request, and applies an interception. */
function prepare(methods: string[], interception: Interception = {}): (page: Page) => Promise<void> {
  return async (page) => {
    page.on('request', (request) => methods.push(request.method()));
    if (interception.config === undefined && interception.dav === undefined && interception.connectTo === undefined) {
      return;
    }
    const document = interception.connectTo === undefined ? undefined : await fetch(applicationUrl);
    const documentBody = document === undefined ? undefined : await document.text();
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      void answer(request, interception, document, documentBody);
    });
  };
}

async function answer(request: HTTPRequest, interception: Interception, document: Response | undefined, documentBody: string | undefined) {
  const url = new URL(request.url());
  if (document !== undefined && documentBody !== undefined && request.isNavigationRequest() && url.pathname === '/') {
    const csp = (document.headers.get('content-security-policy') ?? '').replace("connect-src 'self'", `connect-src 'self' ${interception.connectTo ?? ''}`);
    await request.respond({ status: 200, contentType: 'text/html', headers: { 'Content-Security-Policy': csp }, body: documentBody });
    return;
  }
  if (interception.config !== undefined && url.pathname === '/config.json') {
    await request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(interception.config) });
    return;
  }
  const canned = url.pathname.startsWith('/dav/') ? interception.dav?.(request.method(), url.pathname, request.headers()['depth']) : undefined;
  if (canned !== undefined) {
    await request.respond({ status: canned.status, contentType: canned.contentType ?? 'application/xml; charset=utf-8', body: canned.body ?? '' });
    return;
  }
  await request.continue();
}

const multistatus = (inner: string): Canned => ({
  status: 207,
  body: `<?xml version="1.0" encoding="utf-8"?><d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:card="urn:ietf:params:xml:ns:carddav">${inner}</d:multistatus>`,
});
const propstat = (href: string, props: string) =>
  `<d:response><d:href>${href}</d:href><d:propstat><d:prop>${props}</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`;

/** Types into the form, as a user would. */
async function typeCredentials(page: Page, username: string, password: string): Promise<void> {
  const field = async (name: string) => {
    const handle = await page.waitForSelector(`nm-shell >>> nm-sign-in >>> input[name="${name}"]`);
    if (handle === null) throw new Error(`No field ${name}.`);
    return handle;
  };
  await (await field('username')).type(username);
  const passwordField = await field('password');
  await passwordField.type(password);
  await passwordField.press('Enter');
}

/** Fills the form, the advanced field included, and submits it. */
async function submitForm(page: Page, values: { username: string; password: string; start?: string }): Promise<void> {
  await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sign-in')?.shadowRoot?.querySelector('form') != null);
  await page.evaluate((v) => {
    const form = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sign-in')?.shadowRoot?.querySelector('form');
    if (form == null) throw new Error('No sign-in form.');
    for (const [name, value] of Object.entries(v)) {
      const input = form.querySelector<HTMLInputElement>(`input[name="${name}"]`);
      if (input !== null) input.value = value;
    }
    form.requestSubmit();
  }, values);
}

interface Screen {
  readonly alert: string[];
  readonly details: string[];
  readonly collections: Record<string, string[]>;
  readonly account: string | null;
}

/** What the user sees once the sign-in has ended, either way. */
async function outcome(page: Page): Promise<Screen> {
  await page.waitForFunction(() => {
    const shell = document.querySelector('nm-shell')?.shadowRoot;
    return (
      shell?.querySelector('nm-sign-in')?.shadowRoot?.querySelector('[role="alert"]') != null ||
      shell?.querySelector('nm-collection-list')?.shadowRoot?.querySelector('h2') != null
    );
  });
  return page.evaluate(() => {
    const clean = (text: string | null | undefined) =>
      (text ?? '').replaceAll(String.fromCodePoint(0x2068), '').replaceAll(String.fromCodePoint(0x2069), '').replaceAll(/\s+/gu, ' ').trim();
    const shell = document.querySelector('nm-shell')?.shadowRoot;
    const signIn = shell?.querySelector('nm-sign-in')?.shadowRoot;
    const list = shell?.querySelector('nm-collection-list')?.shadowRoot;
    const collections: Record<string, string[]> = {};
    for (const section of list?.querySelectorAll('section') ?? []) {
      collections[clean(section.querySelector('h3')?.textContent)] = [...section.querySelectorAll('li')].map((li) => clean(li.textContent));
    }
    for (const paragraph of [...(list?.children ?? [])].filter((child) => child.localName === 'p')) {
      (collections['(none)'] ??= []).push(clean(paragraph.textContent));
    }
    return {
      alert: [...(signIn?.querySelectorAll('[role="alert"] p') ?? [])].map((p) => clean(p.textContent)),
      details: [...(signIn?.querySelectorAll('details:has(> ul) p, details:has(> ul) li') ?? [])].map((node) => clean(node.textContent)),
      collections,
      account: shell?.querySelector('.account span') == null ? null : clean(shell.querySelector('.account span')?.textContent),
    };
  });
}

/** A loopback port nothing listens on. */
async function closedPort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const address = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  if (address === null || typeof address === 'string') throw new Error('No port.');
  return address.port;
}

const ALICE_COLLECTIONS = {
  'Address books': ['Contacts'],
  Calendars: ['Personal'],
  'Not event calendars': ['Tasks'],
};

describe.each(targets)('$label', (target) => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launch(target);
  });
  afterAll(async () => {
    await browser.close();
  });

  it('signs in by typing a user name and a password, and shows the collections found (M2, 7.3)', async () => {
    const methods: string[] = [];
    const { page, errors } = await openApplication(browser, applicationUrl, { prepare: prepare(methods) });
    await typeCredentials(page, alice.user, alice.password);
    const screen = await outcome(page);
    expect(screen.alert).toEqual([]);
    expect(screen.account).toBe(`Signed in as ${alice.user}`);
    expect(screen.collections).toEqual(ALICE_COLLECTIONS);
    expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('stays signed in across a reload, and signs out (R-SEC-10, R-SIGN-11)', async () => {
    const methods: string[] = [];
    const { page } = await openApplication(browser, applicationUrl, { prepare: prepare(methods) });
    await submitForm(page, { username: alice.user, password: alice.password });
    expect((await outcome(page)).account).toBe(`Signed in as ${alice.user}`);

    await page.reload({ waitUntil: 'load' });
    expect((await outcome(page)).collections).toEqual(ALICE_COLLECTIONS);

    const button = await page.waitForSelector('nm-shell >>> .account button');
    await button?.click();
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sign-in') != null);
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sign-in')?.shadowRoot?.querySelector('form') != null);
    expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
    await page.close();
  });

  it('row 401: says the credentials are wrong, with no native dialog (R-SIGN-2)', async () => {
    const methods: string[] = [];
    const { page } = await openApplication(browser, applicationUrl, { prepare: prepare(methods) });
    const challenges: (string | undefined)[] = [];
    page.on('response', (response) => {
      if (response.status() === 401) challenges.push(response.headers()['www-authenticate']);
    });
    await submitForm(page, { username: alice.user, password: 'wrong password' });
    expect((await outcome(page)).alert).toEqual(['User name or password incorrect.', 'Check them and try again.']);
    expect(challenges.length).toBeGreaterThan(0);
    expect(challenges.every((challenge) => challenge === undefined)).toBe(true);
    // The page is still in control: the password field has the focus.
    expect(
      await page.evaluate(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sign-in')?.shadowRoot?.activeElement?.getAttribute('name')),
    ).toBe('password');
    expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
    await page.close();
  });

  it.each<[string, Interception, string[], string]>([
    [
      'row 403 on discovery',
      { dav: (method, path) => (method === 'PROPFIND' && path === '/dav/' ? { status: 403 } : undefined) },
      ['This account is not allowed to use this server.', 'Ask the administrator of the server to grant it access.'],
      'HTTP status: 403',
    ],
    [
      'row 404 on every candidate',
      { dav: (method) => (method === 'PROPFIND' ? { status: 404 } : undefined) },
      [
        'No calendar or contact service was found at this address.',
        'Tell the administrator of this site, or give the address of your account under "Advanced".',
      ],
      'Error: no-service, No calendar or contact service found at this address',
    ],
    [
      'row 207 without principal',
      { dav: (method, path) => (method === 'PROPFIND' && path === '/dav/' ? multistatus(propstat('/dav/', '<d:displayname>DAV</d:displayname>')) : undefined) },
      [
        'No calendar or contact service was found at this address.',
        'Tell the administrator of this site, or give the address of your account under "Advanced".',
      ],
      'Error: no-service, No calendar or contact service found at this address',
    ],
    [
      'row "not XML": the application page served for the DAV path',
      { dav: (method) => (method === 'PROPFIND' ? { status: 200, contentType: 'text/html', body: '<!doctype html><title>NymphMist</title>' } : undefined) },
      ['The server answered unexpectedly.', 'Tell the administrator of this site.'],
      'Content type: text/html',
    ],
    [
      'row "not a multistatus": XML that is not well-formed, through the browser parser',
      { dav: (method) => (method === 'PROPFIND' ? { status: 207, body: '<d:multistatus><d:response></d:multistatus>' } : undefined) },
      ['The server answered unexpectedly.', 'Tell the administrator of this site.'],
      'HTTP status: 207',
    ],
  ])('%s (7.4)', async (_name, interception, alert, detail) => {
    const methods: string[] = [];
    const { page } = await openApplication(browser, applicationUrl, { prepare: prepare(methods, interception) });
    await submitForm(page, { username: alice.user, password: alice.password });
    const screen = await outcome(page);
    expect(screen.alert).toEqual(alert);
    expect(screen.details).toContain(detail);
    expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
    expect(await violations(page)).toEqual([]);
    await page.close();
  });

  it('row "home sets empty": signs in and says there are no collections yet (7.4)', async () => {
    const methods: string[] = [];
    const principal = '<d:current-user-principal><d:href>/dav/nobody/</d:href></d:current-user-principal>';
    const homes = '<c:calendar-home-set><d:href>/dav/nobody/</d:href></c:calendar-home-set><card:addressbook-home-set><d:href>/dav/nobody/</d:href></card:addressbook-home-set>';
    const interception: Interception = {
      dav: (method, path, depth) => {
        if (method !== 'PROPFIND') return undefined;
        if (path === '/dav/') return multistatus(propstat('/dav/', principal));
        if (path === '/dav/nobody/' && depth === '0') return multistatus(propstat('/dav/nobody/', principal + homes));
        if (path === '/dav/nobody/') return multistatus(propstat('/dav/nobody/', '<d:resourcetype><d:collection/></d:resourcetype>'));
        return { status: 404 };
      },
    };
    const { page } = await openApplication(browser, applicationUrl, { prepare: prepare(methods, interception) });
    await submitForm(page, { username: 'nobody', password: 'x' });
    const screen = await outcome(page);
    expect(screen.collections).toEqual({
      '(none)': [
        'No calendars or address books exist on this account yet.',
        'Create them with another application for now; a later version of this one will offer to.',
      ],
    });
    await page.close();
  });

  it('signs in from the advanced field when discovery from the base finds nothing (7.2)', async () => {
    const methods: string[] = [];
    const interception: Interception = { dav: (method, path) => (method === 'PROPFIND' && path === '/dav/' ? { status: 404 } : undefined) };
    const { page } = await openApplication(browser, applicationUrl, { prepare: prepare(methods, interception) });
    await submitForm(page, { username: alice.user, password: alice.password, start: alice.principal });
    expect((await outcome(page)).collections).toEqual(ALICE_COLLECTIONS);
    await page.close();
  });

  it('refuses an advanced address on another origin before sending anything (R-SEC-12)', async () => {
    const methods: string[] = [];
    const { page } = await openApplication(browser, applicationUrl, { prepare: prepare(methods) });
    const before = methods.length;
    await submitForm(page, { username: alice.user, password: alice.password, start: 'https://elsewhere.example/dav/alice/' });
    expect((await outcome(page)).alert).toEqual([`This address is not on the server of this application, ${server.origin}.`]);
    expect(methods.slice(before).filter((method) => method === 'PROPFIND')).toEqual([]);
    await page.close();
  });
});

// The rows that need a DAV base on another origin. The document is served by
// interception, with connect-src widened to that origin (8.3); Chromium then
// needs its Local Network Access checks lifted (see the harness).
describe.each(targets)('$label, DAV base on another origin', (target) => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launch(target, { withoutLocalNetworkChecks: true });
  });
  afterAll(async () => {
    await browser.close();
  });

  it('row "TypeError, probe succeeds": a server that refuses cross-origin requests (7.4, 8.3)', async () => {
    const methods: string[] = [];
    // Same nginx, another origin: it answers, but sends no CORS headers.
    const otherOrigin = server.origin.replace('127.0.0.1', 'localhost');
    const interception: Interception = { config: { dav: { mode: 'pinned', base: `${otherOrigin}/dav/` }, sourceUrl: 'https://source.example/' }, connectTo: otherOrigin };
    const { page } = await openApplication(browser, applicationUrl, { prepare: prepare(methods, interception) });
    await submitForm(page, { username: alice.user, password: alice.password });
    const screen = await outcome(page);
    expect(screen.alert).toEqual(['The server is reachable but refuses requests from this application.', 'Tell the administrator of this site.']);
    expect(await violations(page)).toEqual([]);
    await page.close();
  });

  it('row "TypeError, probe fails": an unreachable server (7.4)', async () => {
    const methods: string[] = [];
    const nowhere = `http://127.0.0.1:${String(await closedPort())}`;
    const interception: Interception = { config: { dav: { mode: 'pinned', base: `${nowhere}/dav/` }, sourceUrl: 'https://source.example/' }, connectTo: nowhere };
    const { page } = await openApplication(browser, applicationUrl, { prepare: prepare(methods, interception) });
    await submitForm(page, { username: alice.user, password: alice.password });
    const screen = await outcome(page);
    expect(screen.alert).toEqual(['The server cannot be reached.', 'Check your network connection, then try again.']);
    expect(await violations(page)).toEqual([]);
    await page.close();
  });
});
