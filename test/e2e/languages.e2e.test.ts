// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M8: the languages of the interface (R-UX-20 to R-UX-24). The language
// comes from the user's preference, which the server keeps (R-PROTO-50),
// then from the site, then from the browser, which speaks English here.

import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PREFERENCES_NAMESPACE } from '../../packages/core/src/index.js';
import { dav, elementTexts } from '../servers/dav.js';
import { screenProblems } from './accessibility.js';
import { clean, refreshed } from './contact-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, fromAccount, openPreferences, outcome, prepare, submitForm, type Interception } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const alice = (() => {
  const found = server.accounts.find(({ user }) => user === 'alice');
  if (found === undefined) throw new Error('No account alice.');
  return found;
})();

const DIALOG = 'nm-shell >>> nm-preferences >>> ';

/** The language that the server holds for alice. */
async function held(): Promise<string | undefined> {
  const body = `<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:n="${PREFERENCES_NAMESPACE}"><d:prop><n:language/></d:prop></d:propfind>`;
  const xml = await (await dav(new URL(alice.principal, server.origin).href, { method: 'PROPFIND', credentials: alice, headers: { Depth: '0' }, body })).text();
  return elementTexts(xml, 'language')[0];
}

const text = async (page: Page, selector: string): Promise<string> => clean(await page.$eval(selector, (node) => node.textContent));

/** Waits until the document says that it is in a language, which it does once the words are there. */
async function speaks(page: Page, language: string): Promise<void> {
  await page.waitForFunction((wanted) => document.documentElement.lang === wanted, {}, language);
}

const siteIn = (locale: string): Interception => ({
  config: { dav: { mode: 'pinned', base: '/dav/' }, sourceUrl: 'https://example.org/source', defaults: { locale, timeZone: null } },
});

