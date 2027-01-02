// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The last change taken back (R-UX-8), of an event and of a contact, by the
// button and by the keys; never over what another client has written since.

import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { screenProblems, stickingOut } from './accessibility.js';
import { clean, open as openContact, waitForCount } from './contact-helpers.js';
import { chord, daySpot, dialogText, drag, editorOpen, entryCount, entrySpot, focused, goTo, notice, noticeText, openEvent, press, retype, withLookups } from './event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, prepare, submitForm, type Interception } from './sign-in-helpers.js';

const targets = await browserTargets();
const stack = referenceServer();
const found = stack.accounts.find(({ user }) => user === 'olga');
if (found === undefined) throw new Error('No account olga.');
const olga = found;
const REVIEW = `${olga.calendarHome}work/review.ics`;
const STAND_UP = `${olga.calendarHome}work/stand-up.ics`;
const LISE = `${olga.addressbookHome}people/lise.vcf`;
const UNDO = 'nm-shell >>> nm-calendar >>> .notice .undo';
const CONTACTS = 'nm-shell >>> nm-contacts >>>';

const calendar = (...lines: readonly string[]): string => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A client//EN', 'BEGIN:VEVENT', ...lines, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
const review = calendar('UID:review', 'DTSTAMP:20270101T000000Z', 'DTSTART;TZID=Europe/Paris:20270210T100000', 'DTEND;TZID=Europe/Paris:20270210T110000', 'SUMMARY:Project review', 'X-ANOTHER;P=1:kept');
const standUp = calendar('UID:stand-up', 'DTSTAMP:20270101T000000Z', 'DTSTART;TZID=Europe/Paris:20270208T093000', 'DURATION:PT15M', 'RRULE:FREQ=DAILY;COUNT=5', 'SUMMARY:Stand-up');
const lise = ['BEGIN:VCARD', 'VERSION:3.0', 'UID:lise', 'FN:Lise Meitner', 'N:Meitner;Lise;;;', 'EMAIL:lise@example.org', 'X-ANOTHER:kept', 'END:VCARD', ''].join('\r\n');

const get = async (path: string): Promise<{ readonly status: number; readonly text: string }> => {
  const answer = await dav(`${stack.origin}${path}`, { method: 'GET', credentials: olga });
  return { status: answer.status, text: await answer.text() };
};
const put = async (path: string, body: string): Promise<void> => {
  const { status } = await dav(`${stack.origin}${path}`, { method: 'PUT', credentials: olga, body, headers: { 'Content-Type': path.endsWith('.vcf') ? 'text/vcard' : 'text/calendar' } });
  expect([201, 204]).toContain(status);
};
/** The lines of a resource on the server, sorted, without those that every write maintains (R-DATA-9). */
const lines = async (path: string): Promise<string[]> =>
  (await get(path)).text
    .replaceAll(/\r?\n[ \t]/gu, '')
    .split(/\r?\n/u)
    .filter((line) => line !== '' && !/^(?:PRODID|DTSTAMP|LAST-MODIFIED|CREATED|REV|SEQUENCE)[:;]/u.test(line))
    .toSorted();

