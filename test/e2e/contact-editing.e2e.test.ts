// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M4b: editing contacts in the browser, against the reference deployment.
// An edit is written under its entity tag and read back (R-PROTO-31,
// R-PROTO-32), lines it did not touch reach the server unchanged (R-DATA-3);
// an edit made meanwhile elsewhere is merged (R-UX-3), a clash is settled by
// the user's explicit choice (R-UX-4), a contact deleted meanwhile can be
// re-created (R-UX-5); a contact is created (R-PROTO-30) and deleted under
// its entity tag, never when it changed meanwhile (R-PROTO-33, R-UX-7);
// a contact is moved to another address book after a confirmation that
// names the groups it leaves (R-PROTO-34, R-DATA-12); a photo is framed,
// reduced and written in the form of each version, and removed (R-DATA-14);
// leaving with unsaved changes, signing out included, asks first (5.4);
// an address book is created, renamed, recoloured and deleted after a
// confirmation that names what it loses, counted again before DELETE
// (R-PROTO-41, R-PROTO-42).
// Nothing breaks the content security policy (R-SEC-10).
//
// The account "dave" gets a fresh address book before each test, so that
// the seeded accounts of the other tests stay as they are. Each test signs
// in within its own browser context, so that its storage starts empty.

import type { Browser, BrowserContext, ElementHandle, Page } from 'puppeteer-core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dav, elementTexts, hrefs } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { clean, open, refreshed, waitForCount } from './contact-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { listButton, listDialog, listName, listNotice } from './list-helpers.js';
import { applicationUrl, fromAccount, hold, prepare, submitForm, type Interception } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const dave = (() => {
  const found = server.accounts.find((a) => a.user === 'dave');
  if (found === undefined) throw new Error('No account dave.');
  return found;
})();
const BOOK = `${server.origin}${dave.addressbookHome}scratch/`;
const ADA = `${BOOK}contact-v4.vcf`;
const HENRI = `${BOOK}contact-v3.vcf`;
/** A second address book, which the test of moves creates. */
const ELSEWHERE = `${server.origin}${dave.addressbookHome}elsewhere/`;

async function removeBook(url: string): Promise<void> {
  // Radicale 3.9 answers 500, not 404, to the DELETE of a collection that does not exist: look first.
  const found = await dav(url, { method: 'PROPFIND', credentials: dave, headers: { Depth: '0' } });
  if (found.status === 207) {
    const removed = await dav(url, { method: 'DELETE', credentials: dave });
    if (removed.status !== 200 && removed.status !== 204) throw new Error(`DELETE ${url}: HTTP ${String(removed.status)}`);
  } else if (found.status !== 404) {
    throw new Error(`PROPFIND ${url}: HTTP ${String(found.status)}`);
  }
}

const HOME = `${server.origin}${dave.addressbookHome}`;

interface HomeBook {
  readonly url: string;
  readonly name: string | undefined;
  readonly color: string | undefined;
}

/** The address books of dave's home, as the server holds them, with their name and InfCloud's colour. */
async function homeBooks(): Promise<HomeBook[]> {
  const listing = await dav(HOME, {
    method: 'PROPFIND',
    credentials: dave,
    headers: { Depth: '1' },
    body:
      '<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:i="http://inf-it.com/ns/ab/">' +
      '<d:prop><d:resourcetype/><d:displayname/><i:addressbook-color/></d:prop></d:propfind>',
  });
  const responses = (await listing.text()).split(/<(?:[A-Za-z][\w.-]*:)?response[\s>]/u).slice(1);
  return responses.flatMap((chunk) => {
    const href = hrefs(chunk)[0];
    // An address book's resource type, not the colour's element, whose name continues.
    if (href === undefined || !/<(?:[A-Za-z][\w.-]*:)?addressbook\s*\/>/u.test(chunk)) return [];
    return [{ url: new URL(href, server.origin).href, name: elementTexts(chunk, 'displayname')[0], color: elementTexts(chunk, 'addressbook-color')[0] }];
  });
}

/** A fresh address book "scratch": Ada Lovelace in vCard 4.0, Henri Poincaré in 3.0; and no other. */
async function resetBook(): Promise<void> {
  for (const book of await homeBooks()) await removeBook(book.url);
  await removeBook(BOOK);
  await seedAccount({ origin: server.origin, calendarHome: dave.calendarHome, addressbookHome: dave.addressbookHome, credentials: dave }, [
    { name: 'scratch', kind: 'addressbook', displayName: 'Scratch', items: ['contact-v4.vcf', 'contact-v3.vcf'] },
  ]);
}

interface ServerCopy {
  readonly status: number;
  readonly text: string;
  readonly etag: string | null;
}

async function onServer(url: string): Promise<ServerCopy> {
  const response = await dav(url, { method: 'GET', credentials: dave });
  return { status: response.status, text: await response.text(), etag: response.headers.get('etag') };
}

/** Another client's edit: the server's text with a line replaced, put under its entity tag. */
async function otherClient(url: string, from: string, to: string): Promise<void> {
  const current = await onServer(url);
  if (!current.text.includes(from) || current.etag === null) throw new Error(`The stored text has no "${from}".`);
  const response = await dav(url, {
    method: 'PUT',
    credentials: dave,
    headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'If-Match': current.etag },
    body: current.text.replace(from, to),
  });
  if (response.status !== 204 && response.status !== 201) throw new Error(`PUT ${url}: HTTP ${String(response.status)}`);
}

/** The vCards of the address book, as the server holds them. */
async function bookContents(): Promise<string[]> {
  const listing = await dav(BOOK, {
    method: 'PROPFIND',
    credentials: dave,
    headers: { Depth: '1' },
    body: '<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:getetag/></d:prop></d:propfind>',
  });
  const members = hrefs(await listing.text()).filter((href) => href.endsWith('.vcf'));
  return Promise.all(members.map(async (href) => (await onServer(new URL(href, server.origin).href)).text));
}

const CONTACTS = "document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot";

