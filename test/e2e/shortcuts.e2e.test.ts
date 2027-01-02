// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M16, in the browser (R-UX-16): a single key does what a button does, and
// nothing that the button asks first is skipped; none acts while the user
// types, in a dialog or a menu, with Ctrl or Alt, or once a preference has
// turned them off. The keyboards themselves are in apps/web/test.

import type { Browser, BrowserContext, KeyInput, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { screenProblems } from './accessibility.js';
import { clean, open, refreshed } from './contact-helpers.js';
import { editorOpen, focused, goTo, openEvent, withLookups } from './event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, openPreferences, PREFERENCES, prepare, submitForm, WRITE_METHODS } from './sign-in-helpers.js';

const targets = await browserTargets();
const stack = referenceServer();
const found = stack.accounts.find(({ user }) => user === 'wanda');
if (found === undefined) throw new Error('No account wanda.');
const wanda = found;

const SHELL = 'nm-shell >>> ';
const CALENDAR = `${SHELL}nm-calendar >>> `;
const CONTACTS = `${SHELL}nm-contacts >>> `;
const LIST = `${SHELL}nm-shortcuts >>> dialog`;
const TODAY = Temporal.Now.plainDateISO('Europe/Paris').toString();
const EVENT = `${wanda.calendarHome}work/tea.ics`;

const textOf = async (path: string): Promise<string | undefined> => {
  const answer = await dav(`${stack.origin}${path}`, { method: 'GET', credentials: wanda });
  return answer.status === 200 ? answer.text() : undefined;
};

describe.each(targets)('The keyboard shortcuts, in $label', (target) => {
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
    context = await browser.createBrowserContext();
    for (const path of [`${wanda.calendarHome}work/`, `${wanda.addressbookHome}people/`]) await dav(`${stack.origin}${path}`, { method: 'DELETE', credentials: wanda });
    await seedAccount({ origin: stack.origin, calendarHome: wanda.calendarHome, addressbookHome: wanda.addressbookHome, credentials: wanda }, [
      { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT'], items: [] },
      { name: 'people', kind: 'addressbook', displayName: 'People', items: [] },
    ]);
    const put = async (path: string, type: string, ...lines: readonly string[]): Promise<void> => {
      expect((await dav(`${stack.origin}${path}`, { method: 'PUT', credentials: wanda, body: [...lines, ''].join('\r\n'), headers: { 'Content-Type': type } })).status).toBe(201);
    };
    await put(EVENT, 'text/calendar', 'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A client//EN', 'BEGIN:VEVENT', 'UID:tea', 'DTSTAMP:20270101T000000Z', `DTSTART;TZID=Europe/Paris:${TODAY.replaceAll('-', '')}T100000`, 'DURATION:PT1H', 'SUMMARY:Tea', 'END:VEVENT', 'END:VCALENDAR');
    for (const [given, family] of [['Marie', 'Curie'], ['Lise', 'Meitner'], ['Emmy', 'Noether']] as const) {
      await put(`${wanda.addressbookHome}people/${given.toLowerCase()}.vcf`, 'text/vcard', 'BEGIN:VCARD', 'VERSION:3.0', `UID:${given}`, `FN:${given} ${family}`, `N:${family};${given};;;`, 'END:VCARD');
    }
  });
  afterEach(async () => {
    await context.close();
  });

  async function signedIn(section = '#calendar') {
    methods = [];
    const { page, errors } = await openApplication(context, `${applicationUrl}${section}`, {
      prepare: async (blank) => {
        await blank.setViewport({ width: 1280, height: 900 });
        await prepare(methods)(blank);
        await withLookups(blank);
      },
    });
    await submitForm(page, { username: wanda.user, password: wanda.password });
    await page.waitForSelector(section === '#calendar' ? `${CALENDAR}.view` : `${CONTACTS}nm-contact-list >>> [role="option"]`);
    await refreshed(page);
    return {
      page,
      /** What was written, which is nothing unless a test says so. */
      written: () => methods.filter((method) => WRITE_METHODS.has(method)),
      unharmed: async () => {
        expect(await violations(page)).toEqual([]);
        expect(errors).toEqual([]);
      },
    };
  }

  const key = async (page: Page, name: KeyInput, held?: KeyInput): Promise<void> => {
    if (held !== undefined) await page.keyboard.down(held);
    await page.keyboard.press(name);
    if (held !== undefined) await page.keyboard.up(held);
  };
  const title = (page: Page) => page.$eval(`${CALENDAR}.toolbar h2`, (heading) => heading.textContent).then(clean);
  const view = (page: Page) => page.$eval(`${CALENDAR}.segments [aria-pressed="true"]`, (button) => /view-(\w+)/u.exec(button.className)?.[1]);
  const shows = (page: Page, read: (page: Page) => Promise<string | undefined>, wanted: string | RegExp) =>
    vi.waitFor(async () => {
      expect(await read(page)).toMatch(wanted);
    }, 10_000);
  const contact = (page: Page) => page.$eval(`${CONTACTS}nm-contact-view >>> h2`, (heading) => heading.textContent).then(clean, () => undefined);
  const section = (page: Page) => page.$eval(`${SHELL}nav [aria-current]`, (link) => link.textContent).then(clean);

  it('go through the calendar as its buttons do, and lose no focus', async () => {
    const { page, written, unharmed } = await signedIn();
    for (const [letter, name] of [['d', 'day'], ['w', 'week'], ['x', 'weeks'], ['a', 'agenda'], ['m', 'month']] as const) {
      await key(page, letter);
      await shows(page, view, new RegExp(`^${name}$`, 'u'));
      await vi.waitFor(async () => { expect(await focused(page)).not.toBe(''); });
    }
    const now = await title(page);
    await key(page, 'j');
    await vi.waitFor(async () => { expect(await title(page)).not.toBe(now); });
    const next = await title(page);
    await key(page, 'j');
    await vi.waitFor(async () => { expect(await title(page)).not.toBe(next); });
    await key(page, 'k');
    await shows(page, title, next);
    await key(page, 't');
    await shows(page, title, now);
    // To the search, where letters are letters again.
    await key(page, '/');
    await page.keyboard.type('tcj?');
    expect(await page.$eval(`${CALENDAR}.search input`, (input) => input.value)).toBe('tcj?');
    expect(await page.$(`${LIST}[open]`)).toBeNull();
    await key(page, 'Escape');
    expect(written()).toEqual([]);
    await unharmed();
  });

  it('open the editor, whose fields take the letters, and Ctrl+Enter saves it', async () => {
    const { page, written, unharmed } = await signedIn();
    await key(page, 'c');
    await editorOpen(page, true);
    await vi.waitFor(async () => { expect(await focused(page)).not.toBe(''); });
    await page.keyboard.type('Cadmium');
    expect(written()).toEqual([]);
    await key(page, 'Enter', 'Control');
    await editorOpen(page, false);
    expect(written()).toEqual(['PUT']);
    await page.waitForSelector(`${CALENDAR}.view >>> ::-p-text(Cadmium)`);
    await unharmed();
  });

  it('edit and delete the event that is open, after the usual question', async () => {
    const { page, written, unharmed } = await signedIn();
    await goTo(page, TODAY);
    // Nothing is open yet.
    await key(page, 'e');
    await key(page, 'Delete');
    expect(await page.$(`${CALENDAR}dialog`)).toBeNull();
    await openEvent(page, 'Tea');
    // Over the event, the page behind is not for the keys.
    await key(page, 'd');
    await key(page, 'c');
    expect(await view(page)).not.toBe('day');
    await editorOpen(page, false);
    await key(page, 'Delete');
    await page.waitForSelector(`${CALENDAR}dialog .question`);
    await key(page, 'e');
    await key(page, 'Delete');
    expect(await page.$(`${CALENDAR}dialog .question`)).not.toBeNull();
    expect(written()).toEqual([]);
    await key(page, 'Escape');
    await page.waitForSelector(`${CALENDAR}dialog`, { hidden: true });
    await openEvent(page, 'Tea');
    await key(page, 'e');
    await editorOpen(page, true);
    expect(written()).toEqual([]);
    expect(await textOf(EVENT)).toContain('SUMMARY:Tea');
    await unharmed();
  });

  it('go through the contacts, edit, and ask before they delete', async () => {
    const { page, written, unharmed } = await signedIn('#contacts');
    await key(page, 'j');
    await shows(page, contact, 'Marie Curie');
    await key(page, 'j');
    await shows(page, contact, 'Lise Meitner');
    await key(page, 'k');
    await shows(page, contact, 'Marie Curie');
    await key(page, 'e');
    await page.waitForSelector(`${CONTACTS}nm-contact-editor >>> form`);
    await key(page, 'Escape');
    await page.waitForSelector(`${CONTACTS}nm-contact-view >>> h2`);
    await key(page, 'Delete');
    await page.waitForSelector(`${CONTACTS}dialog[open] .confirm-delete`);
    await key(page, 'j');
    await key(page, 'g');
    expect(await section(page)).toBe('Contacts');
    await key(page, 'Escape');
    await page.waitForSelector(`${CONTACTS}dialog`, { hidden: true });
    // Those chosen together, too.
    await (await page.waitForSelector(`${CONTACTS}.select-several`))?.click();
    await (await page.waitForSelector(`${CONTACTS}.select-all`))?.click();
    await page.waitForSelector(`${CONTACTS}.several .names`);
    await key(page, 'Delete');
    expect(clean(await page.$eval(`${CONTACTS}dialog[open] #delete-question`, (line) => line.textContent))).toContain('(3)');
    expect(written()).toEqual([]);
    await key(page, 'Escape');
    await page.waitForSelector(`${CONTACTS}dialog`, { hidden: true });
    await key(page, 'c');
    await page.waitForSelector(`${CONTACTS}nm-contact-editor >>> form`);
    await unharmed();
  });

  it('are joined by Escape, which does what "Cancel" does, and loses nothing unasked', async () => {
    const { page, written, unharmed } = await signedIn();
    const EDITOR = `${CALENDAR}nm-event-editor >>> `;
    const titled = () => page.$eval(`${EDITOR}[data-field="summary"]`, (input) => (input as HTMLInputElement).value);
    await key(page, 'c');
    await editorOpen(page, true);
    await key(page, 'Escape');
    await editorOpen(page, false);
    await vi.waitFor(async () => { expect(await focused(page)).not.toBe(''); });
    await key(page, 'c');
    await editorOpen(page, true);
    await page.type(`${EDITOR}[data-field="summary"]`, 'Cadmium');
    // The question is asked, and the key that asks it does not answer it.
    await key(page, 'Escape');
    await page.waitForSelector(`${EDITOR}dialog[open] #discard-question`);
    await new Promise((resolve) => { setTimeout(resolve, 300); });
    expect(await page.$(`${EDITOR}dialog[open]`)).not.toBeNull();
    // Escape is "Keep editing" there; the focus is back in the field.
    await key(page, 'Escape');
    await page.waitForSelector(`${EDITOR}dialog`, { hidden: true });
    await page.keyboard.type('!');
    expect(await titled()).toBe('Cadmium!');
    // In another field, the key is for what is typed there; a window this large keeps the search beside the form (5.1).
    await page.setViewport({ width: 1500, height: 900 });
    await page.type(`${CALENDAR}.search input`, 'tea');
    await key(page, 'Escape');
    await key(page, 'Escape');
    expect(await page.$(`${EDITOR}dialog`)).toBeNull();
    expect(await titled()).toBe('Cadmium!');
    // With the focus nowhere, it is for the editor.
    await page.$eval(`${CALENDAR}.search input`, (input) => { input.blur(); });
    await key(page, 'Escape');
    await (await page.waitForSelector(`${EDITOR}dialog[open] .actions button`))?.click();
    await editorOpen(page, false);
    expect(written()).toEqual([]);
    // Among the contacts, it ends the choice of several too, wherever the focus is.
    await key(page, 'g');
    await (await page.waitForSelector(`${CONTACTS}.select-several`))?.click();
    await (await page.waitForSelector(`${CONTACTS}.select-all`))?.click();
    await page.waitForSelector(`${CONTACTS}.several .names`);
    await key(page, 'Escape');
    await page.waitForSelector(`${CONTACTS}.several`, { hidden: true });
    await unharmed();
  });

  it('leave Escape to the choices of a field while they are unfolded', async () => {
    const { page, unharmed } = await signedIn();
    for (const field of ['select[data-field="repeat"]', 'input[data-field="start-date"]']) {
      const selector = `${CALENDAR}nm-event-editor >>> ${field}`;
      const unfolded = () => page.$eval(selector, (element) => element.matches(':open'));
      await key(page, 'c');
      await editorOpen(page, true);
      await page.$eval(selector, (element) => {
        (element as HTMLInputElement).focus();
        (element as HTMLInputElement).showPicker();
      });
      await vi.waitFor(async () => { expect(await unfolded()).toBe(true); });
      await key(page, 'Escape');
      await new Promise((resolve) => { setTimeout(resolve, 300); });
      await editorOpen(page, true);
      // A key that a program presses does not reach the list that Firefox draws for a select.
      if (field.startsWith('select')) await page.$eval(selector, (element) => { (element as HTMLSelectElement).blur(); });
      await vi.waitFor(async () => { expect(await unfolded()).toBe(false); });
      await key(page, 'Escape');
      await editorOpen(page, false);
    }
    await unharmed();
  });

  it('go from one part to the other, refresh, and show their list, which names every key', async () => {
    const { page, unharmed } = await signedIn();
    await key(page, 'g');
    await shows(page, section, 'Contacts');
    await page.waitForSelector(`${CONTACTS}nm-contact-list >>> [role="option"]`);
    await open(page, 'Lise Meitner');
    await key(page, 'g');
    await shows(page, section, 'Calendar');
    const before = methods.length;
    await key(page, 'r');
    await vi.waitFor(() => { expect(methods.length).toBeGreaterThan(before); });
    await refreshed(page);
    await key(page, '?');
    await page.waitForSelector(`${LIST}[open]`);
    const keys = await page.$$eval(`${LIST} tbody th`, (cells) => cells.map((cell) => cell.textContent)).then((all) => all.map(clean));
    expect(keys).toEqual(['c', 'e', 'Delete', '/', 'j', 'k', 't', 'd', 'w', 'm', 'x', 'a', 'g', 'r', '?', 'Ctrl + Enter', 'Esc', 'Ctrl + Z']);
    expect(await screenProblems(page)).toEqual([]);
    await key(page, 'g');
    await key(page, 'Escape');
    await page.waitForSelector(`${LIST}[open]`, { hidden: true });
    expect(await section(page)).toBe('Calendar');
    // From the menu as well, which gets the focus back.
    await page.click(`${SHELL}.open-account`);
    await key(page, 'd');
    await (await page.waitForSelector(`${SHELL}#account .shortcuts`, { visible: true }))?.click();
    await page.waitForSelector(`${LIST}[open]`);
    await key(page, 'Escape');
    await page.waitForSelector(`${LIST}[open]`, { hidden: true });
    expect(await focused(page)).toContain('wanda');
    expect(await view(page)).not.toBe('day');
    await unharmed();
  });

  it('leave the keys of the browser alone', async () => {
    const { page, unharmed } = await signedIn();
    const taken = await page.evaluate(() => {
      const send = (init: KeyboardEventInit): boolean => !document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, composed: true, cancelable: true, ...init }));
      const letters = Array.from('cetjkdwmxagr');
      const held = [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }];
      return {
        held: letters.flatMap((name) => held.map((modifier) => send({ key: 'shiftKey' in modifier ? name.toUpperCase() : name, code: `Key${name.toUpperCase()}`, ...modifier }))).some(Boolean),
        others: ['Tab', 'Enter', ' ', 'Backspace', 'F5', 'ArrowDown', 'PageDown', 'b', "'"].map((name) => send({ key: name })).some(Boolean),
        // A Ukrainian "d" and a Persian one: by their place.
        ukrainian: send({ key: 'в', code: 'KeyD' }),
        persian: send({ key: 'ص', code: 'KeyW' }),
      };
    });
    expect(taken).toEqual({ held: false, others: false, ukrainian: true, persian: true });
    await shows(page, view, 'week');
    await unharmed();
  });

  it('are named by the buttons, until a preference turns them off, which the server keeps (R-PROTO-50)', async () => {
    const { page, unharmed } = await signedIn();
    const hint = (selector: string) => page.$eval(selector, (button) => ['title', 'aria-keyshortcuts'].map((name) => button.getAttribute(name))).then((all) => all.map((text) => text && clean(text)));
    const named = async () => ({
      new: await hint(`${CALENDAR}.new-event`),
      later: await hint(`${CALENDAR}.later`),
      refresh: await hint(`${SHELL}nm-sync-status >>> button`),
      contacts: await hint(`${SHELL}nav a:not([aria-current])`),
    });
    const later = (await page.$eval(`${CALENDAR}.later`, (button) => button.ariaLabel)) ?? '';
    expect(await named()).toEqual({ new: ['Shortcut: c', 'c'], later: [`${later} (j)`, 'j'], refresh: ['Ask the server for what has changed (r)', 'r'], contacts: ['Shortcut: g', 'g'] });
    await openPreferences(page);
    const box = `${SHELL}nm-preferences >>> .shortcuts input`;
    expect(await page.$eval(box, (input) => input.checked)).toBe(true);
    await page.click(box);
    await key(page, 'Escape');
    await vi.waitFor(async () => { expect(await named()).toEqual({ new: [null, null], later: [later, null], refresh: ['Ask the server for what has changed', null], contacts: [null, null] }); });
    const before = await view(page);
    for (const name of ['c', 'd', 'a', 'g', '?', '/'] as const) await key(page, name);
    expect([await view(page), await section(page), await page.$(`${LIST}[open]`)]).toEqual([before, 'Calendar', null]);
    await editorOpen(page, false);
    await vi.waitFor(() => { expect(methods).toContain(PREFERENCES); });
    // Escape is no letter: nobody says it by mistake, and every dialog has it.
    await page.click(`${CALENDAR}.new-event`);
    await editorOpen(page, true);
    await key(page, 'Escape');
    await editorOpen(page, false);
    // The list is still in the menu, and says so.
    await page.click(`${SHELL}.open-account`);
    await (await page.waitForSelector(`${SHELL}#account .shortcuts`, { visible: true }))?.click();
    expect(clean(await page.$eval(`${LIST}[open] #about`, (line) => line.textContent))).toBe('These shortcuts are turned off. The preferences turn them on.');
    await unharmed();
  });
});
