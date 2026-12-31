// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M3 acceptance (specification 10): 10,000 contacts load within the budget
// of 9.4, the list usable while it fills; the Apple, Evolution and Android
// contacts of the corpus display every field they contain (R-DATA-15);
// hostile data renders inert (R-SEC-1, R-SEC-3, R-SEC-21); groups in all
// three models (R-DATA-12); and no write request is issued (R-PROTO-21).
//
// Each test signs in within its own browser context, so that its storage
// starts empty.

import { readFile } from 'node:fs/promises';
import type { Browser, Page } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseComponent, readContact, safeLinkUrl, type Contact, type ContactField } from '../../packages/core/src/index.js';
import {
  addressLines,
  addressQuery,
  formatPartialDate,
  labelText,
  languageName,
  mailLink,
  mapLink,
  OPENSTREETMAP,
  propertyCaption,
  telephoneLink,
  telephoneText,
} from '../../packages/elements/src/contact-format.js';
import { Messages } from '../../packages/elements/src/i18n/messages.js';
import { MANY_CONTACTS, provideManyContacts } from '../servers/many-contacts.js';
import { clean, open, refreshed, waitForCount } from './contact-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, prepare, submitForm, WRITE_METHODS } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const english = new Messages();
const CORPUS = new URL('../fixtures/corpus/', import.meta.url);
/** The budget of 9.4: 10,000 contacts listed within 10 s of signing in, with a fresh profile. */
const BUDGET_MS = 10_000;

function account(user: string) {
  const found = server.accounts.find((a) => a.user === user);
  if (found === undefined) throw new Error(`No account ${user}.`);
  return found;
}

interface ListState {
  readonly count: string;
  readonly names: string[];
  readonly options: number;
  readonly lastPosition: string | null;
  readonly setSize: string | null;
}

async function listState(page: Page): Promise<ListState> {
  return page.evaluate(() => {
    const tidy = (text: string | null | undefined) =>
      (text ?? '').replaceAll(String.fromCodePoint(0x2068), '').replaceAll(String.fromCodePoint(0x2069), '').replaceAll(/\s+/gu, ' ').trim();
    const list = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-list')?.shadowRoot;
    const options = [...(list?.querySelectorAll('[role="option"]') ?? [])];
    const last = options.at(-1);
    return {
      count: tidy(list?.querySelector('.count')?.textContent),
      names: options.map((option) => tidy(option.querySelector('.name')?.textContent)),
      options: options.length,
      lastPosition: last?.getAttribute('aria-posinset') ?? null,
      setSize: last?.getAttribute('aria-setsize') ?? null,
    };
  });
}

async function search(page: Page, query: string): Promise<void> {
  await page.evaluate((value) => {
    const input = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector<HTMLInputElement>('input[type="search"]');
    if (input == null) throw new Error('No search field.');
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  }, query);
}

async function chooseGroup(page: Page, label: string): Promise<void> {
  await page.evaluate((wanted) => {
    const select = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('select');
    const option = [...(select?.options ?? [])].find((candidate) => candidate.textContent.replaceAll(String.fromCodePoint(0x2068), '').replaceAll(String.fromCodePoint(0x2069), '').trim() === wanted);
    if (select == null || option === undefined) throw new Error(`No group ${wanted}.`);
    select.value = option.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, label);
}

async function groupLabels(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const select = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('select');
    return [...(select?.options ?? [])].map((option) =>
      option.textContent.replaceAll(String.fromCodePoint(0x2068), '').replaceAll(String.fromCodePoint(0x2069), '').replaceAll(/\s+/gu, ' ').trim(),
    );
  });
}

interface ViewState {
  readonly text: string;
  readonly links: { readonly href: string | null; readonly target: string | null; readonly rel: string | null }[];
  readonly images: { readonly src: string | null; readonly alt: string | null }[];
}

async function view(page: Page): Promise<ViewState> {
  return page.evaluate(() => {
    const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-view')?.shadowRoot;
    const article = root?.querySelector('article');
    return {
      text: (article?.textContent ?? '').replaceAll(String.fromCodePoint(0x2068), '').replaceAll(String.fromCodePoint(0x2069), '').replaceAll(/\s+/gu, ' ').trim(),
      links: [...(article?.querySelectorAll('a') ?? [])].map((a) => ({ href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.getAttribute('rel') })),
      images: [...(article?.querySelectorAll('img') ?? [])].map((img) => ({ src: img.getAttribute('src'), alt: img.getAttribute('alt') })),
    };
  });
}

/** Every element of the page, shadow roots included: what a script, a frame or an image could hide in. */
async function allElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const names: string[] = [];
    const visit = (root: Document | ShadowRoot) => {
      for (const element of root.querySelectorAll('*')) {
        names.push(element.localName);
        if (element.shadowRoot !== null) visit(element.shadowRoot);
      }
    };
    visit(document);
    return names;
  });
}

