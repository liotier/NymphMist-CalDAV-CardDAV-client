// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M9, in the browser: the life of a subscription to a published calendar
// (4.8), from its address to its end, through the feed fetcher behind the
// reference configuration (8.4). The site of the test bed names no fetcher
// by default; these tests give the application a configuration that does.

import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { accessibilityProblems } from './accessibility.js';
import { clean } from './contact-helpers.js';
import { dialogButtons, editorOpen, entries, entryCount, goTo, notice, openEvent, press, retype, withLookups } from './event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { listButton, listDialog, listed, listName, listNotice } from './list-helpers.js';
import { applicationUrl, prepare, submitForm } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const { feeds } = inject('stack');
const ines = (() => {
  const found = server.accounts.find((a) => a.user === 'ines');
  if (found === undefined) throw new Error('No account ines.');
  return found;
})();

const LIST = 'nm-shell >>> nm-collection-list >>> ';
const STATUS = 'nm-shell >>> nm-sync-status >>> ';
const DAY = '2027-01-06';

/** Publishes a calendar as a school would; each browser its own, since the files run at the same time. */
async function publish(file: string, events: readonly string[]): Promise<void> {
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A school//EN', 'X-WR-CALNAME:Hill School', ...events.flatMap((title) => ['BEGIN:VEVENT', `UID:${title}@school.example`, 'DTSTART;VALUE=DATE:20270106', `SUMMARY:${title}`, 'END:VEVENT']), 'END:VCALENDAR', ''];
  await writeFile(join(feeds.directory, file), text.join('\r\n'));
}

async function resetAccount(): Promise<void> {
  const home = `${server.origin}${ines.calendarHome}`;
  const listing = await (await dav(home, { method: 'PROPFIND', credentials: ines, headers: { Depth: '1' } })).text();
  for (const [, href = ''] of listing.matchAll(/<href>([^<]*)<\/href>/gu)) {
    if (href !== ines.calendarHome && href.startsWith(ines.calendarHome)) await dav(new URL(href, home).href, { method: 'DELETE', credentials: ines });
  }
  await seedAccount({ origin: server.origin, calendarHome: ines.calendarHome, addressbookHome: ines.addressbookHome, credentials: ines }, [
    { name: 'home', kind: 'calendar', displayName: 'Home', color: '#2E7D32', components: ['VEVENT'], items: [] },
  ]);
}

/** The configuration of a site, with the feed fetcher or without it. */
const site = (feedFetcher: string | null) => ({ config: { dav: { mode: 'pinned', base: '/dav/' }, sourceUrl: 'https://example.org/source', feedFetcher } });