/** The names of the address books the list shows. */
async function listedBooks(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
    return [...(root?.querySelector('section')?.querySelectorAll('li label') ?? [])].map((label) => label.textContent.replaceAll(/\s+/gu, ' ').trim());
  });
}

/** Puts a contact in an address book, as another client would. */
async function putContact(book: string, uid: string, name: string): Promise<void> {
  const response = await dav(`${book}${uid}.vcf`, {
    method: 'PUT',
    credentials: dave,
    headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'If-None-Match': '*' },
    body: `BEGIN:VCARD\r\nVERSION:3.0\r\nUID:${uid}\r\nFN:${name}\r\nN:${name};;;;\r\nEND:VCARD\r\n`,
  });
  if (response.status !== 201 && response.status !== 204) throw new Error(`PUT ${book}${uid}.vcf: HTTP ${String(response.status)}`);
}

/** A button of the contacts element or of its editor, found by its text. */
async function button(page: Page, text: string, within: 'contacts' | 'editor' = 'editor'): Promise<ElementHandle<HTMLButtonElement>> {
  const handle = await page.waitForFunction(
    (wanted, scope) => {
      const contacts = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot;
      const root = scope === 'contacts' ? contacts : contacts?.querySelector('nm-contact-editor')?.shadowRoot;
      const tidy = (value: string | null) =>
        (value ?? '').replaceAll(String.fromCodePoint(0x2068), '').replaceAll(String.fromCodePoint(0x2069), '').replaceAll(/\s+/gu, ' ').trim();
      return [...(root?.querySelectorAll('button') ?? [])].find((b) => tidy(b.textContent) === wanted && b.checkVisibility()) ?? false;
    },
    {},
    text,
    within,
  );
  return handle as ElementHandle<HTMLButtonElement>;
}

/** The field of the editor whose label reads `label`, the `index`-th of that name. */
async function field(page: Page, label: string, index = 0): Promise<ElementHandle<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>> {
  const handle = await page.waitForFunction(
    (wanted, position) => {
      const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-editor')?.shadowRoot;
      // The label's own text, without that of its select's options.
      const own = (element: Element) =>
        [...element.childNodes]
          .filter((node) => node.nodeType === Node.TEXT_NODE)
          .map((node) => node.textContent)
          .join('')
          .replaceAll(String.fromCodePoint(0x2068), '')
          .replaceAll(String.fromCodePoint(0x2069), '')
          .replaceAll(/\s+/gu, ' ')
          .trim();
      const labels = [...(root?.querySelectorAll('label') ?? [])].filter((l) => own(l) === wanted);
      return labels[position]?.querySelector('input, textarea, select') ?? false;
    },
    {},
    label,
    index,
  );
  return handle as ElementHandle<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>;
}

/** Replaces the text of a field, typed as a user would. */
async function retype(page: Page, label: string, text: string, index = 0): Promise<void> {
  const handle = await field(page, label, index);
  await handle.evaluate((element) => {
    element.focus();
    if (!(element instanceof HTMLSelectElement)) element.select();
  });
  await page.keyboard.press('Backspace');
  await handle.type(text);
}

/** Waits for the notice of the contacts element to read `text`. */
async function notice(page: Page, text: string): Promise<void> {
  await page.waitForFunction(
    (wanted) => {
      const contacts = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot;
      const shown = (contacts?.querySelector('.notice p')?.textContent ?? '')
        .replaceAll(String.fromCodePoint(0x2068), '')
        .replaceAll(String.fromCodePoint(0x2069), '')
        .replaceAll(/\s+/gu, ' ')
        .trim();
      return shown === wanted;
    },
    {},
    text,
  );
}

/** The open dialog of the editor, or of the contacts element, as text, once it is shown. */
async function dialogText(page: Page, within: 'contacts' | 'editor' = 'editor'): Promise<string> {
  const text = await page.waitForFunction((scope) => {
    const contacts = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot;
    const root = scope === 'contacts' ? contacts : contacts?.querySelector('nm-contact-editor')?.shadowRoot;
    const dialog = root?.querySelector('dialog[open]');
    return dialog == null ? false : dialog.textContent;
  }, {}, within);
  return clean(String(await text.jsonValue()));
}

async function editorShown(page: Page): Promise<boolean> {
  return page.evaluate(`${CONTACTS}?.querySelector('nm-contact-editor')?.shadowRoot?.querySelector('form') != null`) as Promise<boolean>;
}

/** Waits for the view to show the contact of that name: it is created anew when the editor closes, and renders on its next update. */
async function viewShows(page: Page, name: string): Promise<void> {
  await page.waitForFunction(
    (wanted) => {
      const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-view')?.shadowRoot;
      return (view?.querySelector('h2')?.textContent ?? '').trim() === wanted;
    },
    {},
    name,
  );
}

/**
 * Gives the editor's file input a file, as choosing one does: a picture
 * drawn in the page, `width` by `height` pixels, red on its left half and
 * blue on its right; or, with `text`, a file that is no picture.
 */
async function choosePicture(page: Page, width: number, height: number, text?: string): Promise<void> {
  await page.evaluate(
    async (w, h, notPicture) => {
      const editor = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-editor')?.shadowRoot;
      const input = editor?.querySelector<HTMLInputElement>('input[type="file"]');
      if (input == null) throw new Error('No file input');
      let file: File;
      if (notPicture === undefined) {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const drawing = canvas.getContext('2d');
        if (drawing === null) throw new Error('No canvas');
        drawing.fillStyle = '#f00';
        drawing.fillRect(0, 0, w / 2, h);
        drawing.fillStyle = '#00f';
        drawing.fillRect(w / 2, 0, w / 2, h);
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, 'image/png');
        });
        if (blob === null) throw new Error('No PNG');
        file = new File([blob], 'picture.png', { type: 'image/png' });
      } else {
        file = new File([notPicture], 'notes.png', { type: 'image/png' });
      }
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    },
    width,
    height,
    text,
  );
}

/**
 * The photo of a stored vCard, unfolded: its parameters and value, without
 * the backslashes with which Radicale escapes a data: URI as text (3.8);
 * undefined without one.
 */
