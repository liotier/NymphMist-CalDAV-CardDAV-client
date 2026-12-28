// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M2, second half: the IndexedDB cache (2.5), the choice of collections
// (7.3), refreshing on demand (R-PROTO-20), re-authentication over the
// current screen (R-SIGN-10), coordination between tabs (R-ARCH-8) and
// "forget data on this browser" (R-SIGN-11). No write request is issued
// (R-PROTO-21).
//
// Each test runs in its own browser context, so that its storage starts
// empty and is shared by its own tabs only.

import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clean, waitForCount } from './contact-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, fromAccount, outcome, prepare, submitForm, typeCredentials, WRITE_METHODS } from './sign-in-helpers.js';

const targets = await browserTargets();
const alice = (() => {
  const found = referenceServer().accounts.find((a) => a.user === 'alice');
  if (found === undefined) throw new Error('No account alice.');
  return found;
})();

/** Waits until no refresh runs: the refresh button can be used again. */
async function refreshed(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const button = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sync-status')?.shadowRoot?.querySelector('button');
    return button != null && button.ariaDisabled !== 'true';
  });
}

/** The selectable collections and whether each is shown (7.3). */
async function choice(page: Page): Promise<Record<string, boolean>> {
  return page.evaluate(() => {
    const list = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
    return Object.fromEntries(
      [...(list?.querySelectorAll('label:not(.birthdays)') ?? [])].map((label) => [label.textContent.trim(), label.querySelector('input')?.checked ?? false]),
    );
  });
}

async function toggle(page: Page, name: string): Promise<void> {
  await page.evaluate((wanted) => {
    const list = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
    const label = [...(list?.querySelectorAll('label') ?? [])].find((candidate) => candidate.textContent.trim() === wanted);
    if (label === undefined) throw new Error(`No collection ${wanted}.`);
    label.querySelector('input')?.click();
  }, name);
}

/** The first-run invitation to choose (7.3). `:scope` matches nothing in a shadow root, hence the filter. */
function hasFirstRunHint(): boolean {
  const list = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
  return [...(list?.children ?? [])].some((child) => child.localName === 'p' && child.classList.contains('hint'));
}

async function firstRunHint(page: Page): Promise<boolean> {
  return page.evaluate(hasFirstRunHint);
}

async function databases(page: Page): Promise<string[]> {
  return page.evaluate(async () => (await indexedDB.databases()).map((database) => database.name ?? '').filter((name) => name.startsWith('nymphmist:')));
}

async function signedIn(page: Page): Promise<void> {
  await submitForm(page, { username: alice.user, password: alice.password });
  expect((await outcome(page)).account).toBe(`Signed in as ${alice.user}`);
  await refreshed(page);
}

async function signInForm(page: Page): Promise<void> {
  await page.waitForFunction(
    () => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sign-in:not([reauthenticate])')?.shadowRoot?.querySelector('form') != null,
  );
}

