// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Session, SignedIn } from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { displayFormats, displayZone } from './calendar-format.js';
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
 * While the browser is offline, or the server does not answer, what was
 * read before stays readable (5.3): it says so, and from when that dates.
 *
 * Messages use `role="status"`: a refresh that fails every two minutes
 * must not interrupt a screen reader each time.
 */
export class NmSyncStatus extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    locale: {},
    timeZone: { attribute: 'time-zone' },
    slow: { state: true },
    offlineSince: { state: true },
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
    .failure p:first-child,
    .offline p:first-child {
      font-weight: bold;
    }
  `;

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The region whose habits dates and times follow; the browser's by default. */
  declare locale: string | undefined;
  /** The zone of the display when the user chose none; the browser's by default. */
  declare timeZone: string | undefined;
  declare slow: boolean;
  /** When the browser said that it is offline; undefined while it is not. */
  declare offlineSince: number | undefined;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  #slowTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.slow = false;
    this.offlineSince = undefined;
  }

  readonly #connectionChanged = (): void => {
    this.offlineSince = navigator.onLine ? undefined : (this.offlineSince ?? Date.now());
  };

  override connectedCallback(): void {
    super.connectedCallback();
    this.#connectionChanged();
    window.addEventListener('online', this.#connectionChanged);
    window.addEventListener('offline', this.#connectionChanged);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('online', this.#connectionChanged);
    window.removeEventListener('offline', this.#connectionChanged);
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
    const { running, error, lastSuccess } = state.sync;
    // Some systems say "offline" of a computer that is not: a refresh that works is worth more.
    const offline = this.offlineSince !== undefined && !(lastSuccess !== undefined && lastSuccess.getTime() > this.offlineSince);
    const asOf = lastSuccess === undefined ? nothing : html`<p class="as-of">${t.format('sync.as-of', { time: this.#timeText(lastSuccess, state, t) })}</p>`;
    return html`
      <div class="bar">
        <button type="button" part="refresh" ?disabled=${running} @click=${this.#refresh}>${t.format('sync.refresh')}</button>
        <span role="status">${running && this.slow ? t.format('sync.progress') : nothing}</span>
      </div>
      ${offline
        ? html`<div class="offline" role="status">
            <p>${t.format('sync.offline')}</p>
            <p>${t.format('sync.offline.advice')}</p>
            ${asOf}
          </div>`
        : nothing}
      ${error === undefined || error.kind === 'unauthorized' || running || offline
        ? nothing
        : html`
            <div class="failure" role="status">
              <p>${t.format('sync.failed')}</p>
              <p>${t.format(diagnose(error).message)}</p>
              <p>${t.format(diagnose(error).advice)}</p>
              ${asOf}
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

  /** The time of today, or the day too. */
  #timeText(at: Date, { calendarPreferences }: SignedIn, t: Messages): string {
    const zone = displayZone(calendarPreferences, this.timeZone);
    const formats = displayFormats(calendarPreferences, t, this.locale);
    const time = Temporal.Instant.fromEpochMilliseconds(at.getTime()).toZonedDateTimeISO(zone).toPlainDateTime();
    const day = time.toPlainDate();
    return day.equals(Temporal.Now.plainDateISO(zone)) ? formats.time(time) : formats.list([formats.day(day), formats.time(time)]);
  }

  #refresh(): void {
    void this.session?.refresh();
  }
}
