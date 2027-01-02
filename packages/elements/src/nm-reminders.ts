// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Occurrence, Reminder, Session } from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { displayFormats, displayZone, startText } from './calendar-format.js';
import { controlStyles } from './control-styles.js';
import { icon } from './icons.js';
import { Messages } from './i18n/messages.js';
import { notify } from './platform/notifications.js';
import { SessionController } from './session-controller.js';

/** `nm-reminder-open`: the occurrence that the user wants to see. */
export interface ReminderOpenDetail {
  readonly occurrence: Occurrence;
}

/**
 * An alarm that rang this long before the element came is no news: after a
 * reload, it is shown in the page and not by the system again.
 */
const NEWS_MS = 60 * 1000;

const MINUTE_MS = 60 * 1000;

/**
 * The reminders of events (5.1): the alarms that have rung, for the events
 * of the calendars shown, until the user dismisses them. They are in the
 * page, whatever the browser allows; when the user chose so (R-PROTO-50)
 * and the browser lets this site, the system shows them too, so that they
 * are seen while the page is not.
 *
 * It takes no room without a reminder. New ones are announced to assistive
 * technologies, and never take the focus.
 *
 * @fires nm-reminder-open - the user wants to see the event (`ReminderOpenDetail`)
 * @fires nm-reminders-done - the user dismissed the last one, which had the focus: the host gives it to something else
 */
