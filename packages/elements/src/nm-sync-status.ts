// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Session } from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { diagnose, technicalDetail } from './diagnosis.js';
import { Messages } from './i18n/messages.js';
import { PROGRESS_DELAY_MS } from './nm-sign-in.js';
import { SessionController } from './session-controller.js';

/**
 * The refresh of a signed-in session (R-PROTO-20, 5.4): a button that
 * refreshes now, progress when a refresh lasts more than 300 ms, whatever
 * started it, and the diagnosis of a failed refresh, which leaves what is
 * on screen in place. A refused password is not shown here: the
 * re-authentication form handles it (R-SIGN-10).
 *
 * Messages use `role="status"`: a refresh that fails every two minutes
 * must not interrupt a screen reader each time.
 */
export class NmSyncStatus extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    slow: { state: true },
  };

  static override styles = css`
    :host {
      display: block;
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 1rem;
    }
    p {
      margin: 0;
    }
    .failure p:first-child {
      font-weight: bold;
    }
  `;

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  declare slow: boolean;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  #slowTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.slow = false;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.#slowTimer);
    this.#slowTimer = undefined;
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    const state = this.#state.state;
    const running = state?.status === 'signed-in' && state.sync.running;
    if (running && this.#slowTimer === undefined && !this.slow) {
      this.#slowTimer = setTimeout(() => {
        this.#slowTimer = undefined;
        this.slow = true;
      }, PROGRESS_DELAY_MS);
    } else if (!running) {
      clearTimeout(this.#slowTimer);
      this.#slowTimer = undefined;
      this.slow = false;
    }
  }

  override render() {
    const t = this.messages ?? (this.#english ??= new Messages());
    const state = this.#state.state;
    if (state?.status !== 'signed-in') {
      return nothing;
    }
    const { running, error } = state.sync;
    return html`
      <div class="bar">
        <button type="button" part="refresh" ?disabled=${running} @click=${this.#refresh}>${t.format('sync.refresh')}</button>
        <span role="status">${running && this.slow ? t.format('sync.progress') : nothing}</span>
      </div>
      ${error === undefined || error.kind === 'unauthorized' || running
        ? nothing
        : html`
            <div class="failure" role="status">
              <p>${t.format('sync.failed')}</p>
              <p>${t.format(diagnose(error).message)}</p>
              <p>${t.format(diagnose(error).advice)}</p>
            </div>
            <details>
              <summary>${t.format('common.details')}</summary>
              <p>${t.format(diagnose(error).explanation)}</p>
              <ul>
                ${technicalDetail(error, t).map((line) => html`<li>${line}</li>`)}
              </ul>
            </details>
          `}
    `;
  }

  #refresh(): void {
    void this.session?.refresh();
  }
}