describe.each(targets)('$label', (target) => {
  let browser: Browser;
  let context: BrowserContext;

  beforeAll(async () => {
    browser = await launch(target);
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

  it('keeps the data in IndexedDB and remembers the choice of collections across a reload (2.5, 7.3)', async () => {
    const methods: string[] = [];
    const { page, errors } = await openApplication(context, applicationUrl, { prepare: prepare(methods) });
    await signedIn(page);
    expect(await databases(page)).toHaveLength(1);
    expect(await choice(page)).toEqual({ Contacts: true, Personal: true });
    expect(await firstRunHint(page)).toBe(true);

    await toggle(page, 'Personal');
    await page.waitForFunction(() => {
      const list = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
      return ![...(list?.children ?? [])].some((child) => child.localName === 'p' && child.classList.contains('hint'));
    });
    await refreshed(page);
    await page.reload({ waitUntil: 'load' });
    await outcome(page);
    await refreshed(page);
    expect(await choice(page)).toEqual({ Contacts: true, Personal: false });
    expect(await firstRunHint(page)).toBe(false);

    expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('refreshes on demand, and asks for the password again over the current screen after a 401 (R-PROTO-20, R-SIGN-10)', async () => {
    const methods: string[] = [];
    const server = { refuse: false };
    const { page } = await openApplication(context, applicationUrl, {
      prepare: prepare(methods, { dav: () => (server.refuse ? { status: 401 } : undefined) }),
    });
    await signedIn(page);

    server.refuse = true;
    await (await page.waitForSelector('nm-shell >>> nm-sync-status >>> button'))?.click();
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('dialog')?.open === true);
    // The screen underneath stays: nothing on it is lost.
    expect((await outcome(page)).collections).toHaveProperty('Address books', ['Contacts']);
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0);

    server.refuse = false;
    const password = await page.waitForSelector('nm-shell >>> nm-sign-in[reauthenticate] >>> input[name="password"]');
    await password?.type(alice.password);
    await password?.press('Enter');
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('dialog')?.open === false);
    await refreshed(page);
    expect(await page.evaluate(() => sessionStorage.length)).toBe(1);
    expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
    expect(await violations(page)).toEqual([]);
  });

  it('names the calendar that the server fails on, shows the rest, and takes the calendar up again (R-PROTO-23, 5.4)', async () => {
    const server = { fails: true };
    const { page } = await openApplication(context, applicationUrl, {
      prepare: prepare([], {
        dav: (method, path) => (server.fails && method === 'REPORT' && path === `${alice.calendarHome}personal/` ? { status: 500, body: 'out of order', contentType: 'text/plain' } : undefined),
      }),
    });
    await signedIn(page);
    const news = () =>
      page.evaluate(() =>
        [...(document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sync-status')?.shadowRoot?.querySelectorAll('.failure p') ?? [])].map((line) => line.textContent),
      );
    expect(clean((await news())[0] ?? '')).toBe('Not refreshed: Personal. The rest is up to date.');
    // The contacts were read all the same.
    await page.evaluate(() => {
      location.hash = '#contacts';
    });
    await waitForCount(page, '2 contacts');

    server.fails = false;
    await (await page.waitForSelector('nm-shell >>> nm-sync-status >>> button'))?.click();
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sync-status')?.shadowRoot?.querySelector('.failure') === null);
    expect(await violations(page)).toEqual([]);
  });

  it('follows another tab: the choice of collections, and "forget data on this browser" (R-ARCH-8, R-SIGN-11)', async () => {
    const methods: string[] = [];
    const one = await openApplication(context, applicationUrl, { prepare: prepare(methods) });
    await signedIn(one.page);
    const two = await openApplication(context, applicationUrl, { prepare: prepare(methods) });
    // Credentials live in each tab (R-SEC-10): the second tab signs in too.
    await typeCredentials(two.page, alice.user, alice.password);
    await outcome(two.page);
    await refreshed(two.page);

    await toggle(one.page, 'Contacts');
    await two.page.waitForFunction(() => {
      const list = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
      const label = [...(list?.querySelectorAll('label') ?? [])].find((candidate) => candidate.textContent.trim() === 'Contacts');
      return label?.querySelector('input')?.checked === false;
    });

    await fromAccount(two.page, '.sign-out');
    await signInForm(two.page);
    await (await two.page.waitForSelector('nm-shell >>> .forget button'))?.click();
    await two.page.waitForFunction(() =>
      (document.querySelector('nm-shell')?.shadowRoot?.querySelector('.forget .said')?.textContent ?? '').includes('erased'),
    );
    // The first tab signs out, rather than fill the cache again.
    await signInForm(one.page);
    expect(await databases(two.page)).toEqual([]);
    expect(await one.page.evaluate(() => sessionStorage.length)).toBe(0);
    expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
    expect(one.errors).toEqual([]);
    expect(two.errors).toEqual([]);
  });
});
