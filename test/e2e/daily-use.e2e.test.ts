// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M8, in the browser: the reminders of events while the application is open
// (5.1), in the page and by the system's notifications; calendars in the
// background (5.1); reading while the browser is offline, clearly signalled
// (5.3). None of it writes to a calendar (R-PROTO-37).
//
// The account "fiona" gets fresh calendars first. The clock of the page is
// moved to a morning of March 2027, so that the tests do not depend on the
// present date.

import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { screenProblems } from './accessibility.js';
import { clean, open, refreshed } from './contact-helpers.js';
import { goTo, openEvent, withLookups } from './event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, openPreferences, prepare, submitForm, WRITE_METHODS } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const fiona = (() => {
  const found = server.accounts.find((a) => a.user === 'fiona');
  if (found === undefined) throw new Error('No account fiona.');
  return found;
})();

const SHELL = 'nm-shell >>> ';
const CALENDAR = `${SHELL}nm-calendar >>> `;
const REMINDERS = `${SHELL}nm-reminders >>> `;
const PREFERENCES = `${SHELL}nm-preferences >>> `;
const STATUS = `${SHELL}nm-sync-status >>> `;

const event = (uid: string, summary: string, start: string, end: string, trigger: string): string =>
  [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NymphMist//tests//EN',
    'BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20270101T000000Z', `DTSTART:20270302T${start}Z`, `DTEND:20270302T${end}Z`, `SUMMARY:${summary}`, 'LOCATION:Main street',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${summary}`, `TRIGGER:${trigger}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');

async function put(path: string, text: string): Promise<void> {
  const response = await dav(`${server.origin}${fiona.calendarHome}${path}`, { method: 'PUT', credentials: fiona, headers: { 'Content-Type': 'text/calendar; charset=utf-8' }, body: text });
  if (!response.ok) throw new Error(`PUT ${path}: HTTP ${String(response.status)}`);
}

async function resetCalendars(): Promise<void> {
  for (const name of ['work', 'home']) {
    const url = `${server.origin}${fiona.calendarHome}${name}/`;
    // Radicale 3.9 answers 500, not 404, to the DELETE of a collection that does not exist: look first.
    if ((await dav(url, { method: 'PROPFIND', credentials: fiona, headers: { Depth: '0' } })).status !== 404) await dav(url, { method: 'DELETE', credentials: fiona });
  }
  await seedAccount({ origin: server.origin, calendarHome: fiona.calendarHome, addressbookHome: fiona.addressbookHome, credentials: fiona }, [
    { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT'], items: [] },
    { name: 'home', kind: 'calendar', displayName: 'Home', color: '#2E7D32', components: ['VEVENT'], items: [] },
  ]);
  // Paris is an hour ahead of UTC: 09:00 and 09:30 there, both announced at 08:45.
  await put('work/dentist.ics', event('dentist', 'Dentist', '080000', '090000', '-PT15M'));
  await put('home/concert.ics', event('concert', 'School concert', '083000', '100000', '-PT45M'));
}

/** What the page asked the system to show. */
interface Shown {
  readonly title: string;
  readonly body: string;
  readonly tag: string;
  closed: boolean;
  click(): void;
}

/** Runs in the page: moves its clock, and stands for the system's notifications, which browsers without a screen do not show. */
function installClockAndNotifications(present: number): void {
  const real = Date.now.bind(Date);
  const offset = present - real();
  Date.now = () => real() + offset;
  const instant = () => Temporal.Instant.fromEpochMilliseconds(Date.now());
  const zoned = (zone: Temporal.TimeZoneLike = Temporal.Now.timeZoneId()) => instant().toZonedDateTimeISO(zone);
  Object.assign(Temporal.Now, {
    instant,
    zonedDateTimeISO: zoned,
    plainDateTimeISO: (zone?: Temporal.TimeZoneLike) => zoned(zone).toPlainDateTime(),
    plainDateISO: (zone?: Temporal.TimeZoneLike) => zoned(zone).toPlainDate(),
  });
  const shown: unknown[] = [];
  class TestNotification extends EventTarget {
    static permission = 'default';
    static requestPermission(): Promise<string> {
      TestNotification.permission = 'granted';
      return Promise.resolve('granted');
    }
    readonly title: string;
    readonly body: string;
    readonly tag: string;
    closed = false;
    constructor(title: string, options: { readonly body: string; readonly tag: string }) {
      super();
      this.title = title;
      this.body = options.body;
      this.tag = options.tag;
      shown.push(this);
    }
    close(): void {
      this.closed = true;
    }
    click(): void {
      this.dispatchEvent(new Event('click'));
    }
  }
  Object.assign(globalThis, { Notification: TestNotification, nmShown: shown });
}

declare const nmShown: Shown[];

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
    await resetCalendars();
  });
  afterEach(async () => {
    await context.close();
  });

  /** Signed in at a given time of 2 March 2027 in Paris. */
  async function signedIn(time: string): Promise<{ readonly page: Page; readonly errors: readonly string[] }> {
    const opened = await openApplication(context, applicationUrl, {
      prepare: async (page) => {
        await page.evaluateOnNewDocument(installClockAndNotifications, Date.parse(`2027-03-02T${time}+01:00`));
        await withLookups(page);
        await prepare(methods)(page);
      },
    });
    await opened.page.setViewport({ width: 1280, height: 900 });
    await submitForm(opened.page, { username: fiona.user, password: fiona.password });
    await opened.page.waitForSelector(`${SHELL}nm-calendar`);
    await refreshed(opened.page);
    return opened;
  }

  const reminders = (page: Page): Promise<string[]> => page.$$eval(`${REMINDERS}li .what`, (items) => items.map((item) => item.textContent)).then((texts) => texts.map(clean));
  const remind = (page: Page, count: number) =>
    page.waitForFunction((expected) => (document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-reminders')?.shadowRoot?.querySelectorAll('li').length ?? 0) === expected, {}, count);
  const systemShows = (page: Page): Promise<{ title: string; body: string; closed: boolean }[]> => page.evaluate(() => nmShown.map(({ title, body, closed }) => ({ title, body, closed })));
  /** What the open event says. */
  const eventText = async (page: Page): Promise<string> => {
    const heading = await page.waitForSelector(`${CALENDAR}dialog[open] nm-event-view >>> h2`);
    return clean((await heading?.evaluate((element) => (element.getRootNode() as ShadowRoot).textContent)) ?? '');
  };
  /** The accessible name of what has the focus, through the shadow trees. */
  const focusedName = (page: Page): Promise<string> =>
    page
      .evaluate(() => {
        let element = document.activeElement;
        while (element?.shadowRoot?.activeElement != null) element = element.shadowRoot.activeElement;
        return element?.getAttribute('aria-label') ?? element?.textContent ?? '';
      })
      .then(clean);

  it('reminds of events in the page and by the system, until the user answers (5.1)', async () => {
    // Four seconds before both alarms ring: they do when the minute comes, or as soon as the events are there.
    const { page, errors } = await signedIn('08:44:56');
    await openPreferences(page);
    await page.select(`${PREFERENCES}select.reminders`, 'system');
    await (await page.waitForSelector(`${PREFERENCES}button.allow`))?.click();
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-preferences')?.shadowRoot?.querySelector('button.allow') === null);
    await page.keyboard.press('Escape');
    await remind(page, 2);
    expect(await reminders(page)).toEqual([expect.stringMatching(/^Dentist Tue, 2 March, 09:00.* · in 15 minutes · Main street$/u), expect.stringMatching(/^School concert Tue, 2 March, 09:30.* · in 45 minutes · Main street$/u)]);
    expect(clean(await page.$eval(`${REMINDERS}.announced`, (region) => region.textContent))).toContain('Reminder: Dentist');
    expect(await screenProblems(page)).toEqual([]);

    // The alarms may have rung before the permission was given.
    const before = await systemShows(page);
    if (before.length > 0) {
      expect(before.map(({ title }) => title)).toEqual(['Dentist', 'School concert']);
      expect(before[0]?.body).toContain('Main street');
    }

    // The focus goes from a reminder dismissed to the next, and to the navigation after the last.
    await (await page.waitForSelector(`${REMINDERS}button.dismiss`))?.click();
    await remind(page, 1);
    expect(await reminders(page)).toEqual([expect.stringContaining('School concert')]);
    expect(await focusedName(page)).toBe('Dismiss the reminder of School concert');
    if (before.length > 0) expect((await systemShows(page)).map(({ closed }) => closed)).toEqual([true, false]);
    await page.keyboard.press('Enter');
    await remind(page, 0);
    expect(await focusedName(page)).toBe('Calendar');

    // Dismissed for good on this browser; the events are untouched.
    await page.reload();
    await page.waitForSelector(`${SHELL}nm-calendar`);
    await refreshed(page);
    await goTo(page, '2027-03-02');
    await openEvent(page, 'Dentist');
    expect(await reminders(page)).toEqual([]);
    expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('goes from a reminder to its event, from the contacts too', async () => {
    const { page, errors } = await signedIn('08:50:00');
    await remind(page, 2);
    // They rang five minutes before the page was there: no news for the system.
    expect(await systemShows(page)).toEqual([]);
    await page.evaluate(() => { location.hash = '#contacts'; });
    await page.waitForSelector(`${SHELL}nm-contacts`);
    await (await page.waitForSelector(`${REMINDERS}li:nth-child(2) button.show`))?.click();
    await page.waitForSelector(`${CALENDAR}dialog[open]`);
    expect(await eventText(page)).toContain('School concert');
    expect(await page.evaluate(() => location.hash)).toBe('#calendar');
    await remind(page, 1);
    expect(errors).toEqual([]);
  });

  it('puts a calendar in the background: paler, without reminders, on the server (5.1, R-PROTO-50)', async () => {
    const { page, errors } = await signedIn('08:50:00');
    await goTo(page, '2027-03-02');
    await (await page.waitForSelector(`${CALENDAR}.view-month`))?.click();
    await remind(page, 2);
    await (await page.waitForSelector(`${CALENDAR}.show-options`))?.click();
    await (await page.waitForSelector(`${CALENDAR}fieldset.background input[value$="/home"], ${CALENDAR}fieldset.background input[value*="/home"]`))?.click();
    await remind(page, 1);
    expect(await reminders(page)).toEqual([expect.stringContaining('Dentist')]);
    // Without the options, a day has room for its events.
    await page.click(`${CALENDAR}.show-options`);
    const behind = await page.waitForFunction(() => {
      const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('.view')?.shadowRoot;
      const entries = [...(view?.querySelectorAll('.entry.background') ?? [])];
      return entries.length > 0 && entries.map((entry) => entry.textContent);
    });
    expect(((await behind.jsonValue()) || []).map(clean)).toEqual([expect.stringContaining('School concert')]);
    expect(await screenProblems(page)).toEqual([]);

    // The choice comes back from the server on another browser.
    await context.close();
    context = await browser.createBrowserContext();
    const other = await signedIn('08:50:00');
    await remind(other.page, 1);
    expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
    expect([...errors, ...other.errors]).toEqual([]);
  });

  it('goes on being read offline, and says so (5.3)', async () => {
    const { page } = await signedIn('08:30:00');
    await goTo(page, '2027-03-02');
    await page.setOfflineMode(true);
    const offline = await page.waitForSelector(`${STATUS}.offline`);
    expect(clean((await offline?.evaluate((element) => element.textContent)) ?? '')).toMatch(/^This browser is offline\. .* What you see dates from \d{1,2}:\d{2}\.$/u);
    expect(await screenProblems(page)).toEqual([]);
    const before = methods.length;
    await openEvent(page, 'Dentist');
    expect(await eventText(page)).toContain('Main street');
    await page.keyboard.press('Escape');
    expect(methods.length).toBe(before);

    // A refresh asked for meanwhile fails, and changes nothing on screen.
    await (await page.waitForSelector(`${STATUS}button`))?.click();
    await refreshed(page);
    expect(await page.$(`${STATUS}.offline`)).not.toBeNull();
    expect(await page.$(`${STATUS}.failure`)).toBeNull();

    await page.setOfflineMode(false);
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sync-status')?.shadowRoot?.querySelector('.offline, .failure') === null);
  });

  it('reads contacts offline', async () => {
    const opened = await openApplication(context, applicationUrl, { prepare: prepare(methods) });
    const { page } = opened;
    const alice = server.accounts.find(({ user }) => user === 'alice');
    await submitForm(page, { username: 'alice', password: alice?.password ?? '' });
    await page.waitForSelector(`${SHELL}nm-calendar`);
    await refreshed(page);
    await page.setOfflineMode(true);
    await page.waitForSelector(`${STATUS}.offline`);
    await page.evaluate(() => { location.hash = '#contacts'; });
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-list')?.shadowRoot?.querySelector('[role="option"]') != null);
    await open(page, 'Ada Lovelace');
    expect(await page.$(`${STATUS}.offline`)).not.toBeNull();
    await page.setOfflineMode(false);
  });

  it('says that a part of it cannot be fetched, and shows the other (9.4, R-EMB-8)', async () => {
    const files = { missing: /define-calendar-/u };
    let asked = '';
    const { page } = await openApplication(context, applicationUrl, {
      prepare: async (opened) => {
        opened.on('request', (request) => {
          if (files.missing.test(request.url())) asked = request.url();
        });
        await prepare(methods, files)(opened);
      },
    });
    const alice = server.accounts.find(({ user }) => user === 'alice');
    await submitForm(page, { username: 'alice', password: alice?.password ?? '' });
    const alert = await page.waitForSelector(`${SHELL}main .alert`);
    expect(clean((await alert?.evaluate((element) => element.textContent)) ?? '')).toBe('This part of the application could not be fetched. Reload the page, then try again.');
    expect(await screenProblems(page)).toEqual([]);
    await page.evaluate(() => { location.hash = '#contacts'; });
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-list')?.shadowRoot?.querySelector('[role="option"]') != null);
    await open(page, 'Ada Lovelace');
    expect(await page.$(`${SHELL}main .alert`)).toBeNull();

    // When the user comes back, the message goes, if the browser asks again for what did not come. Firefox ESR 153 does not, until the page is reloaded.
    files.missing = /^$/u;
    const comes = await page.evaluate(`import(${JSON.stringify(asked)}).then(() => true, () => false)`);
    await page.evaluate(() => { location.hash = '#calendar'; });
    if (comes === true) {
      await page.waitForSelector(`${SHELL}nm-calendar >>> h2`);
      await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('main .alert') === null);
    } else {
      await page.waitForSelector(`${SHELL}main .alert`);
    }
  });
});
