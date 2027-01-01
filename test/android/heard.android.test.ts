// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// An experiment: on the owner's phone the gestures fail in NymphMist, and work
// in the same page with a witness that listens to the fingers. Whether the
// listening is what makes them work: the same finger, on a page where
// everything is listened to, then the pointer alone, then nothing.

import { mkdirSync } from 'node:fs';
import { afterAll, beforeAll, expect, inject, it } from 'vitest';
import { adb, type Phone, phone } from './phone.js';

const OUT = 'test/android/out';
const VIEW = `(document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('.view'))`;
const HEARD = {
  everything: ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'contextmenu'],
  touches: ['touchstart', 'touchmove'],
  pointer: ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'],
  nothing: [],
} as const;

let firefox: Phone;
const server = () => {
  const found = inject('stack').servers.find(({ name }) => name === 'radicale');
  if (found === undefined) throw new Error('The server stack has no Radicale.');
  return found;
};

beforeAll(async () => {
  mkdirSync(OUT, { recursive: true });
  const { port } = new URL(server().origin);
  await adb('reverse', `tcp:${port}`, `tcp:${port}`);
  firefox = await phone('apz.inputqueue:4,apz.inputstate:4,apz.eventstate:4,apz.gesture:4');
});
afterAll(async () => {
  await (firefox as Phone | undefined)?.close();
});

const until = (script: string) => expect.poll(() => firefox.run<boolean>(`return ${script};`), { timeout: 30_000 }).toBe(true);

async function open(): Promise<void> {
  const { origin, accounts } = server();
  await firefox.goTo('about:blank');
  await firefox.goTo(`${origin}/#calendar`);
  await until(`document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sign-in')?.shadowRoot?.querySelector('form') != null || ${VIEW} != null`);
  await firefox.run(
    `const form = document.querySelector('nm-shell').shadowRoot.querySelector('nm-sign-in')?.shadowRoot?.querySelector('form');
    if (!form) return;
    form.querySelector('[name="username"]').value = arguments[0];
    form.querySelector('[name="password"]').value = arguments[1];
    form.requestSubmit();`,
    accounts[0]?.user,
    accounts[0]?.password,
  );
  await until(`${VIEW} != null`);
  await firefox.run(`document.querySelector('nm-shell').shadowRoot.querySelector('nm-calendar').shadowRoot.querySelector('.view-day').click();`);
  await until(`${VIEW}?.shadowRoot?.querySelectorAll('.hours [data-cell]').length === 1`);
}

const results: string[] = [];

async function slide(layout: string, heard: keyof typeof HEARD, rest: number): Promise<void> {
  await open();
  await firefox.run(`const view = ${VIEW}, grid = view.shadowRoot.querySelector('.grid'); view.scrollIntoView({ block: 'center' }); grid.scrollTop = (grid.scrollHeight * 15) / 24 - grid.clientHeight / 2;`);
  await new Promise((resolve) => setTimeout(resolve, 1000));
  await firefox.run(
    `window.seen = [];
    for (const type of arguments[0]) window.addEventListener(type, (event) => { window.seen.push(type + (event.cancelable ? '' : ' final')); }, { capture: true, passive: true });`,
    HEARD[heard],
  );
  await new Promise((resolve) => setTimeout(resolve, 500));
  const at = (hour: number) =>
    firefox.run<[number, number]>(
      `const { left, top, width, height } = ${VIEW}.shadowRoot.querySelector('.hours [data-cell]').getBoundingClientRect();
      return [left + width * 0.7, top + (height * arguments[0]) / 24];`,
      hour,
    );
  const state = () =>
    firefox.run<string>(`
      const scrolled = [];
      for (let at = ${VIEW}?.shadowRoot.querySelector('.grid'); at; at = at.assignedSlot ?? at.parentElement ?? at.getRootNode().host) scrolled.push(Math.round(at.scrollTop));
      const editor = document.querySelector('nm-shell')?.shadowRoot.querySelector('nm-calendar')?.shadowRoot?.querySelector('nm-event-editor')?.shadowRoot;
      const made = [...(editor?.querySelectorAll('[data-field="start-time"], [data-field="end-time"]') ?? [])].map(({ value }) => value).join(' ');
      const counted = Object.entries(Object.groupBy(window.seen ?? [], (type) => type)).map(([type, all]) => type + ' ' + all.length).join(', ');
      return 'scrolled ' + scrolled.filter((by) => by !== 0).join() + '; seen at ' + Math.round(visualViewport.offsetTop) + ' of ' + Math.round(visualViewport.height) + '/' + innerHeight + '; made ' + (made || 'nothing') + '; heard ' + counted;`);
  const [from, to] = [await at(16.1), await at(14.6)];
  const before = await state();
  const began = new Date().toISOString().slice(11, 23);
  await firefox.slide(await firefox.onGlass(...from), await firefox.onGlass(...to), rest);
  results.push(`${layout}, ${heard}, ${String(rest)} ms, at ${began}: BEFORE ${before} AFTER ${await state()}`);
  if (!results.at(-1)?.includes('AFTER') || /AFTER .*made nothing/u.test(results.at(-1) ?? '')) await firefox.picture(`${OUT}/heard-${String(results.length)}.png`);
}

const RESTS = [500, 1000];
const asOnAComputer = (on: boolean) =>
  firefox.inFirefox(
    `const window = Services.wm.getMostRecentWindow('navigator:geckoview');
    (window.browser ?? window.document.querySelector('browser')).browsingContext.top.forceDesktopViewport = ${String(on)};`,
  );
/** As the setting of Firefox for the size of pages. */
const zoomed = (by: number) =>
  firefox.inFirefox(
    `const window = Services.wm.getMostRecentWindow('navigator:geckoview');
    (window.browser ?? window.document.querySelector('browser')).browsingContext.top.fullZoom = ${String(by)};`,
  );

it.each(['as on a phone', 'as on a computer'])('tells what a finger does after each rest, on a page %s', async (layout) => {
  const first = results.length;
  await asOnAComputer(layout === 'as on a computer');
  try {
    for (let round = 0; round < 2; round++) {
      for (const rest of RESTS) for (const zoom of [1.095, 1.3]) {
        await zoomed(zoom);
        await slide(`${layout}, zoom ${String(zoom)}`, 'nothing', rest);
      }
    }
  } finally {
    console.log(await firefox.run(`return [innerWidth, innerHeight, visualViewport.width, visualViewport.height, visualViewport.scale, devicePixelRatio].join(' ');`));
    await zoomed(1);
    await asOnAComputer(false);
    console.log(results.slice(first).join('\n'));
  }
  expect(results.slice(first).filter((line) => /AFTER .*made nothing/u.test(line))).toEqual([]);
}, 280_000);
