// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The gestures of a finger in the grids (5.1), in Firefox for Android: in the
// demonstration page of the views, and in the application. There they are also
// tried while nobody listens to the finger but the application, since whoever
// watches might change what happens, and on a page shown as on a computer.

import { mkdirSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { type Demo, serveDemo } from '../e2e/demo.js';
import { adb, type Phone, phone } from './phone.js';

const DAY = '2027-03-04';
const OUT = 'test/android/out';
/** The view, in the demonstration page or in the application. */
const VIEW = `(document.querySelector('.view') ?? document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('.view'))`;
const EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'contextmenu', 'gotpointercapture', 'lostpointercapture'];

interface State {
  /** How far each thing that scrolls is, from the view to the page. */
  readonly scrolled: readonly number[];
  /** The page is as wide and as high as what is seen of it. */
  readonly size: readonly number[];
  /** The height that the browser gives the page, which its toolbar may take from. */
  readonly room: number;
  /** What the page says that the finger did. */
  readonly did: string;
  readonly events: readonly string[];
}

let demo: Demo;
let firefox: Phone;

beforeAll(async () => {
  mkdirSync(OUT, { recursive: true });
  demo = await serveDemo();
  for (const { port } of [new URL(demo.origin), new URL(application().origin)]) await adb('reverse', `tcp:${port}`, `tcp:${port}`);
  firefox = await phone('apz.inputqueue:4,apz.inputstate:4,apz.eventstate:4,apz.gesture:4');
});
afterAll(async () => {
  await demo.close();
  await (firefox as Phone | undefined)?.close();
});

function application() {
  const server = inject('stack').servers.find(({ name }) => name === 'radicale');
  if (server === undefined) throw new Error('The server stack has no Radicale.');
  return server;
}

const until = (script: string) => expect.poll(() => firefox.run<boolean>(`return ${script};`), { timeout: 30_000 }).toBe(true);
const state = () =>
  firefox.run<State>(`
    const scrolled = [];
    for (let at = ${VIEW}?.shadowRoot.querySelector('.grid'); at; at = at.assignedSlot ?? at.parentElement ?? at.getRootNode().host) scrolled.push(Math.round(at.scrollTop));
    const editor = document.querySelector('nm-shell')?.shadowRoot.querySelector('nm-calendar')?.shadowRoot?.querySelector('nm-event-editor')?.shadowRoot;
    const did = document.querySelector('output.moved')?.textContent ?? [...(editor?.querySelectorAll('[data-field="start-time"], [data-field="end-time"]') ?? [])].map(({ value }) => value).join(' ');
    return { scrolled, size: [innerWidth, innerHeight, visualViewport.width, visualViewport.height].map(Math.round), room: document.documentElement.clientHeight, did, events: window.seen ?? [] };`);

interface Slide {
  readonly before: State;
  readonly after: State;
}

/** How many fingers Firefox has had from the glass: an emulated phone loses one in thirty ("Received unexpected event", says its reader). */
const fingers = async () => Number(await adb('shell', `logcat -d | grep -c 'started new touch block' || true`));

/** As the setting of Firefox for sites that are to take the phone for a computer. */
const asOnAComputer = (on: boolean) =>
  firefox.inFirefox(
    `const window = Services.wm.getMostRecentWindow('navigator:geckoview');
    (window.browser ?? window.document.querySelector('browser')).browsingContext.top.forceDesktopViewport = ${String(on)};`,
  );

/**
 * A finger on the page that `open` opens. Firefox learns where its first page
 * is on the glass a moment after it shows it: until then, a finger falls as
 * high above its aim as a toolbar. A few seconds after it starts, it also gives
 * the page, once, the height of that toolbar: the calendar then slides under a
 * finger that rests. Neither has tested anything, and another follows.
 */
async function slide(open: () => Promise<void>, name: string, rest: number, watched = true): Promise<Slide> {
  for (let attempt = 1; ; attempt++) {
    await open();
    const earlier = await fingers();
    const { aim, ...made } = await slideOnce(name, rest, watched);
    if (made.before.room !== made.after.room && attempt < 3) {
      console.log(`The page went from ${String(made.before.room)} to ${String(made.after.room)} pixels under the finger: once more.`);
      continue;
    }
    // Nothing in the page tells where this one fell: what it did will.
    if (!watched && (await fingers()) > earlier) return made;
    const [, x, y] = /^pointerdown \d+ ms, (-?\d+),(-?\d+)/u.exec(made.after.events[0] ?? '') ?? [];
    if (x !== undefined && Math.hypot(Number(x) - aim[0], Number(y) - aim[1]) < 5) return made;
    if (attempt === 3) throw new Error(`The finger aimed at ${aim.map(Math.round).join()}, and did ${made.after.events[0] ?? 'nothing'}.`);
    console.log('It fell elsewhere: once more.');
  }
}

