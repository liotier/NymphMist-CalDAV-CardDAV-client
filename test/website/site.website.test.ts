// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The website once built ("npm run website:build"), in every browser: it is
// held to what the application promises (R-UX-10, ADR 0005).

import { readdir, readFile, stat } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { browserTargets, launch, violations } from '../e2e/harness.js';

const SITE = fileURLToPath(new URL('../../website/dist/', import.meta.url));
/** GitHub Pages serves the site of a project under its name. */
const BASE = '/NymphMist-CalDAV-CardDAV-client/';
const TYPES: Readonly<Record<string, string>> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const PAGES = ['', 'documentation/docs/development/ns/index.html', 'documentation/docs/README.html', 'documentation/docs/calendar.html', 'documentation/docs/shortcuts.html', 'documentation/docs/trial.html', 'documentation/deploy/README.html', 'documentation/ACCESSIBILITY.html'];

/** The file at an address of the site, or undefined. */
async function fileAt(path: string): Promise<string | undefined> {
  if (!path.startsWith(BASE)) return undefined;
  const named = join(SITE, decodeURIComponent(path.slice(BASE.length)));
  const file = path.endsWith('/') ? join(named, 'index.html') : named;
  return (await stat(file).catch(() => undefined))?.isFile() === true ? file : undefined;
}

let server: Server;
let origin: string;

beforeAll(async () => {
  server = createServer((request, response) => {
    void (async () => {
      const file = await fileAt(new URL(request.url ?? '/', 'http://localhost').pathname);
      if (file === undefined) response.writeHead(404).end();
      else response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file));
    })();
  });
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  origin = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
});
afterAll(async () => { await new Promise((resolve) => { server.close(resolve); }); });

describe.each(await browserTargets())('the website, in $label', (target) => {
  let browser: Browser;
  beforeAll(async () => { browser = await launch(target); });
  afterAll(async () => { await browser.close(); });

  /** A page, what it asked of others than the site, and what it did not find. */
  async function visit(path: string, width = 1280): Promise<{ page: Page; elsewhere: string[]; missing: string[] }> {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 800 });
    const elsewhere: string[] = [];
    const missing: string[] = [];
    page.on('request', (request) => {
      if (!request.url().startsWith(origin) && !request.url().startsWith('data:')) elsewhere.push(request.url());
    });
    page.on('response', (response) => { if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) missing.push(response.url()); });
    await page.goto(`${origin}${BASE}${path}`);
    return { page, elsewhere, missing };
  }

  it.each(PAGES)('/%s asks nothing of anybody else, and holds in 320 pixels', async (path) => {
    const { page, elsewhere, missing } = await visit(path, 320);
    // The pictures that come as one scrolls are there too.
    await page.evaluate(async () => {
      for (const image of document.images) image.loading = 'eager';
      await Promise.all([...document.images].map((image) => image.decode()));
    });
    expect(elsewhere).toEqual([]);
    expect(missing).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.close();
  });

  it.each([
    ['documentation/', 'documentation/docs/README.html'],
    ['ns/', 'documentation/docs/development/ns/index.html'],
  ])('leads from /%s to the page in question', async (short, long) => {
    const page = await browser.newPage();
    await page.goto(`${origin}${BASE}${short}`).catch(() => undefined);
    await expect.poll(() => page.url()).toBe(`${origin}${BASE}${long}`);
    await page.close();
  });

  it('has a landing page without a fault that axe knows of, and whose pictures have the size that it gives', async () => {
    const { page } = await visit('');
    expect(await violations(page)).toEqual([]);
    const wrong = await page.evaluate(async () => {
      for (const image of document.images) image.loading = 'eager';
      await Promise.all([...document.images].map((image) => image.decode()));
      return [...document.images]
        .filter((image) => image.src.endsWith('.webp') && (image.naturalWidth !== Number(image.getAttribute('width')) || image.naturalHeight !== Number(image.getAttribute('height'))))
        .map(({ src }) => src);
    });
    expect(wrong).toEqual([]);
    await page.close();
  });
});

it('has no link within itself that leads nowhere', async () => {
  const pages = (await readdir(SITE, { recursive: true })).filter((name) => name.endsWith('.html'));
  const ids = new Map<string, Set<string>>();
  const html = new Map<string, string>();
  for (const name of pages) {
    const text = await readFile(join(SITE, name), 'utf8');
    html.set(name, text);
    ids.set(join(SITE, name), new Set([...text.matchAll(/\sid="([^"]+)"/gu)].map(([, id]) => id ?? '')));
  }
  const lost: string[] = [];
  for (const [name, text] of html) {
    for (const [, href = ''] of text.matchAll(/\s(?:href|src)="([^"]+)"/gu)) {
      const target = new URL(href.replaceAll('&amp;', '&'), `http://site${BASE}${name}`);
      if (target.host !== 'site') continue;
      const file = await fileAt(target.pathname);
      const anchor = decodeURIComponent(target.hash.slice(1));
      if (file === undefined || (anchor !== '' && ids.get(file)?.has(anchor) === false)) lost.push(`${name}: ${href}`);
    }
  }
  expect(lost).toEqual([]);
});
