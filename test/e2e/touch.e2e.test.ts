// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The gestures of a finger in the grids (5.1), in Firefox, by touches that
// its scroller sees first, as on a phone (marionette.ts): a finger trembles
// while it rests, and Firefox takes the first of these moves for the answer
// of the page. The tests of calendar-views.e2e.test.ts, whose touches go to
// the page alone, passed when none of this worked on the owner's phone.

import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { slidAtOnce, told, type Touch, witness } from '../manual/finger/witness.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { type Demo, serveDemo } from './demo.js';
import { browserTargets, referenceServer } from './harness.js';
import { touchedFirefox, type TouchedFirefox } from './marionette.js';
import { applicationUrl } from './sign-in-helpers.js';

const targets = (await browserTargets()).filter(({ browser }) => browser === 'firefox');
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const DAY = '2027-03-04';
/** How long the fingers of these tests rest: little more than what the view asks for. */
const REST = 450;

/** A finger that trembles for a while, then goes down by some pixels. */
async function swipeIn(firefox: TouchedFirefox, x: number, y: number, rest: number, down: number): Promise<void> {
  await firefox.touch('down', x, y);
  for (let time = 0; time < rest; time += 50) {
    await firefox.touch('down', x + ((time / 50) % 2) * 2, y + ((time / 50 + 1) % 2) * 2);
    await pause(50);
  }
  for (let step = 1; step <= 20; step++) {
    await firefox.touch('down', x, y + (down * step) / 20);
    await pause(10);
  }
  await firefox.touch('up', x, y + down);
  await pause(200);
}

// A file without any test is an error for Vitest, and CI has jobs with Chrome alone.
if (targets.length === 0) it.skip('a finger on the calendar: no Firefox here', () => undefined);

describe.each(targets)('a finger on the calendar, in $label', (target) => {
  let demo: Demo;
  let firefox: TouchedFirefox;
  beforeAll(async () => {
    [demo, firefox] = await Promise.all([serveDemo(), touchedFirefox(target.executablePath)]);
  });
  afterAll(async () => {
    await firefox.close();
    await demo.close();
  });

  beforeEach(async () => {
    await firefox.goTo(`${demo.origin}/?view=day&day=${DAY}`);
    // On a phone, the page around the grid scrolls too.
    await firefox.run(`document.body.style.paddingBottom = '3000px';`);
    await expect.poll(() => firefox.run<boolean>(`return document.querySelector('.view')?.shadowRoot?.querySelector('[data-entry="lunch"]') != null;`)).toBe(true);
    // The view has shown the hours of the morning, and nothing moves any more.
    let last = '';
    await expect
      .poll(async () => {
        const before = last;
        last = JSON.stringify([await scrolled(), await at(12.5)]);
        return last === before && !last.startsWith('[[0');
      })
      .toBe(true);
  });

  /** The middle of an hour of the day. */
  const at = (hour: number) =>
    firefox.run<[number, number]>(
      `const { left, top, width, height } = document.querySelector('.view').shadowRoot.querySelector('.hours [data-cell="${DAY}"]').getBoundingClientRect();
      return [left + width / 2, top + (height * arguments[0]) / 24];`,
      hour,
    );
  const scrolled = () => firefox.run<[number, number]>(`return [document.querySelector('.view').shadowRoot.querySelector('.grid').scrollTop, scrollY];`);
  /** What the demonstration says that the user moved or drew. */
  const said = () => firefox.run<string>(`return document.querySelector('output.moved')?.textContent ?? '';`);

  const swipe = (x: number, y: number, rest: number, down: number) => swipeIn(firefox, x, y, rest, down);

  it('moves an entry that it rests on, and scrolls nothing', async () => {
    const before = await scrolled();
    const [x, y] = await at(12.5);
    const [, to] = await at(14.5);
    await swipe(x - 200, y, REST, to - y);
    expect(await said()).toBe('lunch 2027-03-04T14:00/2027-03-04T15:30');
    expect(await scrolled()).toEqual(before);
    // What was kept still scrolls again.
    expect(await firefox.run(`return [document.documentElement, document.querySelector('.view').shadowRoot.querySelector('.grid')].map((e) => e.style.overflow + e.style.scrollbarGutter);`)).toEqual(['', '']);
  });

  it('draws a new entry on free time that it rests on', async () => {
    const before = await scrolled();
    const [x, y] = await at(15.1);
    const [, to] = await at(16.5);
    await swipe(x, y, REST, to - y);
    expect(await said()).toBe('new-1 2027-03-04T15:00/2027-03-04T16:30');
    expect(await scrolled()).toEqual(before);
  });

  it('scrolls when it does not rest, over an entry too', async () => {
    const [top] = await scrolled();
    const [x, y] = await at(12.5);
    await swipe(x - 200, y, 0, -100);
    expect(await said()).toBe('');
    expect((await scrolled())[0]).toBeGreaterThan(top + 50);
  });
});