/** What the view must show of a field: its caption and its value as text. */
function fieldTexts(field: ContactField): string[] {
  const label = labelText(field.label, english);
  const texts = [label === '' ? propertyCaption(field.property, english) : label];
  switch (field.kind) {
    case 'phone':
      texts.push(telephoneText(field.text));
      break;
    case 'address':
      texts.push(...(field.address === undefined ? [field.text] : addressLines(field.address)));
      break;
    case 'date':
      texts.push(field.date === undefined ? field.text : formatPartialDate(field.date, english.locale));
      break;
    case 'geo':
      texts.push(field.coordinates === undefined ? field.text : `${String(field.coordinates.latitude)}, ${String(field.coordinates.longitude)}`);
      break;
    case 'binary':
      texts.push(english.format('contact-view.binary'));
      break;
    case 'text':
      texts.push(field.property === 'LANG' ? languageName(field.text, english.locale) : field.text);
      break;
    default:
      texts.push(field.text);
  }
  return texts.map(clean);
}

/** The links the view must offer for a field (R-SEC-3), with the default map links of config.json (7.6). */
function fieldLinks(field: ContactField): string[] {
  const links: (string | undefined)[] = [];
  if (field.kind === 'phone') links.push(telephoneLink(field.text));
  if (field.kind === 'email') links.push(mailLink(field.text));
  if (field.kind === 'url') links.push(safeLinkUrl(field.text));
  if (field.kind === 'address' && field.address !== undefined) links.push(mapLink(OPENSTREETMAP.address, { query: addressQuery(field.address) }));
  if (field.kind === 'geo' && field.coordinates !== undefined) {
    links.push(
      mapLink(OPENSTREETMAP.coordinates, { latitude: String(field.coordinates.latitude), longitude: String(field.coordinates.longitude) }),
    );
  }
  return links.filter((link) => link !== undefined);
}

/** Everything the view must show of a contact: its identity, every displayed field, its categories. */
function contactTexts(contact: Contact): string[] {
  const texts: string[] = [];
  if (contact.formattedName !== undefined) texts.push(contact.formattedName);
  if (contact.organization !== undefined) texts.push([contact.organization.name, ...contact.organization.units].filter((part) => part !== '').join(', '));
  texts.push(...contact.titles, ...contact.roles, ...contact.nicknames, ...contact.categories);
  if (contact.gender?.sex !== undefined) texts.push(english.format('contact-view.gender'));
  for (const field of contact.fields) texts.push(...fieldTexts(field));
  return texts.map(clean).filter((text) => text !== '');
}

