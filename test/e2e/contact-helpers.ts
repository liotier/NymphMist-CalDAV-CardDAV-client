// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Helpers of the end-to-end tests of contacts: the list, its count, the
// refresh, and the contact shown.

import type { Page } from 'puppeteer-core';

/** Without the invisible bidi isolates of formatted messages, and with spaces collapsed. */
export function clean(text: string): string {
  return text.replaceAll(String.fromCodePoint(0x2068), '').replaceAll(String.fromCodePoint(0x2069), '').replaceAll(/\s+/gu, ' ').trim();
}

export async function waitForCount(page: Page, count: string, timeout = 30_000): Promise<void> {
  await page.waitForFunction(
    (expected) => {
      const list = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-list')?.shadowRoot;
      const text = (list?.querySelector('.count')?.textContent ?? '').replaceAll(String.fromCodePoint(0x2068), '').replaceAll(String.fromCodePoint(0x2069), '');
      return text.replaceAll(/\s+/gu, ' ').trim() === expected;
    },
    { timeout },
    count,
  );
}

/** Waits until no refresh runs: the refresh button can be used again. */
export async function refreshed(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const button = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sync-status')?.shadowRoot?.querySelector('button');
    return button != null && button.ariaDisabled !== 'true';
  });
}

/** Clicks the contact of that name in the list, and waits for the view to show it. */
export async function open(page: Page, name: string): Promise<void> {
  await page.evaluate((wanted) => {
    const list = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-list')?.shadowRoot;
    const option = [...(list?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])].find(
      (candidate) => (candidate.querySelector('.name')?.textContent ?? '').trim() === wanted,
    );
    if (option === undefined) throw new Error(`No contact ${wanted} in the list.`);
    option.click();
  }, name);
  await page.waitForFunction(
    (wanted) => {
      const view = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector('nm-contact-view')?.shadowRoot;
      return (view?.querySelector('h2')?.textContent ?? '').trim() === wanted;
    },
    {},
    name,
  );
}
