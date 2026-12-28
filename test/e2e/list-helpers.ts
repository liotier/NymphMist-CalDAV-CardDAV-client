// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The list of calendars and address books, and its dialogs, as the end-to-end tests see them.

import type { ElementHandle, Page } from 'puppeteer-core';
import { clean } from './contact-helpers.js';

/** A button of the list of collections, found by its text or its accessible name. */
export async function listButton(page: Page, text: string): Promise<ElementHandle<HTMLButtonElement>> {
  const handle = await page.waitForFunction((wanted) => {
    const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
    const tidy = (value: string | null) =>
      (value ?? '').replaceAll(String.fromCodePoint(0x2068), '').replaceAll(String.fromCodePoint(0x2069), '').replaceAll(/\s+/gu, ' ').trim();
    return (
      [...(root?.querySelectorAll('button') ?? [])].find(
        (b) => (tidy(b.textContent) === wanted || tidy(b.getAttribute('aria-label')) === wanted) && b.checkVisibility() && !b.disabled && b.ariaDisabled !== 'true',
      ) ?? false
    );
  }, {}, text);
  return handle as ElementHandle<HTMLButtonElement>;
}

/** The open dialog of the list of collections, as text. */
export async function listDialog(page: Page, containing: string): Promise<string> {
  const text = await page.waitForFunction((wanted) => {
    const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
    const shown = (root?.querySelector('dialog[open]')?.textContent ?? '')
      .replaceAll(String.fromCodePoint(0x2068), '')
      .replaceAll(String.fromCodePoint(0x2069), '')
      .replaceAll(/\s+/gu, ' ');
    return shown.includes(wanted) ? shown : false;
  }, {}, containing);
  return clean(String(await text.jsonValue()));
}

/** Waits for the notice of the list of collections to read `text`, its dialog closed. */
export async function listNotice(page: Page, text: string): Promise<void> {
  await page.waitForFunction((wanted) => {
    const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
    const shown = (root?.querySelector('.notice')?.textContent ?? '')
      .replaceAll(String.fromCodePoint(0x2068), '')
      .replaceAll(String.fromCodePoint(0x2069), '')
      .replaceAll(/\s+/gu, ' ')
      .trim();
    return shown === wanted && root?.querySelector('dialog') == null;
  }, {}, text);
}

/** The name field of the open dialog of the list of collections. */
export async function listName(page: Page): Promise<ElementHandle<HTMLInputElement>> {
  const handle = await page.waitForFunction(() => {
    const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
    return root?.querySelector<HTMLInputElement>('dialog[open] .name') ?? false;
  });
  return handle as ElementHandle<HTMLInputElement>;
}

/** The names in one section of the list, by its heading. */
export async function listed(page: Page, section: string): Promise<string[]> {
  return page.evaluate((wanted) => {
    const root = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
    const found = [...(root?.querySelectorAll('section') ?? [])].find((element) => element.querySelector('h3')?.textContent === wanted);
    return [...(found?.querySelectorAll('li label:not(.birthdays)') ?? [])].map((label) => label.textContent.replaceAll(/\s+/gu, ' ').trim());
  }, section);
}
