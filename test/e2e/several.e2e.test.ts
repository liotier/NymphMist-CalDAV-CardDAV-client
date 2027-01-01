// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M15, in the browser (5.2, R-PROTO-45): several contacts chosen by mouse,
// keyboard and finger, then deleted, moved, put into groups or exported
// together; what was not done is named and stays chosen, the whole is taken
// back (R-UX-8), and nobody is chosen who is not seen.

import type { Browser, BrowserContext, KeyInput, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dav, hrefs } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { screenProblems } from './accessibility.js';
import { clean, open } from './contact-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, prepare, submitForm } from './sign-in-helpers.js';

const targets = await browserTargets();
const stack = referenceServer();
const found = stack.accounts.find(({ user }) => user === 'vera');
if (found === undefined) throw new Error('No account vera.');
const vera = found;

const CONTACTS = 'nm-shell >>> nm-contacts >>> ';
const LIST = `${CONTACTS}nm-contact-list >>> `;
const PANE = `${CONTACTS}.several `;
const NAMES = ['Ada Lovelace', 'Chien-Shiung Wu', 'Emmy Noether', 'Irène Joliot', 'Lise Meitner', 'Marie Curie', 'Rosalind Franklin', 'Vera Rubin'];

const pathOf = (name: string, book = 'people') => `${vera.addressbookHome}${book}/${(name.split(' ')[0] ?? '').toLowerCase().normalize('NFD').replace(/[^a-z]/gu, '')}.vcf`;
const request = (path: string, method: string, body?: string) =>
  dav(`${stack.origin}${path}`, { method, credentials: vera, ...(body === undefined ? {} : { body, headers: { 'Content-Type': 'text/vcard' } }) });
const textOf = async (path: string): Promise<string | undefined> => {
  const answer = await request(path, 'GET');
  return answer.status === 200 ? answer.text() : undefined;
};
const card = (name: string, ...lines: string[]) =>
  ['BEGIN:VCARD', 'VERSION:3.0', `UID:${(name.split(' ')[0] ?? '').toLowerCase()}`, `FN:${name}`, `N:${name.split(' ')[1] ?? ''};${name.split(' ')[0] ?? ''};;;`, 'X-UNKNOWN;X-A=1:kept', ...lines, 'END:VCARD', ''].join('\r\n');

/** What the server holds, address by address; the date of the last change aside. */
async function everything(): Promise<Map<string, string>> {
  const all = new Map<string, string>();
  for (const book of ['people', 'work']) {
    const listing = await dav(`${stack.origin}${vera.addressbookHome}${book}/`, { method: 'PROPFIND', credentials: vera, headers: { Depth: '1' }, body: '<d:propfind xmlns:d="DAV:"><d:prop><d:getetag/></d:prop></d:propfind>' });
    for (const href of hrefs(await listing.text()).filter((path) => path.endsWith('.vcf'))) all.set(href, ((await textOf(href)) ?? '').replace(/REV:.*\r\n/u, ''));
  }
  return all;
}

