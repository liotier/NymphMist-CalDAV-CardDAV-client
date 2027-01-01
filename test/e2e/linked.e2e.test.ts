// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M14, in the browser (4.12, 5.1, 5.2): from somebody in an event to their
// card and back, from a contact to their events and back, and somebody made
// a contact of, or invited to a new event. Nothing is written by any of it.

import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { screenProblems } from './accessibility.js';
import { clean, open } from './contact-helpers.js';
import { focused, goTo, openEvent, withLookups } from './event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, prepare, submitForm, WRITE_METHODS } from './sign-in-helpers.js';

const targets = await browserTargets();
const stack = referenceServer();
const found = stack.accounts.find(({ user }) => user === 'ruth');
if (found === undefined) throw new Error('No account ruth.');
const ruth = found;

const CALENDAR = 'nm-shell >>> nm-calendar >>> ';
const CONTACTS = 'nm-shell >>> nm-contacts >>> ';
const EVENT = `${CALENDAR}nm-event-view >>> `;
const CARD = `${CONTACTS}nm-contact-view >>> `;
const TODAY = Temporal.Now.plainDateISO('Europe/Paris');
const day = (days: number): string => TODAY.add({ days }).toString();

async function put(path: string, type: string, ...lines: readonly string[]): Promise<void> {
  const { status } = await dav(`${stack.origin}${path}`, { method: 'PUT', credentials: ruth, body: [...lines, ''].join('\r\n'), headers: { 'Content-Type': type } });
  expect(status).toBe(201);
}
const card = (uid: string, ...lines: readonly string[]): Promise<void> => put(`${ruth.addressbookHome}people/${uid}.vcf`, 'text/vcard', 'BEGIN:VCARD', 'VERSION:3.0', `UID:${uid}`, ...lines, 'END:VCARD');
/** An event of a day from today, at ten o'clock. */
const meeting = (summary: string, days: number, ...lines: readonly string[]): Promise<void> => {
  const uid = summary.toLowerCase().replaceAll(' ', '-');
  const start = `DTSTART;TZID=Europe/Paris:${day(days).replaceAll('-', '')}T100000`;
  return put(`${ruth.calendarHome}work/${uid}.ics`, 'text/calendar', 'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A client//EN', 'BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20270101T000000Z', start, 'DURATION:PT1H', `SUMMARY:${summary}`, ...lines, 'END:VEVENT', 'END:VCALENDAR');
};
const OTTO = 'ORGANIZER;CN=Otto Hahn:mailto:otto@example.org';
const LISE = 'ATTENDEE;CN=L. Meitner;PARTSTAT=ACCEPTED:mailto:LISE@work.example';