// The owner's phone scrolled there too when the demonstration no longer did;
// it is asked what it does by a witness in the page (test/manual/finger/).
describe.each(targets.flatMap((target) => [false, true].map((witnessed) => ({ ...target, witnessed, by: witnessed ? 'under the eyes of the witness' : 'alone' }))))('a finger on the application, as wide as a phone, in $label, $by', (target) => {
  const touches: Touch[] = [];
  const server = witness(new URL(applicationUrl).origin, (touch) => touches.push(touch));
  /** Finds an element in whatever shadow root it is. */
  const ONE = `const all = (root) => [...root.querySelectorAll('*')].flatMap((e) => [e, ...(e.shadowRoot === null ? [] : all(e.shadowRoot))]);
    const one = (selector) => all(document).find((e) => e.matches(selector));`;
  let firefox: TouchedFirefox;
  const run = <T>(script: string, ...args: readonly unknown[]) => firefox.run<T>(`${ONE} ${script}`, ...args);
  /** The middle of an hour of the day. */
  const at = (hour: number) =>
    run<[number, number]>(
      `const { left, top, width, height } = one('.view').shadowRoot.querySelector('.hours [data-cell]').getBoundingClientRect();
      return [left + width / 2, top + (height * arguments[0]) / 24];`,
      hour,
    );
  const scrolled = () => run<[number, number]>(`return [one('.view').shadowRoot.querySelector('.grid').scrollTop, scrollY];`);

  beforeAll(async () => {
    const stack = referenceServer();
    const nora = stack.accounts.find(({ user }) => user === 'nora');
    if (nora === undefined) throw new Error('No account nora.');
    await dav(`${stack.origin}${nora.calendarHome}work/`, { method: 'DELETE', credentials: nora });
    await seedAccount({ origin: stack.origin, calendarHome: nora.calendarHome, addressbookHome: nora.addressbookHome, credentials: nora }, [
      { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT'], items: [] },
    ]);
    firefox = await touchedFirefox(target.executablePath, { width: 450, height: 900 });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    await firefox.goTo(target.witnessed ? `http://127.0.0.1:${String((server.address() as AddressInfo).port)}/` : applicationUrl);
    await vi.waitUntil(() => run<boolean>(`return one('input[name="password"]') !== undefined;`), { timeout: 15_000, interval: 100 });
    await run(
      `for (const [index, name] of ['username', 'password'].entries()) {
        const input = one('input[name="' + name + '"]');
        input.value = arguments[index];
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      }
      one('form button[type="submit"]').click();`,
      nora.user,
      nora.password,
    );
    await vi.waitUntil(() => run<boolean>(`return one('.view-day') !== undefined;`), { timeout: 15_000, interval: 100 });
    await run(`one('.view-day').click();`);
    await vi.waitUntil(() => run<boolean>(`return one('.view')?.shadowRoot?.querySelector('.grid.creatable .hours') != null;`), { timeout: 15_000, interval: 100 });
    await pause(500);
  });
  afterAll(async () => {
    await firefox.close();
    server.closeAllConnections();
    server.close();
  });

  it('scrolls the hours when it does not rest', async () => {
    const [top] = await scrolled();
    const [x, y] = await at(13);
    await swipeIn(firefox, x, y, 0, -100);
    expect((await scrolled())[0]).toBeGreaterThan(top + 50);
    expect(await run(`return one('nm-event-editor') === undefined;`)).toBe(true);
  });

  it('draws an event on free time that it rests on, which the editor then has', async () => {
    const before = await scrolled();
    const [x, y] = await at(14.1);
    const [, to] = await at(15.5);
    await swipeIn(firefox, x, y, REST, to - y);
    expect(await scrolled()).toEqual(before);
    await expect.poll(() => run(`return all(one('nm-event-editor')?.shadowRoot ?? document.createElement('p')).filter((e) => e.matches('input')).map((e) => e.value).filter((value) => /^\\d\\d?:\\d\\d/.test(value));`)).toEqual(['14:00', '15:30']);
  });

  it.runIf(target.witnessed)('is told by the witness: what scrolled, what was drawn, and when', async () => {
    await vi.waitFor(() => { expect(touches).toHaveLength(2); }, 5000);
    const [scrolling, drawing] = touches.map((touch, i) => told(touch, i + 1));
    expect(scrolling).toMatch(/No hour appeared.*\n {2}SCROLLED: div\.grid by \d+/u);
    expect(scrolling).toContain('pointercancel');
    expect(touches.map(slidAtOnce)).toEqual([true, false]);
    expect(touches.map(({ drawable, on }) => [drawable, on])).toEqual([[true, 'free time'], [true, 'free time']]);
    // After 350 ms, which a busy machine lengthens, and before the finger moves.
    expect(drawing).toMatch(/After [34]\d\d ms an hour appeared.*3:30 PM$/mu);
    expect(drawing).toContain('Nothing scrolled.');
    expect(drawing).toMatch(/touchmove [^|]* refused/u);
  });
});
