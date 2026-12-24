// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Session, SignedIn } from '@nymphmist/core';
import { css, html, LitElement, nothing } from 'lit';
import { formStyles } from './form-styles.js';
import { Messages } from './i18n/messages.js';
import { SessionController } from './session-controller.js';

/** Minutes between two refreshes that are offered (R-PROTO-20); 0 for none but those asked for. */
const REFRESH_CHOICES: readonly number[] = [1, 2, 5, 10, 15, 30, 60, 0];

/**
 * The preferences of the application as a whole, in a dialog that `show()`
 * opens; those of the calendar and of the contacts are beside them. It says
 * where all of them are kept: on the server, or on this browser when the
 * server does not take them (R-PROTO-50). A choice holds at once, without a
 * button to confirm it.
 */
export class NmPreferences extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
  };

  static override styles = [
    formStyles,
    css`
      dialog {
        inline-size: min(32rem, calc(100vw - 2rem));
      }
      .kept {
        margin-block: 1rem;
      }
    `,
  ];

  declare session: Session | undefined;
  declare messages: Messages | undefined;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;

  /** Opens the dialog; nothing happens unless the session is signed in. */
  show(): void {
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog !== null && !dialog.open) dialog.showModal();
  }

  override render() {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const t = this.messages ?? (this.#english ??= new Messages());
    return html`<dialog aria-labelledby="heading">
      <h2 id="heading">${t.format('preferences.heading')}</h2>
      ${this.#renderRefresh(t, state)}
      <p class="kept" role="status">${t.format(`preferences.kept.${state.preferencesKept}`)}</p>
      <form method="dialog"><button>${t.format('preferences.close')}</button></form>
    </dialog>`;
  }

  #renderRefresh(t: Messages, state: SignedIn) {
    const { refreshMinutes } = state.applicationPreferences;
    const choices = REFRESH_CHOICES.includes(refreshMinutes) ? REFRESH_CHOICES : [refreshMinutes, ...REFRESH_CHOICES];
    return html`<label
      >${t.format('preferences.refresh')}
      <select class="refresh" @change=${this.#refreshChosen}>
        ${choices.map(
          (minutes) =>
            html`<option value=${minutes} .selected=${minutes === refreshMinutes}>
              ${minutes === 0 ? t.format('preferences.refresh.never') : t.format('preferences.refresh.every', { minutes })}
            </option>`,
        )}
      </select></label
    >`;
  }

  #refreshChosen(event: Event): void {
    void this.session?.setApplicationPreferences({ refreshMinutes: Number((event.target as HTMLSelectElement).value) });
  }
}