describe.each(targets)('Several contacts at once, in $label', (target) => {
  let browser: Browser;
  let context: BrowserContext;

  beforeAll(async () => {
    browser = await launch(target);
  });
  afterAll(async () => {
    await browser.close();
  });
  beforeEach(async () => {
    context = await browser.createBrowserContext();
    for (const book of ['people', 'work']) await request(`${vera.addressbookHome}${book}/`, 'DELETE');
    await seedAccount({ origin: stack.origin, calendarHome: vera.calendarHome, addressbookHome: vera.addressbookHome, credentials: vera }, [
      { name: 'people', kind: 'addressbook', displayName: 'People', items: [] },
      { name: 'work', kind: 'addressbook', displayName: 'Work', items: [] },
    ]);
    await Promise.all(NAMES.map((name) => request(pathOf(name), 'PUT', card(name))));
    await request(`${vera.addressbookHome}people/physics.vcf`, 'PUT', ['BEGIN:VCARD', 'VERSION:3.0', 'UID:physics', 'FN:Physics', 'N:Physics;;;;', 'X-ADDRESSBOOKSERVER-KIND:group', 'X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:lise', 'END:VCARD', ''].join('\r\n'));
  });
  afterEach(async () => {
    await context.close();
  });

  async function signedIn(viewport: { readonly width: number; readonly height: number; readonly hasTouch?: boolean } = { width: 1280, height: 900 }) {
    const { page, errors } = await openApplication(context, `${applicationUrl}#contacts`, {
      prepare: async (blank) => {
        await blank.setViewport(viewport);
        await prepare([])(blank);
      },
    });
    await submitForm(page, { username: vera.user, password: vera.password });
    await page.waitForSelector(`${LIST}[role="option"]`);
    return {
      page,
      unharmed: async () => {
        expect(await violations(page)).toEqual([]);
        expect(errors).toEqual([]);
      },
    };
  }

  const texts = (page: Page, selector: string): Promise<string[]> => page.$$eval(selector, (all) => all.map((one) => one.textContent)).then((all) => all.map(clean));
  const press = async (page: Page, selector: string): Promise<void> => {
    await (await page.waitForSelector(selector, { visible: true }))?.click();
  };
  const option = async (page: Page, name: string) => {
    for (const one of await page.$$(`${LIST}[role="option"]`)) if (clean(await one.$eval('.name', (text) => text.textContent)) === name) return one;
    throw new Error(`No contact ${name} in the list.`);
  };
  const click = async (page: Page, name: string, ...keys: KeyInput[]): Promise<void> => {
    for (const key of keys) await page.keyboard.down(key);
    await (await option(page, name)).click();
    for (const key of keys) await page.keyboard.up(key);
  };
  const chosen = (page: Page): Promise<string[]> => texts(page, `${LIST}.list[aria-multiselectable="true"] [aria-selected="true"] .name`);
  const active = (page: Page): Promise<string> =>
    page.$eval(`${LIST}.list`, (list) => {
      const id = list.getAttribute('aria-activedescendant');
      return (list.querySelector(`#${id ?? 'none'} .name`)?.textContent ?? '').trim();
    });
  const counted = (page: Page, text: string) =>
    page.waitForFunction((wanted) => (document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('#several-heading')?.textContent ?? '').trim() === wanted, {}, text);
  const noticed = async (page: Page, text: string): Promise<string> => {
    const handle = await page.waitForFunction(
      (wanted) => {
        const said = (document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('.notice .outcome')?.textContent ?? '').replace(/[\u2066-\u2069]/gu, '').replace(/\s+/gu, ' ').trim();
        return said.includes(wanted) ? said : undefined;
      },
      {},
      text,
    );
    return clean((await handle.jsonValue()) ?? '');
  };

  it('are chosen with the mouse, by Ctrl and Shift, beside the one that was open', async () => {
    const { page, unharmed } = await signedIn();
    await open(page, 'Lise Meitner');
    await click(page, 'Ada Lovelace', 'Control');
    await counted(page, 'Selected: 2');
    // In the order of the list, sorted by family name.
    expect(await chosen(page)).toEqual(['Ada Lovelace', 'Lise Meitner']);
    await click(page, 'Vera Rubin', 'Shift');
    await counted(page, 'Selected: 4');
    await click(page, 'Lise Meitner');
    await counted(page, 'Selected: 3');
    expect(await chosen(page)).toEqual(['Ada Lovelace', 'Emmy Noether', 'Vera Rubin']);
    expect(await texts(page, `${PANE}.names`)).toEqual(['Ada Lovelace, Emmy Noether, and Vera Rubin']);
    expect(await texts(page, `${PANE}button`)).toEqual(['Groups…', 'Move to…', 'Export', 'Delete']);
    expect(await texts(page, `${LIST}.count`)).toEqual(['Selected: 3']);
    expect(await screenProblems(page)).toEqual([]);
    // Every box that is ticked shows its mark: not by a colour alone.
    expect(await page.$$eval(`${LIST}[role="option"]`, (rows) => rows.every((row) => (row.ariaSelected === 'true') === (getComputedStyle(row.querySelector('.box .icon') ?? row).visibility === 'visible')))).toBe(true);
    await press(page, `${CONTACTS}.end-several`);
    // She who was open is open again.
    await page.waitForSelector(`${CONTACTS}nm-contact-view >>> h2`);
    expect(await texts(page, `${CONTACTS}nm-contact-view >>> h2`)).toEqual(['Lise Meitner']);
    await unharmed();
  });

  it('are chosen with the keyboard, as in a list of several choices', async () => {
    const { page, unharmed } = await signedIn();
    await press(page, `${CONTACTS}.select-several`);
    await counted(page, 'Selected: 0');
    expect(await texts(page, `${PANE}button`)).toEqual([]);
    const key = async (last: KeyInput, held?: KeyInput): Promise<void> => {
      if (held !== undefined) await page.keyboard.down(held);
      await page.keyboard.press(last);
      if (held !== undefined) await page.keyboard.up(held);
    };
    await key('Home');
    await key('ArrowDown');
    expect(await chosen(page)).toEqual([]);
    expect(await active(page)).toBe('Rosalind Franklin');
    await key('Space');
    await key('ArrowDown', 'Shift');
    await key('ArrowDown', 'Shift');
    expect(await chosen(page)).toEqual(['Rosalind Franklin', 'Irène Joliot', 'Ada Lovelace']);
    await key('ArrowUp');
    await key('Space');
    expect(await chosen(page)).toEqual(['Rosalind Franklin', 'Ada Lovelace']);
    await key('a', 'Control');
    await counted(page, 'Selected: 8');
    await key('a', 'Control');
    await counted(page, 'Selected: 0');
    await key('Escape');
    await page.waitForSelector(`${CONTACTS}.several`, { hidden: true });
    expect(await page.$(`${LIST}.list[aria-multiselectable]`)).toBeNull();
    await unharmed();
  });

  it('are only those that the list shows: a search drops the others', async () => {
    const { page, unharmed } = await signedIn();
    await press(page, `${CONTACTS}.select-several`);
    await press(page, `${CONTACTS}.select-all`);
    await counted(page, 'Selected: 8');
    await page.type(`${CONTACTS}input[type="search"]`, 'ma');
    await counted(page, 'Selected: 1');
    expect(await chosen(page)).toEqual(['Marie Curie']);
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await page.waitForFunction((all) => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-list')?.shadowRoot?.querySelectorAll('[role="option"]').length === all, {}, 8);
    expect(await chosen(page)).toEqual(['Marie Curie']);
    await unharmed();
  });

  it('are deleted once confirmed, but for the one that someone changed, and all come back (R-UX-7, R-UX-8)', async () => {
    const { page, unharmed } = await signedIn();
    const before = await everything();
    for (const name of ['Ada Lovelace', 'Lise Meitner', 'Marie Curie', 'Vera Rubin']) await click(page, name, 'Control');
    await counted(page, 'Selected: 4');
    await request(pathOf('Marie Curie'), 'PUT', card('Marie Curie', 'NOTE:Changed elsewhere'));
    await press(page, `${PANE}button.delete`);
    await page.waitForSelector(`${CONTACTS}dialog[open]`);
    expect((await texts(page, `${CONTACTS}dialog p`))[1]).toBe('Ada Lovelace, Lise Meitner, Marie Curie, and Vera Rubin');
    expect(await screenProblems(page)).toEqual([]);
    await press(page, `${CONTACTS}.confirm-delete`);
    expect(await noticed(page, 'Contacts deleted: 3')).toContain('Not done, and still selected: Changed by someone else meanwhile: Marie Curie');
    await counted(page, 'Selected: 1');
    expect([...(await everything()).keys()].filter((path) => path.endsWith('.vcf'))).toHaveLength(before.size - 3);
    expect(await screenProblems(page)).toEqual([]);
    await press(page, `${CONTACTS}.notice .undo`);
    await noticed(page, 'The change was undone.');
    const after = await everything();
    expect(after.get(pathOf('Marie Curie'))).toContain('Changed elsewhere');
    for (const [path, text] of before) if (path !== pathOf('Marie Curie')) expect(after.get(path)).toBe(text);
    expect(await texts(page, `${LIST}[role="option"] .name`)).toHaveLength(8);
    await unharmed();
  });

  it('move to another address book, and return to the address they had (R-PROTO-34)', async () => {
    const { page, unharmed } = await signedIn();
    const before = await everything();
    for (const name of ['Ada Lovelace', 'Lise Meitner']) await click(page, name, 'Control');
    await press(page, `${PANE}button.move`);
    await page.waitForSelector(`${CONTACTS}dialog[open]`);
    expect(await texts(page, `${CONTACTS}dialog p`)).toContain('They leave these groups, which belong to their present address book: Physics');
    await press(page, `${CONTACTS}.confirm-move`);
    await noticed(page, 'Contacts moved to Work: 2');
    await page.waitForSelector(`${CONTACTS}.several`, { hidden: true });
    expect(await textOf(pathOf('Ada Lovelace', 'work'))).toContain('X-UNKNOWN;X-A=1:kept');
    expect(await textOf(pathOf('Ada Lovelace'))).toBeUndefined();
    await press(page, `${CONTACTS}.notice .undo`);
    await noticed(page, 'The change was undone.');
    expect(await everything()).toEqual(before);
    await unharmed();
  });

  it('join a group and leave another, whose box has a third state (R-DATA-12)', async () => {
    const { page, unharmed } = await signedIn();
    const before = await everything();
    for (const name of ['Ada Lovelace', 'Lise Meitner', 'Vera Rubin']) await click(page, name, 'Control');
    await press(page, `${PANE}button.groups`);
    await page.waitForSelector(`${CONTACTS}dialog[open]`);
    const box = `${CONTACTS}dialog input[type="checkbox"]`;
    const state = () => page.$eval(box, (input) => ((input).indeterminate ? 'some' : (input).checked ? 'all' : 'none'));
    const seen = [await state()];
    for (let i = 0; i < 4; i++) {
      await press(page, box);
      seen.push(await state());
    }
    expect(seen).toEqual(['some', 'all', 'none', 'some', 'all']);
    await page.type(`${CONTACTS}dialog input[type="text"]`, 'Astronomy');
    await press(page, `${CONTACTS}.save-groups`);
    await noticed(page, 'Contacts whose groups were saved: 3');
    const members = (text: string | undefined) => text?.match(/MEMBER:urn:uuid:\w+/gu)?.map((line) => line.split(':').at(-1));
    expect(members(await textOf(`${vera.addressbookHome}people/physics.vcf`))).toEqual(['lise', 'ada', 'vera']);
    const made = [...(await everything())].find(([, text]) => text.includes('FN:Astronomy'));
    expect(members(made?.[1])?.sort()).toEqual(['ada', 'lise', 'vera']);
    await page.keyboard.down('Control');
    await page.keyboard.press('z');
    await page.keyboard.up('Control');
    await noticed(page, 'The change was undone.');
    expect(await everything()).toEqual(before);
    await unharmed();
  });

  it('are told how far it is, and what was not tried once stopped', async () => {
    const { page, unharmed } = await signedIn();
    const before = await everything();
    await press(page, `${CONTACTS}.select-several`);
    await press(page, `${CONTACTS}.select-all`);
    // A server that takes its time, and longer each time: four are written at once.
    await page.evaluate(() => {
      const send = globalThis.fetch;
      let count = 0;
      globalThis.fetch = async (input, init) => {
        if (init?.method === 'DELETE') await new Promise((resolve) => setTimeout(resolve, 700 * ++count));
        return send(input, init);
      };
    });
    await press(page, `${PANE}button.delete`);
    await press(page, `${CONTACTS}.confirm-delete`);
    await page.waitForFunction(() => /^[1-7] of 8$/u.test((document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('.notice .progress span')?.textContent ?? '').trim()));
    await press(page, `${CONTACTS}.notice .stop`);
    const said = await noticed(page, 'Not tried');
    const done = Number(/deleted: (\d)/u.exec(said)?.[1]);
    expect(said).toContain(`Not tried: ${String(8 - done)}`);
    await counted(page, `Selected: ${String(8 - done)}`);
    expect((await everything()).size).toBe(before.size - done);
    await press(page, `${CONTACTS}.notice .undo`);
    await noticed(page, 'The change was undone.');
    expect(await everything()).toEqual(before);
    await unharmed();
  });

  it('are chosen by a finger that rests, under which what can be done appears, on a narrow screen', async () => {
    const { page, unharmed } = await signedIn({ width: 380, height: 740, hasTouch: true });
    const spot = async (name: string) => {
      const box = await (await option(page, name)).boundingBox();
      if (box === null) throw new Error(`${name} is not seen.`);
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const first = await spot('Ada Lovelace');
    await page.touchscreen.touchStart(first.x, first.y);
    await new Promise((resolve) => setTimeout(resolve, 700));
    await page.touchscreen.touchEnd();
    await counted(page, 'Selected: 1');
    const second = await spot('Lise Meitner');
    await page.touchscreen.tap(second.x, second.y);
    await counted(page, 'Selected: 2');
    expect(await chosen(page)).toEqual(['Ada Lovelace', 'Lise Meitner']);
    expect(await page.$eval(`${PANE}button.delete`, (button) => button.checkVisibility() && button.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
    expect(await screenProblems(page)).toEqual([]);
    await press(page, `${PANE}button.delete`);
    await press(page, `${CONTACTS}.confirm-delete`);
    await noticed(page, 'Contacts deleted: 2');
    await unharmed();
  });
});
