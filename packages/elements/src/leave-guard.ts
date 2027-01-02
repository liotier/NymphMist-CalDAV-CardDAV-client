// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { html, nothing, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from 'lit';
import type { MessageKey } from './i18n/en.js';
import type { Messages } from './i18n/messages.js';

/**
 * Keeps the unsaved changes of an editor from being lost unasked (5.4):
 * when a host is about to remove it, when its user cancels, and when the
 * page is closed, where the browser asks in its own words.
 */
export class LeaveGuard implements ReactiveController {
  readonly #host: ReactiveControllerHost;
  readonly #dirty: () => boolean;
  #asking = false;
  #answer: ((leave: boolean) => void) | undefined;
  readonly #beforeUnload = (event: BeforeUnloadEvent): void => {
    if (this.#dirty()) event.preventDefault();
  };

  constructor(host: ReactiveControllerHost, dirty: () => boolean) {
    this.#host = host;
    this.#dirty = dirty;
    host.addController(this);
  }

  hostConnected(): void {
    window.addEventListener('beforeunload', this.#beforeUnload);
  }

  hostDisconnected(): void {
    window.removeEventListener('beforeunload', this.#beforeUnload);
  }

  /**
   * Resolves true at once without unsaved changes, else when the user
   * confirms that the changes are discarded, and false when the user keeps
   * editing.
   */
  request(): Promise<boolean> {
    if (!this.#dirty()) return Promise.resolve(true);
    this.#answer?.(false);
    this.#ask(true);
    return new Promise((resolve) => {
      this.#answer = resolve;
    });
  }

  /** The user cancels: true when the editor may close at once, else the question is asked. */
  cancel(): boolean {
    if (!this.#dirty()) return true;
    this.#ask(true);
    return false;
  }

  /** The editor closes: whoever waits for it may go on. */
  closed(): void {
    this.#settle(true);
  }

  /** The question, when it is asked; `discard` closes the editor. */
  dialog(t: Messages, question: MessageKey, discard: () => void): TemplateResult | typeof nothing {
    if (!this.#asking) return nothing;
    return html`<dialog aria-labelledby="discard-question" @cancel=${this.#keep}>
      <p id="discard-question">${t.format(question)}</p>
      <div class="actions">
        <button type="button" class="primary danger" @click=${discard}>${t.format('editor.discard.confirm')}</button>
        <button type="button" autofocus @click=${this.#keep}>${t.format('editor.discard.keep')}</button>
      </div>
    </dialog>`;
  }

  readonly #keep = (event: Event): void => {
    event.preventDefault();
    // Closed first, it gives the focus back to the form; removed, it would not.
    (event.currentTarget as Element).closest('dialog')?.close();
    this.#settle(false);
  };

  #settle(leave: boolean): void {
    this.#answer?.(leave);
    this.#answer = undefined;
    this.#ask(false);
  }

  #ask(asking: boolean): void {
    this.#asking = asking;
    this.#host.requestUpdate();
  }
}
