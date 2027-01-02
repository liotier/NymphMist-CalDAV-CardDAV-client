// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M8, accessibility (5.6): every screen, with the keyboard alone, on a narrow
// window, in the dark, in the three languages; where the focus goes, and what
// is said without being asked. What a screen reader makes of it is heard, not
// tested: docs/development/acceptance/m8.md.
//
// The account "hedy" gets fresh collections first.

import { fileURLToPath } from 'node:url';
import type { Browser, BrowserContext, KeyInput, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { screenProblems, focusedStop, heard, listen, outOfLine, stickingOut, tabStops } from './accessibility.js';
import { refreshed } from './contact-helpers.js';
import { chord, focusEntry, goTo, withLookups } from './event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { giveAnother } from './import-helpers.js';
import { applicationUrl, outcome, prepare, submitForm, type Interception } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const hedy = (() => {
  const found = server.accounts.find((a) => a.user === 'hedy');
  if (found === undefined) throw new Error('No account hedy.');
  return found;
})();

const SHELL = 'nm-shell >>> ';
const CALENDAR = `${SHELL}nm-calendar >>> `;
const EVENT_EDITOR = `${CALENDAR}nm-event-editor >>> `;
const CONTACTS = `${SHELL}nm-contacts >>> `;
const CONTACT_EDITOR = `${CONTACTS}nm-contact-editor >>> `;
const LIST = `${CONTACTS}nm-contact-list >>> .list`;
const COLLECTIONS = `${SHELL}nm-collection-list >>> `;
const PREFERENCES = `${SHELL}nm-preferences >>> `;
const IMPORT = `${SHELL}nm-import-dialog >>> `;

const TWO_CARDS = fileURLToPath(new URL('../fixtures/corpus/two-vcards.vcf', import.meta.url));

/** A Friday with two events, one of them repeating. */
const DAY = '2026-12-18';

async function reset(): Promise<void> {
  for (const url of [`${hedy.calendarHome}work/`, `${hedy.calendarHome}home/`, `${hedy.addressbookHome}friends/`, `${hedy.addressbookHome}family/`].map((path) => `${server.origin}${path}`)) {
    // Radicale 3.9 answers 500, not 404, to the DELETE of a collection that does not exist: look first.
    if ((await dav(url, { method: 'PROPFIND', credentials: hedy, headers: { Depth: '0' } })).status !== 404) await dav(url, { method: 'DELETE', credentials: hedy });
  }
  await seedAccount({ origin: server.origin, calendarHome: hedy.calendarHome, addressbookHome: hedy.addressbookHome, credentials: hedy }, [
    { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT', 'VTODO'], items: ['event-single.ics', 'event-recurring.ics', 'task-in-mixed-calendar.ics'] },
    { name: 'home', kind: 'calendar', displayName: 'Home', color: '#2E7D32', components: ['VEVENT'], items: [] },
    { name: 'friends', kind: 'addressbook', displayName: 'Friends', items: ['contact-v3.vcf', '../corpus/vcard4-group.vcf'] },
    { name: 'family', kind: 'addressbook', displayName: 'Family', items: ['../corpus/vcard4-contact.vcf'] },
  ]);
}

const siteIn = (locale: string): Interception => ({
  config: { dav: { mode: 'pinned', base: '/dav/' }, sourceUrl: 'https://example.org/source', defaults: { locale, timeZone: null } },
});

const click = async (page: Page, selector: string): Promise<void> => {
  const element = await page.waitForSelector(selector, { visible: true });
  // Not a click of the mouse: what is scrolled away on a narrow screen is no matter here.
  await element?.evaluate((node) => {
    (node as HTMLElement).focus();
    (node as HTMLElement).click();
  });
};
const shown = async (page: Page, selector: string): Promise<void> => {
  await page.waitForSelector(selector, { visible: true });
};
const gone = async (page: Page, selector: string): Promise<void> => {
  await page.waitForSelector(selector, { hidden: true });
};

/** Every screen of the signed-in application, one after the other. Words are left out: they depend on the language. */
async function everyScreen(page: Page, visit: (screen: string) => Promise<void>): Promise<void> {
  const show = async (section: string) => {
    await page.evaluate((hash) => {
      location.hash = hash;
    }, section);
  };
  /** Where the bar of buttons, which stays in sight, covers nothing: axe-core would take a field half under it for a small target. */
  const toTheEnd = (editor: string) => page.$eval(`${editor}form`, (form) => { form.scrollIntoView({ block: 'end' }); });
  const dialogClosed = async (root: string) => {
    await page.keyboard.press('Escape');
    await gone(page, `${root}dialog[open]`);
  };
  /** A search that finds nothing, then the field empty again. */
  const foundNothing = async (root: string, nothing: string, screen: string) => {
    await page.type(`${root}input[type="search"]`, 'zzzz');
    await shown(page, nothing);
    await visit(screen);
    await page.$eval(`${root}input[type="search"]`, (input) => { (input as HTMLInputElement).select(); });
    await page.keyboard.press('Backspace');
    await gone(page, nothing);
  };

  await show('#calendar');
  await goTo(page, DAY);
  for (const view of ['month', 'weeks', 'week', 'day', 'agenda']) {
    await page.evaluate((chosen) => {
      Object.assign(document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar') ?? {}, { chosen });
    }, view);
    await shown(page, `${CALENDAR}.view`);
    await visit(`calendar, ${view}`);
  }
  await foundNothing(CALENDAR, `${CALENDAR}calendar-results`, 'events, none found');
  await click(page, `${CALENDAR}.show-options`);
  await shown(page, `${CALENDAR}#display-options select.zone`);
  await visit('display options of the calendar');
  await page.keyboard.press('Escape');
  await gone(page, `${CALENDAR}#display-options select.zone`);
  await focusEntry(page, 'Stand-up (moved)');
  await page.keyboard.press('Enter');
  await shown(page, `${CALENDAR}dialog[open] nm-event-view >>> h2`);
  await visit('event');
  await click(page, `${CALENDAR}.event-actions .delete`);
  await shown(page, `${CALENDAR}.question.delete`);
  await visit('deletion of an event');
  await dialogClosed(CALENDAR);
  await click(page, `${CALENDAR}.new-event`);
  await shown(page, `${EVENT_EDITOR}form`);
  await toTheEnd(EVENT_EDITOR);
  await visit('event editor');
  await click(page, `${EVENT_EDITOR}.actions button[type="button"]`);
  await gone(page, `${EVENT_EDITOR}form`);

  await show('#contacts');
  await shown(page, `${CONTACTS}nm-contact-list >>> [role="option"]`);
  await visit('contacts');
  await foundNothing(CONTACTS, `${CONTACTS}nm-contact-list >>> .empty`, 'contacts, none found');
  await page.focus(LIST);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await shown(page, `${CONTACTS}nm-contact-view >>> h2`);
  await visit('contact');
  for (const question of ['groups', 'move', 'delete']) {
    await click(page, `${CONTACTS}.contact-actions .${question}`);
    await shown(page, `${CONTACTS}dialog[open]`);
    await visit(`${question} of a contact`);
    await dialogClosed(CONTACTS);
  }
  await click(page, `${CONTACTS}.contact-actions .edit`);
  await shown(page, `${CONTACT_EDITOR}form`);
  await toTheEnd(CONTACT_EDITOR);
  await visit('contact editor');
  await click(page, `${CONTACT_EDITOR}.actions button[type="button"]`);
  await gone(page, `${CONTACT_EDITOR}form`);

  await click(page, `${COLLECTIONS}.new-calendar`);
  await shown(page, `${COLLECTIONS}dialog[open]`);
  await visit('new calendar');
  await dialogClosed(COLLECTIONS);
  await click(page, `${COLLECTIONS}section:nth-of-type(2) .edit`);
  await click(page, `${COLLECTIONS}dialog[open] .delete`);
  await shown(page, `${COLLECTIONS}.confirm-delete`);
  await visit('deletion of a calendar');
  await dialogClosed(COLLECTIONS);
  await click(page, `${COLLECTIONS}.import`);
  await shown(page, `${IMPORT}dialog[open]`);
  await visit('import');
  await giveAnother(page, { path: TWO_CARDS });
  await shown(page, `${IMPORT}button.import`);
  await visit('import, before writing');
  await dialogClosed(IMPORT);
  await click(page, `${SHELL}.open-account`);
  await shown(page, `${SHELL}#account .sign-out`);
  await visit('account');
  // The walk with the Tab key leaves the menu, which closes behind it.
  await page.$eval(`${SHELL}#account`, (menu) => { (menu as HTMLElement).togglePopover(true); });
  await click(page, `${SHELL}#account .preferences`);
  await shown(page, `${PREFERENCES}dialog[open]`);
  await visit('preferences');
  await dialogClosed(PREFERENCES);
}

describe.each(targets)('$label', (target) => {
  let browser: Browser;
  let context: BrowserContext;

  beforeAll(async () => {
    await reset();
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

  async function opened({ width = 1280, height = 900, interception = {}, from = context }: { width?: number; height?: number; interception?: Interception; from?: Pick<BrowserContext, 'newPage'> } = {}): Promise<{ readonly page: Page; readonly errors: readonly string[] }> {
    const application = await openApplication(from, applicationUrl, {
      prepare: async (page) => {
        await listen(page);
        await withLookups(page);
        await prepare([], interception)(page);
      },
    });
    await application.page.setViewport({ width, height });
    await shown(application.page, `${SHELL}nm-sign-in >>> form`);
    return application;
  }

  async function signIn(page: Page): Promise<void> {
    await submitForm(page, { username: hedy.user, password: hedy.password });
    await outcome(page);
    await refreshed(page);
  }

  /** What each screen has against it, those without anything left out. */
  async function against(page: Page, check: () => Promise<readonly string[]>): Promise<Record<string, readonly string[]>> {
    const found: Record<string, readonly string[]> = {};
    await everyScreen(page, async (screen) => {
      const problems = await check();
      if (problems.length > 0) found[screen] = problems;
    });
    return found;
  }

  it('finds nothing against WCAG 2.2 AA on any screen, nothing out of line, and three sizes of text (R-UX-10, R-UX-40, R-UX-42)', async () => {
    const { page, errors } = await opened();
    await submitForm(page, { username: hedy.user, password: 'wrong' });
    await outcome(page);
    expect(await screenProblems(page)).toEqual([]);
    await signIn(page);
    expect(await against(page, () => screenProblems(page))).toEqual({});
    expect(await violations(page)).toEqual([]);
    // The password was refused once.
    expect(errors.filter((error) => !error.includes('401'))).toEqual([]);
  });

  it('finds nothing in the dark either (R-UX-12)', async () => {
    const dark = await launch(target, { timeZone: 'Europe/Paris', dark: true });
    try {
      const { page } = await opened({ from: dark });
      expect(await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)).toBe(true);
      expect(await screenProblems(page)).toEqual([]);
      await signIn(page);
      expect(await against(page, () => screenProblems(page))).toEqual({});
    } finally {
      await dark.close();
    }
  });

  it.each([
    ['wide', 1280, 900],
    ['narrow', 360, 640],
  ])('names, shows and keeps in sight every stop of the Tab key, %s (R-UX-10, R-EMB-6, WCAG 2.2, 2.4.7 and 2.4.11)', async (_name, width, height) => {
    const { page } = await opened({ width, height });
    const problems = async () => {
      const stops = await tabStops(page);
      expect(stops.length).toBeGreaterThan(0);
      return stops.flatMap(({ element, name, problems: list }) => list.map((problem) => `${element} "${name}": ${problem}`));
    };
    expect(await problems()).toEqual([]);
    await signIn(page);
    expect(await against(page, problems)).toEqual({});
  });

  it('lines up what stands on a row of a narrow screen too (R-UX-42)', async () => {
    const { page } = await opened({ width: 360, height: 640 });
    expect(await outOfLine(page)).toEqual([]);
    await signIn(page);
    expect(await against(page, () => outOfLine(page))).toEqual({});
  });

  it.each(['en-GB', 'fr-FR', 'de-DE', 'it-IT', 'es-ES', 'pt-BR'])('needs no scrolling sideways at 320 px in %s, even with the text spaced out (R-UX-30, WCAG 2.2, 1.4.10 and 1.4.12)', async (locale) => {
    const { page } = await opened({ width: 320, height: 640, interception: siteIn(locale) });
    expect(await stickingOut(page)).toEqual([]);
    await signIn(page);
    expect(await against(page, () => stickingOut(page))).toEqual({});
    await page.evaluate(() => {
      const { style } = document.documentElement;
      style.lineHeight = '1.5';
      style.letterSpacing = '0.12em';
      style.wordSpacing = '0.16em';
    });
    expect(await against(page, () => stickingOut(page))).toEqual({});
  });

  /** The name of what has the focus, once it is the one expected; fails with what has it instead. */
  async function focusOn(page: Page, name: string | RegExp): Promise<void> {
    const deadline = Date.now() + 10_000;
    let stop = await focusedStop(page);
    while (!(typeof name === 'string' ? stop?.name === name : name.test(stop?.name ?? '')) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      stop = await focusedStop(page);
    }
    expect(stop?.name).toEqual(typeof name === 'string' ? name : expect.stringMatching(name));
  }
  const press = async (page: Page, ...keys: KeyInput[]) => {
    for (const key of keys) await page.keyboard.press(key);
  };

  /** Nobody types faster than a page comes back from behind a dialog. */
  const pageIsBack = () => new Promise((resolve) => setTimeout(resolve, 150));

  it('signs in, and asks for the password again, without losing the focus or keeping silent (R-UX-14, R-UX-15)', async () => {
    const answers = { refuse: false };
    const { page } = await opened({ interception: { dav: () => (answers.refuse ? { status: 401 } : undefined) } });
    expect(await page.title()).toBe('NymphMist');
    // Nothing is wrong with a field that nobody has filled in yet, although it is required.
    expect(await page.$$eval(`${SHELL}nm-sign-in >>> input`, (fields) => fields.map((input) => input.getAttribute('aria-invalid')).filter((value) => value !== null))).toEqual(['false', 'false']);
    await page.focus(`${SHELL}nm-sign-in >>> input[name="username"]`);
    await page.keyboard.type(hedy.user);
    await press(page, 'Tab');
    await page.keyboard.type('wrong');
    await press(page, 'Enter');
    await heard(page, 'User name or password incorrect. Check them and try again.');
    await focusOn(page, 'Password');
    expect(await page.$eval(`${SHELL}nm-sign-in >>> input[name="password"]`, (input) => input.getAttribute('aria-invalid'))).toBe('true');
    await page.$eval(`${SHELL}nm-sign-in >>> input[name="password"]`, (input) => { input.select(); });
    await page.keyboard.type(hedy.password);
    await press(page, 'Enter');
    await focusOn(page, 'Calendar');
    expect(await page.title()).toBe('Calendar - NymphMist');
    await refreshed(page);

    answers.refuse = true;
    await click(page, `${SHELL}nm-sync-status >>> button`);
    // The password, not "Sign out", which comes after it.
    await shown(page, `${SHELL}dialog[open]`);
    await focusOn(page, 'Password');
    await page.keyboard.type('wrong');
    await press(page, 'Enter');
    await heard(page, 'User name or password incorrect.');
    answers.refuse = false;
    await page.$eval(`${SHELL}nm-sign-in[reauthenticate] >>> input[name="password"]`, (input) => { input.select(); });
    await page.keyboard.type(hedy.password);
    await press(page, 'Enter');
    await gone(page, `${SHELL}dialog[open]`);
    await focusOn(page, 'Refresh');

    await click(page, `${SHELL}.open-account`);
    await click(page, `${SHELL}.sign-out`);
    await focusOn(page, 'User name');
    expect(await page.title()).toBe('NymphMist');
  });

  it('says what becomes of an event, and leaves the focus on it (R-UX-14, R-UX-15)', async () => {
    const { page } = await opened();
    await signIn(page);
    await goTo(page, DAY);
    await click(page, `${CALENDAR}.new-event`);
    await focusOn(page, 'Title');
    await page.keyboard.type('Dentist');
    await press(page, 'Enter');
    await heard(page, 'The event was created in Home.');
    await focusOn(page, /Dentist/u);

    await press(page, 'Enter');
    await shown(page, `${CALENDAR}dialog[open]`);
    expect(await page.$eval(`${CALENDAR}dialog[open]`, (dialog) => dialog.ariaLabel)).toMatch(/Dentist.*18 December 2026/u);
    await focusOn(page, 'Close');
    await press(page, 'Escape');
    await focusOn(page, /Dentist/u);
    await pageIsBack();

    await chord(page, 'Alt', 'ArrowRight');
    await heard(page, '19 December');
    await press(page, 'Enter');
    await heard(page, 'Dentist now takes place');
    await focusOn(page, /Dentist.*19 December/u);

    await press(page, 'Enter');
    await click(page, `${CALENDAR}.event-actions .delete`);
    await focusOn(page, 'Keep it');
    await click(page, `${CALENDAR}.question .confirm`);
    await heard(page, 'Dentist was deleted.');
    expect(await focusedStop(page)).toBeDefined();

    // A day opened from the month is the one that has the focus in its own view.
    await focusEntry(page, 'Project review');
    await press(page, 'ArrowUp');
    await focusOn(page, /11 December/u);
    await press(page, 'Enter');
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('calendar-days') != null);
    await focusOn(page, /11 December/u);

    await page.type(`${CALENDAR}input[type="search"]`, 'review');
    await heard(page, '1 event found');
  });

  it('says what becomes of a contact, and leaves the focus on it (R-UX-14, R-UX-15)', async () => {
    const { page } = await opened();
    await signIn(page);
    await page.evaluate(() => {
      location.hash = '#contacts';
    });
    await shown(page, `${CONTACTS}nm-contact-list >>> [role="option"]`);
    await page.type(`${CONTACTS}input[type="search"]`, 'henri');
    await heard(page, '1 of 2 contacts');
    await page.$eval(`${CONTACTS}input[type="search"]`, (input) => { input.select(); });
    await press(page, 'Backspace');
    await heard(page, '2 contacts');
    // Several address books: the one of a contact is said after its name.
    await page.focus(LIST);
    await press(page, 'End');
    expect(await page.$eval(`${LIST} [aria-selected="true"]`, (option) => option.textContent.replaceAll(/[^\p{L} ]/gu, ' ').replaceAll(/\s+/gu, ' ').trim())).toMatch(/^Henri Poincaré .*In Friends$/u);
    await press(page, 'Enter');
    await focusOn(page, 'Henri Poincaré');

    await click(page, `${CONTACTS}.contact-actions .edit`);
    await focusOn(page, 'Given name');
    await page.keyboard.type('x');
    await press(page, 'Enter');
    await heard(page, 'Saved.');
    await focusOn(page, 'Edit');
    await click(page, `${CONTACTS}.contact-actions .edit`);
    await focusOn(page, 'Given name');
    await click(page, `${CONTACT_EDITOR}.actions button[type="button"]`);
    await focusOn(page, 'Edit');

    for (const question of ['groups', 'move', 'delete']) {
      await click(page, `${CONTACTS}.contact-actions .${question}`);
      await shown(page, `${CONTACTS}dialog[open]`);
      expect(await focusedStop(page)).toBeDefined();
      await press(page, 'Escape');
      await gone(page, `${CONTACTS}dialog[open]`);
      expect((await focusedStop(page))?.element).toMatch(new RegExp(`^button\\b.*\\.${question}$`, 'u'));
    }

    await click(page, `${CONTACTS}.contact-actions .groups`);
    await page.focus(`${CONTACTS}dialog[open] input[type="text"]`);
    await page.keyboard.type('Mathematicians');
    await press(page, 'Enter');
    await heard(page, 'The groups of Henrix Poincaré were saved.');
    await focusOn(page, 'Groups…');
    await click(page, `${CONTACTS}.contact-actions .move`);
    await click(page, `${CONTACTS}dialog[open] button`);
    await heard(page, 'Henrix Poincaré was moved to Family.');
    expect(await focusedStop(page)).toBeDefined();

    await click(page, `${CONTACTS}.new`);
    await focusOn(page, 'Given name');
    await page.keyboard.type('Ada');
    await press(page, 'Enter');
    await heard(page, 'Saved.');
    await focusOn(page, 'Edit');
    await click(page, `${CONTACTS}.contact-actions .delete`);
    await focusOn(page, 'Keep it');
    await click(page, `${CONTACTS}.confirm-delete`);
    await heard(page, 'Ada was deleted.');
    expect((await focusedStop(page))?.element).toBe('div.list');
  });

  it('says what changes without the focus going there, and where a form that is left leads (R-UX-14, R-UX-15)', async () => {
    const { page } = await opened();
    await signIn(page);
    await goTo(page, DAY);
    // Another month, by a shortcut and by the small one: its name comes once the days are drawn, among which it would be lost.
    await page.focus(`${CALENDAR}.new-event`);
    await press(page, 'j');
    await heard(page, 'January 2027');
    await press(page, 'k');
    await heard(page, 'December 2026');
    await click(page, `${CALENDAR}calendar-picker >>> .next`);
    await heard(page, 'January 2027');

    // What is wrong with a person stands beside the field, which keeps the focus.
    await click(page, `${CALENDAR}.new-event`);
    await focusOn(page, 'Title');
    await page.focus(`${CALENDAR}nm-event-editor >>> [data-field=person]`);
    await page.keyboard.type('nobody');
    await press(page, 'Enter');
    await heard(page, 'Nobody of that name in your contacts, and it is no e-mail address.');
    await press(page, 'Escape');
    await click(page, `${CALENDAR}nm-event-editor >>> dialog[open] .actions button`);
    await focusOn(page, 'New event');
    // A form in which nothing was changed is left without a question.
    await press(page, 'Enter');
    await focusOn(page, 'Title');
    await press(page, 'Escape');
    await focusOn(page, 'New event');
    await focusEntry(page, 'Project review');
    await press(page, 'Enter');
    await click(page, `${CALENDAR}.event-actions .edit`);
    await focusOn(page, 'Title');
    await press(page, 'Escape');
    await focusOn(page, /Project review/u);

    // The other part: the focus is on its link, since what had it is gone.
    await press(page, 'g');
    await focusOn(page, 'Contacts');
    await shown(page, `${CONTACTS}nm-contact-list >>> [role="option"]`);
    // Several contacts are chosen from the keyboard as with the mouse, by Ctrl.
    await page.focus(LIST);
    await press(page, 'End');
    await chord(page, 'Control', 'Space');
    await heard(page, 'Selected: 1');
    await press(page, 'Home');
    await chord(page, 'Control', 'Space');
    await heard(page, 'Selected: 2');
    await chord(page, 'Control', 'Space');
    await heard(page, 'Selected: 1');
    await press(page, 'Escape', 'Enter');
    await click(page, `${CONTACTS}.contact-actions .edit`);
    await focusOn(page, 'Given name');
    await press(page, 'Escape');
    // An earlier test may have changed the given name.
    await heard(page, 'Poincaré');
    await focusOn(page, 'Edit');
  });

  it('says what becomes of a collection and of a file, and leaves the focus where it was (R-UX-14, R-UX-15)', async () => {
    const { page } = await opened();
    await signIn(page);
    await click(page, `${COLLECTIONS}.new-addressbook`);
    await focusOn(page, 'Name');
    await page.keyboard.type('Colleagues');
    await press(page, 'Enter');
    await heard(page, 'Colleagues was created.');
    await focusOn(page, 'New address book…');

    await click(page, `${COLLECTIONS}.edit[aria-label*="Colleagues"]`);
    await focusOn(page, 'Name');
    await press(page, 'Escape');
    await focusOn(page, 'Edit the address book Colleagues');
    await click(page, `${COLLECTIONS}.edit[aria-label*="Colleagues"]`);
    await click(page, `${COLLECTIONS}dialog[open] .delete`);
    await focusOn(page, 'Keep it');
    await click(page, `${COLLECTIONS}.confirm-delete`);
    await heard(page, 'Colleagues was deleted.');
    // The button that opened the dialog went with the address book.
    expect(await focusedStop(page)).toBeDefined();

    await click(page, `${COLLECTIONS}.import`);
    await focusOn(page, 'Import from a file');
    await giveAnother(page, { path: TWO_CARDS });
    await focusOn(page, 'Import from two-vcards.vcf');
    await heard(page, '2 are new');
    await press(page, 'Escape');
    await focusOn(page, 'Import…');

    // From the menu, which is gone: the focus goes back to what opened it.
    await click(page, `${SHELL}.open-account`);
    await click(page, `${SHELL}.preferences`);
    await focusOn(page, 'Language');
    await press(page, 'Escape');
    await focusOn(page, 'Signed in as hedy');
  });
});
