// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The calendar views alone (R-ARCH-10): the demonstration page of
// packages/calendar-views, built and served without the rest of NymphMist,
// under the content security policy of the reference deployment (R-SEC-4).

import type { Browser, Page } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { screenProblems } from './accessibility.js';
import { type Demo, serveDemo } from './demo.js';
import { browserTargets, launch, violations } from './harness.js';

const targets = await browserTargets();

let demo: Demo;
let origin: string;

beforeAll(async () => {
  demo = await serveDemo();
  origin = demo.origin;
});

afterAll(async () => {
  await demo.close();
});

describe.each(targets)('the calendar views alone, in $label', (target) => {
  let browser: Browser;
  const errors: string[] = [];
  const requests: string[] = [];

  beforeAll(async () => {
    browser = await launch(target);
  });
  afterAll(async () => {
    await browser.close();
  });

  async function open(query: string, size = { width: 1280, height: 900 }): Promise<Page> {
    const page = await browser.newPage();
    await page.setViewport(size);
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('request', (request) => requests.push(request.url()));
    await page.evaluateOnNewDocument(() => {
      window.nmViolations = [];
      document.addEventListener('securitypolicyviolation', (event) => {
        window.nmViolations?.push({ directive: event.effectiveDirective, blocked: event.blockedURI, sample: event.sample });
      });
    });
    await page.goto(`${origin}/?${query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('.view')?.shadowRoot?.childElementCount !== undefined);
    return page;
  }

  /** The day that holds the focus in the view, and the tab stops of the view. */
  const focus = (page: Page) =>
    page.evaluate(() => {
      const root = document.querySelector('.view')?.shadowRoot;
      const active = root?.activeElement;
      return {
        view: document.querySelector('.view')?.localName,
        day: active instanceof HTMLElement ? (active.dataset['day'] ?? null) : null,
        entry: active instanceof HTMLElement ? (active.dataset['entry'] ?? null) : null,
      };
    });
  const stops = (page: Page) => page.evaluate(() => [...(document.querySelector('.view')?.shadowRoot?.querySelectorAll('[tabindex="0"]') ?? [])].map((e) => e.getAttribute('aria-label')));
  const entries = (page: Page) =>
    page.evaluate(() => [...(document.querySelector('.view')?.shadowRoot?.querySelectorAll<HTMLElement>('[data-entry]') ?? [])].map((e) => e.dataset['entry']));
  const press = async (page: Page, ...keys: Parameters<Page['keyboard']['press']>[0][]) => {
    for (const key of keys) {
      await page.keyboard.press(key);
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
  };
  const resize = (page: Page, blockSize: string) =>
    page.evaluate((size) => {
      const view = document.querySelector<HTMLElement>('.view');
      if (view !== null) view.style.blockSize = size;
    }, blockSize);
  /** Puts the focus on the first tab stop of the view. */
  const enter = (page: Page) =>
    page.evaluate(() => {
      const day = document.querySelector('.view')?.shadowRoot?.querySelector<HTMLElement>('[data-day][tabindex="0"]');
      day?.focus();
      return day?.dataset['day'];
    });

  it.each(['month', 'weeks', 'week', 'day', 'agenda', 'results'])('shows its entries (%s), without a violation, an error or an accessibility problem', async (view) => {
    const page = await open(`view=${view}&day=2027-03-04`);
    expect(await entries(page)).toEqual(expect.arrayContaining(view === 'results' ? ['conference', 'review-0'] : ['holiday', 'conference', 'lunch']));
    expect(await screenProblems(page)).toEqual([]);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('draws all the same where an attribute holds no locale, hour cycle or time zone (R-EMB-1)', async () => {
    const page = await open('view=month&day=2027-03-04');
    const drawn = await page.evaluate(async () => {
      const words: Record<string, boolean> = {};
      for (const name of ['calendar-weeks', 'calendar-days', 'calendar-agenda', 'calendar-results', 'calendar-picker']) {
        const element = document.createElement(name) as HTMLElement & { updateComplete: Promise<boolean> };
        for (const [attribute, value] of [['locale', 'en_GB'], ['hour-cycle', '24'], ['time-zone', 'Nowhere/Land']] as const) element.setAttribute(attribute, value);
        document.body.append(element);
        await element.updateComplete;
        // Without an attribute again, which Lit hands on as null.
        for (const attribute of ['locale', 'hour-cycle', 'time-zone']) element.removeAttribute(attribute);
        await element.updateComplete;
        words[name] = (element.shadowRoot?.textContent ?? '').trim() !== '';
        element.remove();
      }
      return words;
    });
    expect(drawn).toEqual({ 'calendar-weeks': true, 'calendar-days': true, 'calendar-agenda': true, 'calendar-results': true, 'calendar-picker': true });
    expect(errors).toEqual([]);
    await page.close();
  });

  it('keeps today legible among the days of a neighbouring month, whatever the date (R-UX-10)', async () => {
    const page = await open('view=month&day=2027-03-04');
    const shown = await page.evaluate(async () => {
      const view = document.querySelector<HTMLElement & { from: Temporal.PlainDate; month: Temporal.PlainYearMonth; updateComplete: Promise<boolean> }>('.view');
      if (view === null) throw new Error('No view.');
      const today = Temporal.Now.plainDateISO();
      view.from = today.subtract({ days: today.dayOfWeek - 1 });
      view.month = today.add({ months: 1 }).toPlainYearMonth();
      await view.updateComplete;
      const day = view.shadowRoot?.querySelector('.day[aria-current="date"]');
      return { today: day !== null && day !== undefined, neighbour: day?.closest('.other') != null };
    });
    expect(shown).toEqual({ today: true, neighbour: true });
    expect(await screenProblems(page)).toEqual([]);
    await page.close();
  });

  it('moves in a month with the keyboard, and follows it to the next one (R-UX-10)', async () => {
    const page = await open('view=month&day=2027-03-04');
    expect(await enter(page)).toBe('2027-03-04');
    const steps: [Parameters<Page['keyboard']['press']>[0], string][] = [
      ['ArrowRight', '2027-03-05'],
      ['ArrowDown', '2027-03-12'],
      ['ArrowLeft', '2027-03-11'],
      ['ArrowUp', '2027-03-04'],
      ['Home', '2027-03-01'],
      ['End', '2027-03-07'],
      ['PageDown', '2027-04-07'],
      ['PageUp', '2027-03-07'],
    ];
    for (const [key, day] of steps) {
      await press(page, key);
      await expect.poll(() => focus(page), { message: key }).toEqual({ view: 'calendar-weeks', day, entry: null });
    }
    await page.close();
  });

  it('scrolls several weeks by one when the keyboard leaves them', async () => {
    const page = await open('view=weeks&day=2027-03-04');
    await enter(page);
    await press(page, 'ArrowUp');
    await expect.poll(async () => (await focus(page)).day).toBe('2027-02-25');
    const first = await page.evaluate(() => document.querySelector('.view')?.shadowRoot?.querySelector<HTMLElement>('[data-cell]')?.dataset['cell']);
    expect(first).toBe('2027-02-22');
    await page.close();
  });

  it('mirrors the arrow keys from right to left (R-UX-22)', async () => {
    const page = await open('view=month&day=2027-03-04&locale=ar&dir=rtl');
    await enter(page);
    await press(page, 'ArrowLeft');
    await expect.poll(async () => (await focus(page)).day).toBe('2027-03-05');
    const [first, second] = await page.evaluate(() =>
      [...(document.querySelector('.view')?.shadowRoot?.querySelectorAll('[role="columnheader"]') ?? [])].slice(0, 2).map((header) => header.getBoundingClientRect().left),
    );
    expect(first).toBeGreaterThan(second ?? 0);
    // A Latin title, too long, keeps its beginning, on the left.
    const title = await page.evaluate(async () => {
      const view = document.querySelector('.view') as unknown as { entries: { id: string; title: string }[]; updateComplete: Promise<boolean>; shadowRoot: ShadowRoot };
      view.entries = view.entries.map((entry) => (entry.id === 'review-3' ? { ...entry, title: 'Review of all that was done this week' } : entry));
      await view.updateComplete;
      const element = view.shadowRoot.querySelector('[data-entry="review-3"] .title');
      return element == null ? null : { cut: element.scrollWidth > element.clientWidth, direction: getComputedStyle(element).direction };
    });
    expect(title).toEqual({ cut: true, direction: 'ltr' });
    await page.close();
  });

  it('has for only tab stops the chosen day and its entries, a bar that covers it included (R-UX-11)', async () => {
    const page = await open('view=month&day=2027-03-04');
    await resize(page, '60rem');
    await expect.poll(() => entries(page)).toContain('visit');
    const labels = await stops(page);
    expect(labels[0]).toMatch(/^Thursday,? 4 March 2027, 5 events$/u);
    // Named by what they show, then their dates, place and calendar.
    expect(labels.slice(1).map((label) => label?.split(',')[0])).toEqual(['Conference', 'Holiday', '12:00 Lunch', '12:30 Call', '13:00 Visit']);
    expect(labels[3]).toMatch(/Bistro, Home$/u);
    expect(labels[4]).toMatch(/Work, Tentative$/u);
    await enter(page);
    await press(page, 'Tab');
    expect((await focus(page)).entry).toBe('conference');
    await page.close();
  });

  it('opens an entry, and a day, for the host to follow', async () => {
    const page = await open('view=month&day=2027-03-04');
    await enter(page);
    await press(page, 'Tab', 'Enter');
    expect(await page.$eval('output.opened', (output) => output.textContent)).toBe('conference');
    await enter(page);
    await press(page, 'Enter');
    await page.waitForFunction(() => document.querySelector('.view')?.localName === 'calendar-days');
    expect(await stops(page)).toHaveLength(6);
    await page.close();
  });

  it('counts the entries that do not fit, and keeps the others in their lane', async () => {
    const page = await open('view=month&day=2027-03-20', { width: 1280, height: 900 });
    await resize(page, '26rem');
    const cell = () => page.evaluate(() => {
      const root = document.querySelector('.view')?.shadowRoot;
      const day = root?.querySelector('[data-cell="2027-03-04"]');
      const boxes = [...(root?.querySelectorAll('.entry, .more') ?? [])].map((e) => e.getBoundingClientRect());
      const overlap = boxes.some((a, i) => boxes.slice(i + 1).some((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
      return { more: day?.querySelector('.more')?.textContent.trim(), overlap };
    });
    await expect.poll(cell).toEqual({ more: '4 more', overlap: false });
    await page.close();
  });

  it('previews an entry on keyboard focus, and closes the preview with Escape (WCAG 1.4.13)', async () => {
    const page = await open('view=month&day=2027-03-04');
    const preview = () =>
      page.evaluate(() => {
        const popover = document.querySelector('.view')?.shadowRoot?.querySelector('.preview');
        if (popover == null || !popover.matches(':popover-open')) return null;
        const button = document.querySelector('.view')?.shadowRoot?.querySelector('[data-entry="lunch"]')?.getBoundingClientRect();
        const box = popover.getBoundingClientRect();
        return { lines: [...popover.querySelectorAll('p')].map((p) => p.textContent), near: button !== undefined && Math.abs(box.top - button.bottom) < 40 && Math.abs(box.left - button.left) < 40 };
      });
    await enter(page);
    await press(page, 'Tab', 'Tab', 'Tab');
    await expect.poll(preview).toMatchObject({ near: true });
    const shown = await preview();
    // Its title, dates, place and calendar, then the keys that move it.
    expect(shown?.lines).toHaveLength(5);
    expect(shown?.lines[0]).toBe('Lunch');
    await press(page, 'Escape');
    await expect.poll(preview).toBeNull();
    expect((await focus(page)).entry).toBe('lunch');
    await page.close();
  });

  it('previews an entry under the pointer, which can move onto the preview (WCAG 1.4.13)', async () => {
    const page = await open('view=month&day=2027-03-20');
    const box = (selector: string) =>
      page.evaluate((s) => {
        const rect = document.querySelector('.view')?.shadowRoot?.querySelector(s)?.getBoundingClientRect();
        return rect === undefined ? null : { x: rect.left + 20, y: rect.top + rect.height / 2 };
      }, selector);
    const lunch = await box('[data-entry="lunch"]');
    await page.mouse.move(lunch?.x ?? 0, lunch?.y ?? 0);
    await expect.poll(() => box('.preview:popover-open')).not.toBeNull();
    const preview = await box('.preview');
    await page.mouse.move(preview?.x ?? 0, preview?.y ?? 0, { steps: 4 });
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(await box('.preview:popover-open')).not.toBeNull();
    await page.mouse.move(5, 5);
    await expect.poll(() => box('.preview')).toBeNull();
    await page.close();
  });

  it('puts the time grid at the business hours, and overlapping entries side by side', async () => {
    const page = await open('view=week&day=2027-03-04');
    const grid = await page.evaluate(() => {
      const root = document.querySelector('.view')?.shadowRoot;
      const box = (id: string) => {
        const { left, right, top, bottom } = root?.querySelector(`.hours [data-entry="${id}"]`)?.getBoundingClientRect() ?? new DOMRect();
        return { left, right, top, bottom };
      };
      const hour = (root?.querySelector('.hours')?.getBoundingClientRect().height ?? 0) / 24;
      const top = root?.querySelector('.top')?.getBoundingClientRect() ?? new DOMRect();
      // The headings stay above the hours that scroll under them.
      const covered = [10, top.width / 2].some((x) => root?.elementFromPoint(top.left + x, top.bottom - 5)?.closest('.top') == null);
      const callTitle = root?.querySelector('.hours [data-entry="call"] .title')?.getBoundingClientRect().width ?? 0;
      return { covered, callTitle, scrolled: (root?.querySelector('.grid')?.scrollTop ?? 0) / hour, hour, lunch: box('lunch'), call: box('call'), visit: box('visit'), nights: root?.querySelectorAll('.hours [data-entry="night"]').length };
    });
    expect(grid.scrolled).toBeCloseTo(7.5, 1);
    expect(grid.covered).toBe(false);
    expect(grid.callTitle).toBeGreaterThan(15);
    expect(grid.lunch.bottom - grid.lunch.top).toBeCloseTo(1.5 * grid.hour, -1);
    expect(grid.call.left).toBeGreaterThanOrEqual(grid.lunch.right - 1);
    expect(grid.visit.left).toBeGreaterThanOrEqual(grid.lunch.right - 1);
    // Past midnight: in both days.
    expect(grid.nights).toBe(2);
    await page.close();
  });

  it.each(['week', 'day'])('starts the text with the entry, breaks no word and cuts no time in a %s', async (name) => {
    const page = await open(`view=${name}&day=2027-03-04`);
    const shown = await page.evaluate(async () => {
      const view = document.querySelector<HTMLElement & { updateComplete: Promise<boolean> }>('.view');
      const entry = (id: string, start: string, end: string) => {
        const at = (time: string) => Temporal.PlainDateTime.from(`2027-03-04T${time}`);
        return { id, title: id, start: at(start), end: at(end), allDay: false };
      };
      const entries = [
        ...['Infrastructure', 'Recruitment', 'Budgeting'].map((id) => entry(id, '10:00', '12:00')),
        ...['Call', 'Telephone conference'].map((id) => entry(id, '14:00', '14:30')),
        entry('Coffee', '16:00', '16:15'),
      ];
      if (view === null) throw new Error('No view.');
      Object.assign(view, { entries });
      await view.updateComplete;
      return entries.map(({ id }) => {
        const element = view.shadowRoot?.querySelector(`[data-entry="${id}"]`);
        const title = element?.querySelector('.title');
        const time = element?.querySelector('.time')?.getBoundingClientRect() ?? new DOMRect();
        const box = element?.getBoundingClientRect() ?? new DOMRect();
        const text = document.createRange();
        if (title != null) text.selectNodeContents(title);
        const lines = new Set([...text.getClientRects()].map((line) => Math.round(line.top))).size;
        const whole = time.left >= box.left && time.right <= box.right + 1 && time.top < box.bottom - 2;
        return { id, width: box.width, lines, above: (title?.getBoundingClientRect().top ?? 0) - box.top, time: whole ? 'whole' : time.top >= box.bottom - 2 ? 'out of sight' : 'cut', short: element?.classList.contains('line') };
      });
    });
    for (const { id, width, lines, above } of shown.slice(0, 3)) {
      expect(above, id).toBeLessThan(5);
      if (name === 'week') expect(width, id).toBeLessThan(70);
      expect(lines, id).toBe(1);
    }
    for (const { id, short, time } of shown.slice(3)) {
      expect(short, id).toBe(true);
      // The times go first where there is no room, and come back whole where there is.
      if (name === 'week') expect(time, id).not.toBe('cut');
      else expect(time, id).toBe('whole');
    }
    await page.close();
  });

  it('shows whole lines of an entry, and as many as there is room for', async () => {
    const page = await open('view=week&day=2027-03-04');
    const shown = await page.evaluate(async () => {
      const view = document.querySelector<HTMLElement & { updateComplete: Promise<boolean> }>('.view');
      if (view === null) throw new Error('No view.');
      const at = (time: string) => Temporal.PlainDateTime.from(`2027-03-04T${time}`);
      // Side by side, from fifty minutes to three hours, each with more to say than it can hold.
      const ends = ['10:50', '11:00', '11:15', '11:40', '12:05', '13:00'];
      const location = 'The large room of the second floor, on the left after the stairs, where the windows are';
      Object.assign(view, { entries: ends.map((end) => ({ id: end, title: 'Tea in the inn by the sea', location, start: at('10:00'), end: at(end), allDay: false })) });
      await view.updateComplete;
      return ends.map((id) => {
        const element = view.shadowRoot?.querySelector(`[data-entry="${id}"]`);
        const words = element?.querySelector('.lines');
        if (element == null || words == null) throw new Error(`No entry until ${id}.`);
        const height = Number.parseFloat(getComputedStyle(words).lineHeight);
        const edge = words.getBoundingClientRect().bottom;
        // The lines of the title, of the times and of the place. (Around all three, a range would count their boxes too.)
        const boxes = [...words.children].flatMap((part) => {
          const text = document.createRange();
          text.selectNodeContents(part);
          return [...text.getClientRects()];
        });
        // How many lines the middle of each is above the edge: that of its letters is that of the line, however tall the font.
        const above = [...new Set(boxes.map(({ top, bottom }) => Math.round((10 * (edge - (top + bottom) / 2)) / height) / 10))];
        return {
          id,
          whole: above.filter((lines) => lines >= 0.4).length,
          hidden: above.filter((lines) => lines <= -0.4).length,
          lines: above.length,
          // What is left under the last line is less than a line.
          left: (element.getBoundingClientRect().bottom - edge) / height,
        };
      });
    });
    for (const { id, whole, hidden, lines, left } of shown) {
      expect(whole + hidden, `lines cut, until ${id}`).toBe(lines);
      expect(whole, id).toBeGreaterThanOrEqual(2);
      expect(hidden, id).toBeGreaterThan(0);
      expect(left, id).toBeGreaterThanOrEqual(0);
      expect(left, id).toBeLessThan(1.2);
    }
    await page.close();
  });

  it('keeps the hours where they are when a day or an entry above them gets the focus (R-UX-10)', async () => {
    const page = await open('view=week&day=2027-03-04');
    const top = () =>
      page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return document.querySelector('.view')?.shadowRoot?.querySelector('.grid')?.scrollTop;
      });
    await enter(page);
    const hours = await top();
    expect(hours).toBeGreaterThan(200);
    await press(page, 'ArrowRight');
    expect((await focus(page)).day).toBe('2027-03-05');
    expect(await top()).toBe(hours);
    await press(page, 'ArrowLeft', 'Tab');
    expect((await focus(page)).entry).toBe('conference');
    expect(await top()).toBe(hours);
    await page.close();
  });

  it('moves in the agenda with the arrow keys, from a single tab stop', async () => {
    const page = await open('view=agenda&day=2027-03-04');
    expect(await stops(page)).toHaveLength(1);
    await page.evaluate(() => {
      document.querySelector('.view')?.shadowRoot?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
    });
    await press(page, 'ArrowDown', 'ArrowDown');
    expect((await focus(page)).entry).toBe('lunch');
    expect(await stops(page)).toHaveLength(1);
    await press(page, 'Home');
    expect((await focus(page)).entry).toBe('conference');
    await page.close();
  });

  it('lists the entries found under the headings of the host, in its order, each with its date', async () => {
    const page = await open('view=results&day=2027-03-04');
    const found = await page.evaluate(() =>
      [...(document.querySelector('.view')?.shadowRoot?.querySelectorAll('section') ?? [])].map((section) => [
        section.querySelector('h3')?.textContent,
        ...[...section.querySelectorAll<HTMLElement>('[data-entry]')].map((entry) => entry.dataset['entry']),
      ]),
    );
    expect(found).toEqual([
      ['Upcoming', 'conference', 'review-4', 'hostile', ...[5, 6, 7, 8, 9].map((week) => `review-${String(week)}`)],
      ['Past', 'review-3', 'review-2', 'review-1', 'review-0'],
    ]);
    const [name] = await stops(page);
    expect(name).toMatch(/^Tue, 2 March\s?–\s?Thu, 4 March 2027 Conference Work$/u);
    await page.evaluate(() => {
      document.querySelector('.view')?.shadowRoot?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
    });
    await press(page, 'End');
    expect((await focus(page)).entry).toBe('review-0');
    // It may stand for others: that it repeats is shown, and said once.
    expect((await stops(page))[0]).toMatch(/^Mon, 8 February 2027, 09:00\s?–\s?10:00 Weekly review Room 1 Repeats Work$/u);
    await press(page, 'Enter');
    expect(await page.$eval('.opened', (output) => output.textContent)).toBe('review-0');
    await page.close();
  });

  interface Spot {
    readonly x: number;
    readonly y: number;
  }
  /** A point of an element of the view, given as fractions of its size, once it holds from one frame to the next: the days scroll to the working hours after they are first laid out. */
  const spot = async (page: Page, selector: string, x = 0.5, y = 0.5): Promise<Spot> => {
    const found = await page.evaluate(
      async (s, fx, fy) => {
        const read = () => {
          const box = document.querySelector('.view')?.shadowRoot?.querySelector(s)?.getBoundingClientRect();
          return box === undefined ? null : { x: box.left + box.width * fx, y: box.top + box.height * fy };
        };
        let before: ReturnType<typeof read> = null;
        for (let frame = 0; frame < 30; frame += 1) {
          await new Promise(requestAnimationFrame);
          const now = read();
          if (now !== null && now.x === before?.x && now.y === before.y) return now;
          before = now;
        }
        return before;
      },
      selector,
      x,
      y,
    );
    if (found === null) throw new Error(`Nothing matches ${selector}.`);
    return found;
  };
  /** A time of a day of the time grid. */
  const at = (page: Page, day: string, hour: number) => spot(page, `.hours [data-cell="${day}"]`, 0.5, hour / 24);
  const drag = async (page: Page, from: Spot, to: Spot, during?: () => Promise<void>) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await during?.();
    await page.mouse.up();
  };
  const said = (page: Page) =>
    page.evaluate(() => ({
      moved: document.querySelector('output.moved')?.textContent,
      opened: document.querySelector('output.opened')?.textContent,
    }));
  /** No finger rests without moving a little. */
  const tremble = async (page: Page, { x, y }: { x: number; y: number }) => {
    for (const slip of [2, 0, 2, 0]) {
      await page.touchscreen.touchMove(x + slip, y + slip);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  };
  const state = (page: Page) =>
    page.evaluate(() => {
      const root = document.querySelector('.view')?.shadowRoot;
      return {
        ghosts: [...(root?.querySelectorAll('.ghost') ?? [])].map((ghost) => ghost.textContent.trim().replaceAll(/\s+/gu, ' ')),
        leaving: [...(root?.querySelectorAll<HTMLElement>('.entry.moving') ?? [])].map((entry) => entry.dataset['entry']),
        live: root?.querySelector('.news')?.textContent,
      };
    });
  const focusOn = (page: Page, id: string) =>
    page.evaluate((entry) => {
      document.querySelector('.view')?.shadowRoot?.querySelector<HTMLElement>(`[data-entry="${entry}"]`)?.focus();
    }, id);

  describe('moving entries', () => {
    it('drags an entry to another day and time, and shows where it goes', async () => {
      const page = await open('view=week&day=2027-03-04');
      const from = await at(page, '2027-03-04', 12.5);
      const to = await at(page, '2027-03-05', 14.52);
      // Its left half: other entries overlap the right one.
      await drag(page, { ...from, x: from.x - 30 }, to, async () => {
        expect(await state(page)).toEqual({ ghosts: ['Lunch 14:00–15:30 Bistro'], leaving: ['lunch'], live: '' });
        expect(await screenProblems(page)).toEqual([]);
      });
      // The release of the button is no click.
      await expect.poll(() => said(page)).toEqual({ moved: 'lunch 2027-03-05T14:00/2027-03-05T15:30', opened: '' });
      expect(await state(page)).toEqual({ ghosts: [], leaving: [], live: '' });
      const clicked = await spot(page, '[data-entry="lunch"]');
      await page.mouse.click(clicked.x, clicked.y);
      await expect.poll(async () => (await said(page)).opened).toBe('lunch');
      expect(await violations(page)).toEqual([]);
      expect(errors).toEqual([]);
      await page.close();
    });

    it('drags the ends of an entry among the hours', async () => {
      const page = await open('view=day&day=2027-03-04');
      await drag(page, await spot(page, '[data-entry="lunch"] .grip.end'), await at(page, '2027-03-04', 14.95));
      await expect.poll(async () => (await said(page)).moved).toBe('lunch 2027-03-04T12:00/2027-03-04T15:00');
      await drag(page, await spot(page, '[data-entry="lunch"] .grip.start'), await at(page, '2027-03-04', 11.25));
      await expect.poll(async () => (await said(page)).moved).toMatch(/, lunch 2027-03-04T11:15\/2027-03-04T15:00$/u);
      await page.close();
    });

    it('drags an entry between the hours and the whole days', async () => {
      const page = await open('view=week&day=2027-03-04');
      const lunch = await at(page, '2027-03-04', 12.5);
      await drag(page, { ...lunch, x: lunch.x - 30 }, await spot(page, '.long [data-cell="2027-03-06"]'));
      await expect.poll(async () => (await said(page)).moved).toBe('lunch 2027-03-06T00:00/2027-03-07T00:00 whole days');
      await drag(page, await spot(page, '.long [data-entry="conference"]'), await at(page, '2027-03-03', 9.1));
      await expect.poll(async () => (await said(page)).moved).toMatch(/, conference 2027-03-03T09:00\/2027-03-03T10:00$/u);
      await page.close();
    });

    it('drags an entry of a month to another day, and the ends of those of several', async () => {
      const page = await open('view=month&day=2027-03-20');
      await resize(page, '60rem');
      await expect.poll(() => entries(page)).toContain('visit');
      await drag(page, await spot(page, '[data-entry="lunch"]'), await spot(page, '[data-cell="2027-03-17"]', 0.5, 0.9), async () => {
        expect(await state(page)).toMatchObject({ ghosts: ['12:00 Lunch'], leaving: ['lunch'] });
      });
      await expect.poll(async () => (await said(page)).moved).toBe('lunch 2027-03-17T12:00/2027-03-17T13:30');
      await drag(page, await spot(page, '[data-entry="conference"] .grip.end'), await spot(page, '[data-cell="2027-03-09"]'), async () => {
        // One mark for each week.
        expect((await state(page)).ghosts).toEqual(['Conference', 'Conference']);
      });
      await expect.poll(async () => (await said(page)).moved).toMatch(/, conference 2027-03-02T00:00\/2027-03-10T00:00 whole days$/u);
      await page.close();
    });

    it('gives up with Escape, and leaves alone an entry that may not be moved', async () => {
      const page = await open('view=week&day=2027-03-04');
      const lunch = await at(page, '2027-03-04', 12.5);
      await drag(page, { ...lunch, x: lunch.x - 30 }, await at(page, '2027-03-05', 14), async () => {
        await press(page, 'Escape');
        expect((await state(page)).ghosts).toEqual([]);
      });
      await drag(page, await spot(page, '[data-entry="holiday"]'), await spot(page, '.long [data-cell="2027-03-06"]'), async () => {
        expect((await state(page)).ghosts).toEqual([]);
      });
      expect((await said(page)).moved).toBe('');
      await page.close();
    });

    it('scrolls when an entry is dragged to an edge', async () => {
      const page = await open('view=week&day=2027-03-04');
      const scrolled = () => page.evaluate(() => document.querySelector('.view')?.shadowRoot?.querySelector('.grid')?.scrollTop ?? 0);
      const before = await scrolled();
      const lunch = await at(page, '2027-03-04', 12.5);
      const grid = await spot(page, '.grid', 0.5, 1);
      await drag(page, { ...lunch, x: lunch.x - 30 }, { x: lunch.x, y: grid.y - 4 }, async () => {
        await expect.poll(scrolled).toBeGreaterThan(before + 100);
      });
      // Where the pointer is once the hours have scrolled, not where it was.
      const moved = /T(?<hour>\d\d):/u.exec((await said(page)).moved ?? '')?.groups?.['hour'];
      expect(Number(moved)).toBeGreaterThan(18);
      await page.close();
    });

    it('does not scroll while an entry only crosses the edge, on its way from the whole days to an hour', async () => {
      const page = await open('view=week&day=2027-03-04');
      const from = await spot(page, '.long [data-entry="conference"]');
      const to = await at(page, '2027-03-03', 9.1);
      const head = await spot(page, '.top', 0.5, 1);
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, head.y - 5);
      await page.mouse.move(to.x, head.y + 6);
      await page.evaluate(async () => {
        for (let frame = 0; frame < 4; frame += 1) await new Promise(requestAnimationFrame);
      });
      await page.mouse.move(to.x, to.y);
      // On the screen: the browser scrolls by itself for the row that the whole days lose, and the hours stay in place.
      expect(Math.abs((await at(page, '2027-03-03', 9.1)).y - to.y)).toBeLessThan(2);
      await page.mouse.up();
      expect((await said(page)).moved).toMatch(/^conference 2027-03-03T09:00/u);
      await page.close();
    });

    it('moves an entry with Alt and the arrow keys, says where it goes, and waits for Enter (R-UX-10, R-UX-11)', async () => {
      const page = await open('view=week&day=2027-03-04');
      await focusOn(page, 'lunch');
      expect(await page.evaluate(() => {
        const root = document.querySelector('.view')?.shadowRoot;
        return root?.getElementById(root.activeElement?.getAttribute('aria-describedby') ?? '')?.textContent;
      })).toMatch(/^Alt and the arrow keys/u);
      await page.keyboard.down('Alt');
      await press(page, 'ArrowDown');
      expect(await state(page)).toEqual({ ghosts: ['Lunch 12:15–13:45 Bistro'], leaving: ['lunch'], live: 'Lunch, Thu 4 March, 12:15–13:45, Enter to confirm, Escape to cancel' });
      await press(page, 'ArrowRight');
      expect((await state(page)).live).toBe('Fri 5 March, 12:15–13:45');
      expect(await screenProblems(page)).toEqual([]);
      await page.keyboard.down('Shift');
      await press(page, 'ArrowDown');
      await page.keyboard.up('Shift');
      await page.keyboard.up('Alt');
      expect((await said(page)).moved).toBe('');
      await press(page, 'Enter');
      await expect.poll(() => said(page)).toEqual({ moved: 'lunch 2027-03-05T12:15/2027-03-05T14:00', opened: '' });
      // The entry keeps the focus where it now is.
      expect((await focus(page)).entry).toBe('lunch');
      await page.close();
    });

    it('gives up with Escape or when the focus leaves, and says so', async () => {
      const page = await open('view=month&day=2027-03-04');
      const move = async () => {
        await focusOn(page, 'lunch');
        await page.keyboard.down('Alt');
        await press(page, 'ArrowDown');
        await page.keyboard.up('Alt');
        expect((await state(page)).ghosts).toEqual(['12:00 Lunch']);
      };
      await resize(page, '60rem');
      await expect.poll(() => entries(page)).toContain('lunch');
      await move();
      await press(page, 'Escape');
      expect(await state(page)).toEqual({ ghosts: [], leaving: [], live: 'Not moved' });
      await move();
      await press(page, 'Tab');
      expect((await state(page)).ghosts).toEqual([]);
      expect(await said(page)).toEqual({ moved: '', opened: '' });
      await page.close();
    });

    it('says that an entry may not be moved, and does not leave the page (R-UX-11)', async () => {
      const page = await open('view=week&day=2027-03-04');
      await page.goto(`${origin}/?view=month&day=2027-03-04`, { waitUntil: 'load' });
      await focusOn(page, 'holiday');
      await page.keyboard.down('Alt');
      await press(page, 'ArrowLeft');
      await page.keyboard.up('Alt');
      expect(await state(page)).toEqual({ ghosts: [], leaving: [], live: 'This event cannot be moved' });
      expect(page.url()).toContain('view=month');
      await page.close();
    });

    it('moves to the left what goes later, from right to left (R-UX-22)', async () => {
      const page = await open('view=month&day=2027-03-04&locale=ar&dir=rtl');
      await focusOn(page, 'conference');
      await page.keyboard.down('Alt');
      await press(page, 'ArrowLeft');
      await page.keyboard.up('Alt');
      await press(page, 'Enter');
      await expect.poll(async () => (await said(page)).moved).toBe('conference 2027-03-03T00:00/2027-03-06T00:00 whole days');
      await drag(page, await spot(page, '[data-entry="conference"] .grip.end'), await spot(page, '[data-cell="2027-03-06"]'));
      await expect.poll(async () => (await said(page)).moved).toMatch(/, conference 2027-03-03T00:00\/2027-03-07T00:00 whole days$/u);
      await page.close();
    });

    it('takes an entry under a finger that rests, and scrolls under one that moves', async () => {
      const page = await open('view=day&day=2027-03-04');
      const from = await at(page, '2027-03-04', 12.5);
      const left = { ...from, x: from.x - 200 };
      const to = await at(page, '2027-03-04', 14.5);
      await page.touchscreen.touchStart(left.x, left.y);
      await page.touchscreen.touchMove(left.x, left.y + 30);
      await new Promise((resolve) => setTimeout(resolve, 600));
      expect((await state(page)).ghosts).toEqual([]);
      await page.touchscreen.touchEnd();
      const again = await at(page, '2027-03-04', 12.5);
      await page.touchscreen.touchStart(left.x, again.y);
      await tremble(page, { x: left.x, y: again.y });
      await expect.poll(async () => (await state(page)).ghosts).toEqual(['Lunch 12:00–13:30 Bistro']);
      await page.touchscreen.touchMove(left.x, again.y + (to.y - from.y));
      await page.touchscreen.touchEnd();
      await expect.poll(() => said(page)).toEqual({ moved: 'lunch 2027-03-04T14:00/2027-03-04T15:30', opened: '' });
      await page.close();
    });
  });

  describe('drawing new entries', () => {
    it('draws among the hours, in either direction, and shows the time', async () => {
      const page = await open('view=week&day=2027-03-04');
      await drag(page, await at(page, '2027-03-03', 10.02), await at(page, '2027-03-03', 11.55), async () => {
        expect(await state(page)).toMatchObject({ ghosts: ['New event 10:00–11:30'], leaving: [] });
      });
      expect(await said(page)).toEqual({ moved: 'new-1 2027-03-03T10:00/2027-03-03T11:30', opened: '' });
      // The click that ends the gesture chooses no day.
      expect(await page.evaluate(() => document.querySelector('.view')?.shadowRoot?.querySelector<HTMLElement>('.hours [aria-selected="true"]')?.dataset['cell'])).toBe('2027-03-04');
      await drag(page, await at(page, '2027-03-03', 16), await at(page, '2027-03-03', 14.98));
      expect((await said(page)).moved).toBe('new-1 2027-03-03T10:00/2027-03-03T11:30, new-2 2027-03-03T15:00/2027-03-03T16:00');
      await page.close();
    });

    it('draws whole days above the hours, and in a month', async () => {
      const page = await open('view=week&day=2027-03-10');
      await drag(page, await spot(page, '.long [data-cell="2027-03-13"]', 0.5, 0.9), await spot(page, '.long [data-cell="2027-03-14"]', 0.5, 0.9), async () => {
        expect((await state(page)).ghosts).toEqual(['New event']);
      });
      expect((await said(page)).moved).toBe('new-1 2027-03-13T00:00/2027-03-15T00:00 whole days');
      await page.close();
      const month = await open('view=month&day=2027-03-04');
      // Over the end of a week.
      await drag(month, await spot(month, '[data-cell="2027-03-27"]', 0.5, 0.9), await spot(month, '[data-cell="2027-03-30"]', 0.5, 0.9), async () => {
        expect((await state(month)).ghosts).toEqual(['New event', 'New event']);
      });
      expect((await said(month)).moved).toBe('new-1 2027-03-27T00:00/2027-03-31T00:00 whole days');
      await month.close();
    });

    it('makes an hour of two clicks, and nothing of one', async () => {
      const page = await open('view=week&day=2027-03-04');
      const free = await at(page, '2027-03-03', 10.7);
      await page.mouse.click(free.x, free.y);
      expect((await focus(page)).day).toBe('2027-03-03');
      expect((await said(page)).moved).toBe('');
      await new Promise((resolve) => setTimeout(resolve, 600));
      await page.mouse.click(free.x, free.y, { count: 2 });
      expect((await said(page)).moved).toBe('new-1 2027-03-03T10:30/2027-03-03T11:30');
      await page.close();
    });

    it('takes the day that was aimed at, though the first of two clicks changes the month', async () => {
      const page = await open('view=month&day=2027-03-04');
      const april = await spot(page, '[data-cell="2027-04-01"]', 0.5, 0.9);
      await page.mouse.click(april.x, april.y, { count: 2 });
      expect(await said(page)).toEqual({ moved: 'new-1 2027-04-01T00:00/2027-04-02T00:00 whole days', opened: '' });
      await page.close();
    });

    it('gives up with Escape, and draws nothing where the host takes no new entry', async () => {
      const page = await open('view=week&day=2027-03-04');
      await drag(page, await at(page, '2027-03-03', 10), await at(page, '2027-03-03', 12), async () => {
        await page.keyboard.press('Escape');
        expect((await state(page)).ghosts).toEqual([]);
      });
      expect(await said(page)).toEqual({ moved: '', opened: '' });
      await page.close();
      const fixed = await open('view=week&day=2027-03-04&create=no');
      const free = await at(fixed, '2027-03-03', 10);
      await drag(fixed, free, await at(fixed, '2027-03-03', 12), async () => {
        expect((await state(fixed)).ghosts).toEqual([]);
      });
      await fixed.mouse.click(free.x, free.y, { count: 2 });
      expect(await said(fixed)).toEqual({ moved: '', opened: '' });
      expect((await focus(fixed)).day).toBe('2027-03-03');
      await fixed.close();
    });

    it('gives an hour to a finger that rests, more of it to one that goes on, and scrolls under one that moves', async () => {
      const page = await open('view=day&day=2027-03-03');
      const from = await at(page, '2027-03-03', 11.6);
      await page.touchscreen.touchStart(from.x, from.y);
      await page.touchscreen.touchMove(from.x, from.y + 30);
      await new Promise((resolve) => setTimeout(resolve, 600));
      expect((await state(page)).ghosts).toEqual([]);
      await page.touchscreen.touchEnd();
      const again = await at(page, '2027-03-03', 11.6);
      const to = await at(page, '2027-03-03', 13);
      await page.touchscreen.touchStart(again.x, again.y);
      await tremble(page, again);
      await expect.poll(async () => (await state(page)).ghosts).toEqual(['New event 11:30–12:30']);
      // A finger that hardly slips still rests.
      await page.touchscreen.touchMove(again.x, again.y + 3);
      expect((await state(page)).ghosts).toEqual(['New event 11:30–12:30']);
      await page.touchscreen.touchMove(again.x, to.y);
      await expect.poll(async () => (await state(page)).ghosts).toEqual(['New event 11:30–13:00']);
      await page.touchscreen.touchEnd();
      await expect.poll(() => said(page)).toEqual({ moved: 'new-1 2027-03-03T11:30/2027-03-03T13:00', opened: '' });
      await page.close();
    });
  });

  it('turns the months of the date picker without choosing, then chooses (R-UX-10)', async () => {
    const page = await open('view=week&day=2027-03-04');
    const picker = () =>
      page.evaluate(() => {
        const root = document.querySelector('calendar-picker')?.shadowRoot;
        const active = root?.activeElement;
        return { month: root?.querySelector('.month')?.textContent, day: active instanceof HTMLElement ? active.dataset['day'] : undefined, chosen: root?.querySelector<HTMLElement>('[aria-selected="true"] [data-day]')?.dataset['day'] };
      });
    await page.evaluate(() => {
      document.querySelector('calendar-picker')?.shadowRoot?.querySelector<HTMLElement>('[data-day][tabindex="0"]')?.focus();
    });
    await press(page, 'PageDown', 'ArrowRight');
    expect(await picker()).toEqual({ month: 'April 2027', day: '2027-04-05', chosen: undefined });
    await press(page, 'Enter');
    await expect.poll(picker).toEqual({ month: 'April 2027', day: '2027-04-05', chosen: '2027-04-05' });
    expect(await page.evaluate(() => document.querySelector('.view')?.shadowRoot?.querySelector<HTMLElement>('[data-day]')?.dataset['day'])).toBe('2027-04-05');
    await page.close();
  });

  it('shows hostile text as text, and drops a colour that is not one (R-SEC-1)', async () => {
    const page = await open('view=month&day=2027-03-11');
    const hostile = await page.evaluate(() => {
      const button = document.querySelector('.view')?.shadowRoot?.querySelector<HTMLElement>('[data-entry="hostile"]');
      return { title: button?.querySelector('.title')?.textContent, children: button?.querySelectorAll('img').length, color: button?.style.getPropertyValue('--calendar-color') };
    });
    expect(hostile).toEqual({ title: '<img src=x onerror=alert(1)>', children: 0, color: '' });
    expect(requests.filter((url) => !url.startsWith(origin))).toEqual([]);
    await page.close();
  });

  it('takes the first day of the week and the weekend from the region (R-UX-21)', async () => {
    const page = await open('view=week&day=2027-03-04&locale=en-US');
    const week = await page.evaluate(() => {
      const root = document.querySelector('.view')?.shadowRoot;
      return { first: root?.querySelector<HTMLElement>('[data-day]')?.dataset['day'], weekend: [...(root?.querySelectorAll<HTMLElement>('.hours .weekend') ?? [])].map((cell) => cell.dataset['cell']) };
    });
    expect(week).toEqual({ first: '2027-02-28', weekend: ['2027-02-28', '2027-03-06'] });
    await page.close();
  });

  it('stays usable 360 px wide (R-UX-30)', async () => {
    for (const view of ['month', 'day', 'agenda', 'results']) {
      const page = await open(`view=${view}&day=2027-03-04`, { width: 360, height: 740 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), view).toBeLessThanOrEqual(360);
      await page.close();
    }
  });
});
