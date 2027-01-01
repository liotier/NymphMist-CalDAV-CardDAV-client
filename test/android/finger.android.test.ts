// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The gestures of a finger in the grids (5.1), in Firefox for Android.

import { mkdirSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Demo, serveDemo } from '../e2e/demo.js';
import { adb, type Phone, phone } from './phone.js';

const DAY = '2027-03-04';
const OUT = 'test/android/out';

describe('a finger on the calendar, in Firefox for Android', () => {
  let demo: Demo;
  let firefox: Phone;
  const at = (hour: number) =>
    firefox.run<[number, number]>(
      `const { left, top, width, height } = document.querySelector('.view').shadowRoot.querySelector('.hours [data-cell="${DAY}"]').getBoundingClientRect();
      return [left + width * 0.7, top + (height * arguments[0]) / 24];`,
      hour,
    );
  const state = () =>
    firefox.run<string>(`return JSON.stringify({ grid: document.querySelector('.view').shadowRoot.querySelector('.grid').scrollTop, page: scrollY, visual: [visualViewport.scale, visualViewport.offsetTop, visualViewport.height], inner: [innerWidth, innerHeight], said: document.querySelector('output.moved')?.textContent ?? '', seen: window.seen ?? [] });`);

  beforeAll(async () => {
    mkdirSync(OUT, { recursive: true });
    demo = await serveDemo();
    const { port } = new URL(demo.origin);
    await adb('reverse', `tcp:${port}`, `tcp:${port}`);
    firefox = await phone('apz.inputqueue:4,apz.inputstate:4,apz.eventstate:4,apz.gesture:4');
  });
  afterAll(async () => {
    await demo.close();
    await (firefox as Phone | undefined)?.close();
  });

  for (const padding of [0, 3000])
    for (const rest of [0, 450, 1200])
      it(`slides after ${String(rest)} ms, with ${String(padding)} pixels under the grid`, async () => {
        await firefox.goTo(`${demo.origin}/?view=day&day=${DAY}`);
        await firefox.run(`document.body.style.paddingBottom = '${String(padding)}px';`);
        await expect.poll(() => firefox.run<boolean>(`return document.querySelector('.view')?.shadowRoot?.querySelector('[data-entry="lunch"]') != null;`), { timeout: 20_000 }).toBe(true);
        // Three o'clock in the middle of the grid, and the grid on the screen.
        await firefox.run(`const view = document.querySelector('.view'), grid = view.shadowRoot.querySelector('.grid'); view.scrollIntoView({ block: 'center' }); grid.scrollTop = (grid.scrollHeight * 15) / 24 - grid.clientHeight / 2;`);
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await firefox.run(
          `window.seen = []; const began = performance.now();
          for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'contextmenu'])
            window.addEventListener(type, (event) => { window.seen.push([type, Math.round(performance.now() - began), Math.round(event.clientX ?? event.touches[0]?.clientX ?? 0), Math.round(event.clientY ?? event.touches[0]?.clientY ?? 0), event.cancelable]); setTimeout(() => { window.seen.push([type + ' refused', event.defaultPrevented]); }); }, true);`,
        );
        const [x, y] = await at(15.1);
        const [, to] = await at(16.5);
        console.log(`== rest ${String(rest)}, padding ${String(padding)}`, x, y, to, await state());
        const [from, until] = [await firefox.onGlass(x, y), await firefox.onGlass(x, to)];
        console.log('on the glass', from, until);
        await adb('shell', `log -t NymphMist "== rest ${String(rest)} padding ${String(padding)}"`);
        await firefox.slide(from, until, rest);
        console.log('after', await state());
        await firefox.picture(`${OUT}/rest-${String(rest)}-${String(padding)}.png`);
      });

  it('has the preferences of a phone', async () => {
    console.log(await firefox.inFirefox(`return ['apz.content_response_timeout', 'apz.touch_start_tolerance', 'ui.click_hold_context_menus.delay', 'ui.click_hold_context_menus', 'apz.allow_zooming'].map((name) => name + ' ' + (Services.prefs.getPrefType(name) === 64 ? Services.prefs.getIntPref(name) : Services.prefs.getPrefType(name) === 128 ? Services.prefs.getBoolPref(name) : Services.prefs.getStringPref(name, 'none'))).join(', ');`));
  });
});
