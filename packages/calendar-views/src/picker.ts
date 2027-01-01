// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { Clock } from './clock.js';
import { dateChanged, daysOf, epochDay, monthRange } from './dates.js';
import { Formats } from './format.js';
import type { CalendarRange, Weekday } from './model.js';
import { type CalendarText, ENGLISH } from './text.js';
import { type CalendarDayDetail, DAY_CHANGE, ENTRY_STYLES } from './view.js';

/** Longer than it takes to draw a month: among so many changes at once, a screen reader may drop its name. */
const DRAWN_MS = 300;

/**
 * A small month to choose a date from. Its two buttons, and Page Up and
 * Page Down, turn the months without choosing anything; the arrow keys,
 * Home and End move between days, and Enter or a click chooses one.
 *
 * @fires calendar-day-change - the user chose a day; detail `{ day }`
 * @cssprop --calendar-accent - the colour of the present day
 */
export class CalendarPicker extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static override properties = {
    day: { attribute: false, hasChanged: dateChanged },
    range: { attribute: false },
    firstDay: { type: Number, attribute: 'first-day' },
    locale: {},
    timeZone: { attribute: 'time-zone' },
    text: { attribute: false },
    cursor: { state: true, hasChanged: dateChanged },
    said: { state: true, hasChanged: dateChanged },
  };

  static override styles = [
    ENTRY_STYLES,
    css`
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      header button {
        border: 0;
        background: none;
        padding: 0.25rem 0.625rem;
        border-radius: 0.25rem;
      }
      header button:hover {
        background: var(--calendar-shade);
      }
      .month {
        font-weight: bold;
      }
      :host(:dir(rtl)) .arrow {
        display: inline-block;
        transform: scaleX(-1);
      }
      [role='row'] {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        text-align: center;
      }
      [role='columnheader'] {
        font-size: 0.75rem;
      }
      .day {
        inline-size: 100%;
        min-block-size: 1.75rem;
        padding: 0;
        font-size: 0.875rem;
      }
      .other .day:not([aria-current]) {
        color: color-mix(in srgb, CanvasText 65%, Canvas);
      }
      .shown {
        background: color-mix(in srgb, var(--calendar-accent) 15%, Canvas);
      }
      [aria-selected='true'] .day {
        box-shadow: inset 0 0 0 1px currentColor;
      }
    `,
  ];

  declare day: Temporal.PlainDate;
  /** The days that a view beside the picker shows, which it marks. */
  declare range: CalendarRange | undefined;
  declare firstDay: Weekday;
  declare locale: string | undefined;
  declare timeZone: string | undefined;
  declare text: CalendarText;
  /** The day that holds the keyboard; its month is the one shown. */
  declare protected cursor: Temporal.PlainDate;
  /** The month that a button brought, which is read out. */
  declare protected said: Temporal.PlainDate | undefined;

  readonly #clock = new Clock(this, 'day');
  #formats: Formats | undefined;
  #focus = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.day = Temporal.Now.plainDateISO();
    this.cursor = this.day;
    this.said = undefined;
    this.range = undefined;
    this.firstDay = 1;
    this.text = ENGLISH;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.#timer);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has('locale')) this.#formats = undefined;
    if (changed.has('day')) this.cursor = this.day;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (!this.#focus) return;
    this.#focus = false;
    this.renderRoot.querySelector<HTMLElement>(`[data-day="${this.cursor.toString()}"]`)?.focus();
  }

  override render(): TemplateResult {
    const formats = (this.#formats ??= new Formats(this.locale ?? navigator.language));
    const today = this.#clock.today;
    const dates = daysOf(monthRange(this.cursor, this.firstDay));
    const shown = this.range === undefined ? undefined : ([epochDay(this.range.from), epochDay(this.range.to)] as const);
    const weeks = Array.from({ length: dates.length / 7 }, (_, week) => dates.slice(week * 7, week * 7 + 7));
    return html`
      <header>
        <button type="button" class="previous" aria-label=${this.text.previousMonth} @click=${this.#previous}><span class="arrow" aria-hidden="true">‹</span></button>
        <span class="month">${formats.month(this.cursor)}</span>
        <button type="button" class="next" aria-label=${this.text.nextMonth} @click=${this.#next}><span class="arrow" aria-hidden="true">›</span></button>
      </header>
      <p class="hidden" aria-live="polite" aria-atomic="true">${this.said === undefined ? nothing : formats.month(this.said)}</p>
      <div role="grid" aria-label=${this.text.picker} @keydown=${this.#key} @click=${this.#choose}>
        <div role="row">
          ${dates.slice(0, 7).map((date) => html`<span role="columnheader" aria-label=${formats.weekday(date, 'long')}>${formats.weekday(date, 'narrow')}</span>`)}
        </div>
        ${weeks.map(
          (week) => html`<div role="row">
            ${week.map((date) => {
              const number = epochDay(date);
              const classes = [date.month === this.cursor.month ? '' : 'other', shown !== undefined && number >= shown[0] && number < shown[1] ? 'shown' : ''];
              return html`<div role="gridcell" class=${classes.filter((name) => name !== '').join(' ')} aria-selected=${date.equals(this.day)}>
                <button
                  type="button"
                  class="day"
                  data-day=${date.toString()}
                  tabindex=${date.equals(this.cursor) ? 0 : -1}
                  aria-label=${formats.day(date)}
                  aria-current=${date.equals(today) ? 'date' : nothing}
                >
                  ${formats.number(date.day)}
                </button>
              </div>`;
            })}
          </div>`,
        )}
      </div>
    `;
  }

  readonly #previous = (): void => {
    this.#turn(-1);
  };

  readonly #next = (): void => {
    this.#turn(1);
  };

  /** The focus stays on the button: nothing else says which month came. */
  #turn(months: 1 | -1): void {
    this.cursor = this.cursor.add({ months });
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.said = this.cursor;
    }, DRAWN_MS);
  }

  readonly #choose = (event: Event): void => {
    const iso = (event.target as Element).closest<HTMLElement>('[data-day]')?.dataset['day'];
    if (iso === undefined) return;
    const day = Temporal.PlainDate.from(iso);
    this.day = day;
    this.cursor = day;
    this.#focus = true;
    this.requestUpdate();
    this.dispatchEvent(new CustomEvent<CalendarDayDetail>(DAY_CHANGE, { detail: { day }, bubbles: true, composed: true }));
  };

  readonly #key = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const forward = getComputedStyle(this).direction === 'rtl' ? -1 : 1;
    const column = (this.cursor.dayOfWeek - this.firstDay + 7) % 7;
    const move = {
      ArrowRight: { days: forward },
      ArrowLeft: { days: -forward },
      ArrowDown: { days: 7 },
      ArrowUp: { days: -7 },
      Home: { days: -column },
      End: { days: 6 - column },
      PageDown: { months: 1 },
      PageUp: { months: -1 },
    }[event.key];
    if (move === undefined) return;
    event.preventDefault();
    this.#focus = true;
    this.cursor = this.cursor.add(move);
  };
}