describe.each(targets)('Undo (R-UX-8), in $label', (target) => {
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
    for (const path of [`${olga.calendarHome}work/`, `${olga.addressbookHome}people/`]) await dav(`${stack.origin}${path}`, { method: 'DELETE', credentials: olga });
    await seedAccount({ origin: stack.origin, calendarHome: olga.calendarHome, addressbookHome: olga.addressbookHome, credentials: olga }, [
      { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT'], items: [] },
      { name: 'people', kind: 'addressbook', displayName: 'People', items: [] },
    ]);
    await put(REVIEW, review);
    await put(STAND_UP, standUp);
    await put(LISE, lise);
  });
  afterEach(async () => {
    await context.close();
  });

  async function start(interception: Interception = {}): Promise<{ readonly page: Page; readonly errors: readonly string[] }> {
    const { page, errors } = await openApplication(context, applicationUrl, {
      prepare: async (blank) => {
        await blank.setViewport({ width: 1280, height: 800 });
        await withLookups(blank);
        await prepare([], interception)(blank);
      },
    });
    await submitForm(page, { username: olga.user, password: olga.password });
    await goTo(page, '2027-02-10');
    return { page, errors };
  }

  const toFriday = async (page: Page): Promise<void> => {
    await drag(page, await entrySpot(page, ['Project review']), await daySpot(page, '2027-02-12'));
    await noticeText(page, 'Project review now takes place Fri, 12 February');
  };

  it('puts back an event that was dragged, by the button, then by the keys', async () => {
    const before = await lines(REVIEW);
    const { page, errors } = await start();
    await toFriday(page);
    expect(await lines(REVIEW)).not.toEqual(before);
    expect(await screenProblems(page)).toEqual([]);
    await page.click(UNDO);
    await notice(page, 'The change was undone.');
    expect(await page.$(UNDO)).toBeNull();
    expect(await lines(REVIEW)).toEqual(before);
    // One more revision, not an older one (R-DATA-9).
    expect((await get(REVIEW)).text).toMatch(/^SEQUENCE:2\r?$/mu);
    await entryCount(page, 'Project review', 1);
    await expect.poll(() => focused(page)).toMatch(/^button .*Project review.*10 February/u);

    await toFriday(page);
    // In a field, the keys take back what was typed there.
    await page.focus('nm-shell >>> nm-calendar >>> input[type=search]');
    await chord(page, 'Control', 'z');
    await page.focus(UNDO);
    expect(await page.$(UNDO)).not.toBeNull();
    expect(await lines(REVIEW)).not.toEqual(before);
    await chord(page, 'Control', 'z');
    await notice(page, 'The change was undone.');
    expect(await lines(REVIEW)).toEqual(before);
    // There is nothing more to take back.
    await chord(page, 'Control', 'z');
    expect(await lines(REVIEW)).toEqual(before);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('gives back what was deleted, and takes back what was edited or created', async () => {
    const [event, series] = [await lines(REVIEW), await lines(STAND_UP)];
    const { page, errors } = await start();
    await openEvent(page, 'Stand-up', '10 February');
    await press(page, 'Delete', 'calendar');
    // "Only this occurrence" is chosen already.
    await dialogText(page, 'calendar', 'Delete Stand-up from Work');
    await press(page, 'Delete', 'calendar');
    await notice(page, 'One occurrence of Stand-up was deleted.');
    await entryCount(page, 'Stand-up', 4);
    // The message is under the days; on a telephone, at the foot of the window.
    const place = () =>
      page.evaluate(() => {
        const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot;
        const [view, message] = ['.view', '.notice'].map((name) => root?.querySelector(name)?.getBoundingClientRect());
        return { under: (message?.top ?? 0) >= (view?.bottom ?? Infinity), inSight: (message?.bottom ?? Infinity) <= innerHeight && (message?.top ?? -1) >= 0 };
      });
    expect(await place()).toEqual({ under: true, inSight: true });
    await page.setViewport({ width: 360, height: 480 });
    expect(await place()).toMatchObject({ inSight: true });
    await page.setViewport({ width: 1280, height: 800 });
    await page.click(UNDO);
    await notice(page, 'The change was undone.');
    await entryCount(page, 'Stand-up', 5);
    expect(await lines(STAND_UP)).toEqual(series);
    await expect.poll(() => focused(page)).toMatch(/^button .*Stand-up.*10 February/u);

    // Moved out of sight by the form, it comes back into sight.
    await openEvent(page, 'Project review');
    await press(page, 'Edit', 'calendar');
    await editorOpen(page, true);
    await retype(page, 'Start date', '04/14/2027');
    await press(page, 'Save');
    await notice(page, 'The event was saved.');
    await entryCount(page, 'Stand-up', 0);
    await page.click(UNDO);
    await notice(page, 'The change was undone.');
    await entryCount(page, 'Stand-up', 5);
    await expect.poll(() => focused(page)).toMatch(/^button .*Project review.*10 February/u);
    expect(await lines(REVIEW)).toEqual(event);
    expect(errors).toEqual([]);
  });

  it('writes nothing over what another client has written, and can be asked again after a failure', async () => {
    let refused = 0;
    const { page } = await start({
      dav: (method, path) => {
        if (method !== 'PUT' || path !== REVIEW || refused !== 1) return undefined;
        refused = 2;
        return { status: 503 };
      },
    });
    await toFriday(page);
    refused = 1;
    const moved = await lines(REVIEW);
    await page.click(UNDO);
    await page.waitForSelector('nm-shell >>> nm-calendar >>> .notice[data-alert] .undo');
    expect(await lines(REVIEW)).toEqual(moved);
    await page.setViewport({ width: 320, height: 640 });
    expect(await stickingOut(page)).toEqual([]);
    await page.setViewport({ width: 1280, height: 800 });
    await page.click(UNDO);
    await notice(page, 'The change was undone.');

    await toFriday(page);
    await put(REVIEW, review.replace('Project review', 'Theirs'));
    const theirs = await lines(REVIEW);
    await page.click(UNDO);
    await notice(page, 'Another change was made elsewhere meanwhile, so nothing was undone.');
    expect(await lines(REVIEW)).toEqual(theirs);
    await entryCount(page, 'Theirs', 1);
  });

  it('gives back a contact, as it was', async () => {
    const before = await lines(LISE);
    const { page, errors } = await start();
    await page.click('nm-shell >>> nav a:not([aria-current])');
    await waitForCount(page, '1 contact');
    await openContact(page, 'Lise Meitner');
    const pressed = async (text: string): Promise<void> => {
      for (const candidate of await page.$$(`${CONTACTS} .contact-actions button`)) if (clean(await candidate.evaluate((element) => element.textContent)) === text) await candidate.click();
    };
    await pressed('Delete');
    await (await page.waitForSelector(`${CONTACTS} dialog[open] .confirm-delete`))?.click();
    await waitForCount(page, '0 contacts');
    expect((await get(LISE)).status).toBe(404);
    await (await page.waitForSelector(`${CONTACTS} .notice .undo`))?.click();
    await waitForCount(page, '1 contact');
    expect(await lines(LISE)).toEqual(before);
    await page.waitForSelector(`${CONTACTS} nm-contact-view >>> a[href="mailto:lise@example.org"]`);
    await expect.poll(() => focused(page)).toBe('button Edit');
    expect(await page.$(`${CONTACTS} .notice .undo`)).toBeNull();
    expect(errors).toEqual([]);
  });
});
