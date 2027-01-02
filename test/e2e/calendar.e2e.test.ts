// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The calendar in the application (5.1, M5), against Radicale: the views,
// moving about, the display options, an event in full, hostile events, the
// two parts of the workspace, and the budgets of 9.4. The account "erin" gets the events of the
// corpus, as their producers write them, on known days of December 2026;
// the tests go to those days, whatever the present one.

import { readdir, readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, beforeAll, beforeEach, afterEach, describe, expect, it } from 'vitest';
import { LANGUAGES } from '../../packages/elements/src/i18n/languages.js';
import { escapeXml } from '../servers/dav.js';
import { provideManyEvents } from '../servers/many-events.js';
import { seedAccount } from '../servers/seed.js';
import { screenProblems } from './accessibility.js';
import { clean, open as openContact, refreshed, waitForCount } from './contact-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, multistatus, outcome, prepare, propstat, submitForm, WRITE_METHODS, type Interception } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const account = (user: string) => {
  const found = server.accounts.find((a) => a.user === user);
  if (found === undefined) throw new Error(`No account ${user}.`);
  return found;
};
const erin = account('erin');
const alice = account('alice');
const busy = account('busy');

/** Sign-in to calendar displayed, for 1,000 events, and the compressed JavaScript of the first screen (9.4). */
const BUDGET_MS = 3000;
/** What the first screen should weigh, and what it cannot weigh but by mistake (9.4). */
const TARGET_BYTES = 200_000;
const LIMIT_BYTES = 300_000;
/** What a view may take with events made to stop it (R-SEC-24): generous, since test machines are slow. */
const HOSTILE_MS = 2000;

const CALENDAR = 'nm-shell >>> nm-calendar >>> ';
const EVENT = `${CALENDAR}dialog[open] nm-event-view >>> `;

beforeAll(async () => {
  const corpus = ['apple', 'evolution', 'google', 'kde', 'outlook', 'thunderbird-legacy'].map((name) => `../corpus/${name}-event.ics`);
  await seedAccount({ origin: server.origin, calendarHome: erin.calendarHome, addressbookHome: erin.addressbookHome, credentials: erin }, [
    { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT'], items: [...corpus, '../corpus/rfc7986-properties.ics'] },
    {
      name: 'personal',
      kind: 'calendar',
      displayName: 'Personal',
      color: '#2E7D32',
      components: ['VEVENT', 'VTODO'],
      items: ['event-single.ics', 'event-recurring.ics', 'task-in-mixed-calendar.ics'],
    },
    { name: 'tasks', kind: 'calendar', displayName: 'Tasks', components: ['VTODO'], items: ['task-only.ics'] },
    {
      name: 'hostile',
      kind: 'calendar',
      displayName: 'Hostile',
      color: '#B71C1C',
      components: ['VEVENT'],
      items: ['../hostile/script-in-summary.ics', '../hostile/event-fields.ics'],
    },
  ]);
});

/** Goes to a day without counting clicks from the present one. */
async function goTo(page: Page, day: string): Promise<void> {
  await page.evaluate((iso) => {
    const calendar = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar');
    if (calendar == null) throw new Error('No calendar.');
    Object.assign(calendar, { day: Temporal.PlainDate.from(iso) });
  }, day);
}

async function press(page: Page, selector: string): Promise<void> {
  await (await page.waitForSelector(`${CALENDAR}${selector}`))?.click();
}

const title = async (page: Page): Promise<string> => clean(await page.$eval(`${CALENDAR}h2`, (heading) => heading.textContent));

/** The accessible names of the entries that the view shows, in order. */
async function entries(page: Page): Promise<string[]> {
  const names = await page.evaluate(() => {
    const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('.view')?.shadowRoot;
    return [...(view?.querySelectorAll('.entry') ?? [])].map((entry) => entry.getAttribute('aria-label') ?? entry.textContent);
  });
  return names.map(clean);
}

/** Opens the entry whose name holds a text, by the keyboard. */
async function openEvent(page: Page, start: string): Promise<void> {
  const focused = await page.evaluate((wanted) => {
    const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot;
    const view = root?.querySelector('.view')?.shadowRoot;
    const entry = [...(view?.querySelectorAll<HTMLElement>('.entry') ?? [])].find((candidate) =>
      (candidate.getAttribute('aria-label') ?? candidate.textContent).includes(wanted),
    );
    if (root == null || entry === undefined) throw new Error(`No entry ${wanted}.`);
    // What the page received, for the report below.
    const seen: string[] = [];
    Object.assign(globalThis, { seen });
    for (const type of ['keydown', 'keyup', 'click', 'cancel', 'close', 'focusin', 'calendar-entry-open']) {
      root.addEventListener(
        type,
        (event) => {
          const [target] = event.composedPath() as Element[];
          seen.push(`${performance.now().toFixed(0)} ${type} ${event instanceof KeyboardEvent ? event.key : ''} on ${target?.localName ?? ''} "${(target?.getAttribute('aria-label') ?? target?.textContent ?? '').slice(0, 30)}"`);
        },
        { capture: true },
      );
    }
    const before = root.querySelector('dialog') === null ? 'no dialog' : 'a dialog';
    entry.focus();
    return `${performance.now().toFixed(0)}: ${before} before, focus ${entry.matches(':focus') ? 'taken' : 'refused'}`;
  }, start);
  await page.keyboard.press('Enter');
  try {
    await page.waitForSelector(`${EVENT}h2`, { timeout: 10_000 });
  } catch (cause) {
    // A bare timeout says nothing of why.
    const state = await page.evaluate(() => {
      const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot;
      const dialog = root?.querySelector('dialog');
      let active = document.activeElement;
      while (active?.shadowRoot?.activeElement != null) active = active.shadowRoot.activeElement;
      return {
        dialog: dialog == null ? 'none' : dialog.open ? 'open' : 'closed',
        event: (dialog?.querySelector('nm-event-view')?.shadowRoot?.textContent ?? '').replaceAll(/\s+/gu, ' ').slice(0, 200),
        active: `${active?.localName ?? ''} "${(active?.getAttribute('aria-label') ?? active?.textContent ?? '').slice(0, 60)}"`,
        documentHasFocus: document.hasFocus(),
        seen: (globalThis as unknown as { seen: string[] }).seen,
      };
    });
    throw new Error(`"${start}" did not open (${focused}): ${JSON.stringify(state, null, 1)}`, { cause });
  }
}

/** The captions of the open event, each with its lines. */
async function event(page: Page): Promise<Record<string, string[]>> {
  const rows = await page.evaluate(() => {
    const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('nm-event-view')?.shadowRoot;
    return [...(view?.querySelectorAll('dt') ?? [])].map((term) => {
      const value = term.nextElementSibling;
      const lines = [...(value?.querySelectorAll('li') ?? [])];
      return [term.textContent, (lines.length === 0 && value !== null ? [value] : lines).map((line) => line.textContent)] as const;
    });
  });
  return Object.fromEntries(rows.map(([caption, lines]) => [clean(caption), lines.map(clean)]));
}

/** The links of the open event: text and address. */
async function links(page: Page): Promise<string[][]> {
  return page.evaluate(() => {
    const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('nm-event-view')?.shadowRoot;
    return [...(view?.querySelectorAll('a') ?? [])].map((link) => [link.textContent.trim(), link.getAttribute('href') ?? '']);
  });
}

async function section(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const shell = document.querySelector('nm-shell')?.shadowRoot;
    return [location.hash, shell?.querySelector('nav [aria-current]')?.textContent.trim() ?? '', shell?.querySelector('nm-calendar, nm-contacts')?.localName ?? ''];
  });
}