export class NmReminders extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    locale: {},
    timeZone: { attribute: 'time-zone' },
    now: { state: true },
  };

  static override styles = [controlStyles, css`
    :host {
      display: block;
      container: nm-reminders / inline-size;
    }
    section {
      display: flex;
      flex-wrap: wrap;
      align-items: start;
      gap: 0.25rem 1rem;
      max-block-size: 40dvh;
      overflow-y: auto;
      padding-block: 0.25rem;
      padding-inline: 0.75rem 0.25rem;
      border: 1px solid var(--_edge);
      border-inline-start: 0.25rem solid var(--_accent);
      border-radius: var(--_card-radius);
      margin-block-end: 0.5rem;
      background: var(--_tint);
    }
    h2 {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      min-block-size: var(--_control);
      font-size: inherit;
    }
    ul {
      flex: 1 1 20rem;
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.25rem 0.5rem;
    }
    .what {
      flex: 1 1 14rem;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    @container nm-reminders (inline-size < 36rem) {
      .what {
        flex-basis: 100%;
      }
    }
    .title {
      font-weight: 600;
    }
    .announced {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The region whose habits dates and times follow; the browser's by default. */
  declare locale: string | undefined;
  /** The zone of the display when the user chose none; the browser's by default. */
  declare timeZone: string | undefined;
  /** The minute for which the reminders are shown. */
  declare now: number;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  #since = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #reminders: readonly Reminder[] = [];
  /** Those already announced, with what withdraws them from the system. */
  readonly #announced = new Map<string, (() => void) | undefined>();
  /** The texts of the last ones announced. */
  #news: readonly { readonly id: string; readonly text: string }[] = [];

  constructor() {
    super();
    this.now = Date.now();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#since = Date.now();
    this.#tick();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#withdraw(new Set());
  }

  /** At each minute of the clock, when alarms ring. After a sleep of the computer, the timer fires at once. */
  #tick(): void {
    this.now = Date.now();
    this.#timer = setTimeout(() => {
      this.#tick();
    }, MINUTE_MS - (this.now % MINUTE_MS));
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    const { session } = this;
    const state = this.#state.state;
    if (session === undefined || state?.status !== 'signed-in') {
      this.#reminders = [];
      this.#news = [];
      return;
    }
    const t = this.#messages();
    const timeZone = displayZone(state.calendarPreferences, this.timeZone);
    const formats = displayFormats(state.calendarPreferences, t, this.locale);
    this.#reminders = session.reminders(this.now, timeZone);
    const fresh = this.#reminders.filter(({ id }) => !this.#announced.has(id));
    if (fresh.length > 0) this.#news = fresh.map(({ id, occurrence }) => ({ id, text: t.format('reminders.news', { title: this.#titleOf(occurrence), when: formats.when(occurrence) }) }));
  }

  /** What the page shows by now, the system tells too, if the user wants it; and it withdraws what the page no longer shows. */
  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    this.#withdraw(new Set(this.#reminders.map(({ id }) => id)));
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return;
    const formats = displayFormats(state.calendarPreferences, this.#messages(), this.locale);
    for (const { id, at, occurrence } of this.#reminders) {
      if (this.#announced.has(id)) continue;
      const system = state.applicationPreferences.reminders === 'system' && at >= this.#since - NEWS_MS;
      const withdraw = system
        ? notify({
            title: this.#titleOf(occurrence),
            body: [formats.when(occurrence), occurrence.location].filter((line) => line !== '').join('\n'),
            tag: id,
            onClick: () => {
              const reminder = this.#reminders.find((other) => other.id === id);
              if (reminder !== undefined) this.#open(reminder);
            },
          })
        : undefined;
      this.#announced.set(id, withdraw);
    }
  }

  /** Forgets the reminders that are no longer there: dismissed here or in another tab, or their event changed or is over. */
  #withdraw(kept: ReadonlySet<string>): void {
    for (const [id, withdraw] of this.#announced) {
      if (kept.has(id)) continue;
      withdraw?.();
      this.#announced.delete(id);
    }
  }

  #titleOf({ summary }: Occurrence): string {
    return summary === '' ? this.#messages().format('calendar.untitled') : summary;
  }

  override render() {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const t = this.#messages();
    const formats = displayFormats(state.calendarPreferences, t, this.locale);
    // A new element for each: a second reminder of the same event reads like the first, and is announced again.
    return html`<div class="announced" aria-live="assertive" aria-atomic="false">${repeat(this.#news, ({ id }) => id, ({ text }) => html`<p>${text}</p>`)}</div>
      ${this.#reminders.length === 0
        ? nothing
        : html`<section aria-labelledby="heading">
            <h2 id="heading">${icon('reminder')}${t.format('reminders.heading')}</h2>
            <ul>
              ${this.#reminders.map((reminder) => {
                const { occurrence } = reminder;
                const title = this.#titleOf(occurrence);
                const details = [formats.when(occurrence), startText(occurrence, this.now, t, formats.locale), occurrence.location].filter((text) => text !== undefined && text !== '');
                return html`<li>
                  <div class="what">
                    <span class="title" dir="auto">${title}</span>
                    ${details.map((text, index) => html`${index === 0 ? ' ' : ' · '}<span dir="auto">${text}</span>`)}
                  </div>
                  <button type="button" class="show" aria-label=${t.format('reminders.show.label', { title })} @click=${() => { this.#open(reminder); }}>${t.format('reminders.show')}</button>
                  <button type="button" class="quiet dismiss" aria-label=${t.format('reminders.dismiss.label', { title })} @click=${() => { void this.#dismiss([reminder]); }}>
                    ${t.format('reminders.dismiss')}
                  </button>
                </li>`;
              })}
            </ul>
            ${this.#reminders.length === 1
              ? nothing
              : html`<button type="button" class="quiet all" @click=${() => { void this.#dismiss(this.#reminders); }}>${t.format('reminders.dismiss.all')}</button>`}
          </section>`}`;
  }

  /** An event looked at needs no reminder any more. */
  #open(reminder: Reminder): void {
    void this.session?.dismissReminders([reminder]);
    this.dispatchEvent(new CustomEvent<ReminderOpenDetail>('nm-reminder-open', { detail: { occurrence: reminder.occurrence }, bubbles: true, composed: true }));
  }

  /** The button that had the focus goes away with its reminder: the next one takes it. */
  async #dismiss(reminders: readonly Reminder[]): Promise<void> {
    const position = this.#reminders.findIndex(({ id }) => id === reminders[0]?.id);
    void this.session?.dismissReminders(reminders);
    await this.updateComplete;
    const buttons = [...this.renderRoot.querySelectorAll<HTMLElement>('.dismiss')];
    const next = buttons[Math.min(position, buttons.length - 1)];
    if (next === undefined) this.dispatchEvent(new CustomEvent('nm-reminders-done', { bubbles: true, composed: true }));
    else next.focus();
  }
}
