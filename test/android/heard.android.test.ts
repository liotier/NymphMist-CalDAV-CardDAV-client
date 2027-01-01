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
  firefox = await phone();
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

async function slide(heard: keyof typeof HEARD, rest: number): Promise<void> {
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
      return 'scrolled ' + scrolled.filter((by) => by !== 0).join() + '; made ' + (made || 'nothing') + '; heard ' + counted;`);
  const [from, to] = [await at(15.1), await at(16.5)];
  const before = await state();
  await firefox.slide(await firefox.onGlass(...from), await firefox.onGlass(...to), rest);
  results.push(`${heard}, ${String(rest)} ms: BEFORE ${before} AFTER ${await state()}`);
  await firefox.picture(`${OUT}/heard-${heard}-${String(rest)}-${String(results.length)}.png`);
}

it('is told what happens on a page as on a computer', async () => {
  console.log(
    await firefox.inFirefox(
      `const window = Services.wm.getMostRecentWindow('navigator:geckoview');
      const context = (window.browser ?? window.document.querySelector('browser')).browsingContext.top;
      context.forceDesktopViewport = true;
      return String(context.forceDesktopViewport);`,
    ),
  );
  try {
    const first = results.length;
    for (const heard of ['everything', 'nothing', 'everything', 'nothing'] as const) await slide(heard, 600);
    console.log(results.splice(first).join('\n'));
    console.log(await firefox.run(`return [innerWidth, innerHeight, visualViewport.width, visualViewport.height, visualViewport.scale, devicePixelRatio].join(' ');`));
  } catch (error) {
    console.log(results.join('\n'), String(error));
    results.length = 0;
  } finally {
    await firefox.inFirefox(
      `const window = Services.wm.getMostRecentWindow('navigator:geckoview');
      (window.browser ?? window.document.querySelector('browser')).browsingContext.top.forceDesktopViewport = false;`,
    );
  }
}, 200_000);

it('makes an event whoever listens', async () => {
  for (const round of [1, 2, 3]) {
    for (const heard of ['everything', 'nothing', 'touches', 'pointer'] as const) await slide(heard, round === 2 ? 1200 : 500);
  }
  console.log(results.join('\n'));
  expect(results.filter((line) => !line.includes('made 15:00 16:30'))).toEqual([]);
}, 400_000);
