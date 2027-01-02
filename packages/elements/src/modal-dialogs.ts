// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { ReactiveController, ReactiveControllerHost } from 'lit';

/** An element whose dialogs are modal. */
export type DialogHost = ReactiveControllerHost & { readonly renderRoot: ParentNode };

/** The element that has the focus, inside the shadow roots of those that contain it; null when nothing has it. */
export function focusedElement(): HTMLElement | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement != null) active = active.shadowRoot.activeElement;
  return active instanceof HTMLElement && active !== document.body ? active : null;
}

/**
 * Takes the focus from what the next rendering removes, before it goes to the
 * first thing that comes instead (R-UX-15). Orca 46 adopts that one as soon as
 * it learns of the removal, without a word, and then has nothing to say when
 * the focus arrives there.
 */
export async function letGo(): Promise<void> {
  focusedElement()?.blur();
  await described();
}

/** The dialogs and the menus that are open over the page, also within elements: the user is there, and not in what is behind. */
export function openOver(root: ParentNode): HTMLElement[] {
  return [
    ...root.querySelectorAll<HTMLElement>('dialog[open], :is([popover=""], [popover="auto"]):popover-open'),
    ...[...root.querySelectorAll('*')].flatMap(({ shadowRoot }) => (shadowRoot === null ? [] : openOver(shadowRoot))),
  ];
}

/**
 * Opens the dialogs of its host, which are modal (5.4), as soon as they are
 * rendered, and gives the focus back once they are gone (R-UX-10): a browser
 * does so for a dialog that is closed, not for one that is removed. When
 * what had the focus is gone too, the first match of `otherwise` takes it.
 */
export class ModalDialogs implements ReactiveController {
  readonly #host: DialogHost;
  readonly #otherwise: string | undefined;
  #opener: HTMLElement | undefined;
  #open = false;

  constructor(host: DialogHost, otherwise?: string) {
    this.#host = host;
    this.#otherwise = otherwise;
    host.addController(this);
  }

  hostUpdated(): void {
    const dialogs = this.#host.renderRoot.querySelectorAll('dialog');
    for (const dialog of dialogs) {
      if (dialog.open) continue;
      if (!this.#open) this.#opener = focusedElement() ?? undefined;
      this.#open = true;
      dialog.showModal();
    }
    if (!this.#open || dialogs.length > 0) return;
    const opener = this.#opener;
    this.#open = false;
    this.#opener = undefined;
    // The host may have given the focus to something else already.
    if (focusedElement() !== null) return;
    if (opener?.isConnected === true) opener.focus();
    else if (this.#otherwise !== undefined) this.#host.renderRoot.querySelector<HTMLElement>(this.#otherwise)?.focus();
  }
}

/** Longer than a browser takes to describe the page anew to assistive technologies. */
const DESCRIBED_MS = 100;

/** Waits until assistive technologies know of the page as it is now. */
export const described = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, DESCRIBED_MS);
  });

/**
 * Waits until the page is back after a dialog that the host has just decided
 * to render no more; at once when it had none. The page is inert behind a modal dialog, hence absent for
 * assistive technologies: words put in a live region before it is back come
 * with it, as if they had always been there, and are not read out (R-UX-14).
 */
export async function pageBack(host: DialogHost): Promise<void> {
  if (host.renderRoot.querySelector('dialog') === null) return;
  await host.updateComplete;
  await described();
}
