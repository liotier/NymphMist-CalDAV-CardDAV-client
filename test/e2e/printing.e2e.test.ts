// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What comes out of the printer (R-UX-31): the browsers make a PDF of the
// page, as they do for "Save to PDF". NM_PDF names a folder that keeps them,
// for whoever wants to look.

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { constants, inflateSync } from 'node:zlib';
import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { entryCount, goTo, openEvent, press, withLookups } from './event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, submitForm } from './sign-in-helpers.js';

const targets = await browserTargets();
const stack = referenceServer();
const found = stack.accounts.find(({ user }) => user === 'nora');
if (found === undefined) throw new Error('No account nora.');
const nora = found;
/** More in one day than any screen shows of a month. */
const MEETINGS = Array.from({ length: 12 }, (_, index) => `Meeting ${String(index + 1).padStart(2, '0')}`);
/** In another month, titles that no day of a month is wide enough for. */
const LONG = [
  [';VALUE=DATE:20270405', ';VALUE=DATE:20270408', 'Conference on the history of nuclear physics, with a visit of the former laboratory and a dinner'],
  [':20270406T070000Z', ':20270406T080000Z', 'Preparation of the general assembly with the treasurer'],
  [':20270406T120000Z', ':20270406T130000Z', 'Donaudampfschifffahrtsgesellschaftskapitänsversammlung'],
  [':20270407T120000Z', ':20270407T130000Z', 'Tea'],
] as const;
/** A month as full as those of the owner, whose last week went over the sheet: long titles on different days, each at its own place in the day, and one day of seven events in each week. */
const FULL = Array.from({ length: 30 }, (_, day) =>
  Array.from({ length: day % 7 === 3 ? 7 : 3 }, (_, at) => {
    const date = `202709${String(day + 1).padStart(2, '0')}`;
    return [`:${date}T${String(at + 7).padStart(2, '0')}0000Z`, `:${date}T${String(at + 7).padStart(2, '0')}3000Z`, day + at === 0 ? 'First of September' : (day + at) % 3 === 0 ? 'Review of the roadmap with the suppliers' : 'Planning'] as const;
  }),
).flat();
/** One that is too high for a sheet on its side, but for a smaller text: five weeks, with seven events in one day of each. */
const SIDEWAYS = ['20271103', '20271110', '20271117', '20271124', '20271201'].flatMap((date) =>
  Array.from({ length: 7 }, (_, at) => [`:${date}T${String(at + 10)}0000Z`, `:${date}T${String(at + 10)}3000Z`, `Shift ${String(at + 1)}`] as const),
);
/** And one that no sheet can hold: 28 events on the first day of each week. */
const OVERFULL = [4, 11, 18, 25].flatMap((day) =>
  Array.from({ length: 28 }, (_, at) => {
    const time = `202710${String(day).padStart(2, '0')}T${String(Math.floor(at / 4) + 7).padStart(2, '0')}${String((at % 4) * 15).padStart(2, '0')}00Z`;
    return [`:${time}`, `:${time}`, at === 0 ? 'First call' : `Call ${String(at + 1)}`] as const;
  }),
);
const CALENDAR = 'nm-shell >>> nm-calendar >>>';
const MORE = `${CALENDAR} .view >>> .more`;

