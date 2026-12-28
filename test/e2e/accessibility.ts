// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Automated accessibility checks (9.3): axe-core
// (https://github.com/dequelabs/axe-core) at the level of R-UX-10, and what
// it does not see: what is said without being asked (R-UX-14), where the
// focus is (R-UX-15), what each stop of the Tab key is called and shows, and
// what a narrow screen cuts (R-UX-30).

import axe from 'axe-core';
import type { Page } from 'puppeteer-core';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Evaluated by the driver, which the content security policy does not bind. */
async function provideAxe(page: Page): Promise<void> {
  if (!(await page.evaluate(() => 'axe' in window))) await page.evaluate(axe.source);
}

/** What axe-core finds against WCAG 2.2 level AA in the page, its open shadow roots included, one line each. */
export async function accessibilityProblems(page: Page): Promise<string[]> {
  await provideAxe(page);
  return page.evaluate(async (tags) => {
    const { violations } = await (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: 'tag', values: tags } });
    return violations.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${JSON.stringify(node.target)} ${node.failureSummary ?? ''}`));
  }, TAGS);
}

/**
 * Listens to the live regions as a screen reader does, from the first script
 * onwards; to be called before the page is opened. A change is heard only if
 * its region was there before it, and was not behind a modal dialog, which
 * hides the page from assistive technologies until some time after it closes.
 */
export async function listen(page: Page): Promise<void> {
  await page.evaluateOnNewDocument(() => {
    const said: string[] = [];
    Object.assign(window, { nmSaid: said });
    /** How long a page takes to be back once a dialog is closed, at the least. */
    const BACK = 50;
    const roots = new Set<ShadowRoot>();
    const known = new WeakSet<Element>();
    let modal: Element | undefined;
    let closedAt = -Infinity;
    const contains = (outer: Element, inner: Node): boolean => {
      for (let node: Node | null = inner; node !== null; node = node instanceof ShadowRoot ? node.host : node.parentNode) if (node === outer) return true;
      return false;
    };
    const regionOf = (node: Node): Element | null => (node instanceof Element ? node : node.parentElement)?.closest('[aria-live]:not([aria-live="off"]), [role="alert"], [role="status"]') ?? null;
    const heard = (records: readonly MutationRecord[]) => {
      const now = performance.now();
      const before = modal;
      modal = [...roots].flatMap((root) => [...root.querySelectorAll('dialog:modal')]).at(-1);
      if (before !== undefined && modal === undefined) closedAt = now;
      const changed = new Set<Element>();
      for (const { target } of records) {
        const region = regionOf(target);
        if (region?.isConnected !== true || !known.has(region)) continue;
        const behind = [before, modal].some((dialog) => dialog !== undefined && !contains(dialog, region));
        if (!behind && now - closedAt >= BACK) changed.add(region);
      }
      for (const region of changed) {
        const text = region.textContent.replaceAll(/[\u2068\u2069]/gu, '').replaceAll(/\s+/gu, ' ').trim();
        if (text !== '' && text !== said.at(-1)) said.push(text);
      }
      for (const root of roots) for (const region of root.querySelectorAll('[aria-live], [role="alert"], [role="status"]')) known.add(region);
    };
    const attach = Object.getOwnPropertyDescriptor(Element.prototype, 'attachShadow')?.value as Element['attachShadow'];
    Element.prototype.attachShadow = function attachShadow(this: Element, init: ShadowRootInit) {
      const root = attach.call(this, init);
      roots.add(root);
      new MutationObserver(heard).observe(root, { subtree: true, childList: true, characterData: true, attributeFilter: ['open'] });
      return root;
    };
  });
}

/** Waits until a text was said, and forgets it with all that was said before it; fails with what was said instead. */
export async function heard(page: Page, text: string): Promise<void> {
  const wasSaid = (wanted: string) => {
    const { nmSaid } = window as unknown as { nmSaid: string[] };
    const at = nmSaid.findIndex((words) => words.replaceAll('\u00A0', ' ').includes(wanted));
    if (at === -1) return false;
    nmSaid.splice(0, at + 1);
    return true;
  };
  try {
    await page.waitForFunction(wasSaid, { timeout: 10_000 }, text);
  } catch (cause) {
    const said = await page.evaluate(() => (window as unknown as { nmSaid: string[] }).nmSaid);
    throw new Error(`"${text}" was not said, but ${JSON.stringify(said)}`, { cause });
  }
}

/** One stop of the Tab key. */
export interface Stop {
  /** The element, as its name, classes and identifier. */
  readonly element: string;
  /** Its accessible name, as axe-core computes it. */
  readonly name: string;
  /** What is wrong with it: no name, no visible focus, or hidden by something else. */
  readonly problems: readonly string[];
}

/** What has the focus; `undefined` when nothing has it, the page included. */
export async function focusedStop(page: Page): Promise<Stop | undefined> {
  await provideAxe(page);
  return page.evaluate(() => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement != null) active = active.shadowRoot.activeElement;
    if (!(active instanceof HTMLElement) || active === document.body || active === document.documentElement) return undefined;
    const { axe: checker } = window as unknown as { axe: { setup(): void; teardown(): void; commons: { text: { accessibleText(node: Element): string } } } };
    checker.teardown();
    checker.setup();
    const name = checker.commons.text.accessibleText(active).replaceAll(/[\u2068\u2069]/gu, '').replaceAll(/\s+/gu, ' ').trim();
    checker.teardown();

    const problems: string[] = [];
    if (name === '') problems.push('no name');
    const style = getComputedStyle(active);
    // Chromium draws it on the part of a date or a time that has it, which no selector tells.
    const inParts = active instanceof HTMLInputElement && ['date', 'time'].includes(active.type);
    if (!inParts && !active.matches(':focus-visible')) problems.push('no visible focus');
    else if (!inParts && (style.outlineStyle === 'none' || Number.parseFloat(style.outlineWidth) === 0)) problems.push('no outline');
    // Some of it must be in sight (WCAG 2.2, 2.4.11): nine points of it are tried.
    const { left, top, width, height } = active.getBoundingClientRect();
    const at = (x: number, y: number): boolean => {
      let found: Element | null = document.elementFromPoint(x, y);
      while (found?.shadowRoot != null) {
        const inner: Element | null = found.shadowRoot.elementFromPoint(x, y);
        if (inner === null || inner === found) break;
        found = inner;
      }
      for (let node: Node | null = found; node !== null; node = node instanceof ShadowRoot ? node.host : node.parentNode) if (node === active) return true;
      return false;
    };
    const parts = [0.1, 0.5, 0.9];
    if (!parts.some((x) => parts.some((y) => at(left + width * x, top + height * y)))) problems.push('hidden');
    return { element: `${active.localName}${active.id === '' ? '' : `#${active.id}`}${[...active.classList].map((c) => `.${c}`).join('')}`, name, problems };
  });
}

/** Presses Tab from the beginning of the page, or of the dialog or the menu that is open, to its end, and tells every stop. */
export async function tabStops(page: Page, most = 150): Promise<Stop[]> {
  // A button is put at the end for the time of the walk: beyond the last stop
  // comes the browser's own toolbar, from which Firefox without a window does
  // not come back.
  await page.evaluate(() => {
    const dialogs = (root: ParentNode): Element[] => [...root.querySelectorAll('*')].flatMap((element) => [...(element.matches('dialog:modal') ? [element] : []), ...(element.shadowRoot === null ? [] : dialogs(element.shadowRoot))]);
    const dialog = dialogs(document).at(-1);
    const end = document.createElement('button');
    (dialog ?? document.body).append(end);
    Object.assign(window, { nmEnd: end });
    const menus = (root: ParentNode): Element[] => [...root.querySelectorAll('*')].flatMap((element) => [...(element.matches('[popover]:popover-open') && (element as HTMLElement).popover === 'auto' ? [element] : []), ...(element.shadowRoot === null ? [] : menus(element.shadowRoot))]);
    const start = dialog ?? menus(document).at(-1) ?? document.querySelector('nm-shell')?.shadowRoot?.querySelector('h1');
    if (!(start instanceof HTMLElement)) return;
    start.tabIndex = -1;
    start.focus();
    start.removeAttribute('tabindex');
  });
  const atEnd = () =>
    page.evaluate(() => {
      let active = document.activeElement;
      while (active?.shadowRoot?.activeElement != null) active = active.shadowRoot.activeElement;
      return active === (window as unknown as { nmEnd: Element }).nmEnd;
    });
  const stops: Stop[] = [];
  while (stops.length < most) {
    await page.keyboard.press('Tab');
    if (await atEnd()) break;
    const stop = await focusedStop(page);
    if (stop === undefined) throw new Error(`The focus is lost after ${JSON.stringify(stops.at(-1))}.`);
    stops.push(stop);
  }
  await page.evaluate(() => {
    (window as unknown as { nmEnd: Element }).nmEnd.remove();
  });
  return stops;
}

/**
 * What cannot be seen without scrolling sideways: elements that stick out of
 * the window, or of a part that scrolls sideways (WCAG 2.2, 1.4.10). The
 * calendar's grids are exempt, since they need both directions.
 */
export async function stickingOut(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    const width = document.documentElement.clientWidth;
    const visit = (root: ParentNode, place: string) => {
      for (const element of root.querySelectorAll('*')) {
        const name = `${place}${element.localName}${[...element.classList].map((c) => `.${c}`).join('')}`;
        if (/^calendar-/u.test(element.localName)) continue;
        if (element.checkVisibility({ visibilityProperty: true })) {
          const { left, right, width: own, height } = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          // Words for assistive technologies alone are a point, clipped.
          if (own > 1 && height > 1 && (right > width + 0.5 || left < -0.5)) found.push(`${name} from ${left.toFixed(1)} to ${right.toFixed(1)}`);
          if (['auto', 'scroll'].includes(style.overflowX) && element.scrollWidth > element.clientWidth) found.push(`${name} scrolls ${String(element.scrollWidth - element.clientWidth)} px`);
        }
        if (element.shadowRoot !== null) visit(element.shadowRoot, `${name} > `);
      }
    };
    visit(document, '');
    const over = document.documentElement.scrollWidth - width;
    if (over > 0) found.push(`the page scrolls ${String(over)} px`);
    return found;
  });
}
