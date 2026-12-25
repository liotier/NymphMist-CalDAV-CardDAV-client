// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The import dialog as the end-to-end tests see it: what it says, its
// buttons and choices, and the files given to it.

import type { ElementHandle, Page } from 'puppeteer-core';
import { clean } from './contact-helpers.js';
import { listButton } from './list-helpers.js';

const DIALOG = 'nm-shell >>> nm-import-dialog >>> dialog[open]';

/** Counts the workers that the page starts, from its first script on. */
export async function watchWorkers(page: Page): Promise<void> {
  await page.evaluateOnNewDocument(() => {
    const Native = window.Worker;
    const seen: string[] = [];
    Object.assign(window, { nmWorkers: seen });
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        seen.push(options?.name ?? '');
      }
    };
  });
}

export const workers = (page: Page): Promise<string[]> => page.evaluate(() => (window as unknown as { nmWorkers: string[] }).nmWorkers);

/** The dialog as text, once it holds `containing`. */
export async function importText(page: Page, containing: string): Promise<string> {
  const read = (wanted?: string) => {
    const dialog = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-import-dialog')?.shadowRoot?.querySelector('dialog[open]');
    const shown = (dialog?.textContent ?? '')
      .replaceAll(String.fromCodePoint(0x2068), '')
      .replaceAll(String.fromCodePoint(0x2069), '')
      .replaceAll(/\s+/gu, ' ');
    return wanted === undefined || shown.includes(wanted) ? shown : false;
  };
  try {
    return clean(String(await (await page.waitForFunction(read, { timeout: 20_000 }, containing)).jsonValue()));
  } catch (cause) {
    throw new Error(`The import dialog does not say "${containing}", but ${JSON.stringify(await page.evaluate(read))}`, { cause });
  }
}

/** Waits until the dialog is closed. */
export async function importClosed(page: Page): Promise<void> {
  await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-import-dialog')?.shadowRoot?.querySelector('dialog') == null);
}

/** Presses a button of the dialog, by its class. */
export async function pressImport(page: Page, name: string): Promise<void> {
  const button = await page.waitForSelector(`${DIALOG} button.${name}:not(:disabled, [aria-disabled="true"])`);
  await button?.click();
}

export interface GivenFile {
  /** Its path on this computer; its name is what the browser tells. */
  readonly path: string;
}

/** Opens the dialog from the list of collections, and gives it a file. */
export async function giveFile(page: Page, { path }: GivenFile): Promise<void> {
  await (await listButton(page, 'Import…')).click();
  await giveAnother(page, { path });
}

/** Gives a file to the dialog, which is open. */
export async function giveAnother(page: Page, { path }: GivenFile): Promise<void> {
  const input = await page.waitForSelector(`${DIALOG} input[type="file"]`);
  await (await input?.toElement('input'))?.uploadFile(path);
}

/** The rows of a table of the dialog, each as its cells. */
export async function rows(page: Page, table = '.list table'): Promise<string[][]> {
  return page.evaluate((selector) => {
    const tidy = (text: string | null) =>
      (text ?? '').replaceAll(String.fromCodePoint(0x2068), '').replaceAll(String.fromCodePoint(0x2069), '').replaceAll(/\s+/gu, ' ').trim();
    const found = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-import-dialog')?.shadowRoot?.querySelector(`dialog[open] ${selector}`);
    return [...(found?.querySelectorAll('tbody tr') ?? [])].map((row) => [...row.querySelectorAll('td')].map((cell) => tidy(cell.textContent)));
  }, table);
}

async function targetField(page: Page): Promise<ElementHandle<HTMLSelectElement> | undefined> {
  const field = await page.waitForSelector(`${DIALOG} select.target`);
  return field?.toElement('select');
}

/** Chooses the collection to import into, by its name. */
export async function chooseTarget(page: Page, name: string): Promise<void> {
  await (await targetField(page))?.evaluate((element, wanted) => {
    const option = [...element.options].find((candidate) => candidate.textContent.trim() === wanted);
    if (option === undefined) throw new Error(`No "${wanted}" to import into.`);
    element.value = option.value;
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }, name);
}

/** The names of the collections offered, that chosen first. */
export async function targets(page: Page): Promise<string[]> {
  return (await (await targetField(page))?.evaluate((element) => [element.selectedOptions[0], ...element.options].map((option) => option?.textContent.trim() ?? ''))) ?? [];
}

/** Ticks a box or a choice of the dialog, by a selector. */
export async function tick(page: Page, selector: string): Promise<void> {
  const input = await page.waitForSelector(`${DIALOG} ${selector}`);
  await input?.click();
}