describe.each(targets)('$label', (target) => {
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

  async function opened(interception: Interception = {}): Promise<{ readonly page: Page; readonly errors: readonly string[] }> {
    const { page, errors } = await openApplication(context, applicationUrl, { prepare: prepare([], interception) });
    await page.setViewport({ width: 1280, height: 900 });
    return { page, errors };
  }

  async function signIn(page: Page): Promise<void> {
    await submitForm(page, { username: alice.user, password: alice.password });
    await outcome(page);
    await refreshed(page);
  }

  async function choose(page: Page, language: string): Promise<void> {
    await openPreferences(page);
    await page.select(`${DIALOG}select.language`, language);
  }

  it('changes at once with the preference, which follows the user to another browser (R-UX-23, R-PROTO-50)', async () => {
    const one = await opened();
    await signIn(one.page);
    expect(await text(one.page, 'nm-shell >>> nav a')).toBe('Calendar');
    await choose(one.page, 'fr');
    await speaks(one.page, 'fr');
    // The dialog, still open on the same choice, and what lies under it.
    expect(await text(one.page, `${DIALOG}h2`)).toBe('Préférences');
    expect(await one.page.$eval(`${DIALOG}select.language`, (select) => (select).value)).toBe('fr');
    expect((await one.page.$$eval(`${DIALOG}select.language option`, (options) => options.map((option) => option.textContent.trim()))).map(clean)).toEqual(['Par défaut (English)', 'Bahasa Indonesia', 'Čeština', 'Dansk', 'Deutsch', 'English', 'Español', 'Français', 'Italiano', 'Nederlands', 'Polski', 'Português', 'Suomi', 'Svenska', 'Türkçe', 'Українська', 'فارسی', 'తెలుగు', '中文']);
    expect(await text(one.page, 'nm-shell >>> nav a')).toBe('Calendrier');
    expect(await text(one.page, 'nm-shell >>> nm-sync-status >>> button')).toBe('Actualiser');
    // The names of the days come from the browser, in the same language (R-UX-21).
    await one.page.waitForFunction(() => {
      const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('.view');
      return view?.shadowRoot?.textContent.includes('lun.') === true;
    });
    expect(await screenProblems(one.page)).toEqual([]);
    await vi.waitFor(async () => {
      expect(await held()).toBe('fr');
    }, 5000);
    expect(await violations(one.page)).toEqual([]);
    expect(one.errors).toEqual([]);

    await context.close();
    context = await browser.createBrowserContext();
    const two = await opened();
    await two.page.waitForSelector('nm-shell >>> nm-sign-in >>> form');
    expect(await two.page.evaluate(() => document.documentElement.lang)).toBe('en');
    await signIn(two.page);
    await speaks(two.page, 'fr');
    expect(await text(two.page, 'nm-shell >>> #account p')).toBe('Compte : alice');
    // Back to the language of the browser, the server keeps none.
    await choose(two.page, '');
    await speaks(two.page, 'en');
    expect(await text(two.page, 'nm-shell >>> nav a')).toBe('Calendar');
    await vi.waitFor(async () => {
      expect(await held()).toBeUndefined();
    }, 5000);
    expect(two.errors).toEqual([]);
  });

  it('starts in the language of the site, without a word of another (7.6)', async () => {
    const { page, errors } = await opened(siteIn('de-AT'));
    await page.waitForSelector('nm-shell >>> nm-sign-in >>> form');
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('de');
    expect(await text(page, 'nm-shell >>> nm-sign-in >>> h2')).toBe('Anmelden');
    expect(await screenProblems(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('stays readable when a catalogue cannot be fetched', async () => {
    const page = await context.newPage();
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const { pathname } = new URL(request.url());
      if (pathname === '/config.json') void request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(siteIn('fr-FR').config) });
      else if (/\/fr-[\w-]+\.js$/u.test(pathname)) void request.respond({ status: 404, contentType: 'text/plain', body: 'Not found' });
      else void request.continue();
    });
    await page.goto(applicationUrl);
    await page.waitForSelector('nm-shell >>> nm-sign-in >>> form');
    expect(await text(page, 'nm-shell >>> nm-sign-in >>> h2')).toBe('Sign in');
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
  });

  it('says so when the preferences could not be fetched, which the first screen does not load (9.4)', async () => {
    const { page } = await opened({ missing: /\/nm-preferences-[\w-]+\.js$/u });
    await signIn(page);
    await fromAccount(page, '.preferences');
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('#account .alert')?.textContent.includes('could not be fetched') === true);
    expect(await text(page, 'nm-shell >>> nav a')).toBe('Calendar');
  });

  it('is written from right to left in Persian, with its digits and the Gregorian calendar (R-UX-22, R-UX-23)', async () => {
    const { page, errors } = await opened(siteIn('fa-IR'));
    await signIn(page);
    await speaks(page, 'fa');
    expect(await page.evaluate(() => [document.documentElement.dir, getComputedStyle(document.body).direction])).toEqual(['rtl', 'rtl']);
    const year = new Intl.DateTimeFormat('fa', { calendar: 'gregory', year: 'numeric', timeZone: 'Europe/Paris' }).format();
    expect(year).toMatch(/^[\u06F0-\u06F9]{4}$/u);
    expect(await text(page, 'nm-shell >>> nm-calendar >>> .toolbar h2')).toContain(year);
    // The list of calendars is on the side where reading begins.
    const left = (selector: string) => page.$eval(selector, (element) => element.getBoundingClientRect().left);
    expect(await left('nm-shell >>> nm-collection-list')).toBeGreaterThan(await left('nm-shell >>> nm-calendar >>> .view'));
    expect(await screenProblems(page)).toEqual([]);
    await page.evaluate(() => {
      location.hash = '#contacts';
    });
    // What is typed has its own direction; an empty field would lose its hint by it, in Firefox.
    const search = await page.waitForSelector('nm-shell >>> nm-contacts >>> input[type="search"]');
    const bidi = () => search?.evaluate((input) => getComputedStyle(input).unicodeBidi);
    expect(await bidi()).not.toBe('plaintext');
    await search?.type('Lise');
    expect(await bidi()).toBe('plaintext');
    expect(await screenProblems(page)).toEqual([]);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it.each(['de-DE', 'fi-FI', 'fr-FR', 'uk-UA', 'fa-IR'])('fits a narrow screen in %s, whose words are longer, or go the other way (R-UX-30)', async (locale) => {
    const { page } = await opened(siteIn(locale));
    await page.setViewport({ width: 360, height: 740 });
    await signIn(page);
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await overflow()).toBe(0);
    await page.evaluate(() => {
      location.hash = '#contacts';
    });
    await page.waitForSelector('nm-shell >>> nm-contacts');
    expect(await overflow()).toBe(0);
    expect(await screenProblems(page)).toEqual([]);
  });
});
