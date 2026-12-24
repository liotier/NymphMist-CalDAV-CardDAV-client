// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, html, nothing, type PropertyDeclarations, type PropertyValues, type TemplateResult } from 'lit';
import { dateChanged, epochDay } from './dates.js';
import { type Block, fitRow, isLong, layOutDay, layOutRow, minuteOf, type Segment } from './layout.js';
import type { Weekday } from './model.js';
import { Preview } from './preview.js';
import { percent, properties } from './properties.js';
import { CalendarView, ENTRY_STYLES } from './view.js';

const MINUTES = 1440;
/** The least length of a block, so that its title can be read. */
const SHORTEST = 30;
/** From these lengths, a block has room for its times under its title, then for its place. */
const TWO_LINES = 50;
const THREE_LINES = 75;
/** The lanes of whole days shown until the user asks for the others. */
const LONG_ROOM = 3;

/** Hours since midnight, such as 8.5; outside them, the time grid is shaded. */
export interface BusinessHours {
  readonly from: number;
  readonly to: number;
}

/**
 * Some days side by side, a week or a single one, on a grid of hours, with
 * the entries of whole days above. It scrolls in the height its host gives
 * it, and starts at the business hours.
 *
 * It is an ARIA grid whose tab stops are the chosen day and its entries.
 * The left and right arrow keys move by a day, Home and End to the ends of
 * the days shown, Page Up and Page Down by as many days as are shown; the
 * up and down arrow keys scroll by an hour.
 *
 * @fires calendar-day-change - the user chose a day, shown or not; detail `{ day }`
 * @fires calendar-day-open - the user asks for a day alone; detail `{ day }`
 * @fires calendar-entry-open - the user opened an entry; detail `{ id }`
 * @csspart entry - an entry
 * @csspart preview - the preview of an entry
 * @cssprop --calendar-hour - the height of an hour
 * @cssprop --calendar-lane - the height of an entry of whole days
 * @cssprop --calendar-accent - the colour of the present day and time, and of entries without one
 */
export class CalendarDays extends CalendarView {
  static override properties: PropertyDeclarations = {
    ...CalendarView.properties,
    from: { attribute: false, hasChanged: dateChanged },
    days: { type: Number },
    weekend: { attribute: false },
    businessHours: { attribute: false },
    expanded: { state: true },
  };

  static override styles = [
    ENTRY_STYLES,
    Preview.styles,
    css`
      :host {
        --calendar-hour: 3rem;
        --gutter: 4rem;
      }
      .grid {
        block-size: 100%;
        box-sizing: border-box;
        overflow: auto;
        border: 1px solid var(--calendar-edge);
        scroll-padding-block-start: 8rem;
      }
      .top {
        position: sticky;
        inset-block-start: 0;
        z-index: 4;
        background: Canvas;
        border-block-end: 1px solid var(--calendar-edge);
      }
      [role='row'] {
        display: grid;
        grid-template-columns: var(--gutter) repeat(var(--days), minmax(4.5rem, 1fr));
        /* Narrow, the days scroll sideways and the hours stay. */
        min-inline-size: min-content;
      }
      [role='columnheader'] {
        text-align: center;
        padding-block: 0.25rem;
      }
      [role='rowheader'] {
        font-size: 0.75rem;
        text-align: end;
        padding-inline-end: 0.375rem;
      }
      [role='row'] > :first-child {
        position: sticky;
        inset-inline-start: 0;
        z-index: 3;
        background: Canvas;
      }
      [role='gridcell'] {
        position: relative;
        min-inline-size: 0;
        border-inline-start: 1px solid var(--calendar-edge);
      }
      .long [role='gridcell'] {
        block-size: calc(var(--lanes) * var(--calendar-lane) + 0.25rem);
      }
      .fold {
        border: 0;
        background: none;
        padding: 0;
        text-align: end;
        text-decoration: underline;
      }
      .hours [role='rowheader'] {
        display: grid;
        grid-auto-rows: var(--calendar-hour);
      }
      .hours [role='rowheader'] span:first-child {
        visibility: hidden;
      }
      .hours [role='rowheader'] > div {
        transform: translateY(-0.6em);
      }
      .hours [role='gridcell'] {
        block-size: calc(24 * var(--calendar-hour));
        background:
          linear-gradient(var(--calendar-edge) 0 1px, transparent 1px) 0 0 / 100% calc(100% / 24),
          linear-gradient(var(--calendar-shade) 0 var(--open), transparent var(--open) var(--close), var(--calendar-shade) var(--close));
      }
      .hours .weekend {
        background:
          linear-gradient(var(--calendar-edge) 0 1px, transparent 1px) 0 0 / 100% calc(100% / 24),
          linear-gradient(var(--calendar-shade), var(--calendar-shade));
      }
      .entry,
      .more {
        position: absolute;
        z-index: 1;
        font-size: 0.8125rem;
      }
      .long .entry,
      .long .more {
        block-size: calc(var(--calendar-lane) - 2px);
        inset-block-start: calc(var(--lane) * var(--calendar-lane) + 2px);
        inset-inline-start: calc(var(--column, 0%) + 1px);
        inline-size: calc(var(--width, 100%) - 3px);
      }
      .hours .entry {
        inset-block-start: var(--top);
        block-size: calc(var(--height) - 1px);
        inset-inline-start: calc(var(--column) + 1px);
        inline-size: calc(var(--width) - 3px);
      }
      /* Words are cut at the edge, not broken over several lines: side by
         side, entries are narrow, and "Infrastr" reads better than
         "Infr-astr-uct-ure". */
      .hours .entry:not(.line) {
        white-space: normal;
        line-height: 1.25;
        /* The text starts where the entry does; browsers centre the
           content of a button that is not a flex container. */
        display: flex;
        flex-direction: column;
        justify-content: flex-start;
      }
      .hours .entry:not(.line) > * {
        flex: none;
      }
      /* The title comes first here: the times give way, whole. Where they
         do not fit they wrap to a second line, which is out of sight. */
      .hours .entry.line {
        flex-wrap: wrap;
        row-gap: 0;
      }
      .hours .entry.line > * {
        block-size: 100%;
        align-content: center;
      }
      .hours .entry.line > .title {
        flex: none;
        max-inline-size: 100%;
      }
      .now {
        position: absolute;
        inset-inline: 0;
        inset-block-start: var(--top);
        border-block-start: 2px solid light-dark(#c5221f, #f28b82);
        z-index: 2;
        pointer-events: none;
      }
    `,
  ];

