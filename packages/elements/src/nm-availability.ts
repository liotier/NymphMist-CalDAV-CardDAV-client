// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { type Formats, weekOf } from '@nymphmist/calendar-views';
import { hrefKey, isShown, type Session, type SignedIn } from '@nymphmist/core';
import { css, html, LitElement, nothing } from 'lit';
import { live } from 'lit/directives/live.js';
import { type AvailabilityQuery, availabilityText, freeDays, takesOwnTime } from './availability.js';
import { browserRegion, displayFormats, displayZone, durationText } from './calendar-format.js';
import { collectionName, sortCollections } from './collection-format.js';
import { readDay } from './event-editing.js';
import { formStyles } from './form-styles.js';
import { Messages } from './i18n/messages.js';
import { telling } from './live-region.js';
import { SessionController } from './session-controller.js';

/** How long a free time must last at least, in minutes. */
const LEAST_CHOICES = [15, 30, 60, 120] as const;

const DAY_CHOICES = [1, 2, 3, 4, 5, 7, 10, 14, 21, 28] as const;

/**
 * The free times of the user as text to copy into a message (R-DATA-70), in
 * a dialog that `show()` opens. They are computed here, from the calendars
 * shown: the text names no event, and nothing is sent anywhere.
 */
export class NmAvailability extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    locale: { attribute: false },
    timeZone: { attribute: 'time-zone' },
    query: { state: true },
    edited: { state: true },
    outcome: { state: true },
  };

  static override styles = [
    formStyles,
    css`
      dialog {
        inline-size: min(36rem, calc(100vw - 2rem));
      }
      .fields,
      .text,
      .check {
        margin-block-start: 0.75rem;
      }
      select,
      input[type='date'] {
        min-inline-size: 7rem;
      }
      textarea {
        inline-size: 100%;
        box-sizing: border-box;
        block-size: 11rem;
      }
    `,
  ];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The locale of the region, for dates and the weekend; that of the browser by default. */
  declare locale: string | undefined;
  /** The zone of whoever chose none. */
  declare timeZone: string | undefined;
  /** What the user asks for; `undefined` while the dialog is closed. */
  declare protected query: AvailabilityQuery | undefined;
  /** The text as the user changed it; gone when the question changes. */
  declare protected edited: string | undefined;
  declare protected outcome: 'copied' | 'selected' | undefined;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;

  /** Opens the dialog; nothing happens unless the session is signed in. */
  show(): void {
    const state = this.#state.state;
    if (state?.status !== 'signed-in' || this.query !== undefined) return;
    const { businessFrom, businessTo } = state.calendarPreferences;
    this.query = { from: Temporal.Now.plainDateISO(displayZone(state.calendarPreferences, this.timeZone)), days: 5, weekends: false, hours: { from: businessFrom, to: businessTo }, least: 30 };
    this.edited = undefined;
    this.outcome = undefined;
  }

  protected override updated(): void {
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog !== null && !dialog.open) dialog.showModal();
  }

  override render() {
    const state = this.#state.state;
    const query = this.query;
    if (state?.status !== 'signed-in' || query === undefined) return nothing;
    const t = this.messages ?? (this.#english ??= new Messages());
    const formats = displayFormats(state.calendarPreferences, t, this.locale);
    const calendars = sortCollections(state.collections, t.locale).filter((one) => takesOwnTime(one) && isShown(state.shown, one));
    return html`<dialog aria-labelledby="heading" @close=${this.#closed}>
      <h2 id="heading">${t.format('availability.heading')}</h2>
      ${calendars.length === 0
        ? html`<p>${t.format('availability.no-calendar')}</p>`
        : html`<p class="hint">${t.format('availability.hint', { calendars: formats.list(calendars.map(collectionName)) })}</p>
            ${this.#renderQuery(t, query, formats)}
            <label class="text"
              >${t.format('availability.text')}
              <textarea .value=${live(this.edited ?? this.#text(t, state, query, formats, new Set(calendars.map(({ url }) => hrefKey(url)))))} @input=${this.#typed}></textarea>
            </label>`}
      ${telling(this.outcome === undefined ? nothing : t.format(`availability.${this.outcome}`), { name: 'hint' })}
      <form method="dialog" class="actions">
        ${calendars.length === 0 ? nothing : html`<button type="button" class="primary copy" @click=${this.#copy}>${t.format('availability.copy')}</button>`}
        <button>${t.format('preferences.close')}</button>
      </form>
    </dialog>`;
  }

  #renderQuery(t: Messages, query: AvailabilityQuery, formats: Formats) {
    const { hours } = query;
    const number = (name: string, label: string, choices: readonly number[], value: number, word: (choice: number) => string, choose: (value: number) => void) => html`<label
      >${label}
      <select class=${name} @change=${(event: Event) => { choose(Number((event.target as HTMLSelectElement).value)); }}>
        ${choices.map((choice) => html`<option value=${choice} .selected=${live(choice === value)}>${word(choice)}</option>`)}
      </select></label
    >`;
    const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
    const hour = (value: number) => formats.hour(value % 24);
    return html`<div class="fields">
        <label>${t.format('event-editor.first-day')} <input type="date" class="from" .value=${live(query.from.toString())} @change=${this.#dayChosen} /></label>
        ${number('days', t.format('availability.days'), DAY_CHOICES, query.days, (days) => formats.number(days), (days) => { this.#ask({ days }); })}
        ${number('least', t.format('availability.least'), LEAST_CHOICES, query.least, (minutes) => durationText(minutes * 60, formats.locale), (least) => { this.#ask({ least }); })}
      </div>
      <div class="fields">
        ${number('hours-from', t.format('calendar.option.hours.from'), range(0, hours.to - 1), hours.from, hour, (from) => { this.#ask({ hours: { ...hours, from } }); })}
        ${number('hours-to', t.format('calendar.option.hours.to'), range(hours.from + 1, 24), hours.to, hour, (to) => { this.#ask({ hours: { ...hours, to } }); })}
      </div>
      <label class="check"><input type="checkbox" class="weekends" .checked=${live(query.weekends)} @change=${(event: Event) => { this.#ask({ weekends: (event.target as HTMLInputElement).checked }); }} />${t.format('availability.weekends')}</label>`;
  }

  #text(t: Messages, { calendarPreferences }: SignedIn, query: AvailabilityQuery, formats: Formats, calendars: ReadonlySet<string>): string {
    const events = this.session?.events;
    if (events === undefined) return '';
    const timeZone = displayZone(calendarPreferences, this.timeZone);
    const weekend = calendarPreferences.weekend ?? weekOf(this.locale ?? browserRegion()).weekend;
    const days = freeDays(query, (span) => events.taking(span, timeZone).filter(({ collection }) => calendars.has(collection)), weekend, Temporal.Now.plainDateTimeISO(timeZone));
    return availabilityText(days, t, formats, timeZone);
  }

  #ask(change: Partial<AvailabilityQuery>): void {
    if (this.query === undefined) return;
    this.query = { ...this.query, ...change };
    this.edited = undefined;
    this.outcome = undefined;
  }

  #dayChosen(event: Event): void {
    const from = readDay((event.target as HTMLInputElement).value);
    if (from !== undefined) this.#ask({ from });
  }

  #typed(event: Event): void {
    this.edited = (event.target as HTMLTextAreaElement).value;
    this.outcome = undefined;
  }

  async #copy(): Promise<void> {
    const area = this.renderRoot.querySelector('textarea');
    if (area === null) return;
    this.outcome = undefined;
    try {
      await navigator.clipboard.writeText(area.value);
      this.outcome = 'copied';
    } catch {
      area.focus();
      area.select();
      this.outcome = 'selected';
    }
  }

  #closed(): void {
    this.query = undefined;
  }
}
