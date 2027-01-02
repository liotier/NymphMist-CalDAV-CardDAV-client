// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M13: contacts that may be the same person, found and shown a pair at a
// time (R-DATA-73), merged after a dialog that asks and shows (R-DATA-74),
// in an order that loses nothing (R-PROTO-44) and that can be taken back
// (R-UX-8), or set aside on every browser (R-DATA-75).

import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { heard, listen, screenProblems, stickingOut } from './accessibility.js';
import { clean, open as openContact, waitForCount } from './contact-helpers.js';
import { focused, withLookups } from './event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, prepare, submitForm, type Interception } from './sign-in-helpers.js';

const targets = await browserTargets();
const stack = referenceServer();
const found = stack.accounts.find(({ user }) => user === 'paula');
if (found === undefined) throw new Error('No account paula.');
const paula = found;
const PEOPLE = `${paula.addressbookHome}people/`;
const WORK = `${paula.addressbookHome}work/`;
const CONTACTS = 'nm-shell >>> nm-contacts >>>';
const DUPLICATES = `${CONTACTS} nm-duplicates >>>`;

const vcard = (uid: string, ...lines: string[]): string => ['BEGIN:VCARD', 'VERSION:3.0', `UID:${uid}`, ...lines, 'END:VCARD', ''].join('\r\n');
const MARIE = vcard('marie', 'FN:Marie Curie', 'N:Curie;Marie;;;', 'TEL;TYPE=WORK:+33 1 00 00 00 06', 'ORG:Sorbonne', 'BDAY:1867-11-07', 'NOTE:Radium', 'NICKNAME:Manya', 'URL:https://example.org/marie');
const CURIE = vcard('m-curie', 'FN:M. Curie', 'N:Curie;M.;;;', 'TEL:01 00 00 00 06', 'EMAIL:marie@example.org', 'BDAY:1867-11-08', 'X-ANOTHER;P=1:kept');
const smith = (uid: string, email: string): string => vcard(uid, 'FN:John Smith', 'N:Smith;John;;;', `EMAIL:${email}`);
const PHYSICS = vcard('physics', 'FN:Physics', 'N:Physics;;;;', 'X-ADDRESSBOOKSERVER-KIND:group', 'X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:m-curie');

const get = async (path: string): Promise<{ readonly status: number; readonly text: string }> => {
  const answer = await dav(`${stack.origin}${path}`, { method: 'GET', credentials: paula });
  return { status: answer.status, text: (await answer.text()).replaceAll(/\r?\n[ \t]/gu, '') };
};
const put = async (path: string, body: string): Promise<void> => {
  const { status } = await dav(`${stack.origin}${path}`, { method: 'PUT', credentials: paula, body, headers: { 'Content-Type': 'text/vcard' } });
  expect([201, 204]).toContain(status);
};
/** The lines of a card on the server, sorted, without those that every write maintains (R-DATA-9). */
const lines = async (path: string): Promise<string[]> =>
  (await get(path)).text
    .split(/\r?\n/u)
    .filter((line) => line !== '' && !/^(?:PRODID|REV)[:;]/u.test(line))
    .toSorted();