function storedPhoto(text: string): { readonly parameters: string; readonly value: string } | undefined {
  const unfolded = text.replaceAll(/\r\n[ \t]/gu, '');
  const line = unfolded.split('\r\n').find((l) => /^PHOTO[;:]/iu.test(l));
  if (line === undefined) return undefined;
  const colon = line.indexOf(':');
  return { parameters: line.slice(5, colon), value: line.slice(colon + 1).replaceAll(/\\([;,\\])/gu, '$1') };
}

/** The width and height of a JPEG, from its first start-of-frame segment. */
function jpegSize(bytes: Uint8Array): { readonly width: number; readonly height: number } {
  let at = 2;
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) throw new Error('Not a JPEG segment');
    const marker = bytes[at + 1] ?? 0;
    const length = ((bytes[at + 2] ?? 0) << 8) + (bytes[at + 3] ?? 0);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return { height: ((bytes[at + 5] ?? 0) << 8) + (bytes[at + 6] ?? 0), width: ((bytes[at + 7] ?? 0) << 8) + (bytes[at + 8] ?? 0) };
    }
    at += 2 + length;
  }
  throw new Error('No start of frame');
}

interface Started {
  readonly context: BrowserContext;
  readonly page: Page;
  readonly errors: readonly string[];
  readonly methods: string[];
}

