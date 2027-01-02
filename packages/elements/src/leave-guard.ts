// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { html, nothing, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from 'lit';
import type { MessageKey } from './i18n/en.js';
import type { Messages } from './i18n/messages.js';

/**
 * Keeps the unsaved changes of an editor from being lost unasked (5.4):
 * when a host is about to remove it, when its user cancels, and when the
 * page is closed, where the browser asks in its own words. Changes that are
 * on their way to the server are not asked about: whoever wants the editor
 * gone waits until it is known what became of them.
 */
export class LeaveGuard implements ReactiveController {
  readonly #host: ReactiveControllerHost;
  readonly #dirty: () => boolean;
  readonly #saving: () => boolean;
  #asking = false;
  #answer: ((leave: boolean) => void) | undefined;
  readonly #beforeUnload = (event: BeforeUnloadEvent): void => {
    if (this.#dirty() || this.#saving()) event.preventDefault();
  };

  /**
   * @param dirty whether the form holds changes not saved
   * @param saving whether a save is under way; the host renders again when it ends
   */
  constructor(host: ReactiveControllerHost, dirty: () => boolean, saving: () => boolean) {
    this.#host = host;
    this.#dirty = dirty;
    this.#saving = saving;
    host.addController(this);
  }

  hostConnected(): void {
    window.addEventListener('beforeunload', this.#beforeUnload);
  }

  hostDisconnected(): void {
    window.removeEventListener('beforeunload', this.#beforeUnload);
    // The editor is gone: nobody can answer any more, and nothing is left to leave.
    this.#settle(true);
  }

  hostUpdated(): void {
    // The save did not close the editor: it says why, which the user is to read first.
    if (!this.#asking && !this.#saving()) this.#settle(false);
  }

  /**
   * Resolves true at once without unsaved changes, else when the user
   * confirms that the changes are discarded, and false when the user keeps
   * editing. While a save is under way nothing is asked: true once it is
   * done, false when it failed or has a question of its own. Of two
   * requests, the later one is granted.
   */
  request(): Promise<boolean> {
    const saving = this.#saving();
    if (!saving && !this.#dirty()) return Promise.resolve(true);
    this.#answer?.(false);
    if (!saving) this.#ask(true);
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

  /** The form is gone, saved or not: whoever waits for that may go on. */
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
    if (this.#asking) this.#ask(false);
  }

  #ask(asking: boolean): void {
    this.#asking = asking;
    this.#host.requestUpdate();
  }
}