describe.each(targets)('Duplicate contacts, in $label', (target) => {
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
    for (const path of [PEOPLE, WORK]) await dav(`${stack.origin}${path}`, { method: 'DELETE', credentials: paula });
    await seedAccount({ origin: stack.origin, calendarHome: paula.calendarHome, addressbookHome: paula.addressbookHome, credentials: paula }, [
      { name: 'people', kind: 'addressbook', displayName: 'People', items: [] },
      { name: 'work', kind: 'addressbook', displayName: 'Work', items: [] },
    ]);
  });
  afterEach(async () => {
    await context.close();
  });

  async function start(count: string, { interception = {}, inside = context }: { readonly interception?: Interception; readonly inside?: BrowserContext } = {}) {
    const methods: string[] = [];
    const { page, errors } = await openApplication(inside, applicationUrl, {
      prepare: async (blank) => {
        await blank.setViewport({ width: 1280, height: 800 });
        await listen(blank);
        await withLookups(blank);
        await prepare(methods, interception)(blank);
      },
    });
    await submitForm(page, { username: paula.user, password: paula.password });
    await waitForCount(page, count);
    return { page, errors, methods };
  }

  const text = async (page: Page, selector: string): Promise<string> => {
    const element = await page.$(`${DUPLICATES} ${selector}`);
    return element === null ? '' : clean(await element.evaluate(({ textContent }) => textContent));
  };
  const reads = (page: Page, selector: string, expected: string) => expect.poll(() => text(page, selector), { timeout: 10_000 }).toBe(expected);
  const click = async (page: Page, selector: string): Promise<void> => {
    await (await page.waitForSelector(`${DUPLICATES} ${selector}:not([aria-disabled="true"])`))?.click();
  };
  /** The two contacts shown, or the one that the dialog previews. */
  const shown = async (page: Page, selector = '.pair nm-contact-view'): Promise<string[]> =>
    Promise.all((await page.$$(`${DUPLICATES} ${selector}`)).map((view) => view.evaluate((element) => (element.shadowRoot?.querySelector('h2')?.textContent ?? '').trim())));
  const previews = async (page: Page): Promise<string> => {
    const view = await page.waitForSelector(`${DUPLICATES} nm-contact-view.preview`);
    return clean((await view?.evaluate((element) => element.shadowRoot?.querySelector('article')?.textContent ?? '')) ?? '');
  };
  const choose = async (page: Page, label: string): Promise<void> => {
    for (const candidate of await page.$$(`${DUPLICATES} dialog label`)) {
      if (clean(await candidate.evaluate((element) => element.textContent)) === label) {
        await candidate.click();
        return;
      }
    }
    throw new Error(`No choice "${label}".`);
  };

  it('finds two pairs, merges one with the choices of the user and its groups, takes it back, and sets the other aside on every browser', async () => {
    await put(`${PEOPLE}marie.vcf`, MARIE);
    await put(`${PEOPLE}m-curie.vcf`, CURIE);
    await put(`${PEOPLE}physics.vcf`, PHYSICS);
    await put(`${PEOPLE}john.vcf`, smith('john', 'john@example.org'));
    await put(`${PEOPLE}john-2.vcf`, smith('john-2', 'smith@example.com'));
    const before = await Promise.all(['marie', 'm-curie', 'physics'].map((name) => lines(`${PEOPLE}${name}.vcf`)));

    const { page, errors, methods } = await start('4 contacts');
    await page.click(`${CONTACTS} .duplicates`);
    await reads(page, 'h2', 'Are these the same person ?');
    await expect.poll(() => focused(page)).toBe('h2 Are these the same person ?');
    expect(await text(page, '.position')).toBe('Pair 1 of 2');
    expect(await text(page, '.reasons')).toBe('Same telephone number: 01 00 00 00 06');
    await expect.poll(() => shown(page)).toEqual(['M. Curie', 'Marie Curie']);
    expect(await screenProblems(page)).toEqual([]);
    expect(await stickingOut(page)).toEqual([]);

    // Forward and back; the ends are ends.
    await click(page, '.next');
    await heard(page, 'Pair 2 of 2');
    await reads(page, '.reasons', 'Same name: John Smith');
    expect(await page.$eval(`${DUPLICATES} .next`, (element) => element.ariaDisabled)).toBe('true');
    await click(page, '.previous');
    await reads(page, '.position', 'Pair 1 of 2');

    await click(page, '.merge');
    expect(await previews(page)).toContain('November 7, 1867');
    expect(await screenProblems(page)).toEqual([]);
    expect(await Promise.all((await page.$$(`${DUPLICATES} dialog legend`)).map((legend) => legend.evaluate((element) => element.textContent.trim())))).toEqual([
      expect.stringContaining('Name'),
      expect.stringContaining('Birthday'),
      'The contact as it will be',
    ]);
    await choose(page, 'November 8, 1867');
    await expect.poll(() => previews(page)).toContain('November 8, 1867');
    const preview = await previews(page);
    for (const part of ['Marie Curie', 'marie@example.org', 'Sorbonne', 'Radium', 'Physics', 'X-ANOTHER', '+33 1 00 00 00 06']) expect(preview).toContain(part);
    expect(preview).not.toContain('01 00 00 00 06 01');
    expect(methods.filter((line) => /^(?:PUT|DELETE)/u.test(line))).toEqual([]);

    await click(page, '.confirm-merge');
    await heard(page, 'The two contacts are now one: Marie Curie.');
    await reads(page, '.position', 'Pair 1 of 1');
    await expect.poll(() => focused(page)).toBe('h2 Are these the same person ?');
    await waitForCount(page, '3 contacts');
    expect((await get(`${PEOPLE}m-curie.vcf`)).status).toBe(404);
    const merged = (await get(`${PEOPLE}marie.vcf`)).text;
    for (const line of ['BDAY:1867-11-08', 'EMAIL:marie@example.org', 'X-ANOTHER;P=1:kept', 'NOTE:Radium', 'ORG:Sorbonne']) expect(merged).toContain(line);
    expect(merged.match(/^TEL/gmu)).toHaveLength(1);
    expect((await get(`${PEOPLE}physics.vcf`)).text).toMatch(/MEMBER:urn:uuid:marie\r?$/mu);

    await click(page, '.undo');
    await heard(page, 'The change was undone.');
    await waitForCount(page, '4 contacts');
    await reads(page, '.position', 'Pair 1 of 2');
    expect(await Promise.all(['marie', 'm-curie', 'physics'].map((name) => lines(`${PEOPLE}${name}.vcf`)))).toEqual(before);

    await click(page, '.next');
    await click(page, '.distinct');
    await heard(page, 'This pair will not be proposed again.');
    await reads(page, '.reasons', 'Same telephone number: 01 00 00 00 06');
    await click(page, '.merge');
    await click(page, '.confirm-merge');
    await reads(page, 'h2', 'No two contacts look like the same person.');
    await expect.poll(() => focused(page)).toBe('h2 No two contacts look like the same person.');
    expect(await screenProblems(page)).toEqual([]);

    // A browser that knows nothing of this one.
    const elsewhere = await browser.createBrowserContext();
    try {
      await expect
        .poll(
          async () => {
            const other = await start('3 contacts', { inside: elsewhere });
            await (await other.page.waitForSelector(`${CONTACTS} .duplicates`))?.click();
            await other.page.waitForSelector(`${DUPLICATES} h2`);
            const heading = await text(other.page, 'h2');
            await other.page.close();
            return heading;
          },
          { timeout: 30_000, interval: 1000 },
        )
        .toBe('No two contacts look like the same person.');
    } finally {
      await elsewhere.close();
    }

    await click(page, '.propose-again');
    await reads(page, '.reasons', 'Same name: John Smith');
    // Any contact of the list takes the place of the pair.
    await openContact(page, 'Marie Curie');
    expect(await page.$(`${CONTACTS} nm-duplicates`)).toBeNull();
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('keeps the contact of the address book that the user chooses, on a narrow screen too', async () => {
    await put(`${PEOPLE}john.vcf`, smith('john', 'john@example.org'));
    await put(`${WORK}john.vcf`, vcard('john-at-work', 'FN:John Smith', 'N:Smith;John;;;', 'EMAIL:smith@example.com', 'ORG:Brewery', 'TITLE:Taster'));
    const { page, errors } = await start('2 contacts');
    await page.setViewport({ width: 360, height: 740 });
    await page.click(`${CONTACTS} .duplicates`);
    await reads(page, '.position', 'Pair 1 of 1');
    expect(await page.$(`${DUPLICATES} .next`)).toBeNull();
    // What concerns the list went with it.
    expect(await page.$eval(`${CONTACTS} .export-list`, (element) => element.checkVisibility())).toBe(false);
    expect(await stickingOut(page)).toEqual([]);
    await click(page, '.merge');
    // The fuller one is proposed.
    expect(await previews(page)).toContain('Address book: Work');
    await choose(page, 'People');
    await expect.poll(() => previews(page)).toContain('Address book: People');
    expect(await stickingOut(page)).toEqual([]);
    await click(page, '.confirm-merge');
    await reads(page, 'h2', 'No two contacts look like the same person.');
    expect((await get(`${WORK}john.vcf`)).status).toBe(404);
    expect((await get(`${PEOPLE}john.vcf`)).text).toMatch(/ORG:Brewery[\s\S]*UID:john\r?$|UID:john\r?\n[\s\S]*ORG:Brewery/mu);
    await page.click(`${CONTACTS} .back`);
    await expect.poll(() => focused(page)).toBe('div Contacts');
    expect(await page.$(`${CONTACTS} nm-duplicates`)).toBeNull();
    expect(errors).toEqual([]);
  });

  it('merges nothing that changed since it was shown, and leaves both when the deletion fails, to be merged again', async () => {
    await put(`${PEOPLE}marie.vcf`, MARIE);
    await put(`${PEOPLE}m-curie.vcf`, CURIE);
    let failing = false;
    const { page } = await start('2 contacts', { interception: { dav: (method) => (failing && method === 'DELETE' ? { status: 503 } : undefined) } });
    await page.click(`${CONTACTS} .duplicates`);
    await click(page, '.merge');
    await page.waitForSelector(`${DUPLICATES} dialog[open]`);
    await put(`${PEOPLE}m-curie.vcf`, CURIE.replace('END:VCARD', 'TITLE:Professor\r\nEND:VCARD'));
    await click(page, '.confirm-merge');
    await heard(page, 'One of the two was changed or deleted elsewhere meanwhile, so nothing was merged. Check them, then merge them again if you still want to.');
    expect(await lines(`${PEOPLE}marie.vcf`)).not.toContain('EMAIL:marie@example.org');
    expect((await get(`${PEOPLE}m-curie.vcf`)).status).toBe(200);

    failing = true;
    await click(page, '.merge');
    // What changed meanwhile is there now.
    expect(await previews(page)).toContain('Professor');
    await click(page, '.confirm-merge');
    await heard(page, 'The merged contact was saved, but the other one could not be deleted: both are there. Merge them again to finish.');
    expect(await page.$(`${DUPLICATES} .undo`)).toBeNull();
    expect((await get(`${PEOPLE}m-curie.vcf`)).status).toBe(200);

    failing = false;
    await click(page, '.merge');
    await click(page, '.confirm-merge');
    await reads(page, 'h2', 'No two contacts look like the same person.');
    await waitForCount(page, '1 contact');
    const merged = (await get(`${PEOPLE}marie.vcf`)).text;
    expect(merged.match(/^EMAIL/gmu)).toHaveLength(1);
    expect(merged.match(/^TITLE:Professor/gmu)).toHaveLength(1);
  });
});
