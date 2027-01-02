// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// A walk at random through the application, on demand and never in CI:
//
//   NM_WALK=300 npm run test:e2e -- walk
//
// makes 300 steps for each of the seeds of NM_WALK_SEEDS (1 to 6 otherwise):
// clicks, words, keys, as a user could. After each one it verifies what must
// always hold: an entry opens its own event and a row its own contact, the
// focus is somewhere (R-UX-15), nothing is wider than the screen (R-UX-30),
// no text betrays a missing value, no error occurs. A finding comes with the
// steps before it. The seed gives the same choices again as long as the page
// is the same, which also depends on the time the server takes: a finding
// becomes a test once it is understood.
//
// The account "hedy" gets fresh collections first, and loses them to the walk.

import type { KeyInput, Page } from 'puppeteer-core';
import { describe, expect, it } from 'vitest';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { refreshed } from './contact-helpers.js';
import { goTo, withLookups } from './event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, outcome, prepare, submitForm } from './sign-in-helpers.js';

const STEPS = Number(process.env['NM_WALK'] ?? '0');
const SEEDS = (process.env['NM_WALK_SEEDS'] ?? '1,2,3,4,5,6').split(',').map(Number);
const WORDS = ['zzzz', 'stand', 'a', 'review', 'henri', '5', ' ', 'x@example.org', 'Réunion'];
const KEYS: readonly KeyInput[] = ['Escape', 'Escape', 'Enter', 'Tab', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Home', 'End', 'PageDown', 'PageUp', 'Backspace'];
/** What leaves the account, opens a window of the browser, or takes away what is walked through. */
const LEFT_ALONE = /Sign out|Import|Export|Delete this|Refresh/u;

const targets = await browserTargets();
const server = referenceServer();
const hedy = (() => {
  const found = server.accounts.find((a) => a.user === 'hedy');
  if (found === undefined) throw new Error('No account hedy.');
  return found;
})();

async function reset(): Promise<void> {
  for (const home of [hedy.calendarHome, hedy.addressbookHome]) {
    for (const name of ['work', 'home', 'friends', 'family']) {
      const url = `${server.origin}${home}${name}/`;
      // Radicale 3.9 answers 500, not 404, to the DELETE of a collection that does not exist: look first.
      if ((await dav(url, { method: 'PROPFIND', credentials: hedy, headers: { Depth: '0' } })).status !== 404) await dav(url, { method: 'DELETE', credentials: hedy });
    }
  }
  await seedAccount({ origin: server.origin, calendarHome: hedy.calendarHome, addressbookHome: hedy.addressbookHome, credentials: hedy }, [
    { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT', 'VTODO'], items: ['event-single.ics', 'event-recurring.ics', 'task-in-mixed-calendar.ics'] },
    { name: 'home', kind: 'calendar', displayName: 'Home', color: '#2E7D32', components: ['VEVENT'], items: ['../corpus/google-event.ics'] },
    { name: 'friends', kind: 'addressbook', displayName: 'Friends', items: ['contact-v3.vcf', '../corpus/vcard4-group.vcf'] },
    { name: 'family', kind: 'addressbook', displayName: 'Family', items: ['../corpus/vcard4-contact.vcf', 'contact-v3.vcf'] },
  ]);
}

/** The same numbers between 0 and 1 for the same seed (a linear congruential generator is enough here). */
function numbers(seed: number): () => number {
  let state = seed >>> 0;
  const next = () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
  // The first ones are close to each other for close seeds.
  for (let i = 0; i < 8; i++) next();
  return next;
}

const pause = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

interface Chosen {
  readonly x: number;
  readonly y: number;
  readonly label: string;
  readonly kind: 'click' | 'text' | 'select' | 'date' | 'time';
}

/** Chooses one of the controls that can be used, brings it in sight, marks it, and says where it is; `undefined` when something covers it. */
async function control(page: Page, share: number): Promise<Chosen | undefined> {
  return page.evaluate(
    (part, leftAlone) => {
      const all: HTMLElement[] = [];
      const visit = (root: Document | ShadowRoot): void => {
        for (const element of root.querySelectorAll<HTMLElement>('*')) {
          element.removeAttribute('data-walk');
          if (element.shadowRoot !== null) visit(element.shadowRoot);
          if (element.matches('button:enabled, input:enabled:not([type="file"], [type="color"]), select:enabled, textarea, [role="option"], summary') && element.checkVisibility({ visibilityProperty: true })) all.push(element);
        }
      };
      visit(document);
      const nameOf = (element: HTMLElement) =>
        [element.getAttribute('aria-label'), element.textContent, element.closest('label')?.textContent, element.title].map((text) => (text ?? '').replaceAll(/\s+/gu, ' ').trim()).find((text) => text !== '') ?? element.localName;
      const within = (element: Element): boolean => {
        const root = element.getRootNode();
        return element.closest('dialog[open]') !== null || (root instanceof ShadowRoot && within(root.host));
      };
      // A dialog is modal: nothing else can be reached.
      const inDialog = all.filter(within);
      const usable = (inDialog.length > 0 ? inDialog : all).filter((element) => !new RegExp(leftAlone, 'u').test(nameOf(element)));
      const chosen = usable[Math.floor(part * usable.length)];
      if (chosen === undefined) return undefined;
      chosen.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const box = chosen.getBoundingClientRect();
      const x = box.x + Math.min(box.width / 2, 40);
      const y = box.y + Math.min(box.height / 2, 14);
      const root = chosen.getRootNode();
      const there = root instanceof ShadowRoot ? root.elementFromPoint(x, y) : document.elementFromPoint(x, y);
      if (there === null || !(chosen.contains(there) || there.contains(chosen))) return undefined;
      chosen.setAttribute('data-walk', '');
      const type = chosen instanceof HTMLInputElement ? chosen.type : '';
      const kind: Chosen['kind'] = chosen instanceof HTMLSelectElement ? 'select'
        : type === 'date' || type === 'time' ? type
        : chosen instanceof HTMLTextAreaElement || (chosen instanceof HTMLInputElement && type !== 'checkbox' && type !== 'radio') ? 'text'
        : 'click';
      return { x, y, label: `${root instanceof ShadowRoot ? root.host.localName : 'document'} "${nameOf(chosen).slice(0, 60)}"`, kind };
    },
    share,
    LEFT_ALONE.source,
  );
}

/** Uses the control marked; false when the page moved under the pointer, which then met something else. */
async function use(page: Page, { x, y, kind }: Chosen, word: string, share: number): Promise<boolean> {
  if (kind === 'click' || kind === 'text') {
    await page.evaluate(() => {
      const record = window as unknown as { walkMet: boolean };
      record.walkMet = false;
      window.addEventListener('click', (event) => { record.walkMet = event.composedPath().some((target) => target instanceof Element && target.hasAttribute('data-walk')); }, { capture: true, once: true });
    });
    await page.mouse.click(x, y);
    const met = await page.evaluate(() => (window as unknown as { walkMet: boolean }).walkMet).catch(() => false);
    if (kind === 'text' && met) await page.keyboard.type(word);
    return met;
  }
  const marked = await page.waitForSelector('>>> [data-walk]', { timeout: 1000 }).catch(() => null);
  await marked?.evaluate((element, part) => {
    if (!(element instanceof HTMLSelectElement || element instanceof HTMLInputElement)) return;
    element.focus();
    if (element instanceof HTMLSelectElement) element.selectedIndex = Math.floor(part * element.options.length);
    else element.value = element.type === 'date' ? '2027-01-08' : '16:45';
    element.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }, share);
  return marked !== null;
}

/** Opens one of the entries or of the contacts that are shown, if there are any: its name, then the title of what opened. */
async function openOne(page: Page, share: number): Promise<{ readonly name: string; readonly opened: string } | undefined> {
  const chosen = await page.evaluate((part) => {
    const shell = document.querySelector('nm-shell')?.shadowRoot;
    for (const [host, inside, item] of [['nm-calendar', '.view', '.entry'], ['nm-contacts', 'nm-contact-list', '[role="option"]']] as const) {
      const root = shell?.querySelector(host)?.shadowRoot;
      if (root == null || root.querySelector('dialog[open], nm-event-editor, nm-contact-editor') !== null) continue;
      const items = [...(root.querySelector(inside)?.shadowRoot?.querySelectorAll<HTMLElement>(item) ?? [])].filter((element) => element.checkVisibility({ visibilityProperty: true }));
      const element = items[Math.floor(part * items.length)];
      if (element === undefined) continue;
      element.focus();
      element.click();
      return { host, name: (element.getAttribute('aria-label') ?? element.querySelector('.name')?.textContent ?? element.textContent).replaceAll(/\s+/gu, ' ').trim() };
    }
    return undefined;
  }, share);
  if (chosen === undefined) return undefined;
  await pause(120);
  const opened = await page.evaluate((host) => {
    const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector(host)?.shadowRoot;
    const title = root?.querySelector('nm-event-view, nm-contact-view')?.shadowRoot?.querySelector('h2') ?? root?.querySelector('dialog[open] h2');
    return (title?.textContent ?? '').replaceAll(/\s+/gu, ' ').trim();
  }, chosen.host);
  return { name: chosen.name, opened };
}

/** What must hold after any step. */
async function against(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    let text = '';
    const visit = (root: Document | ShadowRoot): void => {
      for (const element of root.querySelectorAll('*')) {
        if (element.shadowRoot !== null) visit(element.shadowRoot);
        if (element.matches('style, script')) continue;
        for (const node of element.childNodes) if (node instanceof Text) text += ` ${node.data}`;
      }
    };
    visit(document);
    const odd = /undefined|\[object|NaN|\{\$|Invalid Date/u.exec(text)?.[0];
    const { scrollWidth, clientWidth } = document.documentElement;
    return [
      ...(odd === undefined ? [] : [`the text "${odd}" is shown`]),
      ...(scrollWidth > clientWidth ? [`the page is ${String(scrollWidth - clientWidth)} px wider than the screen`] : []),
      ...(document.querySelector('nm-shell')?.shadowRoot?.querySelector('.open-account') == null ? ['nobody is signed in any more'] : []),
    ];
  });
}

const withoutFocus = (page: Page) => page.evaluate(() => document.activeElement === null || document.activeElement === document.body);

describe.skipIf(!(STEPS > 0)).each(targets)('$label, at random', (target) => {
  it.each(SEEDS)('finds nothing wrong on the way of seed %d', async (seed) => {
    await reset();
    const random = numbers(seed);
    const one = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T;
    const steps: string[] = [];
    const findings: string[] = [];
    const browser = await launch(target, { timeZone: 'Europe/Paris' });
    try {
      const { page, errors } = await openApplication(await browser.createBrowserContext(), applicationUrl, {
        prepare: async (opened) => {
          await withLookups(opened);
          await prepare([])(opened);
        },
      });
      page.on('dialog', (dialog) => { void dialog.accept(); });
      await page.setViewport(seed % 3 === 0 ? { width: 360, height: 740 } : { width: 1280, height: 900 });
      await submitForm(page, { username: hedy.user, password: hedy.password });
      await outcome(page);
      await refreshed(page);
      await goTo(page, '2026-12-18');
      if (seed % 2 === 0) await page.evaluate(() => { location.hash = '#contacts'; });
      // Henri Poincaré stands in both address books: the merge of a pair (R-DATA-74) is hard to come by at random.
      if (seed % 4 === 0) {
        await (await page.waitForSelector('nm-shell >>> nm-contacts >>> .duplicates'))?.click();
        await (await page.waitForSelector('nm-shell >>> nm-contacts >>> nm-duplicates >>> .merge'))?.click();
      }

      const found = (what: string) => { findings.push(`${what}\n  after: ${steps.slice(-8).join(' | ')}`); };
      let known = 0;
      for (let step = 0; step < STEPS; step++) {
        const dice = random();
        let clicked = false;
        if (dice < 0.14) {
          const key = one(KEYS);
          steps.push(key);
          await page.keyboard.press(key);
          // Browsers scroll smoothly on these: what comes next would miss its target.
          if (/Page|Home|End|Arrow/u.test(key)) await pause(400);
        } else if (dice < 0.4) {
          const opening = await openOne(page, random());
          if (opening === undefined) continue;
          steps.push(`open "${opening.name.slice(0, 60)}"`);
          if (opening.opened === '' || !opening.name.includes(opening.opened)) found(`"${opening.name}" opens "${opening.opened}"`);
        } else {
          const chosen = await control(page, random());
          if (chosen === undefined) continue;
          const word = one(WORDS);
          clicked = await use(page, chosen, word, random());
          steps.push(`${chosen.kind} ${chosen.label}${chosen.kind === 'text' ? ` "${word}"` : ''}${clicked ? '' : ' (missed)'}`);
        }
        await pause(80);
        for (const problem of await against(page)) found(problem);
        if (clicked && (await withoutFocus(page))) {
          await pause(700);
          if (await withoutFocus(page)) found('the focus is lost');
        }
        for (const error of errors.slice(known)) found(error);
        known = errors.length;
      }
      for (const violation of await violations(page)) found(JSON.stringify(violation));
    } finally {
      await browser.close();
    }
    expect(findings).toEqual([]);
  }, STEPS * 2000);
});
