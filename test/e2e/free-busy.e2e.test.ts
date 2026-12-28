// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M9, in the browser: what is known of the time of people (4.9). That of
// someone who shares when they are busy, and never with what; what takes
// place at the same time as an event; one's own free times, as text to send.

import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { type Account, BUSY_TIMES } from '../servers/stack.js';
import { accessibilityProblems } from './accessibility.js';
import { clean } from './contact-helpers.js';
import { choose, dialogButtons, editorText, entries, entryCount, goTo, openEvent, press, withLookups } from './event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { listButton, listed } from './list-helpers.js';
import { applicationUrl, submitForm } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const account = (user: string): Account => {
  const found = server.accounts.find((a) => a.user === user);
  if (found === undefined) throw new Error(`No account ${user}.`);
  return found;
};
const owner = account(BUSY_TIMES.owner);
const reader = account(BUSY_TIMES.reader);

const LIST = 'nm-shell >>> nm-collection-list >>> ';
const EVENT = 'nm-shell >>> nm-calendar >>> nm-event-view >>> ';
const DAY = '2027-01-06';

async function put(who: Account, path: string, uid: string, ...lines: readonly string[]): Promise<void> {
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A client//EN', 'BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20270101T000000Z', ...lines, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  const { status } = await dav(`${server.origin}${who.calendarHome}${path}/${uid}.ics`, { method: 'PUT', credentials: who, body, headers: { 'Content-Type': 'text/calendar' } });
  expect(status).toBeLessThan(300);
}

/** What the editor tells of the same time, once it is as expected. */
async function clashes(page: Page, expected: RegExp): Promise<void> {
  await vi.waitFor(async () => {
    expect(clean(await editorText(page, '.clashes'))).toMatch(expected);
  });
}

beforeAll(async () => {
  // Shared once it exists; it stays, since Radicale deletes no shared calendar.
  await dav(`${server.origin}${owner.calendarHome}${BUSY_TIMES.own}/`, { method: 'MKCALENDAR', credentials: owner });
  await put(owner, BUSY_TIMES.own, 'secret', 'DTSTART:20270106T090000Z', 'DTEND:20270106T100000Z', 'SUMMARY:Secret');
  await dav(`${server.origin}${reader.calendarHome}home/`, { method: 'DELETE', credentials: reader });
  await seedAccount({ origin: server.origin, calendarHome: reader.calendarHome, addressbookHome: reader.addressbookHome, credentials: reader }, [
    { name: 'home', kind: 'calendar', displayName: 'Home', color: '#2E7D32', components: ['VEVENT'], items: [] },
  ]);
  await put(reader, 'home', 'dentist', 'DTSTART:20270106T093000Z', 'DTEND:20270106T103000Z', 'SUMMARY:Dentist');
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

  async function signedIn(): Promise<{ readonly page: Page; readonly errors: readonly string[] }> {
    const { page, errors } = await openApplication(context, applicationUrl, {
      prepare: async (blank) => {
        await blank.setViewport({ width: 1280, height: 900 });
        await withLookups(blank);
      },
    });
    await submitForm(page, { username: reader.user, password: reader.password });
    await page.waitForSelector(`${LIST}section`);
    await goTo(page, DAY);
    return { page, errors };
  }

  it('shows when someone is busy, and what takes place at the same time as an event (R-DATA-70, R-DATA-71)', async () => {
    const { page, errors } = await signedIn();
    expect((await listed(page, 'Calendars')).map(clean).sort()).toEqual(['Home', 'jane/plans']);
    expect(await page.$$eval(`${LIST}.badge`, (badges) => badges.map(({ textContent }) => textContent))).toEqual(['(busy times only)']);
    await entryCount(page, 'Busy', 1);
    expect((await entries(page)).join(' ')).not.toContain('Secret');
    await openEvent(page, 'Busy');
    expect(await dialogButtons(page)).toEqual(['Close']);
    const view = await page.waitForSelector(`${EVENT}h2`);
    expect(await view?.evaluate(({ textContent }) => textContent)).toBe('Busy');
    expect(await page.$eval(`${EVENT}.hint`, ({ textContent }) => textContent)).toBe('This calendar shares when its owner is busy, and not with what.');
    expect(await accessibilityProblems(page)).toEqual([]);
    await press(page, 'Close', 'calendar');

    await press(page, 'New event', 'calendar');
    await choose(page, 'Start date', DAY);
    await choose(page, 'Start time', '10:45');
    await choose(page, 'End time', '11:15');
    await clashes(page, /^At the same time: Busy \(10:00.*11:00.*jane.*\), Dentist \(10:30.*11:30.*\)$/u);
    expect(await accessibilityProblems(page)).toEqual([]);
    // What only touches it is not at the same time: half an hour from 11:30, then from 10:00.
    await choose(page, 'Start time', '11:30');
    await clashes(page, /^$/u);
    await choose(page, 'Start time', '10:00');
    await clashes(page, /^At the same time: Busy \([^)]*\)$/u);
    await choose(page, 'Show me as', 'true');
    await clashes(page, /^$/u);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('writes the free times of the user as text to send (R-DATA-70)', async () => {
    const { page, errors } = await signedIn();
    const DIALOG = 'nm-shell >>> nm-availability >>> ';
    const text = async (): Promise<string[]> => (await page.$eval(`${DIALOG}textarea`, ({ value }) => value)).split('\n').map(clean);
    const set = async (selector: string, value: string): Promise<void> => {
      await page.$eval(`${DIALOG}${selector}`, (control, wanted) => {
        (control as HTMLInputElement).value = wanted;
        control.dispatchEvent(new Event('change', { bubbles: true }));
      }, value);
    };
    await entryCount(page, 'Dentist', 1);
    await (await listButton(page, 'Free times…')).click();
    await page.waitForSelector(`${DIALOG}dialog[open]`);
    expect(await accessibilityProblems(page)).toEqual([]);
    // Their own calendar, and not that of the other.
    expect(clean(await page.$eval(`${DIALOG}.hint`, ({ textContent }) => textContent))).toBe('What these calendars leave free: Home. The text names no event.');
    await set('.from', DAY);
    await set('.days', '2');
    await set('.hours-from', '9');
    await vi.waitFor(async () => {
      const [first = '', second = '', zone = '', ...rest] = await text();
      expect(first).toMatch(/^Wednesday.*: 9:00.*10:30.*, 11:30.*6:00/u);
      expect(second).toMatch(/^Thursday.*: 9:00.*6:00/u);
      expect(zone).toBe('(time zone: Europe/Paris)');
      expect(rest).toEqual([]);
    });
    expect((await text()).join(' ')).not.toContain('Dentist');

    // What the user writes in it is what is copied; without leave to copy, it is selected.
    await page.type(`${DIALOG}textarea`, ' ');
    await page.click(`${DIALOG}.copy`);
    await vi.waitFor(async () => {
      expect(clean(await page.$$eval(`${DIALOG}[aria-live]`, (regions) => regions.map(({ textContent }) => textContent).join('')))).toMatch(/^The text is copied\.$|^The browser did not let the text be copied\./u);
    });
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });
});
