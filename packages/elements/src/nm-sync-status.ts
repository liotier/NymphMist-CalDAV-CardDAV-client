// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { hrefKey, isShown, type Session, type SignedIn } from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { displayFormats, displayZone, momentText } from './calendar-format.js';
import { collectionName } from './collection-format.js';
import { controlStyles } from './control-styles.js';
import { diagnose, technicalDetail } from './diagnosis.js';
import { icon } from './icons.js';
import { Messages } from './i18n/messages.js';
import { telling } from './live-region.js';
import { PROGRESS_DELAY_MS } from './nm-sign-in.js';
import { SessionController } from './session-controller.js';
import { type Command, keyOf, press, tipOf } from './shortcuts.js';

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
 * Messages are said politely, and once: a refresh that fails every two
 * minutes must not interrupt a screen reader, nor repeat itself.
 *
 * In a bar of the host, `display: contents` makes the button one of its
 * items, and the part `news` another, for which the host finds the room.
 *
 * @csspart refresh - the button
 * @csspart news - what is said when offline or after a failure, and its details
 */
export class NmSyncStatus extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    locale: {},
    timeZone: { attribute: 'time-zone' },
    shortcuts: { type: Boolean },
    slow: { state: true },
    asked: { state: true },
    offlineSince: { state: true },
  };

  static override styles = [controlStyles, css`
    :host {
      display: block;
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.25rem 0.5rem;
    }
    /* Beside the button, so that what is around does not move. */
    .bar .said {
      order: -1;
      font-size: var(--_small);
      color: var(--_muted);
    }
    p {
      margin: 0;
    }
    .failure,
    .offline {
      display: flex;
      flex-wrap: wrap;
      gap: 0 0.5rem;
      padding: 0.375rem 0.75rem;
      border-inline-start: 0.25rem solid var(--_error);
      border-radius: var(--_radius);
      background: Canvas;
    }
    .failure p:first-child,
    .offline p:first-child {
      font-weight: 600;
    }
    summary {
      padding: 0.375rem 0.75rem;
    }
    details p,
    details ul {
      margin-inline: 0.75rem;
    }
    /* Narrow, the drawing alone for the eye. */
    @media (width < 48rem) {
      .bar button {
        inline-size: var(--_control);
        padding: 0;
      }
      .label {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      .slow .icon {
        animation: turn 1s linear infinite;
      }
    }
    @keyframes turn {
      to {
        rotate: 1turn;
      }
    }
  `];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The region whose habits dates and times follow; the browser's by default. */
  declare locale: string | undefined;
  /** The zone of the display when the user chose none; the browser's by default. */
  declare timeZone: string | undefined;
  /** The host has the keys of the commands (`SHORTCUTS`): the buttons name theirs. The element takes none by itself. */
  declare shortcuts: boolean;
  declare slow: boolean;
  /** The refresh that runs is one that the user asked for. */
  declare asked: boolean;
  /** When the browser said that it is offline; undefined while it is not. */
  declare offlineSince: number | undefined;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  #slowTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.shortcuts = false;
    this.slow = false;
    this.asked = false;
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
      this.asked = false;
    }
  }

  /** Refreshes when the command is that one, for a host that has keys for the commands (R-UX-16); false when a refresh runs already. */
  command(command: Command): boolean {
    return command === 'refresh' && press(this.renderRoot.querySelector<HTMLElement>('.bar button'));
  }

  override render() {
    const t = this.messages ?? (this.#english ??= new Messages());
    const state = this.#state.state;
    if (state?.status !== 'signed-in') {
      return nothing;
    }
    const { running, error, lastSuccess, failed } = state.sync;
    // Some systems say "offline" of a computer that is not: a refresh that works is worth more.
    const offline = this.offlineSince !== undefined && !(lastSuccess !== undefined && lastSuccess.getTime() > this.offlineSince);
    const asOf = lastSuccess === undefined ? nothing : html`<p class="as-of">${t.format('sync.as-of', { time: this.#timeText(lastSuccess, state, t) })}</p>`;
    // A refresh that fails again by itself is no news, and is not said again; one that the user asked for is.
    const failure = error === undefined || error.kind === 'unauthorized' || offline || (running && this.asked) ? undefined : error;
    const news = offline
      ? html`<div class="offline">
          <p>${t.format('sync.offline')}</p>
          <p>${t.format('sync.offline.advice')}</p>
          ${asOf}
        </div>`
      : failure === undefined
        ? nothing
        : failed.length > 0 && state.collections.some((collection) => isShown(state.shown, collection) && !failed.includes(hrefKey(collection.url)))
          ? html`<div class="failure">
            <p>${t.format('sync.failed.some', { names: this.#names(failed, state, t) })}</p>
            <p>${t.format('diagnosis.other.advice')}</p>
          </div>`
          : html`<div class="failure">
            <p>${t.format('sync.failed')}</p>
            <p>${t.format(diagnose(failure).message)}</p>
            <p>${t.format(diagnose(failure).advice)}</p>
            ${asOf}
          </div>`;
    return html`
      <div class="bar">
        <button type="button" part="refresh" class=${running && this.slow ? 'quiet slow' : 'quiet'} title=${tipOf(t, this.shortcuts, 'refresh', t.format('sync.refresh.hint'))} aria-keyshortcuts=${keyOf(this.shortcuts, 'refresh')} aria-disabled=${running ? 'true' : 'false'} @click=${this.#refresh}>
          ${icon('refresh')}<span class="label">${t.format('sync.refresh')}</span>
        </button>
        ${telling(running && this.slow ? t.format('sync.progress') : nothing)}
      </div>
      <div part="news">${telling(news)}
      ${failure === undefined
        ? nothing
        : html`<details>
            <summary>${t.format('common.details')}</summary>
            <p>${t.format(diagnose(failure).explanation)}</p>
            <ul>
              ${technicalDetail(failure, t).map((line) => html`<li>${line}</li>`)}
            </ul>
          </details>`}</div>
    `;
  }

  /** The names of collections, as a list. */
  #names(keys: readonly string[], state: SignedIn, t: Messages): string {
    const names = state.collections.filter(({ url }) => keys.includes(hrefKey(url))).map(collectionName);
    return displayFormats(state.calendarPreferences, t, this.locale).list(names);
  }

  /** The time of today, or the day too. */
  #timeText(at: Date, { calendarPreferences }: SignedIn, t: Messages): string {
    return momentText(at, displayFormats(calendarPreferences, t, this.locale), displayZone(calendarPreferences, this.timeZone));
  }

  #refresh(): void {
    const state = this.#state.state;
    if (state?.status !== 'signed-in' || state.sync.running) return;
    this.asked = true;
    void this.session?.refresh();
  }
}
