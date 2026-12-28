// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The birthdays of the contacts among the events (R-DATA-72), from cards as
// programs write them, on the reference server.

import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { accessibilityProblems } from './accessibility.js';
import { entryCount, focused, focusEntry, goTo, withLookups } from './event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, prepare, PREFERENCES, submitForm, WRITE_METHODS } from './sign-in-helpers.js';

const targets = await browserTargets();
const stack = referenceServer();
const found = stack.accounts.find(({ user }) => user === 'mona');
if (found === undefined) throw new Error('No account mona.');
const mona = found;

beforeAll(async () => {
  for (const path of [`${mona.calendarHome}work/`, `${mona.addressbookHome}people/`]) await dav(`${stack.origin}${path}`, { method: 'DELETE', credentials: mona });
  await seedAccount({ origin: stack.origin, calendarHome: mona.calendarHome, addressbookHome: mona.addressbookHome, credentials: mona }, [
    { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT'], items: [] },
    { name: 'people', kind: 'addressbook', displayName: 'People', items: [] },
  ]);
  const card = async (uid: string, ...lines: readonly string[]): Promise<void> => {
    const body = ['BEGIN:VCARD', 'VERSION:3.0', `UID:${uid}`, ...lines, 'END:VCARD', ''].join('\r\n');
    const { status } = await dav(`${stack.origin}${mona.addressbookHome}people/${uid}.vcf`, { method: 'PUT', credentials: mona, body, headers: { 'Content-Type': 'text/vcard' } });
    expect(status).toBe(201);
  };
  await card('leap', 'FN:Rosa Parker', 'N:Parker;Rosa;;;', 'BDAY:2004-02-29', 'TEL;TYPE=CELL:+33 6 00 00 00 05', 'EMAIL:rosa@example.org');
  await card('apple', 'FN:Emmy Noether', 'N:Noether;Emmy;;;', 'BDAY;X-APPLE-OMIT-YEAR=1604:1604-02-10');
});

describe.each(targets)('Birthdays of contacts (R-DATA-72), in $label', (target) => {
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

  const box = (page: Page) => page.waitForSelector('nm-shell >>> nm-collection-list >>> .birthdays input');

  async function open(within: BrowserContext): Promise<{ readonly page: Page; readonly errors: readonly string[]; readonly methods: readonly string[] }> {
    const methods: string[] = [];
    const { page, errors } = await openApplication(within, applicationUrl, {
      prepare: async (blank) => {
        await blank.setViewport({ width: 1280, height: 900 });
        await prepare(methods)(blank);
        await withLookups(blank);
      },
    });
    await submitForm(page, { username: mona.user, password: mona.password });
    return { page, errors, methods };
  }

  it('are shown when the user wants them, on each browser, and lead to whom to wish them to', async () => {
    const { page, errors, methods } = await open(context);
    await goTo(page, '2027-02-15');
    expect(await (await box(page))?.evaluate(({ checked }) => checked)).toBe(false);
    await entryCount(page, 'Rosa Parker', 0);

    await (await box(page))?.click();
    await entryCount(page, 'Rosa Parker (23)', 1);
    await entryCount(page, 'Emmy Noether', 1);
    expect(await accessibilityProblems(page)).toEqual([]);

    await focusEntry(page, 'Rosa Parker (23)');
    await page.keyboard.press('Enter');
    await page.waitForSelector('nm-shell >>> nm-calendar >>> dialog nm-contact-view >>> a[href="tel:+33600000005"]');
    await page.waitForSelector('nm-shell >>> nm-calendar >>> dialog nm-contact-view >>> a[href="mailto:rosa@example.org"]');
    expect(await page.$$('nm-shell >>> nm-calendar >>> dialog .edit')).toHaveLength(0);
    expect(await accessibilityProblems(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('dialog') === null);
    expect(await focused(page)).toContain('Rosa Parker (23)');

    // On its day, in a year that has one.
    await goTo(page, '2028-02-15');
    await entryCount(page, 'Rosa Parker (24)', 1);
    expect(methods.filter((method) => WRITE_METHODS.has(method) || method === PREFERENCES)).toEqual([PREFERENCES]);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);

    const elsewhere = await browser.createBrowserContext();
    try {
      const other = await open(elsewhere);
      await goTo(other.page, '2027-02-15');
      await entryCount(other.page, 'Rosa Parker (23)', 1);
    } finally {
      await elsewhere.close();
    }
  });
});