beforeAll(async () => {
  for (const path of [`${nora.calendarHome}work/`, `${nora.addressbookHome}people/`]) await dav(`${stack.origin}${path}`, { method: 'DELETE', credentials: nora });
  await seedAccount({ origin: stack.origin, calendarHome: nora.calendarHome, addressbookHome: nora.addressbookHome, credentials: nora }, [
    { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT'], items: [] },
    { name: 'people', kind: 'addressbook', displayName: 'People', items: [] },
  ]);
  const put = async (path: string, type: string, ...lines: readonly string[]): Promise<void> => {
    const { status } = await dav(`${stack.origin}${path}`, { method: 'PUT', credentials: nora, body: [...lines, ''].join('\r\n'), headers: { 'Content-Type': type } });
    expect(status).toBe(201);
  };
  for (const [index, name] of MEETINGS.entries()) {
    const event = [`UID:${String(index)}`, 'DTSTAMP:20270101T000000Z', `DTSTART:20270210T${String(index + 7).padStart(2, '0')}0000Z`, 'DURATION:PT45M', `SUMMARY:${name}`, 'LOCATION:Berlin'];
    await put(`${nora.calendarHome}work/${String(index)}.ics`, 'text/calendar', 'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A client//EN', 'BEGIN:VEVENT', ...event, 'END:VEVENT', 'END:VCALENDAR');
  }
  const long = [...LONG, ...FULL, ...SIDEWAYS, ...OVERFULL].map(([start, end, name], index) => async () => {
    const event = [`UID:long${String(index)}`, 'DTSTAMP:20270101T000000Z', `DTSTART${start}`, `DTEND${end}`, `SUMMARY:${name}`];
    await put(`${nora.calendarHome}work/long${String(index)}.ics`, 'text/calendar', 'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A client//EN', 'BEGIN:VEVENT', ...event, 'END:VEVENT', 'END:VCALENDAR');
  });
  // Eight at a time, which the server takes in its stride.
  while (long.length > 0) await Promise.all(long.splice(0, 8).map((write) => write()));
  await put(`${nora.addressbookHome}people/lise.vcf`, 'text/vcard', 'BEGIN:VCARD', 'VERSION:3.0', 'UID:lise', 'FN:Lise Meitner', 'N:Meitner;Lise;;;', 'EMAIL:lise@example.org', 'END:VCARD');
});

/** The pages of a PDF, whose objects Firefox writes in compressed streams (ISO 32000-1, 7.5.7). */
function sheetsOf(pdf: Buffer): number {
  const text = pdf.toString('latin1');
  const streams = [...text.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/gu)].map(([, data = '']) => {
    try {
      // The last byte may be a carriage return, taken above for the end of a line: what comes before it is enough.
      return inflateSync(Buffer.from(data, 'latin1'), { finishFlush: constants.Z_SYNC_FLUSH }).toString('latin1');
    } catch {
      return '';
    }
  });
  return [text, ...streams].reduce((sheets, part) => sheets + [...part.matchAll(/\/Type\s*\/Page\b/gu)].length, 0);
}

/** What the view showed when the browser had just printed it. */
interface Printed {
  readonly entries: number;
  readonly more: number;
}

declare global {
  interface Window {
    nmPrinted?: Printed;
  }
}