describe.each(targets)('$label', (target) => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launch(target);
  });
  afterAll(async () => {
    await browser.close();
  });
  beforeEach(async () => {
    await resetBook();
  });

  /** Signs dave in, with the two contacts listed and the refresh over. */
  async function start(interception?: Interception): Promise<Started> {
    const context = await browser.createBrowserContext();
    const methods: string[] = [];
    const { page, errors } = await openApplication(context, applicationUrl, { prepare: prepare(methods, interception) });
    await submitForm(page, { username: dave.user, password: dave.password });
    await waitForCount(page, '2 contacts');
    await refreshed(page);
    return { context, page, errors, methods };
  }

  async function finish({ context, page, errors }: Started): Promise<void> {
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
    await context.close();
  }

  async function edit(page: Page, name: string): Promise<void> {
    await open(page, name);
    await (await button(page, 'Edit', 'contacts')).click();
    await page.waitForFunction(`${CONTACTS}?.querySelector('nm-contact-editor')?.shadowRoot?.querySelector('form') != null`);
  }

  it('saves an edit under its entity tag, and leaves the other lines as they were (R-PROTO-31, R-PROTO-32, R-DATA-3)', async () => {
    // Radicale rewrites what it stores (3.8): the lines to keep are those it holds, not those of the fixture.
    const before = (await onServer(ADA)).text.split('\r\n').filter((line) => line !== '' && !line.startsWith('REV:'));
    const started = await start();
    const { page, methods } = started;
    await edit(page, 'Ada Lovelace');
    expect(clean(String(await page.evaluate(`${CONTACTS}?.querySelector('nm-contact-editor')?.shadowRoot?.querySelector('h2')?.textContent`)))).toBe(
      'Edit Ada Lovelace',
    );
    await retype(page, 'Job title', 'Mathematician');
    await (await button(page, 'Add a telephone number')).click();
    await retype(page, 'Number', '+33 6 00 00 00 11', 1);
    await (await field(page, 'Label', 1)).select('c1');
    const writesBefore = methods.filter((m) => m === 'PUT').length;
    await (await button(page, 'Save')).click();
    await notice(page, 'Saved.');

    expect(await editorShown(page)).toBe(false);
    await viewShows(page, 'Ada Lovelace');
    const stored = await onServer(ADA);
    const lines = stored.text.split('\r\n');
    expect(lines).toContain('TITLE:Mathematician');
    expect(lines).toContain('TEL;TYPE=home:+33 6 00 00 00 11');
    expect(before).toContain('TEL;TYPE=cell;VALUE=uri:tel:+33-6-00-00-00-01');
    for (const line of before) expect(lines).toContain(line);
    expect(lines.filter((line) => line.startsWith('REV:'))).not.toEqual(['REV:20261201T090000Z']);
    expect(methods.filter((m) => m === 'PUT').length - writesBefore).toBe(1);
    expect(methods).not.toContain('DELETE');
    await finish(started);
  });

  it('merges a change made elsewhere meanwhile (R-UX-3)', async () => {
    const started = await start();
    const { page } = started;
    await edit(page, 'Ada Lovelace');
    await retype(page, 'Organisation', 'Analytical Society');
    await otherClient(ADA, 'EMAIL;TYPE=work:ada@example.org', 'EMAIL;TYPE=work:countess@example.org');
    await (await button(page, 'Save')).click();
    await notice(page, 'Saved. Changes made elsewhere meanwhile were merged with yours.');

    const lines = (await onServer(ADA)).text.split('\r\n');
    expect(lines).toContain('ORG:Analytical Society');
    expect(lines).toContain('EMAIL;TYPE=work:countess@example.org');
    await finish(started);
  });

  it('asks the user to choose where both changed the same field, and saves the choice (R-UX-4)', async () => {
    const started = await start();
    const { page } = started;
    await edit(page, 'Henri Poincaré');
    await retype(page, 'Number', '+33 6 00 00 00 12');
    await otherClient(HENRI, 'TEL;TYPE=CELL:+33 6 00 00 00 02', 'TEL;TYPE=CELL:+33 6 00 00 00 22');
    await (await button(page, 'Save')).click();

    const text = await dialogText(page);
    expect(text).toContain('This contact was changed elsewhere');
    expect(text).toContain('Yours: +33 6 00 00 00 12 (mobile)');
    expect(text).toContain('Elsewhere: +33 6 00 00 00 22 (mobile)');
    const chooseMine = async (): Promise<void> => {
      const save = await button(page, 'Save with these choices');
      expect(await save.evaluate((b) => b.disabled)).toBe(true);
      const mine = await page.waitForFunction(() => {
        const editor = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-editor')?.shadowRoot;
        return [...(editor?.querySelectorAll('dialog label') ?? [])].find((label) => label.textContent.includes('Yours:'))?.querySelector('input') ?? false;
      });
      await (mine as ElementHandle<HTMLInputElement>).click();
      await page.waitForFunction((b) => !b.disabled, {}, save);
      await save.click();
    };
    // It changes once more before the choice is sent: the user has not seen that number, and is asked again.
    await otherClient(HENRI, 'TEL;TYPE=CELL:+33 6 00 00 00 22', 'TEL;TYPE=CELL:+33 6 00 00 00 32');
    await chooseMine();
    await page.waitForFunction(() =>
      document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-editor')?.shadowRoot?.querySelector('dialog')?.textContent.includes('once more'),
    );
    expect(await dialogText(page)).toContain('Elsewhere: +33 6 00 00 00 32 (mobile)');
    expect((await onServer(HENRI)).text).toContain('+33 6 00 00 00 32');
    await chooseMine();
    await notice(page, 'Saved. Changes made elsewhere meanwhile were merged with yours.');

    const lines = (await onServer(HENRI)).text.split('\r\n');
    expect(lines).toContain('TEL;TYPE=CELL:+33 6 00 00 00 12');
    expect(lines.filter((line) => line.startsWith('TEL'))).toHaveLength(1);
    await finish(started);
  });

  it('offers to re-create a contact deleted elsewhere meanwhile, with the edit (R-UX-5)', async () => {
    const started = await start();
    const { page } = started;
    await edit(page, 'Ada Lovelace');
    await retype(page, 'Job title', 'Programmer');
    const removed = await dav(ADA, { method: 'DELETE', credentials: dave });
    expect([200, 204]).toContain(removed.status);
    await (await button(page, 'Save')).click();

    expect(await dialogText(page)).toContain('This contact was deleted elsewhere');
    await (await button(page, 'Re-create')).click();
    await notice(page, 'Saved.');

    const stored = await onServer(ADA);
    expect(stored.status).toBe(200);
    const lines = stored.text.split('\r\n');
    expect(lines).toContain('TITLE:Programmer');
    expect(lines).toContain('UID:urn:uuid:3e7b1c9a-2d4f-4a6e-8b0c-1f5d7a9e3b05');
    await finish(started);
  });

  it.each([
    ['Ada Lovelace', ADA, 'BDAY:--0430', 'BDAY:20000229'],
    ['Henri Poincaré', HENRI, 'BDAY;X-APPLE-OMIT-YEAR=1604:1604-04-30', 'BDAY:2000-02-29'],
  ])('takes a birthday without its year, and refuses a day that does not exist (R-DATA-17): %s', async (name, url, yearless, whole) => {
    const birthday = async () => (await onServer(url)).text.split('\r\n').filter((line) => line.startsWith('BDAY'));
    const problem = (page: Page) => page.$$eval('nm-shell >>> nm-contacts >>> nm-contact-editor >>> .problem', (lines) => lines.map((line) => line.textContent));
    const started = await start();
    const { page, methods } = started;
    await edit(page, name);
    const [day, month] = [await field(page, 'Day'), await field(page, 'Month')];
    const writes = () => methods.filter((method) => method === 'PUT').length;
    const before = writes();
    await day.type('31');
    await (await button(page, 'Save')).click();
    expect(await problem(page)).toEqual(['Give a day and a month. The year has four digits, or stays empty.']);
    expect(await month.evaluate((select) => select.matches(':focus') && select.getAttribute('aria-invalid') === 'true')).toBe(true);
    await month.select('4');
    expect(await problem(page)).toEqual(['This month has no such day.']);
    expect(writes()).toBe(before);
    await retype(page, 'Day', '30');
    expect(await problem(page)).toEqual([]);
    await (await button(page, 'Save')).click();
    await notice(page, 'Saved.');
    expect(await birthday()).toEqual([yearless]);

    // Read again, it has its two parts, and no year; then the year is learnt.
    await edit(page, name);
    expect(await (await field(page, 'Day')).evaluate((input) => input.value)).toBe('30');
    expect(await (await field(page, 'Year, if known')).evaluate((input) => input.value)).toBe('');
    await retype(page, 'Day', '29');
    await (await field(page, 'Month')).select('2');
    await retype(page, 'Year, if known', '2000');
    await (await button(page, 'Save')).click();
    await notice(page, 'Saved.');
    expect(await birthday()).toEqual([whole]);
    await finish(started);
  });

  it('creates a contact in the version the address book takes (R-PROTO-30, R-DATA-10, R-DATA-16)', async () => {
    const started = await start();
    const { page } = started;
    await (await button(page, 'New contact', 'contacts')).click();
    await field(page, 'Given name');
    await retype(page, 'Given name', 'Sophie');
    await retype(page, 'Family name', 'Germain');
    expect(await (await field(page, 'Name as shown')).evaluate((input) => input.value)).toBe('Sophie Germain');
    await retype(page, 'E-mail address', 'sophie@example.org');
    await (await button(page, 'Save')).click();
    await notice(page, 'Saved.');
    await waitForCount(page, '3 contacts');
    await viewShows(page, 'Sophie Germain');

    const created = (await bookContents()).filter((text) => text.includes('FN:Sophie Germain'));
    expect(created).toHaveLength(1);
    const lines = (created[0] ?? '').split('\r\n');
    // Radicale advertises vCard 3.0 only (3.8).
    expect(lines).toContain('VERSION:3.0');
    expect(lines).toContain('N:Germain;Sophie;;;');
    expect(lines.some((line) => line.startsWith('EMAIL') && line.endsWith(':sophie@example.org'))).toBe(true);
    expect(lines.some((line) => line.startsWith('UID:'))).toBe(true);
    // The empty telephone field the form offered is not written.
    expect(lines.some((line) => line.startsWith('TEL'))).toBe(false);
    await finish(started);
  });

  it('deletes a contact after confirmation, and not one changed meanwhile (R-PROTO-33, R-UX-7)', async () => {
    const started = await start();
    const { page, methods } = started;
    await open(page, 'Henri Poincaré');
    await otherClient(HENRI, 'FN:Henri Poincaré', 'FN:Henri Poincaré\r\nNOTE:Changed elsewhere');
    await (await button(page, 'Delete', 'contacts')).click();
    await (await button(page, 'Keep it', 'contacts')).click();
    expect(methods).not.toContain('DELETE');
    await (await button(page, 'Delete', 'contacts')).click();
    await page.waitForFunction(`${CONTACTS}?.querySelector('dialog[open] .confirm-delete') != null`);
    await (await page.waitForSelector('nm-shell >>> nm-contacts >>> dialog[open] .confirm-delete'))?.click();
    await notice(page, 'This contact was changed elsewhere meanwhile, so nothing was deleted. Check it, then delete it again if you still want to.');
    expect((await onServer(HENRI)).status).toBe(200);

    // The newer version is the one now shown, and deleted when confirmed again.
    await (await button(page, 'Delete', 'contacts')).click();
    await (await page.waitForSelector('nm-shell >>> nm-contacts >>> dialog[open] .confirm-delete'))?.click();
    await notice(page, 'Henri Poincaré was deleted.');
    await waitForCount(page, '1 contact');
    expect((await onServer(HENRI)).status).toBe(404);
    expect((await onServer(ADA)).status).toBe(200);
    await finish(started);
  });

  it('leaves alone the contact that was opened while another was deleted (R-PROTO-33)', async () => {
    const started = await start();
    const { page } = started;
    await open(page, 'Henri Poincaré');
    await (await button(page, 'Delete', 'contacts')).click();
    await page.waitForFunction(`${CONTACTS}?.querySelector('dialog[open] .confirm-delete') != null`);
    // Both at once: the server cannot have answered in between.
    await page.evaluate(() => {
      const contacts = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot;
      contacts?.querySelector<HTMLElement>('dialog[open] .confirm-delete')?.click();
      const others = [...(contacts?.querySelector('nm-contact-list')?.shadowRoot?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
      others.find((option) => option.getAttribute('aria-selected') !== 'true')?.click();
    });
    await notice(page, 'Henri Poincaré was deleted.');
    await waitForCount(page, '1 contact');
    await viewShows(page, 'Ada Lovelace');
    await finish(started);
  });

  it('moves a contact to another address book after a confirmation that names the groups it leaves (R-PROTO-34, R-DATA-12)', async () => {
    const before = await onServer(HENRI);
    await seedAccount({ origin: server.origin, calendarHome: dave.calendarHome, addressbookHome: dave.addressbookHome, credentials: dave }, [
      { name: 'elsewhere', kind: 'addressbook', displayName: 'Elsewhere', items: [] },
    ]);
    // An Apple group card of "scratch" that lists Henri by UID: membership that does not travel with him.
    const group = ['BEGIN:VCARD', 'VERSION:3.0', 'UID:group-colleagues', 'FN:Colleagues', 'N:Colleagues;;;;', 'X-ADDRESSBOOKSERVER-KIND:group'];
    const put = await dav(`${BOOK}colleagues.vcf`, {
      method: 'PUT',
      credentials: dave,
      headers: { 'Content-Type': 'text/vcard; charset=utf-8' },
      body: [...group, 'X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:8a2d4f6b-1c3e-4b5a-9e7d-0f2a4c6e8b06', 'END:VCARD', ''].join('\r\n'),
    });
    expect(put.status).toBe(201);
    const started = await start();
    const { page, methods } = started;
    await open(page, 'Henri Poincaré');
    await (await button(page, 'Move to…', 'contacts')).click();
    const text = await dialogText(page, 'contacts');
    expect(text).toContain('Move Henri Poincaré from Scratch to another address book.');
    expect(text).toContain('It leaves the group Colleagues, which belongs to Scratch.');
    await (await button(page, 'Keep it here', 'contacts')).click();
    expect(methods).not.toContain('MOVE');

    await (await button(page, 'Move to…', 'contacts')).click();
    expect(await page.evaluate(`${CONTACTS}?.querySelector('dialog[open] select')?.selectedOptions[0]?.textContent.trim()`)).toBe('Elsewhere');
    await (await page.waitForSelector('nm-shell >>> nm-contacts >>> dialog[open] .confirm-move'))?.click();
    await notice(page, 'Henri Poincaré was moved to Elsewhere.');
    await viewShows(page, 'Henri Poincaré');
    await waitForCount(page, '2 contacts');

    expect((await onServer(HENRI)).status).toBe(404);
    const moved = await onServer(`${ELSEWHERE}contact-v3.vcf`);
    expect(moved.status).toBe(200);
    expect(moved.text).toBe(before.text);
    // One MOVE, no copy and no deletion; the group card is left as it was (R-PROTO-37).
    expect(methods.filter((m) => m === 'MOVE')).toHaveLength(1);
    expect(methods).not.toContain('PUT');
    expect(methods).not.toContain('DELETE');
    expect((await onServer(`${BOOK}colleagues.vcf`)).text).toContain('X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:8a2d4f6b-1c3e-4b5a-9e7d-0f2a4c6e8b06');
    await finish(started);
  });

  it('puts a contact in a new group, written as the address book takes it, and takes it out from the filtered list (R-DATA-12)', async () => {
    const before = await onServer(HENRI);
    const started = await start();
    const { page } = started;
    await open(page, 'Henri Poincaré');
    await (await button(page, 'Groups…', 'contacts')).click();
    const text = await dialogText(page, 'contacts');
    expect(text).toContain('Groups of Henri Poincaré');
    expect(text).toContain('There are no groups yet.');
    await page.evaluate(`(() => {
      const input = ${CONTACTS}?.querySelector('dialog[open] input[type="text"]');
      input.focus();
    })()`);
    await page.keyboard.type('Collègues');
    await (await page.waitForSelector('nm-shell >>> nm-contacts >>> dialog[open] .save-groups'))?.click();
    await notice(page, 'The groups of Henri Poincaré were saved.');

    // Radicale advertises vCard 3.0 only, and "scratch" holds no group: an Apple group card (R-DATA-12).
    const cards = (await bookContents()).filter((card) => card.includes('X-ADDRESSBOOKSERVER-KIND:group'));
    expect(cards).toHaveLength(1);
    const lines = (cards[0] ?? '').split('\r\n');
    expect(lines).toEqual(expect.arrayContaining(['VERSION:3.0', 'FN:Collègues', 'X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:8a2d4f6b-1c3e-4b5a-9e7d-0f2a4c6e8b06']));
    // The contact itself is not written (R-PROTO-37).
    expect((await onServer(HENRI)).text).toBe(before.text);

    // The list, filtered by the group, offers to take Henri out of it.
    const value = await page.waitForFunction(() => {
      const select = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('.toolbar select');
      return [...(select?.querySelectorAll('option') ?? [])].find((o) => o.textContent.includes('Collègues'))?.value ?? false;
    });
    await (await page.waitForSelector('nm-shell >>> nm-contacts >>> .toolbar select'))?.select(String(await value.jsonValue()));
    await waitForCount(page, '1 of 2 contacts');
    await (await button(page, 'Remove from Collègues', 'contacts')).click();
    await notice(page, 'Henri Poincaré was removed from Collègues.');
    // The button is gone; the focus stays with the contact (R-UX-15).
    await page.waitForFunction(`${CONTACTS}?.activeElement?.className === 'edit'`, { timeout: 5000 });
    const after = (await bookContents()).filter((card) => card.includes('X-ADDRESSBOOKSERVER-KIND:group'));
    expect(after).toHaveLength(1);
    expect(after[0]).not.toContain('X-ADDRESSBOOKSERVER-MEMBER');
    await finish(started);
  });

  it('frames a picture into a photo of 512 pixels, written as each version takes it, and removes it (R-DATA-14)', async () => {
    const started = await start();
    const { page } = started;

    // A file that is no picture is refused, and nothing changes.
    await edit(page, 'Henri Poincaré');
    await choosePicture(page, 0, 0, 'not a picture');
    await page.waitForFunction(`${CONTACTS}?.querySelector('nm-contact-editor')?.shadowRoot?.querySelector('.alert')?.textContent.includes('could not be read as a picture') === true`);

    // vCard 3.0: framed with the keys and the zoom, then saved.
    await choosePicture(page, 900, 600);
    expect(await dialogText(page)).toContain('Frame the photo');
    const zoom = await field(page, 'Zoom');
    expect(await zoom.evaluate((input) => input.value)).toBe('1');
    await page.keyboard.press('+');
    await page.keyboard.press('ArrowRight');
    expect(Number(await zoom.evaluate((input) => input.value))).toBeCloseTo(1.1, 5);
    await (await button(page, 'Use this photo')).click();
    await page.waitForFunction(`${CONTACTS}?.querySelector('nm-contact-editor')?.shadowRoot?.querySelector('img.photo')?.getAttribute('src')?.startsWith('data:image/jpeg;base64,') === true`);
    await (await button(page, 'Save')).click();
    await notice(page, 'Saved.');
    await page.waitForFunction(
      `${CONTACTS}?.querySelector('nm-contact-view')?.shadowRoot?.querySelector('img.photo')?.getAttribute('src')?.startsWith('data:image/jpeg;base64,') === true`,
    );
    const three = await onServer(HENRI);
    const photo3 = storedPhoto(three.text);
    expect(photo3?.parameters.toUpperCase()).toContain('ENCODING=B');
    expect(photo3?.parameters.toUpperCase()).toContain('TYPE=JPEG');
    expect(jpegSize(Buffer.from(photo3?.value ?? '', 'base64'))).toEqual({ width: 512, height: 512 });
    expect(three.text).toContain('TEL;TYPE=CELL:+33 6 00 00 00 02');

    // vCard 4.0: a data: URI.
    await edit(page, 'Ada Lovelace');
    await choosePicture(page, 300, 400);
    await (await button(page, 'Use this photo')).click();
    await (await button(page, 'Save')).click();
    await notice(page, 'Saved.');
    const photo4 = storedPhoto((await onServer(ADA)).text);
    expect(photo4?.value).toMatch(/^data:image\/jpeg;base64,\/9j\//u);
    // A picture smaller than 512 pixels is not enlarged.
    expect(jpegSize(Buffer.from(photo4?.value.slice('data:image/jpeg;base64,'.length) ?? '', 'base64'))).toEqual({ width: 300, height: 300 });

    // Removed.
    await edit(page, 'Ada Lovelace');
    await (await button(page, 'Remove the photo')).click();
    await (await button(page, 'Save')).click();
    await notice(page, 'Saved.');
    expect(storedPhoto((await onServer(ADA)).text)).toBeUndefined();
    await finish(started);
  });

  it('creates, renames, recolours and deletes an address book, after a confirmation that names what it loses (R-PROTO-41, R-PROTO-42)', async () => {
    const started = await start();
    const { page, methods } = started;
    const form = "document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot?.querySelector('dialog[open] form')";

    await (await listButton(page, 'New address book…')).click();
    expect(await listDialog(page, 'New address book')).toContain('Name');
    expect(await page.evaluate(`${form}?.querySelector('button[type="submit"]')?.disabled`)).toBe(true);
    await (await listName(page)).type('Work & friends');
    await page.evaluate(`(() => { const input = ${form}.querySelector('input[type="color"]'); input.value = '#00aa00'; input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await (await listButton(page, 'Create')).click();
    await listNotice(page, 'The address book Work & friends was created.');
    let created = (await homeBooks()).find((book) => book.name === 'Work & friends');
    // A fresh UUID names the resource; Radicale stores InfCloud's colour.
    expect(created?.url).toMatch(/\/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}\/$/u);
    expect(created?.color).toBe('#00AA00FF');
    await page.waitForFunction(() => {
      const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
      return [...(root?.querySelectorAll('li label') ?? [])].some((label) => label.textContent.includes('Work & friends'));
    });
    expect(await listedBooks(page)).toEqual(['Scratch', 'Work & friends']);
    // The one without a colour keeps the place of the mark, and shows none; once no book has a colour, there is no place either.
    const marks = () => page.$$eval('nm-shell >>> nm-collection-list >>> section:has(.new-addressbook) .swatch', (found) => found.map((mark) => mark.checkVisibility({ visibilityProperty: true })));
    expect(await marks()).toEqual([false, true]);

    await (await listButton(page, 'Edit the address book Work & friends')).click();
    await listDialog(page, 'Edit the address book Work & friends');
    expect(await page.evaluate(`${form}.querySelector('.name').value`)).toBe('Work & friends');
    expect(await page.evaluate(`${form}.querySelector('input[type="color"]').value`)).toBe('#00aa00');
    const renaming = await listName(page);
    await renaming.evaluate((element) => {
      element.focus();
      element.select();
    });
    await page.keyboard.press('Backspace');
    await renaming.type('Clients');
    await page.evaluate(`${form}.querySelector('input[type="checkbox"]').click()`);
    await (await listButton(page, 'Save')).click();
    await listNotice(page, 'The address book Clients was saved.');
    await expect.poll(marks).toEqual([]);
    created = (await homeBooks()).find((book) => book.url === created?.url);
    expect(created).toMatchObject({ name: 'Clients', color: undefined });
    const url = created?.url ?? '';

    // What deleting loses is counted when asked, and again just before deleting.
    await putContact(url, 'nm-e2e-books-1', 'Émilie du Châtelet');
    await (await listButton(page, 'Edit the address book Clients')).click();
    await (await listButton(page, 'Delete this address book…')).click();
    const question = await listDialog(page, 'Delete the address book');
    expect(question).toContain('Delete the address book Clients and its contact ?');
    expect(question).toContain('This cannot be undone.');
    // The safe answer has the focus, not the deletion (5.4).
    await page.waitForFunction(() => {
      const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
      return root?.activeElement?.textContent.trim() === 'Keep it';
    });
    await putContact(url, 'nm-e2e-books-2', 'Sophie Germain');
    await (await listButton(page, 'Delete the address book')).click();
    const again = await listDialog(page, 'changed meanwhile');
    expect(again).toContain('The address book changed meanwhile, so nothing was deleted.');
    expect(again).toContain('Delete the address book Clients and its 2 contacts ?');
    expect((await homeBooks()).some((book) => book.url === url)).toBe(true);

    await (await listButton(page, 'Delete the address book')).click();
    await listNotice(page, 'The address book Clients was deleted.');
    expect((await homeBooks()).some((book) => book.url === url)).toBe(false);
    expect(await listedBooks(page)).toEqual(['Scratch']);
    // Scratch and its contacts are untouched.
    expect(await bookContents()).toHaveLength(2);
    expect(methods.filter((method) => ['MKCOL', 'PROPPATCH', 'DELETE'].includes(method))).toEqual(['MKCOL', 'PROPPATCH', 'DELETE']);
    await finish(started);
  });

  it('asks before leaving unsaved changes or signing out, and writes nothing when they are discarded (5.4)', async () => {
    const started = await start();
    const { page, methods } = started;
    await edit(page, 'Ada Lovelace');
    await retype(page, 'Job title', 'Not to be kept');

    // Another contact chosen in the list: the user keeps editing.
    await page.evaluate(`(() => {
      const list = ${CONTACTS}?.querySelector('nm-contact-list')?.shadowRoot;
      const option = [...(list?.querySelectorAll('[role="option"]') ?? [])].find((o) => o.textContent.includes('Henri'));
      option?.click();
    })()`);
    expect(await dialogText(page)).toContain('Discard your changes to this contact ?');
    await (await button(page, 'Keep editing')).click();
    expect(await editorShown(page)).toBe(true);
    expect(await (await field(page, 'Job title')).evaluate((input) => input.value)).toBe('Not to be kept');

    // Signing out: the user keeps editing, and stays signed in.
    await fromAccount(page, '.sign-out');
    expect(await dialogText(page)).toContain('Discard your changes to this contact ?');
    await (await button(page, 'Keep editing')).click();
    expect(await editorShown(page)).toBe(true);
    expect(await page.evaluate(`document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts') != null`)).toBe(true);

    // Cancel: the changes are discarded once confirmed.
    await (await button(page, 'Cancel')).click();
    await (await button(page, 'Discard changes')).click();
    await page.waitForFunction(`${CONTACTS}?.querySelector('nm-contact-editor') == null`);
    await viewShows(page, 'Ada Lovelace');
    expect(methods).not.toContain('PUT');
    expect((await onServer(ADA)).text).not.toContain('Not to be kept');
    await finish(started);
  });

  /** Chooses a contact in the list, without waiting for it to be shown. */
  async function choose(page: Page, name: string): Promise<void> {
    await page.evaluate(`[...(${CONTACTS}?.querySelector('nm-contact-list')?.shadowRoot?.querySelectorAll('[role="option"]') ?? [])].find((option) => option.textContent.includes('${name}'))?.click()`);
  }

  /** The contact that the list shows as chosen. */
  async function chosen(page: Page): Promise<string> {
    return clean(String(await page.evaluate(`${CONTACTS}?.querySelector('nm-contact-list')?.shadowRoot?.querySelector('[aria-selected="true"] .name')?.textContent`)));
  }

  const heading = async (page: Page): Promise<string> => clean(String(await page.evaluate(`${CONTACTS}?.querySelector('nm-contact-editor')?.shadowRoot?.querySelector('h2')?.textContent ?? ''`)));
  const inEditor = async (page: Page, selector: string): Promise<string> => clean(String(await page.evaluate(`${CONTACTS}?.querySelector('nm-contact-editor')?.shadowRoot?.querySelector('${selector}')?.textContent ?? ''`)));

  it('waits for a save under way, without a question, before another contact takes its place (5.4)', async () => {
    const save = hold('PUT');
    const started = await start({ dav: save.dav });
    const { page } = started;
    await edit(page, 'Ada Lovelace');
    await retype(page, 'Job title', 'Saved slowly');
    await (await button(page, 'Save')).click();
    await save.waiting;
    await choose(page, 'Henri');
    await expect.poll(async () => inEditor(page, '.actions')).toContain('Saving');
    expect(await inEditor(page, 'dialog')).toBe('');
    // What would be typed now could not be saved any more.
    expect(await (await field(page, 'Job title')).evaluate((input) => input.matches(':scope[inert], [inert] *'))).toBe(true);
    save.release();
    await viewShows(page, 'Henri Poincaré');
    await notice(page, 'Saved.');
    expect(await chosen(page)).toBe('Henri Poincaré');
    expect((await onServer(ADA)).text).toContain('TITLE:Saved slowly');
    await finish(started);
  });

  it('keeps the form whose save failed, with what was typed, whatever was asked for meanwhile (5.4)', async () => {
    const save = hold('PUT');
    const started = await start({ dav: save.dav });
    const { page, errors } = started;
    await edit(page, 'Ada Lovelace');
    await retype(page, 'Job title', 'Not to be lost');
    await page.keyboard.press('Enter');
    await save.waiting;
    await choose(page, 'Henri');
    save.release({ status: 503, contentType: 'text/plain' });
    await expect.poll(async () => inEditor(page, '.alert')).toContain('The contact was not saved.');
    expect(await heading(page)).toBe('Edit Ada Lovelace');
    expect(await (await field(page, 'Job title')).evaluate((input) => input.value)).toBe('Not to be lost');
    await expect.poll(async () => chosen(page)).toBe('Ada Lovelace');
    expect(errors.filter((error) => !error.includes('503'))).toEqual([]);
    await started.context.close();
  });

  it('tells what became of a save to no other contact, where the host has given it one meanwhile (5.4, R-EMB-1)', async () => {
    const save = hold('PUT');
    const started = await start({ dav: save.dav });
    const { page } = started;
    await edit(page, 'Ada Lovelace');
    await retype(page, 'Job title', 'Saved while another was open');
    await (await button(page, 'Save')).click();
    await save.waiting;
    await page.evaluate(`Object.assign(${CONTACTS}.host, { mode: { kind: 'edit', id: ${JSON.stringify(HENRI)} } })`);
    await expect.poll(async () => heading(page)).toBe('Edit Henri Poincaré');
    await retype(page, 'Job title', 'Typed meanwhile');
    save.release();
    await expect.poll(async () => (await onServer(ADA)).text).toContain('TITLE:Saved while another was open');
    // The focus goes nowhere else, and nothing of the first save keeps this one from being written.
    await refreshed(page);
    expect(await heading(page)).toBe('Edit Henri Poincaré');
    await page.keyboard.press('Enter');
    await notice(page, 'Saved.');
    expect((await onServer(HENRI)).text).toContain('TITLE:Typed meanwhile');
    await finish(started);
  });

  it('opens the form as soon as the host has given the session, whichever comes first (R-EMB-1)', async () => {
    const started = await start();
    const { page } = started;
    const alone = "document.querySelector('nm-contact-editor')";
    await page.evaluate(`(() => {
      const editor = document.createElement('nm-contact-editor');
      editor.contact = ${JSON.stringify(ADA)};
      document.body.append(editor);
    })()`);
    // It is there as soon as the contacts are edited once.
    await edit(page, 'Henri Poincaré');
    await page.evaluate(`${alone}.updateComplete`);
    expect(await page.evaluate(`${alone}.shadowRoot.textContent.trim()`)).toBe('');
    await page.evaluate(`${alone}.session = ${CONTACTS}.host.session`);
    await page.waitForFunction(`${alone}.shadowRoot.querySelector('h2')?.textContent.includes('Ada Lovelace')`);
    await page.evaluate(`${alone}.remove()`);
    await finish(started);
  });

  it('asks before the list of a narrow screen takes the place of unsaved changes, where the question is seen (5.4, R-UX-15, R-UX-30)', async () => {
    const started = await start();
    const { page, methods } = started;
    await page.setViewport({ width: 360, height: 740 });
    const back = async () => {
      await (await button(page, 'Back to the list', 'contacts')).click();
    };
    const onTheList = async () => {
      await page.waitForFunction(`${CONTACTS}?.querySelector('nm-contact-editor') == null && ${CONTACTS}?.querySelector('nm-contact-list')?.checkVisibility()`);
      await page.waitForFunction(`${CONTACTS}?.activeElement?.localName === 'nm-contact-list'`);
    };
    // Without changes, nothing to ask.
    await edit(page, 'Ada Lovelace');
    await back();
    await onTheList();

    await edit(page, 'Ada Lovelace');
    await retype(page, 'Job title', 'Not to be kept');
    await back();
    expect(await dialogText(page)).toContain('Discard your changes to this contact ?');
    await (await button(page, 'Keep editing')).click();
    expect(await (await field(page, 'Job title')).evaluate((input) => input.value)).toBe('Not to be kept');
    await back();
    await (await button(page, 'Discard changes')).click();
    await onTheList();

    // No question waits unseen, which would leave the page without an answer to anything.
    const henri = await page.waitForSelector('nm-shell >>> nm-contacts >>> nm-contact-list >>> [role="option"]:last-of-type', { visible: true });
    await henri?.click();
    await viewShows(page, 'Henri Poincaré');
    expect(methods).not.toContain('PUT');
    await finish(started);
  });

  it('gives the focus to the list, or to the way back to it, when the contact saved is not among those shown (R-UX-15)', async () => {
    const started = await start();
    const { page } = started;
    for (const [width, title, place] of [[1280, 'Mathematician', 'nm-contact-list'], [800, 'Countess', 'button']] as const) {
      await page.setViewport({ width, height: 800 });
      await edit(page, 'Ada Lovelace');
      await retype(page, 'Job title', title);
      // Its address book is hidden meanwhile.
      const box = await page.waitForSelector('nm-shell >>> nm-collection-list >>> section li input[type="checkbox"]');
      await box?.click();
      await (await button(page, 'Save')).click();
      await page.waitForFunction(`${CONTACTS}?.querySelector('nm-contact-editor') == null`);
      await page.waitForFunction(`${CONTACTS}?.activeElement?.localName === '${place}'`);
      if (place === 'button') expect(await page.evaluate(`${CONTACTS}.activeElement.className`)).toContain('back');
      await box?.click();
      await waitForCount(page, '2 contacts');
    }
    await finish(started);
  });
});
