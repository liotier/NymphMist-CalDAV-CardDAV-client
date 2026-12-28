// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit';
import type { CalendarEntry } from './model.js';
import { Preview } from './preview.js';
import { CalendarView, ENTRY_STYLES, FRAME_STYLES } from './view.js';

/** A line of a list: an entry, which may have several. */
export interface ListLine {
  readonly entry: CalendarEntry;
  /** Tells apart the lines of an entry. */
  readonly key: string;
  /** What stands before the title. */
  readonly when: string;
  /** What the accessible name adds, that the headings show. */
  readonly rest: readonly string[];
  /** What stands on the line under the title. */
  readonly details: readonly string[];
}

export interface ListSection {
  readonly heading: string;
  /** The section is that of the present day. */
  readonly today: boolean;
  readonly lines: readonly ListLine[];
}

/**
 * What the views without a grid have in common: entries as lines under
 * headings, which scroll in the height the host gives.
 *
 * The list has one tab stop; the up and down arrow keys, Home and End move
 * between its entries.
 */
export abstract class CalendarListView extends CalendarView {
  static override properties: PropertyDeclarations = {
    ...CalendarView.properties,
    current: { state: true },
  };

  static override styles = [
    ENTRY_STYLES,
    FRAME_STYLES,
    Preview.styles,
    css`
      :host {
        container: calendar-list / inline-size;
        --calendar-when: 11rem;
      }
      .list {
        block-size: 100%;
        box-sizing: border-box;
        overflow-y: auto;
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
        grid-template-columns: var(--calendar-when) minmax(0, 1fr) max-content;
        align-items: baseline;
        column-gap: 1rem;
        inline-size: 100%;
        padding: 0.375rem 0.5rem;
        white-space: normal;
        overflow-wrap: anywhere;
      }
      .calendar {
        font-size: 0.875rem;
      }
      @container calendar-list (width < 36rem) {
        .entry {
          grid-template-columns: minmax(0, 1fr);
        }
      }
      /* On paper, the list goes on from page to page, without a frame, and no day is parted from its first event. */
      @media print {
        :host,
        .list {
          block-size: auto;
          overflow: visible;
        }
        :host::after {
          content: none;
        }
        h3 {
          position: static;
          break-after: avoid;
        }
        li {
          break-inside: avoid;
        }
      }
    `,
  ];

  /** The key of the line that holds the keyboard. */
  declare protected current: string | undefined;

  constructor() {
    super('day');
    this.current = undefined;
  }

  protected renderSections(sections: readonly ListSection[]): TemplateResult {
    const keys = new Set(sections.flatMap(({ lines }) => lines.map(({ key }) => key)));
    const [firstKey] = keys;
    const current = this.current !== undefined && keys.has(this.current) ? this.current : firstKey;
    return html`
      <div class="list" role="region" aria-label=${this.text.calendar} @keydown=${this.#key} @focusin=${this.#focused}>
        ${sections.length === 0 ? html`<p>${this.text.empty}</p>` : nothing}
        ${sections.map(
          ({ heading, today, lines }) => html`<section>
            <h3 class=${today ? 'today' : ''} aria-current=${today ? 'date' : nothing}>${heading}</h3>
            <ul>
              ${lines.map((line) => html`<li>${this.#line(line, line.key === current)}</li>`)}
            </ul>
          </section>`,
        )}
      </div>
      ${this.renderPreview()}
    `;
  }

  #line({ entry, key, when, rest, details }: ListLine, tabbable: boolean): TemplateResult {
    const title = this.titleOf(entry);
    return this.renderEntry(entry, {
      visible: [when, title, ...details, entry.calendar],
      rest,
      content: html`<span class="time">${when}</span>
        <span><span class="title" dir="auto">${title}</span>${details.filter((detail) => detail !== '').map((detail, index) => html`${index === 0 ? html`<br />` : ' · '}<span dir="auto">${detail}</span>`)}</span>
        <span class="calendar" dir="auto">${entry.calendar ?? nothing}</span>`,
      classes: [],
      key,
      tabbable,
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