  /** The first day shown. */
  declare from: Temporal.PlainDate;
  /** How many days are shown side by side. */
  declare days: number;
  declare weekend: readonly Weekday[];
  declare businessHours: BusinessHours;
  /** Whether the entries of whole days are all shown. */
  declare protected expanded: boolean;

  /** Scrolls to the business hours, once, when the view first has a height. */
  readonly #resized = new ResizeObserver(() => {
    const grid = this.#grid;
    if (grid === null || grid.clientHeight === 0) return;
    this.#resized.disconnect();
    grid.scrollTop = Math.max(0, this.businessHours.from - 0.5) * this.#hour;
  });

  constructor() {
    super('minute');
    this.from = this.day;
    this.days = 1;
    this.weekend = [6, 7];
    this.businessHours = { from: 8, to: 18 };
    this.expanded = false;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#resized.disconnect();
  }

  protected override firstUpdated(changed: PropertyValues): void {
    super.firstUpdated(changed);
    if (this.#grid !== null) this.#resized.observe(this.#grid);
  }

  get #grid(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.grid');
  }

  get #hour(): number {
    return (this.renderRoot.querySelector('.hours')?.getBoundingClientRect().height ?? 0) / 24;
  }

  override render(): TemplateResult {
    const first = epochDay(this.from);
    const chosen = epochDay(this.day) - first;
    // Without the chosen day in view, the first day takes the keyboard.
    const active = chosen >= 0 && chosen < this.days ? chosen : 0;
    const dates = Array.from({ length: this.days }, (_, day) => this.from.add({ days: day }));
    const weekend = dates.map((date) => this.weekend.includes(date.dayOfWeek as Weekday));
    const segments = layOutRow(this.entries.filter(isLong), first, this.days);
    const blocks = dates.map((_, day) => layOutDay(this.entries, first + day, SHORTEST));
    const now = this.clock.now;
    const today = epochDay(now) - first;
    const counts = blocks.map((column, day) => column.length + segments.filter((segment) => day >= segment.from && day <= segment.to).length);
    return html`
      <div class="grid" role="grid" aria-label=${this.text.calendar} @keydown=${this.#key} ${properties({ '--days': String(this.days) })}>
        <div class="top" role="rowgroup">
          <div role="row">
            <span role="columnheader"><span class="hidden">${this.text.time}</span></span>
            ${dates.map(
              (date, day) => html`<div role="columnheader">
                <button
                  type="button"
                  class="day"
                  data-day=${date.toString()}
                  data-open=${date.toString()}
                  tabindex=${day === active ? 0 : -1}
                  aria-label=${this.dayLabel(date, this.formats.weekdayAndDay(date), counts[day] ?? 0)}
                  aria-current=${day === today ? 'date' : nothing}
                >
                  ${this.formats.weekdayAndDay(date)}
                </button>
              </div>`,
            )}
          </div>
          ${this.#long(segments, dates, active, weekend)}
        </div>
        <div
          role="row"
          class="hours"
          ${properties({ '--open': percent(this.businessHours.from, 24), '--close': percent(this.businessHours.to, 24) })}
        >
          <div role="rowheader" aria-label=${this.text.timed}>
            ${Array.from({ length: 24 }, (_, hour) => html`<div aria-hidden="true">${hour === 0 ? nothing : this.formats.hour(hour)}</div>`)}
          </div>
          ${blocks.map(
            (column, day) => html`<div role="gridcell" class=${weekend[day] === true ? 'weekend' : ''} data-cell=${dates[day]?.toString()} aria-selected=${day === chosen}>
              ${column.map((block) => this.#block(block, dates[day] ?? this.from, day === active))}
              ${day === today ? html`<div class="now" ${properties({ '--top': percent(minuteOf(now), MINUTES) })}></div>` : nothing}
            </div>`,
          )}
        </div>
      </div>
      ${this.renderPreview()}
    `;
  }

  /** The row of whole days: three lanes, until the user unfolds it. */
  #long(segments: readonly Segment[], dates: readonly Temporal.PlainDate[], active: number, weekend: readonly boolean[]): TemplateResult {
    const lanes = segments.reduce((most, segment) => Math.max(most, segment.lane + 1), 0);
    const folds = lanes > LONG_ROOM;
    const room = folds && !this.expanded ? LONG_ROOM : Math.max(lanes, 1);
    const { shown, hidden } = fitRow(segments, this.days, room);
    const cells = dates.map((): Segment[] => []);
    for (const segment of [...shown].sort((a, b) => a.lane - b.lane)) {
      // Drawn from the chosen day when it covers it, to follow it in the order of the tab key.
      cells[active >= segment.from && active <= segment.to ? active : segment.from]?.push(segment);
    }
    return html`<div role="row" class="long" ${properties({ '--lanes': String(room) })}>
      <div role="rowheader">
        ${folds
          ? html`<button type="button" class="fold" aria-expanded=${this.expanded} @click=${this.#unfold}>${this.text.allDay}</button>`
          : this.text.allDay}
      </div>
      ${cells.map((cell, day) => {
        const date = dates[day] ?? this.from;
        const more = this.text.more(hidden[day] ?? 0);
        return html`<div role="gridcell" class=${weekend[day] === true ? 'weekend' : ''} data-cell=${date.toString()} aria-selected=${date.equals(this.day)}>
          ${cell.map((segment) => {
            const title = this.titleOf(segment.entry);
            return this.renderEntry(segment.entry, {
              visible: [title],
              rest: [this.formats.when(segment.entry), segment.entry.location],
              content: html`<span class="title" dir="auto">${title}</span>`,
              classes: ['line', 'bar', segment.before ? 'before' : '', segment.after ? 'after' : ''],
              tabbable: day === active,
              place: {
                '--lane': String(segment.lane),
                '--column': percent(segment.from - day, 1),
                '--width': percent(segment.to - segment.from + 1, 1),
              },
            });
          })}
          ${(hidden[day] ?? 0) === 0
            ? nothing
            : html`<button
                type="button"
                class="more"
                tabindex=${day === active ? 0 : -1}
                aria-label=${this.formats.list([more, this.formats.day(date)])}
                @click=${this.#unfold}
                ${properties({ '--lane': String(room - 1) })}
              >
                ${more}
              </button>`}
        </div>`;
      })}
    </div>`;
  }

  #block(block: Block, date: Temporal.PlainDate, tabbable: boolean): TemplateResult {
    const { entry } = block;
    const title = this.titleOf(entry);
    const times = this.formats.times(entry);
    const line = block.bottom - block.top < TWO_LINES;
    const place = block.bottom - block.top < THREE_LINES || entry.location === '' ? undefined : entry.location;
    return this.renderEntry(entry, {
      visible: [title, times, place],
      rest: [this.formats.day(date), place === undefined ? entry.location : undefined],
      content: html`<span class="title" dir="auto">${title}</span> <span class="time">${times}</span>${place === undefined
          ? nothing
          : html` <span dir="auto">${place}</span>`}`,
      classes: [line ? 'line' : ''],
      tabbable,
      place: {
        '--top': percent(block.top, MINUTES),
        '--height': percent(block.bottom - block.top, MINUTES),
        '--column': percent(block.column, block.of),
        '--width': percent(block.span, block.of),
      },
    });
  }

  readonly #unfold = (): void => {
    this.expanded = !this.expanded;
  };

  readonly #key = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const forward = this.rightToLeft ? -1 : 1;
    switch (event.key) {
      case 'ArrowRight':
        this.moveTo(this.day.add({ days: forward }), true);
        break;
      case 'ArrowLeft':
        this.moveTo(this.day.subtract({ days: forward }), true);
        break;
      case 'ArrowDown':
        this.#grid?.scrollBy({ top: this.#hour });
        break;
      case 'ArrowUp':
        this.#grid?.scrollBy({ top: -this.#hour });
        break;
      case 'Home':
        this.moveTo(this.from, true);
        break;
      case 'End':
        this.moveTo(this.from.add({ days: this.days - 1 }), true);
        break;
      case 'PageDown':
        this.moveTo(this.day.add({ days: this.days }), true);
        break;
      case 'PageUp':
        this.moveTo(this.day.subtract({ days: this.days }), true);
        break;
      default:
        return;
    }
    event.preventDefault();
  };
}