beforeAll(async () => {
  for (const path of [`${ruth.calendarHome}work/`, `${ruth.addressbookHome}people/`]) await dav(`${stack.origin}${path}`, { method: 'DELETE', credentials: ruth });
  await seedAccount({ origin: stack.origin, calendarHome: ruth.calendarHome, addressbookHome: ruth.addressbookHome, credentials: ruth }, [
    { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT'], items: [] },
    { name: 'people', kind: 'addressbook', displayName: 'People', items: [] },
  ]);
  await card('lise', 'FN:Lise Meitner', 'N:Meitner;Lise;;;', 'TEL;TYPE=CELL:+49 30 901820', 'EMAIL;TYPE=WORK:lise@work.example', 'EMAIL;TYPE=HOME:lise@home.example');
  await card('lab1', 'FN:Fritz Strassmann', 'N:Strassmann;Fritz;;;', 'EMAIL:lab@example.org');
  await card('lab2', 'FN:Ida Noddack', 'N:Noddack;Ida;;;', 'EMAIL:lab@example.org');
  await card('mute', 'FN:Lionel Mute', 'N:Mute;Lionel;;;', 'TEL:+49 30 901821');
  await card('emmy', 'FN:Emmy Noether', 'N:Noether;Emmy;;;', 'EMAIL:emmy@example.org');
  await meeting('Fission', 1, OTTO, LISE, 'ATTENDEE;PARTSTAT=NEEDS-ACTION:mailto:lab@example.org', 'ATTENDEE:mailto:stranger@example.org');
  await meeting('Uranium', 2, OTTO, LISE, 'STATUS:CANCELLED');
  await meeting('Thorium', 3, OTTO, 'ATTENDEE;PARTSTAT=DECLINED:mailto:lise@home.example');
  await meeting('Weekly', -7, OTTO, LISE, 'RRULE:FREQ=WEEKLY');
  for (const days of [1, 2, 3, 4, 5, 6]) await meeting(`Former ${String(days)}`, -days, OTTO, LISE);
  await meeting('Lunch with Lise', 1);
});

describe.each(targets)('Contacts and calendar together, in $label', (target) => {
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

  async function signedIn(section = '', width = 1280): Promise<{ readonly page: Page; readonly unharmed: () => Promise<void> }> {
    const methods: string[] = [];
    const { page, errors } = await openApplication(context, `${applicationUrl}${section}`, {
      prepare: async (blank) => {
        await blank.setViewport({ width, height: 900 });
        await prepare(methods)(blank);
        await withLookups(blank);
      },
    });
    await submitForm(page, { username: ruth.user, password: ruth.password });
    return {
      page,
      unharmed: async () => {
        expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
        expect(await violations(page)).toEqual([]);
        expect(errors).toEqual([]);
      },
    };
  }

  const texts = (page: Page, selector: string): Promise<string[]> => page.$$eval(selector, (found) => found.map((one) => one.textContent)).then((all) => all.map(clean));
  const gone = (page: Page, selector: string) => page.waitForSelector(selector, { hidden: true });
  const press = async (page: Page, selector: string): Promise<void> => {
    await (await page.waitForSelector(selector, { visible: true }))?.click();
  };
  const contacts = async (page: Page, name: string): Promise<void> => {
    await page.waitForSelector(`${CONTACTS}nm-contact-list >>> [role="option"]`);
    await open(page, name);
  };

  it('show the card of somebody in the place of the event, which is there again behind it (R-DATA-76)', async () => {
    const { page, unharmed } = await signedIn();
    await goTo(page, day(1));
    await openEvent(page, 'Fission');
    // Lise is known by her address, whatever the event calls her; the laboratory is two people; a stranger is nobody yet.
    await page.waitForSelector(`${EVENT}.card`);
    expect(await texts(page, `${EVENT}.card`)).toEqual(['L. Meitner: accepted', 'Fritz Strassmann', 'Ida Noddack']);
    expect(await page.$$eval(`${EVENT}.add`, (found) => found.map((one) => one.getAttribute('aria-label'))).then((labels) => labels.map((label) => clean(label ?? '')))).toEqual(['Add Otto Hahn to the contacts', 'Add stranger@example.org to the contacts']);
    expect(await screenProblems(page)).toEqual([]);

    await press(page, `${EVENT}.card`);
    await page.waitForSelector(`${CALENDAR}dialog nm-contact-view >>> a[href="tel:+4930901820"]`, { visible: true });
    expect(await focused(page)).toBe('button Back to the event');
    expect(await screenProblems(page)).toEqual([]);
    await press(page, `${CALENDAR}.back-to-event`);
    await gone(page, `${CALENDAR}dialog nm-contact-view`);
    expect(await texts(page, `${EVENT}h2`)).toEqual(['Fission']);
    expect(clean(await focused(page))).toBe('button L. Meitner: accepted');

    await press(page, `${EVENT}.card`);
    await press(page, `${CALENDAR}.open-contact`);
    await page.waitForFunction(() => location.hash === '#contacts');
    await page.waitForSelector(`${CARD}h2`);
    expect(await texts(page, `${CARD}h2`)).toEqual(['Lise Meitner']);
    expect(await focused(page)).toBe('h2 Lise Meitner');
    await page.goBack();
    await page.waitForSelector(`${CALENDAR}.view`);
    await unharmed();
  });

  it('make a contact of somebody who has no card, once it is saved (5.1)', async () => {
    const { page, unharmed } = await signedIn();
    await goTo(page, day(1));
    await openEvent(page, 'Fission');
    await press(page, `${EVENT}.add`);
    await page.waitForSelector(`${CONTACTS}nm-contact-editor >>> input[inputmode="email"]`);
    const typed = await page.$$eval(`${CONTACTS}nm-contact-editor >>> input:not([type="file"])`, (fields) => fields.map((field) => (field).value).filter((value) => value !== '' && value !== 'on'));
    expect(typed).toEqual(expect.arrayContaining(['Hahn', 'Otto', 'Otto Hahn', 'otto@example.org']));
    await unharmed();
  });

  it('show the events of a contact on the card, and lead to them and back (R-DATA-77)', async () => {
    const { page, unharmed } = await signedIn('#contacts');
    await contacts(page, 'Lise Meitner');
    await page.waitForSelector(`${CARD}button.event`);
    const lines = await texts(page, `${CARD}button.event`);
    const weekly = lines.findIndex((line) => line.includes('Weekly'));
    // Weekly is today or in a week, as it is over or not.
    expect([0, 3]).toContain(weekly);
    expect(lines.filter((line) => !line.includes('Weekly')).map((line) => /(?:Fission|Uranium|Thorium|Former).*$/u.exec(line)?.[0])).toEqual([
      'Fission', 'Uranium (cancelled)', 'Thorium (declined)', 'Former 1', 'Former 2', 'Former 3', 'Former 4', 'Former 5',
    ]);
    expect(await screenProblems(page)).toEqual([]);

    await page.evaluate(() => {
      const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-view')?.shadowRoot;
      [...(view?.querySelectorAll<HTMLElement>('button.event') ?? [])].find((one) => one.textContent.includes('Thorium'))?.click();
    });
    await page.waitForSelector(`${EVENT}h2`);
    expect(await texts(page, `${EVENT}h2`)).toEqual(['Thorium']);
    await page.goBack();
    await page.waitForSelector(`${CARD}h2`);
    expect(await texts(page, `${CARD}h2`)).toEqual(['Lise Meitner']);

    await press(page, `${CARD}.all-events`);
    await page.waitForSelector(`${CALENDAR}input[type="search"]`);
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector<HTMLInputElement>('input[type="search"]')?.value === 'lise@work.example');
    expect(await texts(page, `${CALENDAR}h2`)).toContain('9 events found');
    await unharmed();
  });

  it('give the card back by the browser, and the list by the link, where only one of them fits (5.2)', async () => {
    const { page, unharmed } = await signedIn('#contacts', 360);
    const list = `${CONTACTS}nm-contact-list >>> [role="option"]`;
    await contacts(page, 'Lise Meitner');
    await press(page, `${CARD}button.event`);
    await page.waitForSelector(`${EVENT}h2`, { visible: true });
    await page.goBack();
    await page.waitForSelector(`${CARD}h2`, { visible: true });
    expect(await texts(page, `${CARD}h2`)).toEqual(['Lise Meitner']);
    await press(page, 'nm-shell >>> nav a[href="#calendar"]');
    await page.waitForSelector(`${CALENDAR}.view`, { visible: true });
    await press(page, 'nm-shell >>> nav a[href="#contacts"]');
    await page.waitForSelector(list, { visible: true });
    await unharmed();
  });

  it('say that there is no event, and nothing for somebody without an address', async () => {
    const { page, unharmed } = await signedIn('#contacts');
    await contacts(page, 'Emmy Noether');
    await page.waitForSelector(`${CARD}.events-of`);
    expect(await texts(page, `${CARD}.events-of p`)).toEqual(['No event with this person in the calendars shown.']);
    await contacts(page, 'Lionel Mute');
    expect(await page.$(`${CARD}.events-of`)).toBeNull();
    expect(await page.$(`${CONTACTS}.contact-actions .new-event`)).toBeNull();
    await unharmed();
  });

  it('open a new event with the contact invited, and nothing else (5.2)', async () => {
    const { page, unharmed } = await signedIn('#contacts');
    await contacts(page, 'Emmy Noether');
    await press(page, `${CONTACTS}.contact-actions .new-event`);
    const editor = `${CALENDAR}nm-event-editor >>> `;
    await page.waitForSelector(`${editor}.people .item`);
    expect((await texts(page, `${editor}.people .item .who`)).join()).toContain('Emmy Noether');
    expect(await page.$eval(`${editor}[data-field="summary"]`, (field) => (field as HTMLInputElement).value)).toBe('');
    expect(await screenProblems(page)).toEqual([]);
    await unharmed();
  });
});
