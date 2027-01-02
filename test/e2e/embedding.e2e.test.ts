// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M11: the elements in a page that is not NymphMist's (2.4). The example of
// packages/elements/example, built and served as its README says, by its own server,
// which alone knows the password.

import { mkdtemp, rm } from 'node:fs/promises';
import { type AddressInfo, connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import type { Server } from 'node:http';
import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { build } from 'vite';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mailServer } from '../../packages/elements/example/server.mjs';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { screenProblems } from './accessibility.js';
import { browserTargets, launch, openPage, referenceServer, violations } from './harness.js';

const targets = await browserTargets();
const stack = referenceServer();
const found = stack.accounts.find(({ user }) => user === 'mona');
if (found === undefined) throw new Error('No account mona.');
const mona = found;
const LISTED = 'nm-contact-list >>> [role=option]';

let pages: string;
let server: Server;
let origin: string;

const put = async (path: string, type: string, ...lines: readonly string[]): Promise<void> => {
  const { status } = await dav(`${stack.origin}${path}`, { method: 'PUT', credentials: mona, body: [...lines, ''].join('\r\n'), headers: { 'Content-Type': type } });
  expect(status).toBeLessThan(300);
};

beforeAll(async () => {
  pages = await mkdtemp(join(tmpdir(), 'nymphmist-mail-'));
  await build({ root: fileURLToPath(new URL('../../packages/elements/example', import.meta.url)), logLevel: 'error', build: { outDir: pages, emptyOutDir: true } });
  server = mailServer({ pages, dav: new URL(stack.origin), user: { name: mona.user, password: mona.password } });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  origin = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;

  for (const path of [`${mona.calendarHome}work/`, `${mona.addressbookHome}people/`]) await dav(`${stack.origin}${path}`, { method: 'DELETE', credentials: mona });
  await seedAccount({ origin: stack.origin, calendarHome: mona.calendarHome, addressbookHome: mona.addressbookHome, credentials: mona }, [
    { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT'], items: [] },
    { name: 'people', kind: 'addressbook', displayName: 'People', items: [] },
  ]);
  const card = (uid: string, ...lines: readonly string[]) => put(`${mona.addressbookHome}people/${uid}.vcf`, 'text/vcard', 'BEGIN:VCARD', 'VERSION:3.0', `UID:${uid}`, ...lines, 'END:VCARD');
  await card('lise', 'FN:Lise Meitner', 'N:Meitner;Lise;;;', 'EMAIL;TYPE=WORK:lise@work.example', 'EMAIL;TYPE=HOME:lise@home.example');
  await card('otto', 'FN:Otto Hahn', 'N:Hahn;Otto;;;', 'EMAIL:otto@example.org');
  const today = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  await put(`${mona.calendarHome}work/fission.ics`, 'text/calendar', 'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A client//EN', 'BEGIN:VEVENT', 'UID:fission', `DTSTAMP:${today}T000000Z`, `DTSTART:${today}T120000Z`, 'DURATION:PT1H', 'SUMMARY:Fission', 'END:VEVENT', 'END:VCALENDAR');
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(pages, { recursive: true, force: true });
});

describe.each(targets)('the elements in the page of another application (M11), in $label', (target) => {
  let browser: Browser;
  let context: BrowserContext;

  beforeAll(async () => {
    browser = await launch(target, { timeZone: 'Europe/Paris' });
  });
  afterAll(async () => {
    await browser.close();
  });
  beforeEach(async () => {
    context = await browser.createBrowserContext();
  });
  afterEach(async () => {
    await context.close();
  });

  /** Opens the page, and records what it asks for. */
  async function open(): Promise<{ readonly page: Page; readonly errors: readonly string[]; readonly requested: string[] }> {
    const requested: string[] = [];
    const { page, errors } = await openPage(context, origin, async (blank) => {
      await blank.setViewport({ width: 1400, height: 900 });
      blank.on('request', (request) => requested.push(`${new URL(request.url()).origin} ${request.headers()['authorization'] ?? ''}`.trim()));
    });
    await page.waitForSelector(LISTED);
    return { page, errors, requested };
  }

  const names = (page: Page): Promise<string[]> => page.$$eval(LISTED, (options) => options.map(({ textContent }) => textContent.trim()));

  it('gives it its addresses and its calendar, without a password (R-EMB-1, R-EMB-5)', async () => {
    const { page, errors, requested } = await open();
    await page.type('#search', 'meit');
    await vi.waitFor(async () => { expect(await names(page)).toEqual([expect.stringContaining('Lise Meitner')]); });
    await page.click(LISTED);
    await page.waitForSelector('nm-contact-view >>> a[href="mailto:lise@home.example"]');

    // The host writes the messages: the link is not followed (R-EMB-3).
    await page.click('nm-contact-view >>> a[href="mailto:lise@home.example"]');
    const message = () => page.$eval('form', (form) => ['to', 'subject'].map((name) => (form.elements.namedItem(name) as HTMLInputElement).value));
    expect(await message()).toEqual(['lise@home.example', '']);
    expect(await page.evaluate(() => (document.activeElement as HTMLInputElement).name)).toBe('subject');

    await page.waitForSelector('nm-calendar >>> .view >>> ::-p-text(Fission)');
    expect(new Set(requested)).toEqual(new Set([origin]));
    expect(await page.evaluate(() => [sessionStorage.length, localStorage.length])).toEqual([0, 0]);
    expect(await screenProblems(page)).toEqual([]);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('leaves it its address and its look, and takes from it what is documented (R-EMB-2, R-EMB-4)', async () => {
    const { page, errors } = await open();
    const before = await page.evaluate(() => [location.href, history.length]);
    await page.click(LISTED);
    await page.click('nm-calendar >>> .view-week');
    expect(await page.evaluate(() => [location.href, history.length])).toEqual(before);

    const look = (selector: string): Promise<string[]> =>
      page.$eval(selector, (element) => {
        const { backgroundColor, borderRadius, fontFamily, textTransform } = getComputedStyle(element);
        return [backgroundColor, borderRadius, fontFamily.split(',')[0] ?? '', textTransform];
      });
    // The accent, the corners and the font of the host; not its rule for buttons.
    expect(await look('nm-calendar >>> .new-event')).toEqual(['rgb(122, 46, 142)', '0px', 'Georgia', 'none']);
    expect((await look('form button'))[3]).toBe('uppercase');
    expect(errors).toEqual([]);
  });

  it('draws the calendar as if an attribute that holds no locale or time zone were not there (R-EMB-1)', async () => {
    const { page, errors } = await open();
    await page.$eval('nm-calendar', (calendar) => {
      const { session } = calendar as HTMLElement & { session: unknown };
      const others = [{}, { locale: 'en_GB', 'time-zone': 'Nowhere/Land' }].map((attributes) => {
        const other = Object.assign(document.createElement('nm-calendar'), { session });
        for (const [name, value] of Object.entries(attributes)) other.setAttribute(name, value);
        return other;
      });
      calendar.replaceWith(...others);
    });
    for (const which of [':not([locale])', '[locale]']) await page.waitForSelector(`nm-calendar${which} >>> .view >>> ::-p-text(Fission)`);
    const [without, nonsense] = await page.$$eval('nm-calendar', (calendars) =>
      calendars.map(({ shadowRoot }) => [shadowRoot?.querySelector('h2'), shadowRoot?.querySelector('.view')?.shadowRoot].map((part) => part?.textContent)),
    );
    expect(nonsense).toEqual(without);
    expect(errors).toEqual([]);
  });

  it('takes no key of it: the shortcuts belong to the application alone (R-UX-16, R-EMB-4)', async () => {
    const { page, errors } = await open();
    const before = await page.$eval('nm-calendar >>> .toolbar', (bar) => bar.textContent);
    const taken = await page.$eval('nm-calendar >>> .today', (button) =>
      ['c', 'd', 'a', 'j', 't', 'g', 'r', '/', '?', 'Delete', 'Escape'].filter((key) => !button.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true }))),
    );
    expect(taken).toEqual([]);
    expect(await page.$eval('nm-calendar >>> .toolbar', (bar) => bar.textContent)).toBe(before);
    // Nor do its buttons promise any.
    expect(await page.$$('nm-calendar >>> [aria-keyshortcuts]')).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('is of no use to the pages of other sites', async () => {
    const asked = (headers: Readonly<Record<string, string>>): Promise<number> => fetch(`${origin}/dav/`, { method: 'PROPFIND', headers: { Depth: '0', ...headers } }).then(({ status }) => status);
    expect(await asked({ 'Sec-Fetch-Site': 'same-origin' })).toBe(207);
    expect(await asked({ 'Sec-Fetch-Site': 'cross-site' })).toBe(403);
    expect(await asked({})).toBe(403);
  });

  it('answers a request for what is no address, and goes on', async () => {
    const socket = connect(Number(new URL(origin).port), '127.0.0.1');
    socket.end('GET http://[ HTTP/1.1\r\nHost: localhost:1\r\nConnection: close\r\n\r\n');
    expect(await text(socket)).toMatch(/^HTTP\/1\.1 400 /u);
    expect((await fetch(origin)).status).toBe(200);
  });
});
