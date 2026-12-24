// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit';
import { dateChanged, epochDay } from './dates.js';
import { compareEntries, daysTouched } from './layout.js';
import type { CalendarEntry } from './model.js';
import { Preview } from './preview.js';
import { CalendarView, ENTRY_STYLES } from './view.js';

/**
 * The entries of some days as a list, under the date of each day that has
 * any; an entry of several days is under each of them. It scrolls in the
 * height its host gives it.
 *
 * The list has one tab stop; the up and down arrow keys, Home and End move
 * between its entries.
 *
 * @fires calendar-entry-open - the user opened an entry; detail `{ id }`
 * @csspart entry - an entry
 * @csspart preview - the preview of an entry
 */
export class CalendarAgenda extends CalendarView {
  static override properties: PropertyDeclarations = {
    ...CalendarView.properties,
    from: { attribute: false, hasChanged: dateChanged },
    days: { type: Number },
    current: { state: true },
  };

  static override styles = [
    ENTRY_STYLES,
    Preview.styles,
    css`
      .list {
        block-size: 100%;
        box-sizing: border-box;
        overflow-y: auto;
        border: 1px solid var(--calendar-edge);
        padding: 0 0.75rem 0.75rem;
        scroll-padding-block-start: 3rem;
      }
      h3 {
        position: sticky;
        inset-block-start: 0;
        z-index: 1;
        margin: 0;
        padding-block: 0.75rem 0.25rem;
        background: Canvas;
        font-size: 1rem;
      }
      h3.today {
        color: var(--calendar-accent);
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.25rem;
      }
      .entry {
        display: grid;
        grid-template-columns: 11rem minmax(0, 1fr) max-content;
        column-gap: 1rem;
        inline-size: 100%;
        padding: 0.375rem 0.5rem;
        white-space: normal;
        overflow-wrap: anywhere;
      }
      .calendar {
        font-size: 0.875rem;
      }
      :host {
        container: calendar-agenda / inline-size;
      }
      @container calendar-agenda (width < 36rem) {
        .entry {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `,
  ];

  /** The first day listed. */
  declare from: Temporal.PlainDate;
  declare days: number;
  /** The entry that holds the keyboard, with its day: `2027-03-04 id`. */
  declare protected current: string | undefined;

  constructor() {
    super('day');
    this.from = this.day;
    this.days = 28;
    this.current = undefined;
  }

  override render(): TemplateResult {
    const first = epochDay(this.from);
    const byDay = Array.from({ length: this.days }, (): CalendarEntry[] => []);
    for (const entry of [...this.entries].sort(compareEntries)) {
      const touched = daysTouched(entry);
      for (let day = Math.max(touched.first - first, 0); day <= Math.min(touched.last - first, this.days - 1); day++) byDay[day]?.push(entry);
    }
    const days = byDay.flatMap((entries, day) => (entries.length === 0 ? [] : [{ date: this.from.add({ days: day }), entries }]));
    const keys = new Set(days.flatMap(({ date, entries }) => entries.map((entry) => keyOf(date, entry))));
    const [firstKey] = keys;
    const current = this.current !== undefined && keys.has(this.current) ? this.current : firstKey;
    const today = this.clock.today;
    return html`
      <div class="list" role="region" aria-label=${this.text.calendar} @keydown=${this.#key} @focusin=${this.#focused}>
        ${days.length === 0 ? html`<p>${this.text.empty}</p>` : nothing}
        ${days.map(
          ({ date, entries }) => html`<section>
            <h3 class=${date.equals(today) ? 'today' : ''} aria-current=${date.equals(today) ? 'date' : nothing}>${this.formats.day(date)}</h3>
            <ul>
              ${entries.map((entry) => html`<li>${this.#entry(entry, date, current)}</li>`)}
            </ul>
          </section>`,
        )}
      </div>
      ${this.renderPreview()}
    `;
  }

  #entry(entry: CalendarEntry, date: Temporal.PlainDate, current: string | undefined): TemplateResult {
    const title = this.titleOf(entry);
    const { first, last } = daysTouched(entry);
    const when = first !== last ? this.formats.when(entry) : entry.allDay ? this.text.allDay : this.formats.times(entry);
    return this.renderEntry(entry, {
      visible: [when, title, entry.location, entry.calendar],
      rest: [this.formats.day(date)],
      content: html`<span class="time">${when}</span>
        <span><span class="title" dir="auto">${title}</span>${entry.location === undefined || entry.location === '' ? nothing : html`<br /><span dir="auto">${entry.location}</span>`}</span>
        <span class="calendar" dir="auto">${entry.calendar ?? nothing}</span>`,
      classes: [],
      key: keyOf(date, entry),
      tabbable: keyOf(date, entry) === current,
    });
  }

  /** The buttons of the entries, in order. */
  #buttons(): HTMLElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>('[data-entry]')];
  }

  readonly #focused = (event: FocusEvent): void => {
    this.current = (event.target as Element).closest<HTMLElement>('[data-key]')?.dataset['key'] ?? this.current;
  };

  readonly #key = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const buttons = this.#buttons();
    const at = buttons.indexOf((this.renderRoot as ShadowRoot).activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    buttons[Math.min(Math.max(to, 0), buttons.length - 1)]?.focus();
  };
}

function keyOf(date: Temporal.PlainDate, entry: CalendarEntry): string {
  return `${date.toString()} ${entry.id}`;
}
