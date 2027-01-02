// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Helpers of the end-to-end tests that edit events: finding what the
// calendar, its dialog and its editor show, by the words a user reads.

import type { ElementHandle, KeyInput, Page } from 'puppeteer-core';
import { expect } from 'vitest';
import { clean } from './contact-helpers.js';

/** Where to look: the calendar itself with its dialog, or the event editor. */
export type Scope = 'calendar' | 'editor';

/** Runs in the page: its functions are given to every look-up below. */
function installLookups(): void {
  const tidy = (value: string | null | undefined): string =>
    (value ?? '')
      .replaceAll(/[\u2066-\u2069]/gu, '')
      .replaceAll(/\s+/gu, ' ')
      .trim();
  const calendar = () => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar') ?? null;
  const root = (scope: string): ShadowRoot | null => {
    const own = calendar()?.shadowRoot ?? null;
    return scope === 'calendar' ? own : (own?.querySelector('nm-event-editor')?.shadowRoot ?? null);
  };
  /** The label's own text, without that of its select's options. */
  const own = (element: Element): string =>
    tidy(
      [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join(''),
    );
  const view = (): ShadowRoot | null => calendar()?.shadowRoot?.querySelector('.view')?.shadowRoot ?? null;
  const frame = () => new Promise(requestAnimationFrame);
  const still = async (read: () => Spot | undefined): Promise<Spot | false> => {
    await frame();
    const before = read();
    await frame();
    const after = read();
    return before !== undefined && after !== undefined && before.x === after.x && before.y === after.y ? after : false;
  };
  Object.assign(globalThis, { nmTest: { tidy, calendar, root, own, view, still } });
}

interface Lookups {
  tidy(value: string | null | undefined): string;
  calendar(): HTMLElement | null;
  root(scope: string): ShadowRoot | null;
  own(element: Element): string;
  view(): ShadowRoot | null;
  /**
   * A position, once it holds from one frame to the next: the days scroll to
   * the working hours after they are first laid out and before they are
   * painted, which a script can see and a hand cannot.
   */
  still(read: () => Spot | undefined): Promise<Spot | false>;
}
declare const nmTest: Lookups;

/** Prepares a page for the helpers below; once, before it is opened. */
export async function withLookups(page: Page): Promise<void> {
  await page.evaluateOnNewDocument(installLookups);
}

/** Goes to a day without counting clicks from the present one. */
export async function goTo(page: Page, day: string): Promise<void> {
  await page.waitForFunction(() => nmTest.view() !== null);
  await page.evaluate((iso) => { Object.assign(nmTest.calendar() ?? {}, { day: Temporal.PlainDate.from(iso) }); }, day);
}

/** A button, by its text or its accessible name, once it can be used. */
export async function button(page: Page, text: string, scope: Scope = 'editor'): Promise<ElementHandle<HTMLButtonElement>> {
  const handle = await page.waitForFunction(
    (wanted, where) =>
      [...(nmTest.root(where)?.querySelectorAll('button') ?? [])].find(
        (candidate) => (nmTest.tidy(candidate.textContent) === wanted || nmTest.tidy(candidate.getAttribute('aria-label')) === wanted) && candidate.checkVisibility({ visibilityProperty: true }) && !candidate.disabled && candidate.ariaDisabled !== 'true',
      ) ?? false,
    {},
    text,
    scope,
  );
  return handle as ElementHandle<HTMLButtonElement>;
}

export async function press(page: Page, text: string, scope: Scope = 'editor'): Promise<void> {
  await (await button(page, text, scope)).click();
}

/** The texts of the buttons of the open event, or of the question about it. */
export async function dialogButtons(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(nmTest.root('calendar')?.querySelectorAll('dialog[open] button') ?? [])].map((candidate) => nmTest.tidy(candidate.getAttribute('aria-label') ?? candidate.textContent)));
}

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** The field whose label reads `label`, the `index`-th of that name. */
export async function field(page: Page, label: string, { index = 0, scope = 'editor' }: { readonly index?: number; readonly scope?: Scope } = {}): Promise<ElementHandle<Field>> {
  const handle = await page.waitForFunction(
    (wanted, position, where) =>
      [...(nmTest.root(where)?.querySelectorAll('label') ?? [])].filter((candidate) => nmTest.own(candidate) === wanted)[position]?.querySelector('input, textarea, select') ?? false,
    {},
    label,
    index,
    scope,
  );
  return handle as ElementHandle<Field>;
}

/** Replaces the text of a field, typed as a user would. */
export async function retype(page: Page, label: string, text: string, index = 0): Promise<void> {
  const handle = await field(page, label, { index });
  await handle.evaluate((element) => {
    element.focus();
    if (!(element instanceof HTMLSelectElement)) element.select();
  });
  await page.keyboard.press('Backspace');
  await handle.type(text);
}

