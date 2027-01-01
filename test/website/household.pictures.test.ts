// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Takes the pictures of the website again, in website/pictures/: run it when
// the interface has changed ("npm run website:pictures"). One browser is
// enough, and Chromium writes WebP.

import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Browser, KeyInput, Page } from 'puppeteer-core';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { focusEntry, goTo, withLookups } from '../e2e/event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer } from '../e2e/harness.js';
import { applicationUrl, prepare, submitForm } from '../e2e/sign-in-helpers.js';
import { dav } from '../servers/dav.js';
import { removePreferences } from '../servers/no-preferences.js';
import { seedAccount } from '../servers/seed.js';
import { addressBooks, CALENDARS, events, PORTRAITS } from './household.js';
import { develop } from './portraits.js';

const PICTURES = fileURLToPath(new URL('../../website/pictures/', import.meta.url));
const SHELL = 'nm-shell >>> ';
const CALENDAR = `${SHELL}nm-calendar >>> `;
const EVENT_EDITOR = `${CALENDAR}nm-event-editor >>> `;
const CONTACTS = `${SHELL}nm-contacts >>> `;
const LIST = `${CONTACTS}nm-contact-list >>> `;
const DESK = { width: 1280, height: 800, deviceScaleFactor: 2 } as const;
/** What a picture is about, in pixels of `DESK`: a whole screen in half a page cannot be read. */
const PARTS: Readonly<Record<string, { x: number; y: number; width: number; height: number }>> = {
  week: { x: 264, y: 48, width: 1016, height: 680 },
  contact: { x: 264, y: 48, width: 1016, height: 680 },
  event: { x: 300, y: 176, width: 680, height: 448 },
  conflict: { x: 300, y: 176, width: 680, height: 448 },
  invite: { x: 784, y: 252, width: 480, height: 276 },
  duplicates: { x: 625, y: 54, width: 640, height: 424 },
};
const PHONE = { width: 390, height: 780, deviceScaleFactor: 2 } as const;
/** A Thursday morning of the household's month, whenever the pictures are taken. */
const NOW = '2027-01-14T10:20[Europe/Paris]';
const WEEK = '2027-01-14';

const server = referenceServer();
const account = server.accounts.find(({ user }) => user === 'wanda');
if (account === undefined) throw new Error('The server stack has no such account.');
const { calendarHome, addressbookHome } = account;

const chrome = (await browserTargets()).find(({ browser }) => browser === 'chrome');

async function provide(home: string, collection: string, name: string, type: string, body: string): Promise<void> {
  const { status } = await dav(`${server.origin}${home}${collection}/${name}`, { method: 'PUT', credentials: account ?? { user: '', password: '' }, headers: { 'Content-Type': `${type}; charset=utf-8` }, body });
  if (status !== 201 && status !== 204) throw new Error(`${name}: HTTP ${String(status)}`);
}

/** Runs in the page, before its own scripts: the clock goes on from another time. */
function setClock(time: string): void {
  const offset = Temporal.ZonedDateTime.from(time).epochMilliseconds - Date.now();
  const clock = Date.now.bind(Date);
  Date.now = () => clock() + offset;
  const zoned = (zone: Temporal.TimeZoneLike = Temporal.Now.timeZoneId()) => Temporal.Instant.fromEpochMilliseconds(Date.now()).toZonedDateTimeISO(zone);
  Object.assign(Temporal.Now, {
    plainDateISO: (zone?: Temporal.TimeZoneLike) => zoned(zone).toPlainDate(),
    plainDateTimeISO: (zone?: Temporal.TimeZoneLike) => zoned(zone).toPlainDateTime(),
  });
}

