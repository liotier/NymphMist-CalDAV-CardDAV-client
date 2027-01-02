// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M8: preferences on the server (R-PROTO-50). They survive a browser whose
// storage is wiped, which a new browser context stands for; a server that
// refuses them leaves them on the browser, and the dialog says so.

import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PREFERENCES_NAMESPACE, SETTING_NAMES } from '../../packages/core/src/index.js';
import { dav, elementTexts } from '../servers/dav.js';
import { screenProblems } from './accessibility.js';
import { clean, refreshed } from './contact-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, openPreferences, outcome, PREFERENCES, prepare, submitForm, WRITE_METHODS, type Interception } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const alice = (() => {
  const found = server.accounts.find(({ user }) => user === 'alice');
  if (found === undefined) throw new Error('No account alice.');
  return found;
})();

const CALENDAR = 'nm-shell >>> nm-calendar >>> ';
const CONTACTS = 'nm-shell >>> nm-contacts >>> ';
const COLLECTIONS = 'nm-shell >>> nm-collection-list >>> ';
const DIALOG = 'nm-shell >>> nm-preferences >>> ';

/** The settings that the server holds for alice, by name. */
async function held(): Promise<Record<string, string>> {
  const names = SETTING_NAMES.map((name) => `<n:${name}/>`).join('');
  const body = `<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:n="${PREFERENCES_NAMESPACE}"><d:prop>${names}</d:prop></d:propfind>`;
  const xml = await (await dav(new URL(alice.principal, server.origin).href, { method: 'PROPFIND', credentials: alice, headers: { Depth: '0' }, body })).text();
  return Object.fromEntries(SETTING_NAMES.flatMap((name) => elementTexts(xml, name).map((text) => [name, text])));
}

const value = (page: Page, selector: string): Promise<string> => page.$eval(selector, (select) => (select as HTMLSelectElement).value);

/** Whether each collection is shown. */
async function shown(page: Page): Promise<Record<string, boolean>> {
  const list = await page.$$eval(`${COLLECTIONS}label`, (labels) => labels.map((label) => [label.textContent, label.querySelector('input')?.checked ?? false] as const));
  return Object.fromEntries(list.map(([name, checked]) => [clean(name), checked]));
}

const kept = async (page: Page): Promise<string> => clean(await page.$eval(`${DIALOG}.kept`, (line) => line.textContent));