/** Gives a date, a time or a choice, as the browser's own pickers do. */
export async function choose(page: Page, label: string, value: string, options: { readonly index?: number; readonly scope?: Scope } = {}): Promise<void> {
  await (await field(page, label, options)).evaluate((element, wanted) => {
    element.value = wanted;
    if (element.value !== wanted) throw new Error(`The field does not take "${wanted}".`);
    element.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

/** Chooses the option that reads `text`. */
export async function pick(page: Page, label: string, text: string): Promise<void> {
  const value = await (await field(page, label)).evaluate(
    (element, wanted) => (element instanceof HTMLSelectElement ? [...element.options].find((option) => nmTest.tidy(option.textContent) === wanted)?.value : undefined),
    text,
  );
  if (value === undefined) throw new Error(`"${label}" offers no "${text}".`);
  await choose(page, label, value);
}

/** What the fields hold, by label. */
export async function values(page: Page, ...labels: string[]): Promise<Record<string, string>> {
  const found: Record<string, string> = {};
  for (const label of labels) {
    found[label] = await (await field(page, label)).evaluate((element) =>
      element instanceof HTMLSelectElement ? nmTest.tidy(element.selectedOptions[0]?.textContent) : element instanceof HTMLInputElement && element.type === 'checkbox' ? String(element.checked) : element.value,
    );
  }
  return found;
}

/** The notice above the view, once it begins with `beginning`. */
export async function noticeText(page: Page, beginning: string): Promise<string> {
  try {
    const text = await page.waitForFunction(
      (wanted) => {
        const shown = nmTest.tidy(nmTest.root('calendar')?.querySelector('.notice p')?.textContent);
        return shown.startsWith(wanted) ? shown : false;
      },
      { timeout: 15_000 },
      beginning,
    );
    return String(await text.jsonValue());
  } catch (cause) {
    const shown = await page.evaluate(() => [
      nmTest.tidy(nmTest.root('calendar')?.querySelector('.notice')?.textContent),
      nmTest.tidy(nmTest.root('calendar')?.querySelector('dialog')?.textContent),
      nmTest.tidy(nmTest.root('editor')?.querySelector('.notice')?.textContent),
      nmTest.tidy(nmTest.root('editor')?.querySelector('dialog')?.textContent),
    ]);
    throw new Error(`No notice "${beginning}", but ${JSON.stringify(shown)}`, { cause });
  }
}

/** Waits for the notice above the view to read `text`. */
export async function notice(page: Page, text: string): Promise<void> {
  expect(await noticeText(page, text)).toBe(text);
}

/** The open dialog of the editor or of the calendar, as text, once it is shown and holds `containing`. */
export async function dialogText(page: Page, scope: Scope, containing = ''): Promise<string> {
  const text = await page.waitForFunction(
    (where, wanted) => {
      const shown = nmTest.tidy(nmTest.root(where)?.querySelector('dialog[open]')?.textContent);
      return shown !== '' && shown.includes(wanted) ? shown : false;
    },
    {},
    scope,
    containing,
  );
  return clean(String(await text.jsonValue()));
}

/** The text of what a selector finds in the editor; empty without any. */
export async function editorText(page: Page, selector: string): Promise<string> {
  return page.evaluate((wanted) => nmTest.tidy(nmTest.root('editor')?.querySelector(wanted)?.textContent), selector);
}

/** Waits until the editor is there, or no longer. */
export async function editorOpen(page: Page, open: boolean): Promise<void> {
  await page.waitForFunction((wanted) => (nmTest.root('editor')?.querySelector('form') != null) === wanted, {}, open);
}

/** Gives the editor that is open a new event to create, in the place of what it has, as a host may (R-EMB-1). */
export async function giveNewEvent(page: Page, calendar: string, day: string): Promise<void> {
  await page.evaluate((collection, date) => {
    const zone = { type: 'zoned', tzid: 'Europe/Paris' };
    const time = { allDay: false, start: Temporal.PlainDateTime.from(`${date}T19:00`), end: Temporal.PlainDateTime.from(`${date}T20:00`), startZone: zone, endZone: zone };
    // What the calendar edits, it hands to its editor.
    Object.assign(nmTest.calendar() ?? {}, { editing: { kind: 'new', collection, time } });
  }, calendar, day);
}

/** The accessible names of the entries that the view shows, in order. */
export async function entries(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(nmTest.view()?.querySelectorAll('.entry') ?? [])].map((entry) => nmTest.tidy(entry.getAttribute('aria-label') ?? entry.textContent)));
}

/** Waits for the entries whose name holds `text` to be so many. */
export async function entryCount(page: Page, text: string, count: number): Promise<void> {
  try {
    await page.waitForFunction(
      (wanted, expected) => [...(nmTest.view()?.querySelectorAll('.entry') ?? [])].filter((entry) => nmTest.tidy(entry.getAttribute('aria-label') ?? entry.textContent).includes(wanted)).length === expected,
      { timeout: 15_000 },
      text,
      count,
    );
  } catch (cause) {
    throw new Error(`Not ${String(count)} entries "${text}" in ${JSON.stringify(await entries(page))}`, { cause });
  }
}

/** Opens an entry, the one of a day when several have the text in their name, and waits for the event. */
export async function openEvent(page: Page, ...texts: string[]): Promise<void> {
  await page.waitForFunction((wanted) => [...(nmTest.view()?.querySelectorAll('.entry') ?? [])].some((entry) => wanted.every((text) => nmTest.tidy(entry.getAttribute('aria-label') ?? entry.textContent).includes(text))), {}, texts);
  await page.evaluate((wanted) => {
    const entry = [...(nmTest.view()?.querySelectorAll<HTMLElement>('.entry') ?? [])].find((candidate) =>
      wanted.every((text) => nmTest.tidy(candidate.getAttribute('aria-label') ?? candidate.textContent).includes(text)),
    );
    entry?.focus();
    entry?.click();
  }, texts);
  await page.waitForFunction(() => nmTest.root('calendar')?.querySelector('dialog[open] nm-event-view')?.shadowRoot?.querySelector('h2') != null);
}

/** What has the focus, through the shadow roots: its name in the document, and its text or accessible name. */
export async function focused(page: Page): Promise<string> {
  return page.evaluate(() => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement != null) active = active.shadowRoot.activeElement;
    return `${active?.localName ?? ''} ${nmTest.tidy(active?.getAttribute('aria-label') ?? (active instanceof HTMLInputElement ? active.dataset['field'] : active?.textContent))}`;
  });
}