describe.skipIf(chrome === undefined)('the pictures of the website', () => {
  let light: Browser;
  let dark: Browser;
  let books: ReturnType<typeof addressBooks>;

  beforeAll(async () => {
    if (chrome === undefined) return;
    // Chromium writes the dates of its own fields in the language of the system.
    process.env['LANGUAGE'] = 'en_GB';
    light = await launch(chrome, { timeZone: 'Europe/Paris' });
    dark = await launch(chrome, { timeZone: 'Europe/Paris', dark: true });
    await removePreferences([server], account.user);
    books = addressBooks(await develop(light, PORTRAITS));
    await seedAccount({ origin: server.origin, calendarHome, addressbookHome, credentials: account }, [
      ...CALENDARS.map(({ name, title, color }) => ({ name, kind: 'calendar' as const, displayName: title, color, components: ['VEVENT'], items: [] })),
      ...books.map(({ name, title }) => ({ name, kind: 'addressbook' as const, displayName: title, items: [] })),
    ]);
    for (const { name } of CALENDARS) for (const item of events(name)) await provide(calendarHome, name, item.name, 'text/calendar', item.text);
    for (const { name, items } of books) for (const item of items) await provide(addressbookHome, name, item.name, 'text/vcard', item.text);
  });
  afterAll(async () => {
    await light.close();
    await dark.close();
  });

  async function signedIn(browser: Browser, { size = DESK, locale = 'en-GB' }: { size?: typeof DESK | typeof PHONE; locale?: string } = {}): Promise<Page> {
    const context = await browser.createBrowserContext();
    const config = { dav: { mode: 'pinned', base: '/dav/' }, sourceUrl: 'https://example.org/source', defaults: { locale, timeZone: 'Europe/Paris' } };
    const { page } = await openApplication(context, applicationUrl, {
      prepare: async (blank) => {
        await blank.setViewport(size);
        await prepare([], { config })(blank);
        await withLookups(blank);
        await blank.evaluateOnNewDocument(setClock, NOW);
      },
    });
    await submitForm(page, { username: account?.user ?? '', password: account?.password ?? '' });
    await page.waitForSelector(`${CALENDAR}.view`);
    // Everything is shown, birthdays included: once something was chosen, the advice to choose is gone.
    for (const box of await page.$$(`${SHELL}nm-collection-list >>> input[type="checkbox"]`)) {
      await box.evaluate((input) => { if (!(input).checked) (input as HTMLElement).click(); });
    }
    const first = await page.$(`${SHELL}nm-collection-list >>> input[type="checkbox"]`);
    for (let twice = 0; twice < 2; twice++) await first?.evaluate((input) => { (input as HTMLElement).click(); });
    await page.waitForSelector(`${SHELL}nm-collection-list >>> .hint`, { hidden: true });
    return page;
  }
  const settled = () => new Promise((resolve) => setTimeout(resolve, 700));
  async function take(page: Page, name: string): Promise<void> {
    // Nothing that is there only while one works: a pointer that hovers, a ring around the focus of a page just opened.
    await page.mouse.move(0, 0);
    await settled();
    const part = PARTS[name];
    await writeFile(`${PICTURES}${name}.webp`, await page.screenshot({ type: 'webp', quality: 82, captureBeyondViewport: false, ...(part === undefined ? {} : { clip: part }) }));
  }
  const view = async (page: Page, chosen: string) => {
    await page.evaluate((value) => {
      Object.assign(document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar') ?? {}, { chosen: value });
    }, chosen);
    await settled();
  };
  const click = async (page: Page, selector: string) => {
    const element = await page.waitForSelector(selector, { visible: true });
    await element?.evaluate((node) => { (node as HTMLElement).click(); });
  };
  const blur = (page: Page) => page.evaluate(() => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement != null) active = active.shadowRoot.activeElement;
    (active as HTMLElement | null)?.blur();
  });
  const press = async (page: Page, ...keys: KeyInput[]) => {
    for (const key of keys) await page.keyboard.press(key);
  };
  async function contact(page: Page, name: string): Promise<void> {
    await page.evaluate(() => { location.hash = '#contacts'; });
    await page.waitForSelector(`${LIST}[role="option"]`);
    await page.$$eval(`${LIST}[role="option"]`, (options, wanted) => {
      (options.find(({ textContent }) => textContent.replaceAll(/[\u2068\u2069]/gu, '').includes(wanted)) as HTMLElement | undefined)?.click();
    }, name);
    await page.waitForSelector(`${CONTACTS}nm-contact-view >>> h2`);
    await settled();
  }
  /** What a section of the page needs of the screen, and no more. */
  const scrolledTo = (page: Page, selector: string) => page.$eval(selector, (element) => { element.scrollIntoView({ block: 'start' }); });

  it('the calendar', async () => {
    const page = await signedIn(light);
    await goTo(page, WEEK);
    await view(page, 'month');
    await blur(page);
    await take(page, 'month');
    await view(page, 'week');
    await blur(page);
    await take(page, 'week');
    await focusEntry(page, 'Garden project');
    await press(page, 'Enter');
    await page.waitForSelector(`${CALENDAR}dialog[open] nm-event-view >>> h2`);
    await take(page, 'event');
    await press(page, 'Escape');
    await page.waitForSelector(`${CALENDAR}dialog`, { hidden: true });
    // One that nobody organises yet, to which whoever owns the calendar may thus invite.
    await goTo(page, '2027-01-09');
    await focusEntry(page, 'Dinner at Rosa');
    await press(page, 'Enter');
    await click(page, `${CALENDAR}.event-actions .edit`);
    await page.waitForSelector(`${EVENT_EDITOR}form`);
    await take(page, 'event-editor');
    await page.focus(`${EVENT_EDITOR}[data-field=person]`);
    await page.keyboard.type('ro');
    await settled();
    await scrolledTo(page, `${EVENT_EDITOR}.people`);
    await take(page, 'invite');
  });

  it('the calendar in the dark', async () => {
    const page = await signedIn(dark);
    await goTo(page, WEEK);
    await view(page, 'week');
    await blur(page);
    await take(page, 'week-dark');
  });

  it('the contacts', async () => {
    const page = await signedIn(light);
    await contact(page, 'Rosa Delgado');
    await blur(page);
    await take(page, 'contact');
    await click(page, `${CONTACTS}.contact-actions .edit`);
    await page.waitForSelector(`${CONTACTS}nm-contact-editor >>> form`);
    await take(page, 'contact-editor');
    // Someone else corrects the number meanwhile.
    const rosa = books[0]?.items.find(({ name }) => name === 'rosa.vcf');
    const number = `${CONTACTS}nm-contact-editor >>> input[type="tel"]`;
    await page.$eval(number, (input) => { input.select(); });
    await page.keyboard.type('+33 1 99 00 26 62');
    await provide(addressbookHome, 'friends', 'rosa.vcf', 'text/vcard', rosa?.text.replace('99 00 26 26', '99 00 26 30') ?? '');
    await press(page, 'Enter');
    await page.waitForSelector(`${CONTACTS}nm-contact-editor >>> dialog[open]`);
    await take(page, 'conflict');
    await provide(addressbookHome, 'friends', 'rosa.vcf', 'text/vcard', rosa?.text ?? '');
  });

  it('two contacts for one person', async () => {
    const page = await signedIn(light);
    await contact(page, 'Amara Okafor');
    await click(page, `${CONTACTS}.duplicates`);
    await page.waitForSelector(`${CONTACTS}nm-duplicates >>> .merge`);
    await blur(page);
    await take(page, 'duplicates');
  });

  it('a telephone', async () => {
    const page = await signedIn(light, { size: PHONE });
    await goTo(page, WEEK);
    await view(page, 'agenda');
    await blur(page);
    await take(page, 'phone-agenda');
    await view(page, 'month');
    await blur(page);
    await take(page, 'phone-month');
    await contact(page, 'Rosa Delgado');
    await blur(page);
    await take(page, 'phone-contact');
  });

  it.each(['fr', 'te', 'fa', 'zh', 'uk'])('the month in %s', async (language) => {
    const page = await signedIn(light, { locale: language });
    await goTo(page, WEEK);
    await view(page, 'month');
    await blur(page);
    await take(page, `month-${language}`);
  });
});