describe.each(targets)('Printing (R-UX-31), in $label', (target) => {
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

  async function open(): Promise<{ readonly page: Page; readonly errors: readonly string[] }> {
    const { page, errors } = await openApplication(context, applicationUrl, {
      prepare: async (blank) => {
        await blank.setViewport({ width: 1280, height: 800 });
        await withLookups(blank);
        // Heard before the view hears it, thus while it is still as it was printed.
        await blank.evaluateOnNewDocument(() => {
          window.addEventListener('afterprint', () => {
            const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('.view')?.shadowRoot;
            window.nmPrinted = { entries: view?.querySelectorAll('.entry').length ?? 0, more: view?.querySelectorAll('.more').length ?? 0 };
          });
        });
      },
    });
    await submitForm(page, { username: nora.user, password: nora.password });
    await goTo(page, '2027-02-10');
    return { page, errors };
  }

  /** Prints the page, and counts the sheets. */
  async function print(page: Page, name: string, landscape = false): Promise<{ readonly sheets: number; readonly shown: Printed | undefined }> {
    const pdf = await page.pdf({ format: 'A4', landscape, margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' } });
    if (process.env['NM_PDF'] !== undefined) await writeFile(join(process.env['NM_PDF'], `${target.browser}-${name}.pdf`), pdf);
    return { sheets: sheetsOf(Buffer.from(pdf)), shown: await page.evaluate(() => window.nmPrinted) };
  }

  it('gives a month with every event of each day, on one sheet', async () => {
    const { page, errors } = await open();
    await entryCount(page, 'Meeting 01', 1);
    expect(await page.$$(MORE)).toHaveLength(1);
    expect(await print(page, 'month', true)).toEqual({ sheets: 1, shown: { entries: MEETINGS.length, more: 0 } });
    // The screen is as it was.
    await page.waitForSelector(MORE);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('gives each title of a month whole, on as many lines as it takes', async () => {
    const { page } = await open();
    await goTo(page, '2027-04-07');
    await entryCount(page, 'Conference', 1);
    // A sheet of A4 on its side, within its margins, drawn on the screen by the rules of paper.
    await page.setViewport({ width: 1047, height: 718 });
    await page.evaluate(() => {
      const visit = (root: Document | ShadowRoot): void => {
        for (const sheet of [...root.styleSheets, ...root.adoptedStyleSheets]) {
          for (const rule of sheet.cssRules) if (rule instanceof CSSMediaRule && rule.media.mediaText === 'print') rule.media.mediaText = 'all';
        }
        for (const { shadowRoot } of root.querySelectorAll('*')) if (shadowRoot !== null) visit(shadowRoot);
      };
      visit(document);
      window.dispatchEvent(new Event('beforeprint'));
    });
    const drawn = await page.evaluate(() => {
      const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('.view')?.shadowRoot;
      return [...(view?.querySelectorAll('.entry') ?? [])].map((entry) => {
        const box = entry.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(entry.querySelector('.title') ?? entry);
        const lines = [...range.getClientRects()];
        const week = entry.closest('[role="row"]')?.getBoundingClientRect();
        return {
          title: entry.querySelector('.title')?.textContent ?? '',
          lines: new Set(lines.map(({ top }) => Math.round(top))).size,
          whole: lines.every(({ left, right, top, bottom }) => left >= box.left && right <= box.right && top >= box.top - 1 && bottom <= box.bottom + 1),
          inWeek: week !== undefined && box.bottom <= week.bottom,
          days: Math.round((box.width / (week?.width ?? 1)) * 7),
          box: [box.left, box.top, box.right, box.bottom] as const,
        };
      });
    });
    const parted = drawn.every(({ box: a }, index) => drawn.slice(index + 1).every(({ box: b }) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]));
    expect(drawn.map(({ title, days, whole, inWeek }) => ({ title, days, whole, inWeek }))).toEqual(
      expect.arrayContaining([
        { title: LONG[0][2], days: 3, whole: true, inWeek: true },
        ...LONG.slice(1).map(([, , title]) => ({ title, days: 1, whole: true, inWeek: true })),
      ]),
    );
    expect(drawn.filter(({ lines }) => lines > 1).length).toBeGreaterThanOrEqual(2);
    expect(parted).toBe(true);
    await page.evaluate(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
  });

  it('gives a full month on one sheet, upright and on its side, and begins under its title one that needs more', async () => {
    const { page } = await open();
    await goTo(page, '2027-09-15');
    await entryCount(page, 'First of September', 1);
    expect(await print(page, 'full')).toEqual({ sheets: 1, shown: { entries: FULL.length, more: 0 } });
    await goTo(page, '2027-11-17');
    await entryCount(page, 'Shift 1', 5);
    expect(await print(page, 'sideways-full', true)).toEqual({ sheets: 1, shown: { entries: SIDEWAYS.length, more: 0 } });
    await goTo(page, '2027-10-13');
    await entryCount(page, 'First call', 4);
    // At most two weeks a sheet, and none cut in two; the first week has the end of September.
    expect(await print(page, 'overfull')).toEqual({ sheets: 3, shown: { entries: OVERFULL.length + 4 * 3, more: 0 } });
  });

  it('gives a week with its 24 hours on one sheet, and an agenda', async () => {
    const { page, errors } = await open();
    await press(page, 'Week', 'calendar');
    await entryCount(page, 'Meeting', MEETINGS.length);
    expect((await print(page, 'week')).sheets).toBe(1);
    await press(page, 'Agenda', 'calendar');
    await entryCount(page, 'Meeting', MEETINGS.length);
    expect((await print(page, 'agenda')).sheets).toBe(1);
    expect(errors).toEqual([]);
  });

  it('gives the event that is open, or the contact, alone', async () => {
    const { page, errors } = await open();
    await openEvent(page, 'Meeting 01');
    expect((await print(page, 'event')).sheets).toBe(1);
    await page.keyboard.press('Escape');
    await page.click('nm-shell >>> nav a:not([aria-current])');
    await (await page.waitForSelector('nm-shell >>> nm-contacts >>> nm-contact-list >>> [role=option]'))?.click();
    await page.waitForSelector('nm-shell >>> nm-contacts >>> nm-contact-view >>> a[href="mailto:lise@example.org"]');
    expect((await print(page, 'contact')).sheets).toBe(1);
    expect(errors).toEqual([]);
  });

  it.runIf(target.browser === 'chrome')('leaves out what one clicks, and prints black on white from a dark screen', async () => {
    const { page } = await open();
    await entryCount(page, 'Meeting 01', 1);
    const ink = (): Promise<string> => page.$eval(`${CALENDAR} h2`, (heading) => getComputedStyle(heading).color);
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    expect(await ink()).toBe('rgb(255, 255, 255)');
    await page.emulateMediaType('print');
    expect(await ink()).toBe('rgb(0, 0, 0)');
    const visible = (selector: string): Promise<boolean[]> => page.$$eval(selector, (elements) => elements.map((element) => element.checkVisibility()));
    expect(await visible('nm-shell >>> header')).not.toContain(true);
    expect(await visible(`${CALENDAR} .toolbar button`)).not.toContain(true);
    expect(await visible(`${CALENDAR} .side`)).toEqual([false]);
    expect(await visible(`${CALENDAR} h2`)).toEqual([true]);
    await openEvent(page, 'Meeting 01');
    expect(await visible(`${CALENDAR} .toolbar h2`)).toEqual([false]);
    expect(await visible(`${CALENDAR} nm-event-view >>> h2`)).toEqual([true]);
    expect(await visible(`${CALENDAR} .event-actions button`)).not.toContain(true);
  });
});