export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** The middle of an entry of the view, or of the handle at one of its ends, once it is there. */
export async function entrySpot(page: Page, texts: readonly string[], grip?: 'start' | 'end'): Promise<Spot> {
  const spot = await page.waitForFunction(
    (wanted, end) => nmTest.still(() => {
      const entry = [...(nmTest.view()?.querySelectorAll('.entry') ?? [])].find((candidate) => wanted.every((text) => nmTest.tidy(candidate.getAttribute('aria-label') ?? candidate.textContent).includes(text)));
      const box = (end === undefined ? entry : entry?.querySelector(`.grip.${end}`))?.getBoundingClientRect();
      return box === undefined || box.width === 0 ? undefined : { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }),
    {},
    texts,
    grip,
  );
  return (await spot.jsonValue()) as Spot;
}

/** The middle of a day of the month, or an hour of a day of the week. */
export async function daySpot(page: Page, day: string, hour?: number): Promise<Spot> {
  const spot = await page.waitForFunction(
    (date, time) => nmTest.still(() => {
      const box = nmTest.view()?.querySelector(`${time === undefined ? '' : '.hours '}[data-cell="${date}"]`)?.getBoundingClientRect();
      return box === undefined ? undefined : { x: box.x + box.width / 2, y: box.y + box.height * (time === undefined ? 0.5 : time / 24) };
    }),
    {},
    day,
    hour,
  );
  return (await spot.jsonValue()) as Spot;
}

export async function drag(page: Page, from: Spot, to: Spot): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  // A frame, as between the last movement of a hand and its release.
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await page.mouse.up();
}

/** Gives the focus to an entry, as the keyboard would. */
export async function focusEntry(page: Page, ...texts: string[]): Promise<void> {
  await entrySpot(page, texts);
  await page.evaluate((wanted) => {
    [...(nmTest.view()?.querySelectorAll<HTMLElement>('.entry') ?? [])].find((candidate) => wanted.every((text) => nmTest.tidy(candidate.getAttribute('aria-label') ?? candidate.textContent).includes(text)))?.focus();
  }, texts);
}

/** What the view last said to those who hear it. */
export async function viewStatus(page: Page): Promise<string> {
  return page.evaluate(() => nmTest.tidy(nmTest.view()?.querySelector('.news')?.textContent));
}

/** Presses a key while others are held. */
export async function chord(page: Page, ...keys: KeyInput[]): Promise<void> {
  const held = keys.slice(0, -1);
  for (const key of held) await page.keyboard.down(key);
  await page.keyboard.press(keys.at(-1) ?? 'Escape');
  for (const key of held.toReversed()) await page.keyboard.up(key);
}