describe.each(targets)('$label', (target) => {
  let browser: Browser;
  let context: BrowserContext;
  let methods: string[] = [];

  beforeAll(async () => {
    browser = await launch(target, { timeZone: 'Europe/Paris' });
  });
  afterAll(async () => {
    await browser.close();
  });
  beforeEach(async () => {
    methods = [];
    context = await browser.createBrowserContext();
  });
  afterEach(async () => {
    await context.close();
  });

  async function signedIn(interception: Interception = {}, width = 1280): Promise<{ readonly page: Page; readonly errors: readonly string[] }> {
    const opened = await openApplication(context, applicationUrl, { prepare: prepare(methods, interception) });
    await opened.page.setViewport({ width, height: 900 });
    await submitForm(opened.page, { username: alice.user, password: alice.password });
    expect((await outcome(opened.page)).account).toBe('Signed in as alice');
    await refreshed(opened.page);
    return opened;
  }

  it('preferences survive a browser whose storage is wiped (R-PROTO-50, M8 acceptance)', async () => {
    const one = await signedIn();
    await (await one.page.waitForSelector(`${CALENDAR}.view-week`))?.click();
    await (await one.page.waitForSelector(`${CALENDAR}.show-options`))?.click();
    await one.page.waitForSelector(`${CALENDAR}select.zone`);
    await one.page.select(`${CALENDAR}select.zone`, 'Asia/Tokyo');
    await one.page.select(`${CALENDAR}select.first-day`, '7');
    await (await one.page.waitForSelector(`${COLLECTIONS}label`))?.click();
    const chosen = await shown(one.page);
    expect(Object.values(chosen)).toContain(false);

    await openPreferences(one.page);
    await one.page.waitForSelector(`${DIALOG}dialog[open]`);
    expect(await value(one.page, `${DIALOG}select.refresh`)).toBe('2');
    await one.page.select(`${DIALOG}select.refresh`, '15');
    expect(await kept(one.page)).toMatch(/^Your server keeps these preferences/u);
    expect(await screenProblems(one.page)).toEqual([]);
    await (await one.page.waitForSelector(`${DIALOG}form button`))?.click();
    await one.page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-preferences')?.shadowRoot?.querySelector('dialog')?.open === false);
    await one.page.evaluate(() => {
      location.hash = '#contacts';
    });
    await (await one.page.waitForSelector(`${CONTACTS}.show-options`))?.click();
    await one.page.select(`${CONTACTS}#display-options label:nth-of-type(2) select`, 'given');

    await vi.waitFor(async () => {
      expect(await held()).toMatchObject({ 'calendar-view': 'week', 'time-zone': 'Asia/Tokyo', 'first-day': '7', 'refresh-interval': '15', 'contact-sort-by': 'given' });
    }, 5000);
    expect(methods).toContain(PREFERENCES);
    expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
    expect(one.errors).toEqual([]);

    await context.close();
    context = await browser.createBrowserContext();
    methods = [];
    const two = await signedIn();
    expect(await two.page.evaluate(async () => (await indexedDB.databases()).length)).toBe(1);
    await two.page.waitForSelector(`${CALENDAR}.view-week[aria-pressed="true"]`);
    expect(await shown(two.page)).toEqual(chosen);
    await (await two.page.waitForSelector(`${CALENDAR}.show-options`))?.click();
    await two.page.waitForSelector(`${CALENDAR}select.zone`);
    expect(await value(two.page, `${CALENDAR}select.zone`)).toBe('Asia/Tokyo');
    expect(await value(two.page, `${CALENDAR}select.first-day`)).toBe('7');
    // The dialog comes once the first screen is there (9.4).
    await two.page.waitForSelector(`${DIALOG}select.refresh`);
    expect(await value(two.page, `${DIALOG}select.refresh`)).toBe('15');
    await two.page.evaluate(() => {
      location.hash = '#contacts';
    });
    await two.page.waitForSelector(`${CONTACTS}.show-options`);
    expect(await value(two.page, `${CONTACTS}#display-options label:nth-of-type(2) select`)).toBe('given');
    // To sign in writes nothing, not even preferences (R-PROTO-21).
    expect(methods.filter((method) => method === PREFERENCES || WRITE_METHODS.has(method))).toEqual([]);
    expect(await violations(two.page)).toEqual([]);
    expect(two.errors).toEqual([]);
  });

  it('keeps a view for each width (5.1, R-UX-30, R-PROTO-50)', async () => {
    const pressed = (page: Page) => page.$eval(`${CALENDAR}.segments [aria-pressed="true"]`, ({ className }) => /view-(\w+)/u.exec(className)?.[1]);
    const wide = await signedIn();
    await (await wide.page.waitForSelector(`${CALENDAR}.view-week`))?.click();
    await vi.waitFor(async () => { expect(await held()).toEqual({ 'calendar-view': 'week' }); }, 5000);
    // In this tab, the week stays, however narrow it becomes.
    await wide.page.setViewport({ width: 390, height: 780 });
    await wide.page.waitForSelector(`${CALENDAR}.choose-date`, { visible: true });
    expect(await pressed(wide.page)).toBe('week');

    await context.close();
    context = await browser.createBrowserContext();
    const narrow = await signedIn({}, 390);
    await expect.poll(() => pressed(narrow.page)).toBe('agenda');
    await (await narrow.page.waitForSelector(`${CALENDAR}.view-day`))?.click();
    await vi.waitFor(async () => { expect(await held()).toEqual({ 'calendar-view': 'week', 'calendar-view-narrow': 'day' }); }, 5000);
    expect(narrow.errors).toEqual([]);
  });

  it('a server that refuses preferences leaves them on the browser, which the dialog says', async () => {
    const { page } = await signedIn({ dav: (method) => (method === 'PROPPATCH' ? { status: 403 } : undefined) });
    await openPreferences(page);
    await page.select(`${DIALOG}select.refresh`, '0');
    await vi.waitFor(async () => {
      expect(await kept(page)).toBe('Your server does not keep preferences. They stay on this browser, and are lost with its data.');
    }, 5000);
    expect(await held()).toEqual({});
    await page.reload();
    expect((await outcome(page)).account).toBe('Signed in as alice');
    await openPreferences(page);
    expect(await value(page, `${DIALOG}select.refresh`)).toBe('0');
  });
});