describe.each(targets)('$label', (target) => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launch(target);
  });
  afterAll(async () => {
    await browser.close();
  });

  describe('the corpus contacts (R-DATA-15)', () => {
    const carol = account('carol');

    it.each([
      ['Apple Contacts', 'apple-contact.vcf'],
      ['Evolution', 'evolution-contact.vcf'],
      ['DAVx5 on Android', 'davx5-contact.vcf'],
      ['Google Contacts', 'google-contact.vcf'],
      ['RFC 6350', 'vcard4-contact.vcf'],
    ])('shows every field of the %s contact, and links within the allowlist (R-SEC-3)', async (_producer, file) => {
      const contact = readContact(parseComponent(await readFile(new URL(file, CORPUS), 'utf8')));
      const name = contact.formattedName ?? '';
      const context = await browser.createBrowserContext();
      const methods: string[] = [];
      const { page, errors } = await openApplication(context, applicationUrl, { prepare: prepare(methods) });
      await submitForm(page, { username: carol.user, password: carol.password });
      await waitForCount(page, '6 contacts');
      await refreshed(page);
      await open(page, name);
      const shown = await view(page);
      const images = shown.images.map((image) => ({ src: image.src, alt: clean(image.alt ?? '') }));

      for (const text of contactTexts(contact)) expect(shown.text, `${file}: ${text}`).toContain(text);
      const hrefs = shown.links.map((link) => link.href);
      for (const field of contact.fields) {
        for (const link of fieldLinks(field)) expect(hrefs, `${file}: ${field.property}`).toContain(link);
      }
      for (const link of shown.links) {
        expect(['https:', 'http:', 'mailto:', 'tel:']).toContain(new URL(link.href ?? '').protocol);
        if (link.target === '_blank') expect(link.rel).toBe('noopener noreferrer');
      }
      const photo = contact.photos[0];
      if (photo?.kind === 'inline') {
        expect(images).toEqual([{ src: expect.stringMatching(/^data:image\/(?:jpeg|png|gif|webp);base64,/u) as unknown, alt: `Photo of ${name}` }]);
      } else {
        expect(images).toEqual([]);
      }

      expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
      expect(await violations(page)).toEqual([]);
      expect(errors).toEqual([]);
      await context.close();
    });

    it('writes dates as the region of the site does, in the language of the interface (R-UX-21, 7.6)', async () => {
      const context = await browser.createBrowserContext();
      const config = { dav: { mode: 'pinned', base: '/dav/' }, sourceUrl: 'https://example.org/source', defaults: { locale: 'en-FR', timeZone: null } };
      const { page } = await openApplication(context, applicationUrl, { prepare: prepare([], { config }) });
      await submitForm(page, { username: carol.user, password: carol.password });
      await waitForCount(page, '6 contacts');
      await refreshed(page);
      const contact = readContact(parseComponent(await readFile(new URL('apple-contact.vcf', CORPUS), 'utf8')));
      await open(page, contact.formattedName ?? '');
      expect((await view(page)).text).toContain('7 November 1867');
      await context.close();
    });

    it('lists the groups of the three models with their sizes, and filters by group (R-DATA-12)', async () => {
      const context = await browser.createBrowserContext();
      const methods: string[] = [];
      const { page, errors } = await openApplication(context, applicationUrl, { prepare: prepare(methods) });
      await submitForm(page, { username: carol.user, password: carol.password });
      await waitForCount(page, '6 contacts');
      await refreshed(page);

      // An Apple group card, a vCard 4.0 group card whose members are not in the address book, and categories.
      expect(await groupLabels(page)).toEqual([
        'All contacts',
        'Amis (1)',
        'Comité de rédaction (0)',
        'Famille (1)',
        'Laboratoire (1)',
        'Mathématiques (1)',
        'myContacts (1)',
      ]);
      await chooseGroup(page, 'Laboratoire (1)');
      await waitForCount(page, '1 of 6 contacts');
      expect((await listState(page)).names).toEqual(['Marie Curie']);
      await chooseGroup(page, 'All contacts');
      await waitForCount(page, '6 contacts');

      await search(page, 'chatelet');
      await waitForCount(page, '1 of 6 contacts');
      expect((await listState(page)).names).toEqual(['Émilie du Châtelet']);
      // A national number finds the number written with its country code (5.2).
      await search(page, '01 00 00 00 06');
      await waitForCount(page, '1 of 6 contacts');
      expect((await listState(page)).names).toEqual(['Émilie du Châtelet']);

      expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
      expect(errors).toEqual([]);
      await context.close();
    });

    it('keeps what concerns the list in the column of the list, and says what each button does (5.2, R-UX-43)', async () => {
      const context = await browser.createBrowserContext();
      const { page } = await openApplication(context, applicationUrl);
      await page.setViewport({ width: 1280, height: 800 });
      await submitForm(page, { username: carol.user, password: carol.password });
      await waitForCount(page, '6 contacts');
      await open(page, 'Marie Curie');
      const controls = await page.evaluate(() => {
        const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot;
        const list = root?.querySelector('nm-contact-list')?.getBoundingClientRect();
        const outside = [...(root?.querySelectorAll<HTMLElement>('input[type="search"], .new, .toolbar select, .export-list, .duplicates, .show-options') ?? [])].filter((control) => {
          const { left, right, width } = control.getBoundingClientRect();
          return list === undefined || width === 0 || left < list.left || right > list.right;
        });
        const hints = [...(root?.querySelectorAll<HTMLElement>('.list-actions > button, .contact-actions > button:not(.edit, .delete)') ?? [])].map(({ title }) => title);
        return { outside: outside.map(({ className }) => className), top: root?.querySelector('.contact')?.getBoundingClientRect().top === root?.querySelector('.search')?.getBoundingClientRect().top, hints };
      });
      expect(controls).toMatchObject({ outside: [], top: true });
      expect(controls.hints).toEqual(expect.arrayContaining(['Groups this contact belongs to', 'Save this contact to a file', 'Save the contacts of this list to a file', 'Look for the contacts that are there twice, to merge them']));
      expect(controls.hints).not.toContain('');
      await context.close();
    });

    it('renders a hostile contact inert: no script, no dangerous link, no remote image (R-SEC-1, R-SEC-3, R-SEC-21)', async () => {
      const context = await browser.createBrowserContext();
      const methods: string[] = [];
      const origins = new Set<string>();
      const dialogs: string[] = [];
      const { page, errors } = await openApplication(context, applicationUrl, {
        prepare: async (p) => {
          await prepare(methods)(p);
          // Network requests only: Firefox also reports data: URLs, whose origin is opaque.
          p.on('request', (request) => {
            const url = new URL(request.url());
            if (url.protocol === 'https:' || url.protocol === 'http:') origins.add(url.origin);
          });
          p.on('dialog', (dialog) => {
            dialogs.push(dialog.message());
            void dialog.dismiss();
          });
        },
      });
      await submitForm(page, { username: carol.user, password: carol.password });
      await waitForCount(page, '6 contacts');
      await refreshed(page);
      const before = (await allElements(page)).filter((name) => name === 'script').length;
      await open(page, '<script>alert(1)</script>');
      const shown = await view(page);

      // The markup is text.
      expect(shown.text).toContain('<script>alert(1)</script>');
      expect(shown.text).toContain('"><img src=x onerror=alert(1)>@example.org');
      expect(shown.text).toContain('vbscript:msgbox(1)');
      expect(shown.images).toEqual([]);
      expect((await allElements(page)).filter((name) => name === 'script').length).toBe(before);
      // The only link is to the photo stored elsewhere, which is not loaded.
      expect(shown.text).toContain('Photo stored elsewhere, not loaded: https://tracker.example/pixel.gif');
      expect(shown.links).toEqual([{ href: 'https://tracker.example/pixel.gif', target: '_blank', rel: 'noopener noreferrer' }]);
      expect([...origins]).toEqual([new URL(applicationUrl).origin]);

      expect(dialogs).toEqual([]);
      expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
      expect(await violations(page)).toEqual([]);
      expect(errors).toEqual([]);
      await context.close();
    });
  });

  describe('10,000 contacts (9.4)', () => {
    const many = account('many');

    beforeAll(async () => {
      await provideManyContacts(server);
    }, 240_000);

    it('lists them within the budget, the first ones early, and again from the cache after a reload', async () => {
      const context = await browser.createBrowserContext();
      const methods: string[] = [];
      const { page, errors } = await openApplication(context, applicationUrl, { prepare: prepare(methods) });
      const started = performance.now();
      await submitForm(page, { username: many.user, password: many.password });
      await page.waitForFunction(
        () =>
          (document
            .querySelector('nm-shell')
            ?.shadowRoot?.querySelector('nm-contacts')
            ?.shadowRoot?.querySelector('nm-contact-list')
            ?.shadowRoot?.querySelectorAll('[role="option"]').length ?? 0) > 0,
        { timeout: 30_000 },
      );
      const first = performance.now() - started;
      const total = `${new Intl.NumberFormat('en').format(MANY_CONTACTS)} contacts`;
      await waitForCount(page, total, 60_000);
      const complete = performance.now() - started;
      await refreshed(page);

      const reloadStarted = performance.now();
      await page.reload({ waitUntil: 'load' });
      await waitForCount(page, total, 60_000);
      const reloaded = performance.now() - reloadStarted;
      console.info(
        `${target.label}: first contacts after ${first.toFixed(0)} ms, 10,000 after ${complete.toFixed(0)} ms; after a reload, 10,000 after ${reloaded.toFixed(0)} ms.`,
      );
      expect(first).toBeLessThan(complete);
      expect(complete).toBeLessThan(BUDGET_MS);
      await refreshed(page);

      // Virtualised: a screenful of rows in the document, each knowing its place among 10,000.
      const top = await listState(page);
      expect(top.options).toBeLessThan(100);
      expect(top.setSize).toBe(String(MANY_CONTACTS));
      await page.evaluate(() => {
        const list = document
          .querySelector('nm-shell')
          ?.shadowRoot?.querySelector('nm-contacts')
          ?.shadowRoot?.querySelector('nm-contact-list')
          ?.shadowRoot?.querySelector<HTMLElement>('.list');
        if (list == null) throw new Error('No list.');
        list.scrollTop = list.scrollHeight;
      });
      await page.waitForFunction(
        (size) =>
          [
            ...(document
              .querySelector('nm-shell')
              ?.shadowRoot?.querySelector('nm-contacts')
              ?.shadowRoot?.querySelector('nm-contact-list')
              ?.shadowRoot?.querySelectorAll('[role="option"]') ?? []),
          ].some((option) => option.getAttribute('aria-posinset') === size),
        {},
        String(MANY_CONTACTS),
      );
      expect((await listState(page)).options).toBeLessThan(100);

      await search(page, 'Ødegård');
      await page.waitForFunction(
        () =>
          /^\d[\d,]* of 10,000 contacts$/u.test(
            (
              document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-list')?.shadowRoot?.querySelector('.count')
                ?.textContent ?? ''
            )
              .replaceAll(String.fromCodePoint(0x2068), '')
              .replaceAll(String.fromCodePoint(0x2069), '')
              .trim(),
          ),
      );
      const found = await listState(page);
      expect(found.names.length).toBeGreaterThan(0);
      for (const name of found.names) expect(name).toContain('Ødegård');

      expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual([]);
      expect(await violations(page)).toEqual([]);
      expect(errors).toEqual([]);
      await context.close();
    }, 180_000);
  });
});