/** Three o'clock in the middle of the grid, and the grid on the screen; then a finger that rests there, goes down to half past four, and leaves. */
async function slideOnce(name: string, rest: number, watched: boolean): Promise<Slide & { readonly aim: readonly [number, number] }> {
  await firefox.run(`const view = ${VIEW}, grid = view.shadowRoot.querySelector('.grid'); view.scrollIntoView({ block: 'center' }); grid.scrollTop = (grid.scrollHeight * 15) / 24 - grid.clientHeight / 2;`);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  await firefox.run(
    `window.seen = []; const began = performance.now();
    for (const type of arguments[0]) window.addEventListener(type, (event) => {
      const at = event.touches ? event.touches[0] : event;
      const line = window.seen.push(type + ' ' + Math.round(performance.now() - began) + ' ms, ' + Math.round(at?.clientX ?? 0) + ',' + Math.round(at?.clientY ?? 0) + (event.cancelable ? '' : ', final') + (type === 'pointerdown' ? ', on ' + event.composedPath()[0]?.className + (event.isPrimary ? '' : ', not the first') : ''));
      setTimeout(() => { if (event.defaultPrevented) window.seen[line - 1] += ', refused'; });
    }, { capture: true, passive: true });`,
    watched ? EVENTS : [],
  );
  const at = (hour: number) =>
    firefox.run<[number, number]>(
      `const { left, top, width, height } = ${VIEW}.shadowRoot.querySelector('.hours [data-cell]').getBoundingClientRect();
      return [left + width * 0.7, top + (height * arguments[0]) / 24];`,
      hour,
    );
  const [from, to] = [await at(15.1), await at(16.5)];
  const before = await state();
  await adb('shell', `log -t NymphMist "== ${name}, ${String(rest)} ms"`);
  await firefox.slide(await firefox.onGlass(...from), await firefox.onGlass(...to), rest);
  await firefox.picture(`${OUT}/${name}-${String(rest)}.png`);
  const after = await state();
  console.log(`== ${name}, ${String(rest)} ms: from ${from.map(Math.round).join()} to ${to.map(Math.round).join()}`, JSON.stringify(before), JSON.stringify(after));
  return { before, after, aim: from };
}

describe.each([
  ['a page that scrolls little', 0],
  ['a page that scrolls much', 3000],
])('a finger on the calendar, in Firefox for Android, on %s', (name, padding) => {
  const open = async (): Promise<void> => {
    await firefox.goTo(`${demo.origin}/?view=day&day=${DAY}`);
    await firefox.run(`document.body.style.paddingBottom = '${String(padding)}px';`);
    await until(`${VIEW}?.shadowRoot?.querySelector('[data-entry="lunch"]') != null`);
  };

  it.each([400, 1200])('draws an event after a rest of %i ms, and scrolls nothing', async (rest) => {
    const { before, after } = await slide(open, name.replaceAll(' ', '-'), rest);
    expect(after.did).toContain(`${DAY}T15:00/${DAY}T16:30`);
    expect(after.scrolled[0]).toBe(before.scrolled[0]);
  });

  it('scrolls without a rest, and draws nothing', async () => {
    const { before, after } = await slide(open, name.replaceAll(' ', '-'), 0);
    expect(after.did).toBe('');
    expect(after.scrolled).not.toEqual(before.scrolled);
  });
});

describe('a finger on the calendar, in Firefox for Android, in the application', () => {
  const open = async (): Promise<void> => {
    const server = application();
    const [account] = server.accounts;
    if (account === undefined) throw new Error('No account.');
    await firefox.goTo('about:blank');
    await firefox.goTo(`${server.origin}/#calendar`);
    await until(`document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sign-in')?.shadowRoot?.querySelector('form') != null || ${VIEW} != null`);
    await firefox.run(
      `const form = document.querySelector('nm-shell').shadowRoot.querySelector('nm-sign-in')?.shadowRoot?.querySelector('form');
      if (!form) return;
      form.querySelector('[name="username"]').value = arguments[0];
      form.querySelector('[name="password"]').value = arguments[1];
      form.requestSubmit();`,
      account.user,
      account.password,
    );
    await until(`${VIEW} != null`);
    await firefox.run(`document.querySelector('nm-shell').shadowRoot.querySelector('nm-calendar').shadowRoot.querySelector('.view-day').click();`);
    await until(`${VIEW}?.shadowRoot?.querySelectorAll('.hours [data-cell]').length === 1`);
  };

  it.each([
    [400, 'watched'],
    [1200, 'watched'],
    [400, 'unwatched'],
    [1200, 'unwatched'],
  ])('draws an event after a rest of %i ms, %s, and scrolls nothing', async (rest, by) => {
    const { before, after } = await slide(open, `application-${by}`, rest, by === 'watched');
    expect(after.did).toBe('15:00 16:30');
    expect(after.scrolled[0]).toBe(before.scrolled[0]);
  });

  it('does so on a page shown as on a computer', async () => {
    await asOnAComputer(true);
    try {
      const { before, after } = await slide(open, 'application-as-on-a-computer', 1200, false);
      expect(after.size[0]).toBeGreaterThan(900);
      expect(after.did).toBe('15:00 16:30');
      expect(after.scrolled[0]).toBe(before.scrolled[0]);
    } finally {
      await asOnAComputer(false);
    }
  });
});

it('has the preferences of a phone', async () => {
  console.log(await firefox.inFirefox(`return ['apz.content_response_timeout', 'apz.touch_start_tolerance', 'ui.click_hold_context_menus.delay', 'ui.click_hold_context_menus', 'apz.allow_zooming'].map((name) => name + ' ' + (Services.prefs.getPrefType(name) === 64 ? Services.prefs.getIntPref(name) : Services.prefs.getPrefType(name) === 128 ? Services.prefs.getBoolPref(name) : Services.prefs.getStringPref(name, 'none'))).join(', ');`));
});