describe.each(targets)('$label', (target) => {
  let browser: Browser;
  let context: BrowserContext;
  const file = `school-${target.label.replaceAll(/\W+/gu, '-')}.ics`;
  const address = `${feeds.origin}/${file}`;

  beforeAll(async () => {
    browser = await launch(target);
  });
  afterAll(async () => {
    await browser.close();
  });
  beforeEach(async () => {
    context = await browser.createBrowserContext();
    await resetAccount();
    await publish(file, ['Start of term']);
  });
  afterEach(async () => {
    await context.close();
  });

  async function signedIn(feedFetcher: string | null): Promise<{ readonly page: Page; readonly errors: readonly string[] }> {
    const { page, errors } = await openApplication(context, applicationUrl, {
      prepare: async (blank) => {
        // Room for several events in a day of the month.
        await blank.setViewport({ width: 1280, height: 900 });
        await withLookups(blank);
        await prepare([], site(feedFetcher))(blank);
      },
    });
    await submitForm(page, { username: 'ines', password: ines.password });
    await page.waitForSelector(`${LIST}section`);
    return { page, errors };
  }

  const type = async (page: Page, text: string): Promise<void> => {
    const field = await page.waitForSelector(`${LIST}dialog[open] .feed-address`);
    await field?.click({ count: 3 });
    await field?.type(text);
  };
  const submit = async (page: Page): Promise<void> => {
    await (await page.waitForSelector(`${LIST}dialog[open] [type='submit']:not([disabled])`))?.click();
  };
  const failure = async (page: Page, containing: string): Promise<string> => {
    const text = await page.waitForFunction((wanted) => {
      const found = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot?.querySelector('.feed-failure')?.textContent ?? '';
      return found.includes(wanted) ? found : false;
    }, {}, containing);
    return clean(String(await text.jsonValue()));
  };

  it('subscribes, follows what the publisher changes, and unsubscribes', async () => {
    const { page, errors } = await signedIn('/feeds/');
    await goTo(page, DAY);
    expect(await listed(page, 'Subscriptions')).toEqual([]);

    // An address that gives no calendar is told in the dialog, and leaves nothing behind (R-DATA-61).
    await (await listButton(page, 'Subscribe to a calendar…')).click();
    expect(await listDialog(page, 'Address of the calendar')).toContain('Subscribe to a calendar');
    expect(await accessibilityProblems(page)).toEqual([]);
    await type(page, 'the school');
    await submit(page);
    expect(await page.$eval(`${LIST}dialog .feed-address`, (field) => (field as HTMLInputElement).validationMessage)).toBe('This is not the address of a calendar.');
    await type(page, `${feeds.origin}/none.ics`);
    await submit(page);
    await listDialog(page, 'There is no calendar at this address.');
    expect(await listed(page, 'Subscriptions')).toEqual([]);

    // Its own name, when the user gives none; its events, which cannot be changed.
    await type(page, address);
    await submit(page);
    await listNotice(page, 'You are subscribed to Hill School.');
    expect((await listed(page, 'Subscriptions')).map(clean)).toEqual(['Hill School']);
    expect((await listed(page, 'Calendars')).map(clean)).toEqual(['Home']);
    // The school gives no colour: it gets one that is not the green of Home.
    const colors = await page.$$eval(`${LIST}.swatch`, (swatches) => swatches.map((swatch) => (swatch as HTMLElement).style.getPropertyValue('--_collection-color').toLowerCase().slice(0, 7)));
    expect(colors).toEqual(['#2e7d32', '#8e5bc7']);
    await entryCount(page, 'Start of term', 1);
    await openEvent(page, 'Start of term');
    const actions = await dialogButtons(page);
    expect(actions).toEqual(['Duplicate', 'Export', 'Close']);

    // A copy of one goes to a calendar of the user.
    await press(page, 'Duplicate', 'calendar');
    await editorOpen(page, true);
    await retype(page, 'Title', 'Buy pencils');
    await press(page, 'Save');
    await notice(page, 'The event was created in Home.');
    await entryCount(page, 'Buy pencils', 1);

    // The same address again.
    await (await listButton(page, 'Subscribe to a calendar…')).click();
    await type(page, address);
    await submit(page);
    await listDialog(page, 'You are already subscribed to this calendar.');
    await (await listButton(page, 'Cancel')).click();

    // The user asks for the news (R-DATA-62). nginx dates a file to the second.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await publish(file, ['Start of term', 'Parents evening']);
    await (await page.waitForSelector(`${STATUS}[part='refresh']`))?.click();
    await entryCount(page, 'Parents evening', 1);

    // The publisher's host no longer has it: what was read stays, and says so (R-DATA-63).
    await rm(join(feeds.directory, file));
    await (await page.waitForSelector(`${STATUS}[part='refresh'][aria-disabled='false']`))?.click();
    expect(await failure(page, 'There is no calendar at this address.')).toMatch(/^There is no calendar at this address\. What you see dates from \d\d?:\d\d/u);
    await entryCount(page, 'Parents evening', 1);
    expect(await accessibilityProblems(page)).toEqual([]);

    // Named and coloured like a calendar.
    await (await listButton(page, 'Edit the subscription to Hill School')).click();
    expect(await listDialog(page, address)).toContain('Subscription to Hill School');
    const name = await listName(page);
    await name.click({ count: 3 });
    await name.type('School');
    await submit(page);
    await listNotice(page, 'The subscription to School was saved.');
    expect((await listed(page, 'Subscriptions')).map(clean)).toEqual(['School']);

    await (await listButton(page, 'Edit the subscription to School')).click();
    await (await listButton(page, 'Unsubscribe…')).click();
    expect(await listDialog(page, 'Unsubscribe from School')).toContain(address);
    expect(await accessibilityProblems(page)).toEqual([]);
    await (await listButton(page, 'Unsubscribe')).click();
    await listNotice(page, 'You are no longer subscribed to School.');
    expect(await listed(page, 'Subscriptions')).toEqual([]);
    await entryCount(page, 'Parents evening', 0);
    // Of the subscription nothing stays; the copy is the user's.
    expect(await entries(page)).toEqual(['Buy pencils, Wed, January 6, Home']);

    expect(await violations(page)).toEqual([]);
    // The browser itself reports the answers 502 of the fetcher.
    expect(errors.filter((error) => !/status of 502|HTTP|502/u.test(error))).toEqual([]);
  });

  it('finds the subscriptions of the account in another browser, and shows none on a site without a fetcher', async () => {
    const { page } = await signedIn('/feeds/');
    await (await listButton(page, 'Subscribe to a calendar…')).click();
    await type(page, address);
    await (await listName(page)).type('Term dates');
    await submit(page);
    await listNotice(page, 'You are subscribed to Term dates.');
    await context.close();

    context = await browser.createBrowserContext();
    const other = await signedIn('/feeds/');
    await goTo(other.page, DAY);
    await entryCount(other.page, 'Start of term', 1);
    expect((await listed(other.page, 'Subscriptions')).map(clean)).toEqual(['Term dates']);
    await context.close();

    context = await browser.createBrowserContext();
    const without = await signedIn(null);
    expect((await listed(without.page, 'Calendars')).map(clean)).toEqual(['Home']);
    expect(await without.page.$(`${LIST}.subscriptions`)).toBeNull();
    expect(without.errors).toEqual([]);
  });
});