describe.each(targets)('$label', (target) => {
  let browser: Browser;
  let context: BrowserContext;

  beforeAll(async () => {
    browser = await launch(target, { timeZone: 'Europe/Paris' });
  });
  afterAll(async () => {
    await browser.close();
  });
  /** The methods of all the requests of the test, checked after it: M5 writes nothing (R-PROTO-21). */
  let methods: string[] = [];
  beforeEach(async () => {
    methods = [];
    context = await browser.createBrowserContext();
  });
  afterEach(async () => {
    await context.close();
    expect(methods).toContain('PROPFIND');
    expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
  });

  /** Signs erin in, with the refresh over. */
  async function start(url = applicationUrl, interception: Interception = {}) {
    const requested: string[] = [];
    const { page, errors } = await openApplication(context, url, {
      prepare: async (opened) => {
        opened.on('request', (request) => requested.push(request.url()));
        await prepare(methods, interception)(opened);
      },
    });
    await page.setViewport({ width: 1280, height: 820 });
    await submitForm(page, { username: erin.user, password: erin.password });
    await refreshed(page);
    return { page, errors, requested };
  }

  /** Signs erin in, at the week of 16 December 2026. */
  async function calendar() {
    const started = await start();
    await goTo(started.page, '2026-12-16');
    await started.page.waitForSelector(`${CALENDAR}calendar-weeks >>> .entry`);
    return started;
  }

  it('opens on the calendar: events of every calendar shown, never a task, and nothing written (R-PROTO-21, R-DATA-20, R-DATA-21)', async () => {
    const { page, errors } = await calendar();
    expect((await outcome(page)).collections).toMatchObject({ Calendars: ['Hostile', 'Personal', 'Work'], 'Not event calendars': ['Tasks'] });
    expect(await title(page)).toBe('December 2026');

    await press(page, '.view-agenda');
    await goTo(page, '2026-12-16');
    await expect.poll(async () => title(page)).toContain('16 Dec 2026');
    const listed = await entries(page);
    // 09:30 in Paris on Wednesdays; the occurrence of the 18th was moved, that of the 25th deleted.
    expect(listed.filter((name) => name.includes('Stand-up (moved)'))).toHaveLength(1);
    expect(listed.some((name) => name.includes('Réunion de lancement'))).toBe(true);
    expect(listed.some((name) => name.includes("Point d'équipe") && name.includes('10:00'))).toBe(true);
    // One task is due on the 20th, the other has no date.
    for (const view of ['month', 'weeks', 'week', 'day', 'agenda']) {
      await press(page, `.view-${view}`);
      await goTo(page, '2026-12-20');
      await page.waitForSelector(`${CALENDAR}.view`);
      if (view !== 'day') await expect.poll(async () => (await entries(page)).length).toBeGreaterThan(0);
      expect((await entries(page)).join('\n')).not.toMatch(/Renew the domain name|Water the plants/u);
    }
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('moves by the toolbar, the date picker and the keyboard, and starts again with the view last chosen', async () => {
    const { page } = await calendar();
    await press(page, '.later');
    expect(await title(page)).toBe('January 2027');
    await press(page, '.earlier');
    await press(page, '.view-week');
    await expect.poll(async () => title(page)).toBe('14–20 December 2026');
    await press(page, 'calendar-picker >>> [data-day="2026-12-22"]');
    await expect.poll(async () => title(page)).toBe('21–27 December 2026');
    await page.evaluate(() => {
      const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('calendar-days')?.shadowRoot;
      view?.querySelector<HTMLElement>('[data-day="2026-12-22"]')?.focus();
    });
    await page.keyboard.press('PageDown');
    await expect.poll(async () => title(page)).toBe('28 Dec 2026 – 3 Jan 2027');

    // Four weeks, one page earlier and back: the same four weeks.
    await press(page, '.view-weeks');
    const weeks = await title(page);
    await press(page, '.earlier');
    expect(await title(page)).not.toBe(weeks);
    await press(page, '.later');
    expect(await title(page)).toBe(weeks);

    await page.reload();
    await page.waitForSelector(`${CALENDAR}.view-weeks[aria-pressed="true"]`);
    await press(page, '.today');
    expect(await page.$eval(`${CALENDAR}calendar-weeks >>> .day[aria-current="date"]`, (day) => day.getAttribute('data-day'))).toBe(
      Temporal.Now.plainDateISO('Europe/Paris').toString(),
    );
  });

  it('hides and shows the events of a calendar', async () => {
    const { page } = await calendar();
    const box = await page.waitForSelector('nm-shell >>> nm-collection-list >>> li:nth-child(3) input');
    expect((await entries(page)).some((name) => name.includes('Work'))).toBe(true);
    await box?.click();
    await expect.poll(async () => (await entries(page)).filter((name) => name.includes('Work'))).toEqual([]);
    expect((await entries(page)).some((name) => name.includes('Stand-up'))).toBe(true);
    await box?.click();
    await expect.poll(async () => (await entries(page)).some((name) => name.includes('Work'))).toBe(true);
  });

  it('follows the display options, and keeps them (R-DATA-32, R-UX-21)', async () => {
    const { page } = await calendar();
    await press(page, '.show-options');
    const choose = async (name: string, value: string) => {
      const select = await page.waitForSelector(`${CALENDAR}select.${name}`);
      expect(await select?.select(value)).toEqual([value]);
    };
    const review = async () => (await entries(page)).find((name) => name.includes('Project review'));
    // American English is how browsers come: this one is set to the time of Paris, hence its clock and its weeks (5.1).
    expect(await page.evaluate(() => navigator.language)).toBe('en-US');
    expect(await review()).toContain('10:00–11:00');
    expect(await page.$(`${CALENDAR}p.zone`)).toBeNull();
    await choose('clock', 'h23');
    await choose('zone', 'Asia/Tokyo');
    await expect.poll(review).toContain('18:00–19:00');
    expect(clean(await page.$eval(`${CALENDAR}p.zone`, (line) => line.textContent))).toBe('Times in Asia/Tokyo');

    const headers = async () =>
      page.evaluate(() => {
        const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('.view')?.shadowRoot;
        return [...(view?.querySelectorAll('[role="columnheader"]') ?? [])].map((header) => header.textContent.trim());
      });
    const first = (await headers())[0];
    expect(first).toContain('Mon');
    await choose('first-day', '7');
    await expect.poll(async () => (await headers())[0]).toContain('Sun');

    await page.reload();
    await page.waitForSelector(`${CALENDAR}h2`);
    await goTo(page, '2026-12-16');
    await expect.poll(review).toContain('18:00–19:00');
    await press(page, '.show-options');
    await choose('zone', '');
    await expect.poll(review).toContain('10:00–11:00');
  });

  it('takes the region and the time zone from the configuration, until the user chooses (7.6, R-UX-21, R-DATA-32)', async () => {
    const config = { dav: { mode: 'pinned', base: '/dav/' }, sourceUrl: 'https://example.org/source', defaults: { locale: 'en-FR', timeZone: 'Asia/Tokyo' } };
    const { page } = await openApplication(context, applicationUrl, { prepare: prepare(methods, { config }) });
    await page.setViewport({ width: 1280, height: 820 });
    await submitForm(page, { username: erin.user, password: erin.password });
    await refreshed(page);
    await goTo(page, '2026-12-16');
    await press(page, '.view-week');
    // English words, as the interface, in the order and on the clock that France uses; weeks from Monday.
    await expect.poll(async () => title(page)).toMatch(/^14\D+20 December 2026$/u);
    await expect.poll(async () => (await entries(page)).find((name) => name.includes('Project review'))).toMatch(/18:00\D+19:00, Tuesday, 15 December 2026/u);
    expect(clean(await page.$eval(`${CALENDAR}p.zone`, (line) => line.textContent))).toBe('Times in Asia/Tokyo');
  });

  it('shows an event in full in a dialog, and gives the focus back (R-UX-10, R-EMB-3)', async () => {
    const { page, errors } = await calendar();
    await openEvent(page, "Point d'équipe");
    expect(await event(page)).toMatchObject({
      When: ['Wed, 16 December 2026, 10:00–11:00'],
      Organiser: ['Jeanne Martin (jeanne.martin@example.org)'],
      Attendees: ['Jeanne Martin: accepted (jeanne.martin@example.org)', 'Dupont, Paul: no answer yet (paul.dupont@example.org)'],
      Calendar: ['Work'],
    });
    expect(await links(page)).toContainEqual(['paul.dupont@example.org', 'mailto:paul.dupont@example.org']);
    await page.keyboard.press('Escape');
    await page.waitForSelector(`${CALENDAR}dialog`, { hidden: true });
    const focused = await page.evaluate(() => {
      let active = document.activeElement;
      while (active?.shadowRoot?.activeElement != null) active = active.shadowRoot.activeElement;
      return active?.getAttribute('aria-label') ?? active?.textContent ?? '';
    });
    expect(clean(focused)).toContain("Point d'équipe");

    await openEvent(page, 'Stand-up');
    expect(await event(page)).toMatchObject({ Repeats: ['Every week, on Monday, Wednesday, Friday', 'Until Friday, 26 February 2027'], Calendar: ['Personal'] });
    await page.keyboard.press('Escape');

    await openEvent(page, 'Assemblée générale');
    expect(await links(page)).toEqual([
      ['Join', 'https://meet.example.org/ag-2026'],
      ['Par téléphone, code 1234', 'tel:+33-1-00-00-00-07,,1234'],
    ]);
    expect(await screenProblems(page)).toEqual([]);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('finds events by their words, whatever the days shown, and leads to their place in the calendar (5.1)', async () => {
    const { page, errors } = await calendar();
    const box = await page.waitForSelector(`${CALENDAR}input[type="search"]`);
    if (box === null) throw new Error('No search.');
    const search = async (text: string) => {
      await box.evaluate((input) => { input.select(); });
      await box.type(text);
    };
    const active = () =>
      page.evaluate(() => {
        let element = document.activeElement;
        while (element?.shadowRoot?.activeElement != null) element = element.shadowRoot.activeElement;
        return element?.getAttribute('aria-label') ?? (element instanceof HTMLInputElement ? element.type : (element?.textContent ?? ''));
      });

    // Two words of the title in another order, without accents.
    await search('lancement REUNION');
    await expect.poll(() => title(page)).toBe('1 event found');
    const [found, ...others] = await entries(page);
    expect(others).toEqual([]);
    expect(found).toMatch(/2026.*Réunion de lancement.*Work/u);
    // What moves among days has no use here.
    expect(await page.$(`${CALENDAR}.later, ${CALENDAR}.view-month`)).toBeNull();
    expect(await screenProblems(page)).toEqual([]);

    // By the keyboard alone, from the field to the event and to its day.
    await page.keyboard.press('Enter');
    await expect.poll(active).toContain('Réunion de lancement');
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${EVENT}h2`);
    await press(page, 'dialog .show');
    await expect.poll(() => title(page)).toBe('December 2026');
    expect(await box.evaluate((input) => input.value)).toBe('');
    await expect.poll(async () => clean(await active())).toContain('Réunion de lancement');

    // Someone invited, by the address; one line at most for what is to come and one for the past.
    await search('paul.dupont@');
    await expect.poll(() => title(page)).toBe('1 event found');
    expect((await entries(page)).every((name) => name.includes("Point d'équipe"))).toBe(true);

    // An occurrence changed on its own is found by its own title.
    await search('stand-up moved');
    await expect.poll(async () => (await entries(page)).map((name) => name.includes('18 December 2026') && name.includes('Stand-up (moved)'))).toEqual([true]);

    // Tasks are not events (R-DATA-21); a calendar that is not shown is not searched.
    await search('water the plants');
    await expect.poll(() => title(page)).toBe('No event found');
    expect(await page.$eval(`${CALENDAR}calendar-results >>> .list`, (list) => list.textContent.trim())).toBe('No event of the calendars shown has all these words.');
    await search('reunion');
    await expect.poll(() => title(page)).toBe('1 event found');
    const work = await page.waitForSelector('nm-shell >>> nm-collection-list >>> li:nth-child(3) input');
    await work?.click();
    await expect.poll(() => title(page)).toBe('No event found');
    await work?.click();
    await expect.poll(() => title(page)).toBe('1 event found');

    // Escape empties the field; the calendar is where it was.
    await box.focus();
    await page.keyboard.press('Escape');
    await expect.poll(() => title(page)).toBe('December 2026');
    await search('reunion');
    await press(page, '.leave-search');
    await expect.poll(() => title(page)).toBe('December 2026');
    await expect.poll(active).toBe('Search events');
    // Its events open, though nothing but the search came in between; so does the one found, when the same search comes back.
    await openEvent(page, 'Project review');
    await page.keyboard.press('Escape');
    await search('reunion');
    await expect.poll(() => title(page)).toBe('1 event found');
    await openEvent(page, 'Réunion de lancement');
    await page.keyboard.press('Escape');

    await page.setViewport({ width: 360, height: 740 });
    await search('reunion');
    await expect.poll(() => title(page)).toBe('1 event found');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    expect(await screenProblems(page)).toEqual([]);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('opens another event, or none, in the time a dialog takes to say that it closed', async () => {
    const { page } = await start();
    await goTo(page, '2026-12-30');
    // A dialog closes at once and says so in a later task (HTML, "close the dialog"); all of this happens before.
    const after = async (close: 'escape' | 'button', then: 'open' | 'redraw', name = '') => {
      await openEvent(page, 'Hostile fields');
      return page.evaluate(
        async (way, what, wanted) => {
          const calendar = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar');
          const root = calendar?.shadowRoot;
          const dialog = root?.querySelector('dialog');
          if (calendar == null || root == null || dialog == null) throw new Error('No event open.');
          if (way === 'escape') dialog.requestClose();
          else dialog.querySelector<HTMLElement>('button.close')?.click();
          if (what === 'redraw') {
            (calendar as unknown as { requestUpdate: () => void }).requestUpdate();
          } else {
            const entries = [...(root.querySelector('.view')?.shadowRoot?.querySelectorAll<HTMLElement>('.entry') ?? [])];
            entries.find((entry) => (entry.getAttribute('aria-label') ?? entry.textContent).includes(wanted))?.click();
          }
          await new Promise((resolve) => {
            setTimeout(resolve, 200);
          });
          return root.querySelector('dialog[open] nm-event-view')?.shadowRoot?.querySelector('h2')?.textContent ?? 'nothing open';
        },
        close,
        then,
        name,
      );
    };
    for (const close of ['escape', 'button'] as const) {
      expect(await after(close, 'open', '<script>')).toContain('<script>');
      await page.keyboard.press('Escape');
      expect(await after(close, 'open', 'Hostile fields')).toContain('Hostile fields');
      await page.keyboard.press('Escape');
      expect(await after(close, 'redraw')).toBe('nothing open');
    }
  });

  it('leaves the focus in the calendar when the entry of the event closed is there no more (R-UX-14)', async () => {
    const { page } = await start();
    for (const close of ['Escape', 'button']) {
      await goTo(page, '2026-12-30');
      await openEvent(page, 'Hostile fields');
      // The view is drawn anew behind the event, as after a refresh, or a change that was still being written.
      await goTo(page, '2027-06-15');
      await expect.poll(async () => (await entries(page)).filter((name) => name.includes('Hostile fields'))).toEqual([]);
      if (close === 'Escape') await page.keyboard.press('Escape');
      else await press(page, 'dialog .close');
      await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('dialog') === null);
      await expect.poll(() => page.evaluate(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.activeElement?.className)).toContain('new-event');
    }
  });

  it('renders hostile events inert, their HTML included, and asks nothing of any other origin (R-DATA-7, R-SEC-1 to R-SEC-3, R-SEC-21, R-SEC-40, R-SEC-41)', async () => {
    const { page, errors, requested } = await calendar();
    let dialogs = 0;
    page.on('dialog', (dialog) => {
      dialogs++;
      void dialog.dismiss();
    });
    for (const view of ['month', 'week', 'day', 'agenda']) {
      await press(page, `.view-${view}`);
      await goTo(page, '2026-12-30');
      await expect.poll(async () => (await entries(page)).filter((name) => name.includes('Hostile fields')).length).toBeGreaterThan(0);
    }
    await openEvent(page, 'Hostile fields');
    const shown = await event(page);
    expect(shown).toMatchObject({
      Place: ['javascript:alert(document.domain)'],
      Conference: ['Join <b>now</b>'],
      Web: ['data:text/html,<script>alert(1)</script>'],
      Organiser: ['<img src=x onerror=alert(4)> (javascript:alert(4))'],
      Attendees: ['Eve?bcc=victim@example.org: <B> (eve@example.org?bcc=victim@example.org)'],
      Attachments: ['<script>alert(3)</script>', 'https://evil.example/drawing.svg'],
      Categories: ['<svg onload=alert(5)>'],
    });
    // The only link is one the user must click: the drawing named by the event.
    expect(await links(page)).toEqual([['https://evil.example/drawing.svg', 'https://evil.example/drawing.svg']]);
    expect(await page.$eval(`${EVENT}.issue`, (issue) => issue.textContent)).toContain('time zone');
    await page.keyboard.press('Escape');
    await openEvent(page, '<script>');
    expect((await event(page))['Description']).toEqual(['<b>bold</b> &amp; </d:href></d:response><!-- -->']);
    expect(await links(page)).toEqual([]);

    expect(dialogs).toBe(0);
    // Firefox reports its own font for list bullets, a data: URL of its style sheet (chrome/toolkit/res/html.css).
    const elsewhere = requested.filter((url) => new URL(url).origin !== server.origin && !url.startsWith('data:font/woff2'));
    expect(elsewhere).toEqual([]);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('shows the other events beside those made to stop it, in every view and at once (R-SEC-24)', async () => {
    // Radicale refuses some of them; other servers, and those who write to them, do not.
    const objects = await Promise.all(
      ['duration-beyond-time', 'months-apart', 'every-second', 'alarms-far-apart', 'changing-zone'].map(async (name) => {
        const text = await readFile(new URL(`../fixtures/hostile/${name}.ics`, import.meta.url), 'utf8');
        return propstat(`${erin.calendarHome}hostile/${name}.ics`, `<d:getetag>"1"</d:getetag><c:calendar-data>${escapeXml(text)}</c:calendar-data>`);
      }),
    );
    const answer = multistatus(`${objects.join('')}<d:sync-token>https://nymphmist.test/sync/1</d:sync-token>`);
    const { page, errors } = await start(applicationUrl, { dav: (method, path) => (method === 'REPORT' && path === `${erin.calendarHome}hostile/` ? answer : undefined) });
    const durations: [string, number][] = [];
    for (const view of ['month', 'weeks', 'week', 'day', 'agenda']) {
      // From the click to the frame that shows the view, at a day of the stand-up.
      const ms = await page.evaluate(async (name) => {
        const calendar = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar');
        const began = performance.now();
        calendar?.shadowRoot?.querySelector<HTMLElement>(`.view-${name}`)?.click();
        if (calendar != null) Object.assign(calendar, { day: Temporal.PlainDate.from('2027-01-06') });
        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
        return performance.now() - began;
      }, view);
      durations.push([view, ms]);
      await expect.poll(async () => (await entries(page)).join('\n'), { message: view }).toContain('Endless alarms');
      expect((await entries(page)).join('\n'), view).toContain('Stand-up');
      // Every second of a year is more than can be computed: that event is counted, not silently left out.
      expect(clean(await page.$eval(`${CALENDAR}.unreadable`, (said) => said.textContent)), view).toBe('1 event in Hostile cannot be read, and is not shown.');
    }
    console.info(`${target.label}, with events made to stop it: ${durations.map(([view, ms]) => `${view} ${ms.toFixed(0)}`).join(', ')} ms.`);
    for (const [view, ms] of durations) expect(ms, view).toBeLessThan(HOSTILE_MS);

    await press(page, '.view-week');
    await expect.poll(async () => (await entries(page)).filter((name) => name.includes('Endless')).length).toBeGreaterThan(5);
    await openEvent(page, 'Endless duration');
    expect(await page.$eval(`${EVENT}.issue`, (issue) => issue.textContent)).toContain('Its end could not be read');
    expect(errors).toEqual([]);
  });

  it('passes axe-core in every view (R-UX-10)', async () => {
    const { page } = await start();
    await goTo(page, '2026-12-16');
    for (const view of ['month', 'week', 'agenda']) {
      await press(page, `.view-${view}`);
      expect(await screenProblems(page)).toEqual([]);
    }
  });

  it('fits 360 px, with the agenda first until the user chooses, and the date picker on demand (R-UX-30)', async () => {
    const { page } = await start();
    await page.waitForSelector(`${CALENDAR}.view-month[aria-pressed="true"]`);
    await page.setViewport({ width: 360, height: 740 });
    await page.waitForSelector(`${CALENDAR}.view-agenda[aria-pressed="true"]`);
    await goTo(page, '2026-12-16');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await press(page, '.choose-date');
    await press(page, 'calendar-picker >>> [data-day="2026-12-20"]');
    await expect.poll(async () => title(page)).toContain('20 Dec 2026');
    expect(await page.$(`${CALENDAR}#picker:popover-open`)).toBeNull();
    expect(await screenProblems(page)).toEqual([]);
  });

  it('goes from the calendar to the contacts and back by the address, and finds the same days again (R-EMB-4)', async () => {
    const { page } = await calendar();
    expect(await section(page)).toEqual(['#calendar', 'Calendar', 'nm-calendar']);
    await press(page, '.later');
    await (await page.waitForSelector('nm-shell >>> nav a[href="#contacts"]'))?.click();
    await page.waitForSelector('nm-shell >>> nm-contacts');
    expect(await section(page)).toEqual(['#contacts', 'Contacts', 'nm-contacts']);
    await (await page.waitForSelector('nm-shell >>> nav a[href="#calendar"]'))?.click();
    await page.waitForSelector(`${CALENDAR}h2`);
    expect(await title(page)).toBe('January 2027');
    await page.goBack();
    await page.waitForSelector('nm-shell >>> nm-contacts');
    // Back to the beginning too, whose address named no part when it was opened.
    await page.goBack();
    await page.waitForSelector(`${CALENDAR}h2`);
    await page.goForward();
    await page.waitForSelector('nm-shell >>> nm-contacts');
    await page.reload();
    await page.waitForSelector('nm-shell >>> nm-contacts');
    expect(await section(page)).toEqual(['#contacts', 'Contacts', 'nm-contacts']);
  });

  it('tells a calendar that its privileges make read-only (5.1, 5.4)', async () => {
    const { page } = await openApplication(context, applicationUrl, {
      prepare: prepare(methods, {
        dav: (method, path, depth) =>
          method === 'PROPFIND' && path === erin.calendarHome && depth === '1'
            ? multistatus(
                propstat(
                  `${erin.calendarHome}work/`,
                  '<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><d:displayname>Shared work</d:displayname>' +
                    '<c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set>' +
                    '<d:current-user-privilege-set><d:privilege><d:read/></d:privilege></d:current-user-privilege-set>',
                ),
              )
            : undefined,
      }),
    });
    await submitForm(page, { username: erin.user, password: erin.password });
    await refreshed(page);
    expect((await outcome(page)).collections['Calendars']).toEqual(['Shared work (read-only)']);
    await goTo(page, '2026-12-16');
    await openEvent(page, "Point d'équipe");
    expect((await event(page))['Calendar']).toEqual(['Shared work (read-only)']);
  });

  it('asks before leaving a contact with unsaved changes for the calendar (5.4)', async () => {
    const { page } = await openApplication(context, `${applicationUrl}#contacts`, { prepare: prepare(methods) });
    await submitForm(page, { username: alice.user, password: alice.password });
    await waitForCount(page, '2 contacts');
    await openContact(page, 'Ada Lovelace');
    await (await page.waitForSelector('nm-shell >>> nm-contacts >>> button.edit'))?.click();
    const field = await page.waitForSelector('nm-shell >>> nm-contacts >>> nm-contact-editor >>> input');
    await field?.type('x');
    const leave = async (answer: string) => {
      await (await page.waitForSelector('nm-shell >>> nav a[href="#calendar"]'))?.click();
      await (await page.waitForSelector(`nm-shell >>> nm-contact-editor >>> dialog[open] ${answer}`))?.click();
    };
    await leave('button[autofocus]');
    await expect.poll(async () => section(page)).toEqual(['#contacts', 'Contacts', 'nm-contacts']);
    expect(await page.$('nm-shell >>> nm-contact-editor')).not.toBeNull();
    await leave('button:not([autofocus])');
    await expect.poll(async () => section(page)).toEqual(['#calendar', 'Calendar', 'nm-calendar']);
  });

  describe('1,000 events (9.4)', () => {
    beforeAll(async () => {
      await provideManyEvents(server, Temporal.Now.plainDateISO('Europe/Paris'));
    }, 120_000);

    it('shows the month within the budget, again from the cache after a reload, and changes views at once', async () => {
      const { page, errors } = await openApplication(context, applicationUrl, { prepare: prepare(methods) });
      // High enough for two events a day under a toolbar of two lines, which a wide font makes, and a reminder.
      await page.setViewport({ width: 1280, height: 900 });
      const shown = async () => {
        await page.waitForSelector(`${CALENDAR}calendar-weeks >>> .entry`);
      };
      const started = performance.now();
      await submitForm(page, { username: busy.user, password: busy.password });
      await shown();
      const first = performance.now() - started;
      await refreshed(page);
      const complete = performance.now() - started;
      const month = await entries(page);
      // What fits in the cells of the month; the others are behind "3 more".
      expect(month.length).toBeGreaterThan(30);

      // The agenda lists every occurrence of its 28 days: about 80 single events and 100 repeated ones.
      await press(page, '.view-agenda');
      await expect.poll(async () => (await entries(page)).length).toBeGreaterThan(120);
      expect(await page.$(`${CALENDAR}.unreadable`)).toBeNull();
      await press(page, '.view-month');
      // The view is kept by the time it is seen, not before.
      await expect.poll(async () => (await entries(page)).length).toBe(month.length);

      const reloading = performance.now();
      await page.reload({ waitUntil: 'load' });
      await expect.poll(async () => (await entries(page)).length, { interval: 20 }).toBe(month.length);
      const reloaded = performance.now() - reloading;
      await refreshed(page);

      // From the click to the frame that shows the other view, its events included.
      const changes = await page.evaluate(async () => {
        const calendar = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot;
        const durations: [string, number][] = [];
        for (const view of ['week', 'weeks', 'agenda', 'day', 'month']) {
          const start = performance.now();
          calendar?.querySelector<HTMLElement>(`.view-${view}`)?.click();
          await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
          if (calendar?.querySelector('.view')?.shadowRoot?.querySelector('.entry') == null && view !== 'day') throw new Error(`Nothing shown by ${view}.`);
          durations.push([view, performance.now() - start]);
        }
        return durations;
      });
      // From a letter typed to the frame that shows what it finds.
      const searched = await page.evaluate(async () => {
        const calendar = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot;
        const input = calendar?.querySelector<HTMLInputElement>('input[type="search"]');
        const durations: number[] = [];
        for (const text of ['r', 'review', '']) {
          const start = performance.now();
          if (input != null) input.value = text;
          input?.dispatchEvent(new Event('input'));
          await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
          if ((calendar?.querySelector('calendar-results')?.shadowRoot?.querySelector('.entry') != null) !== (text !== '')) throw new Error(`Search for "${text}".`);
          durations.push(performance.now() - start);
        }
        return durations;
      });
      console.info(
        `${target.label}: searches in ${searched.map((ms) => ms.toFixed(0)).join(', ')} ms; first events after ${first.toFixed(0)} ms, the month after ${complete.toFixed(0)} ms; after a reload, ${reloaded.toFixed(0)} ms; views in ${changes
          .map(([view, ms]) => `${view} ${ms.toFixed(0)}`)
          .join(', ')} ms.`,
      );
      expect(complete).toBeLessThan(BUDGET_MS);
      for (const ms of [...changes.map(([, duration]) => duration), ...searched]) expect(ms).toBeLessThan(500);
      expect(await violations(page)).toEqual([]);
      expect(errors).toEqual([]);
    });
  });
});

it('tells the weight of the JavaScript of the first screen, and that nothing was drawn in by mistake (9.4)', async () => {
  const dist = new URL('../../apps/web/dist/', import.meta.url);
  const compressed = async (path: string) => gzipSync(await readFile(new URL(path, dist))).length;
  // What the page names (Vite lists there the static imports too), the part that it shows, the calendar or the contacts,
  // and a catalogue, of which a user has one: the largest of both (R-UX-23).
  // The worker that reads files to import is loaded when the first one is chosen.
  const named = [...(await readFile(new URL('index.html', dist), 'utf8')).matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/gu)].map((match) => match[1] ?? '');
  const files = await readdir(new URL('assets/', dist));
  const catalogues = files.filter((name) => LANGUAGES.some((language) => name.startsWith(`${language}-`)));
  expect(catalogues).toHaveLength(LANGUAGES.length - 1);
  const catalogue = Math.max(...(await Promise.all(catalogues.map((name) => compressed(`assets/${name}`)))));
  const parts = await Promise.all(
    ['define-calendar', 'define-contacts'].map(async (part) => {
      const [first = '', ...others] = files.filter((name) => name.startsWith(`${part}-`) && name.endsWith('.js'));
      expect([first, others], part).toEqual([expect.any(String), []]);
      expect(named.join(' ')).not.toContain(part);
      // With what it imports, which the page does not name.
      const brought = new Set([`assets/${first}`]);
      for (const path of brought) {
        const code = await readFile(new URL(path, dist), 'utf8');
        for (const [, name = ''] of code.matchAll(/(?:from|import) ?"\.\/([^"]+)"/gu)) if (!named.includes(`assets/${name}`)) brought.add(`assets/${name}`);
      }
      return (await Promise.all([...brought].map(compressed))).reduce((sum, length) => sum + length, 0);
    }),
  );
  const size = (await Promise.all(named.map(compressed))).reduce((sum, length) => sum + length, catalogue + Math.max(...parts));
  const inKb = (length: number) => String(Math.round(length / 1000));
  console.info(`Compressed JavaScript: ${inKb(size)} KB, of which ${inKb(catalogue)} for a catalogue, and ${parts.map(inKb).join(' or ')} for the calendar or the contacts.`);
  // The elements that come later are in files of their own.
  for (const element of ['nm-availability', 'nm-contact-editor', 'nm-duplicates', 'nm-event-editor', 'nm-import-dialog', 'nm-preferences']) {
    expect(files.filter((name) => name.startsWith(`${element}-`) && name.endsWith('.js')), element).toHaveLength(1);
    expect(named.join(' ')).not.toContain(element);
  }
  expect(size).toBeGreaterThan(100_000);
  if (size > TARGET_BYTES) console.warn(`That is ${inKb(size - TARGET_BYTES)} KB over the target, which is allowed.`);
  expect(size).toBeLessThan(LIMIT_BYTES);
});
