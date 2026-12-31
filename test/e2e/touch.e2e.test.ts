// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The gestures of a finger in the grids (5.1), in Firefox, by touches that
// its scroller sees first, as on a phone (marionette.ts): a finger trembles
// while it rests, and Firefox takes the first of these moves for the answer
// of the page. The tests of calendar-views.e2e.test.ts, whose touches go to
// the page alone, passed when none of this worked on the owner's phone.

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Demo, serveDemo } from './demo.js';
import { browserTargets } from './harness.js';
import { touchedFirefox, type TouchedFirefox } from './marionette.js';

const targets = (await browserTargets()).filter(({ browser }) => browser === 'firefox');
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const DAY = '2027-03-04';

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

  /** A finger that trembles for a while, then goes down by some pixels. */
  const swipe = async (x: number, y: number, rest: number, down: number): Promise<void> => {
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
  };

  it('moves an entry that it rests on, and scrolls nothing', async () => {
    const before = await scrolled();
    const [x, y] = await at(12.5);
    const [, to] = await at(14.5);
    await swipe(x - 200, y, 700, to - y);
    expect(await said()).toBe('lunch 2027-03-04T14:00/2027-03-04T15:30');
    expect(await scrolled()).toEqual(before);
    // What was kept still scrolls again.
    expect(await firefox.run(`return [document.documentElement, document.querySelector('.view').shadowRoot.querySelector('.grid')].map((e) => e.style.overflow + e.style.scrollbarGutter);`)).toEqual(['', '']);
  });

  it('draws a new entry on free time that it rests on', async () => {
    const before = await scrolled();
    const [x, y] = await at(15.1);
    const [, to] = await at(16.5);
    await swipe(x, y, 700, to - y);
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
