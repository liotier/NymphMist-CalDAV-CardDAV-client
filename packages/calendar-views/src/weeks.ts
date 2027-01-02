// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, html, nothing, type PropertyDeclarations, type PropertyValues, type TemplateResult } from 'lit';
import { dateChanged, epochDay, startOfWeek } from './dates.js';
import type { Formats } from './format.js';
import { CalendarGrid, GRID_STYLES, nearest, segmentClasses, segmentPlace } from './grid.js';
import { fitRow, layOutRow, type Segment } from './layout.js';
import type { Weekday } from './model.js';
import type { ScrollArea } from './mover.js';
import type { Place, Step } from './placement.js';
import { properties } from './properties.js';
import { ENTRY_STYLES, FRAME_STYLES } from './view.js';
import { Preview } from './preview.js';
import { asOnPaper, PrintController } from './print.js';

/** The sizes of text among which a printed sheet chooses, in rem: from 8.25 to 6.75 points, which is small print, but print. */
const PRINT_SIZES = [0.6875, 0.65625, 0.625, 0.59375, 0.5625] as const;
/** The width of a sheet within margins of 10 mm, upright and on its side: the narrower of A4 and of the American Letter. */
const SHEET_WIDTHS = { upright: '190mm', sideways: '259mm' } as const;

/**
 * Whole weeks, one under the other: a month, or any number of weeks. The
 * view fills the height its host gives it; entries that do not fit are
 * counted in a button that opens their day.
 *
 * It is an ARIA grid whose tab stops are the chosen day and its entries.
 * The arrow keys move by a day or a week, Home and End within the week,
 * Page Up and Page Down by a month, or by all the weeks shown.
 *
 * Entries marked `movable` are dragged to another day, those drawn as bars
 * by their ends too. With Alt, the arrow keys do it, by a day or a week;
 * with Shift as well, they move the end. The times stay.
 *
 * @fires calendar-day-change - the user chose a day, shown or not; detail `{ day }`
 * @fires calendar-day-open - the user asks for a day alone; detail `{ day }`
 * @fires calendar-entry-open - the user opened an entry; detail `{ id }`
 * @fires calendar-entry-move - the user moved an entry, or one of its ends; detail `{ id, start, end, allDay }`
 * @fires calendar-entry-create - the user drew a new entry on free time; detail `{ start, end, allDay }`
 * @csspart entry - an entry
 * @csspart preview - the preview of an entry
 * @csspart ghost - an entry where it would go, or a new one as it is drawn
 * @csspart moving - what the keyboard does to an entry
 * @cssprop --calendar-lane - the height of an entry
 * @cssprop --calendar-heading - the height of what the page prints above the weeks, which share the rest of the sheet; none otherwise
 * @cssprop --calendar-accent - the colour of the present day, and of entries without one
 */
export class CalendarWeeks extends CalendarGrid {
  static override properties: PropertyDeclarations = {
    ...CalendarGrid.properties,
    from: { attribute: false, hasChanged: dateChanged },
    weeks: { type: Number },
    month: { attribute: false, hasChanged: dateChanged },
    weekend: { attribute: false },
    room: { state: true },
  };

  static override styles = [
    ENTRY_STYLES,
    FRAME_STYLES,
    Preview.styles,
    GRID_STYLES,
    css`
      .grid {
        display: grid;
        grid-template-rows: auto minmax(0, 1fr);
        block-size: 100%;
      }
      [role='row'] {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
      }
      [role='columnheader'] {
        text-align: center;
        padding-block: 0.25rem;
      }
      .weeks {
        display: grid;
        grid-auto-rows: minmax(calc(1.75rem + 2 * var(--calendar-lane)), 1fr);
        overflow-y: auto;
        min-block-size: 0;
      }
      [role='gridcell'] {
        position: relative;
        min-inline-size: 0;
        border-block-start: 1px solid var(--calendar-edge);
      }
      [role='gridcell'] + [role='gridcell'] {
        border-inline-start: 1px solid var(--calendar-edge);
      }
      .weekend {
        background: var(--calendar-shade);
      }
      .number {
        display: flex;
        block-size: 1.75rem;
        align-items: center;
        justify-content: end;
        padding-inline-end: 0.125rem;
      }
      .other .day:not([aria-current]) {
        color: color-mix(in srgb, CanvasText 65%, Canvas);
      }
      [aria-selected='true'] {
        box-shadow: inset 0 0 0 1px var(--calendar-accent);
      }
      .entry,
      .more {
        position: absolute;
        z-index: 1;
        block-size: calc(var(--calendar-lane) - 2px);
        inset-block-start: calc(1.75rem + var(--lane) * var(--calendar-lane));
        inset-inline-start: calc(var(--column, 0%) + 1px);
        inline-size: calc(var(--width, 100%) - 3px);
        font-size: 0.8125rem;
      }
      .probe {
        position: absolute;
        visibility: hidden;
        block-size: var(--calendar-lane);
        inline-size: 1.75rem;
      }
      /* Narrow: the title alone, in what little width there is. */
      :host {
        container: calendar-weeks / inline-size;
      }
      .first {
        white-space: nowrap;
      }
      .only {
        display: none;
      }
      @container calendar-weeks (width < 40rem) {
        .first {
          display: none;
        }
        .only {
          display: inline;
        }
        .entry .time {
          display: none;
        }
        .entry,
        .more {
          font-size: 0.6875rem;
          padding-inline: 0.125rem;
        }
      }
      /* On paper, every entry is there with its whole title, on as many lines as it takes, and the weeks share what is left of the page. */
      @media print {
        /* In blocks as far as can be: Firefox puts a grid that is longer than the sheet on the next one, and cuts it anywhere. */
        :host {
          display: block;
          overflow: visible;
        }
        /* Each line of the grid has its own part of the frame: around them all, it ends anywhere once there are several sheets. */
        :host::after {
          display: none;
        }
        [role='row'] {
          border: 1px solid var(--calendar-edge);
          border-block-end-width: 0;
        }
        .weeks > [role='row'] {
          border-block-width: 0 1px;
          /* Under the upper edge of the next week, if that one is on the same sheet. */
          margin-block-end: -1px;
        }
        .grid {
          --size: var(--upright, 0.6875rem);
          display: block;
          block-size: auto;
        }
        .weeks {
          display: flex;
          flex-direction: column;
          overflow: visible;
          min-block-size: calc(100vh - var(--calendar-heading, 0px) - 2.5rem);
        }
        .weeks > [role='row'] {
          flex: 1 0 auto;
          grid-template-rows: var(--rows);
          break-inside: avoid;
        }
        /* The days of a week share the lines of what lasts several days, which goes straight through them; under these, each has its own. */
        .weeks [role='gridcell'] {
          grid-row: 1 / -1;
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          grid-template-rows: subgrid;
        }
        .number,
        .day {
          block-size: 1.25rem;
          min-block-size: 0;
        }
        .entry.line,
        .entry {
          position: relative;
          inset: auto;
          grid-area: calc(var(--lane) + 2) / 1;
          align-self: start;
          display: block;
          block-size: auto;
          margin-block-end: 1px;
          margin-inline-start: calc(var(--column, 0%) + 1px);
          padding-block: 0;
          font-size: var(--size);
          line-height: 1.2;
          white-space: normal;
        }
        .entry.line > .title {
          overflow: visible;
          /* Bold letters are wider, and a title has some 25 mm. */
          font-weight: normal;
          overflow-wrap: anywhere;
        }
        .own {
          grid-area: calc(var(--lane) + 2) / 1 / -1;
          min-inline-size: 0;
        }
        [aria-selected='true'] {
          box-shadow: none;
        }
      }
      @media print and (orientation: landscape) {
        .grid {
          --size: var(--sideways, 0.6875rem);
        }
      }
    `,
  ];

  /** The first day shown. */
  declare from: Temporal.PlainDate;
  declare weeks: number;
  /** Any day of the month in view: days of other months are set back. Undefined for weeks of any month. */
  declare month: Temporal.PlainDate | undefined;
  declare weekend: readonly Weekday[];
  /** How many lanes fit in a week. */
  declare protected room: number;

  readonly #paper = new PrintController(this, () => {
    this.performUpdate();
    if (this.#paper.printing) this.#fitSheet();
  });
  readonly #resized = new ResizeObserver(() => {
    this.#measure();
  });

  constructor() {
    super('day');
    this.from = startOfWeek(this.day, 1);
    this.weeks = 4;
    this.month = undefined;
    this.weekend = [6, 7];
    this.room = 3;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#resized.disconnect();
  }

  protected override firstUpdated(changed: PropertyValues): void {
    super.firstUpdated(changed);
    this.#observe();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#observe();
  }

  #observe(): void {
    const weeks = this.renderRoot.querySelector('.weeks');
    if (weeks !== null) this.#resized.observe(weeks);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('weeks')) this.#measure();
  }

  #measure(): void {
    const row = this.renderRoot.querySelector('.weeks > [role="row"]')?.getBoundingClientRect().height ?? 0;
    const probe = this.renderRoot.querySelector('.probe')?.getBoundingClientRect();
    // Not laid out: hidden, for instance.
    if (row === 0 || probe === undefined || probe.height === 0) return;
    this.room = Math.max(1, Math.floor((row - probe.width - 1) / probe.height));
  }

  /**
   * Gives the largest text with which the weeks hold on one sheet, upright
   * and on its side. No script knows the paper: the heights are measured
   * here, for each size of text, and the choice is left to the style sheet,
   * which knows the height of the sheet once the page is laid out on it. If
   * even the smallest is too large, several sheets it is, in the usual size.
   */
  #fitSheet(): void {
    const grid = this.renderRoot.querySelector<HTMLElement>('.grid');
    const weeks = grid?.querySelector<HTMLElement>('.weeks');
    if (!grid || !weeks) return;
    const { scrollTop } = weeks;
    const heights = asOnPaper(this.renderRoot as ShadowRoot, () =>
      within(this, { position: 'fixed', visibility: 'hidden', 'block-size': 'auto', 'min-block-size': '0' }, () =>
        within(weeks, { 'min-block-size': '0' }, () =>
          Object.entries(SHEET_WIDTHS).map(([name, width]) => ({
            name: `--${name}`,
            heights: within(this, { 'inline-size': width }, () =>
              PRINT_SIZES.map((size) => within(grid, { '--upright': `${String(size)}rem` }, () => Math.ceil(grid.getBoundingClientRect().height))),
            ),
          })),
        ),
      ),
    );
    weeks.scrollTop = scrollTop;
    for (const { name, heights: needed } of heights) grid.style.setProperty(name, sizeFor(needed));
  }

  override render(): TemplateResult {
    const first = epochDay(this.from);
    const today = this.clock.today;
    const chosen = epochDay(this.day);
    // Without the chosen day in view, the first day takes the keyboard.
    const active = chosen >= first && chosen < first + this.weeks * 7 ? chosen - first : 0;
    const weekdays = Array.from({ length: 7 }, (_, day) => this.from.add({ days: day }));
    return html`
      <div class=${this.gridClass} role="grid" aria-label=${this.text.calendar} @keydown=${this.#key}>
        <div role="row">
          ${weekdays.map((day) => html`<span role="columnheader" aria-label=${this.formats.weekday(day, 'long')}>${this.formats.weekday(day, 'short')}</span>`)}
        </div>
        <div class="weeks" role="rowgroup">
          ${Array.from({ length: this.weeks }, (_, week) => this.#week(first, week, active, today))}
        </div>
      </div>
      <span class="probe" aria-hidden="true"></span>
      ${this.renderPreview()} ${this.renderMoving()}
    `;
  }

  #week(first: number, week: number, active: number, today: Temporal.PlainDate): TemplateResult {
    const segments = layOutRow(this.entries, first + week * 7, 7);
    if (this.#paper.printing) return this.#printedWeek(first, week, segments, today);
    const { ghost, room } = this;
    const [going] = ghost === undefined ? [] : layOutRow([ghost], first + week * 7, 7);
    // On its own line if it was in this week already.
    const lane = Math.min(segments.find((segment) => segment.entry.id === going?.entry.id)?.lane ?? 0, room - 1);
    const fitted = fitRow(segments, 7, room);
    const chosen = active - week * 7;
    // A bar is drawn once, from the chosen day when it covers it, so that
    // it comes after that day in the order of the tab key.
    const owner = (segment: Segment) => (chosen >= segment.from && chosen <= segment.to ? chosen : segment.from);
    const cells = Array.from({ length: 7 }, (): Segment[] => []);
    for (const segment of [...fitted.shown].sort((a, b) => a.lane - b.lane)) cells[owner(segment)]?.push(segment);
    return html`<div role="row">
      ${cells.map((cell, column) => {
        const count = segments.filter((segment) => column >= segment.from && column <= segment.to).length;
        const at = going?.from === column ? { ...going, lane } : undefined;
        const drawn = html`${cell.map((segment) => this.#segment(segment, column, chosen === column))} ${at === undefined ? nothing : this.#ghost(at, column)}`;
        return this.#cell(this.from.add({ days: week * 7 + column }), drawn, count, fitted.hidden[column] ?? 0, chosen === column, today);
      })}
    </div>`;
  }

  /**
   * A week on paper, with every entry. What lasts several days has its lines
   * across the week; the others follow one another in their day, so that a
   * long title makes no room in the days beside it.
   */
  #printedWeek(first: number, week: number, segments: readonly Segment[], today: Temporal.PlainDate): TemplateResult {
    const lasting = new Set(segments.filter(({ from, to }) => from !== to).map(({ entry }) => entry));
    const bars = layOutRow([...lasting], first + week * 7, 7);
    // The heights of the lines: the numbers of the days, each lane of bars, and what is left.
    const rows = `1.25rem ${'auto '.repeat(lanesOf(bars))}1fr`;
    return html`<div role="row" ${properties({ '--rows': rows })}>
      ${Array.from({ length: 7 }, (_, column) => {
        const through = bars.filter(({ from, to }) => from <= column && column <= to);
        const own = segments.filter(({ entry, from }) => from === column && !lasting.has(entry));
        const drawn = html`${through.filter(({ from }) => from === column).map((bar) => this.#segment(bar, column, false))}
          <div class="own" ${properties({ '--lane': String(lanesOf(through)) })}>${own.map((segment) => this.#segment(segment, column, false))}</div>`;
        return this.#cell(this.from.add({ days: week * 7 + column }), drawn, through.length + own.length, 0, false, today);
      })}
    </div>`;
  }

  #cell(
    date: Temporal.PlainDate,
    entries: unknown,
    count: number,
    hidden: number,
    active: boolean,
    today: Temporal.PlainDate,
  ): TemplateResult {
    const iso = date.toString();
    const other = this.month !== undefined && (date.month !== this.month.month || date.year !== this.month.year);
    const classes = [other ? 'other' : '', this.weekend.includes(date.dayOfWeek as Weekday) ? 'weekend' : ''].filter((name) => name !== '').join(' ');
    const more = this.text.more(hidden);
    // The first of a month names it where there is room.
    const number = this.formats.number(date.day);
    const first = date.day === 1 ? this.formats.dayAndMonth(date) : undefined;
    const label = first === undefined ? number : html`<span class="first">${first}</span><span class="only">${number}</span>`;
    return html`<div role="gridcell" class=${classes} data-cell=${iso} aria-selected=${date.equals(this.day)}>
      <div class="number">
        <button
          type="button"
          class="day"
          data-day=${iso}
          data-open=${iso}
          tabindex=${active ? 0 : -1}
          aria-label=${this.dayLabel(date, first ?? number, count)}
          aria-current=${date.equals(today) ? 'date' : nothing}
        >
          ${label}
        </button>
      </div>
      ${entries}
      ${hidden === 0
        ? nothing
        : html`<button
            type="button"
            class="more"
            data-open=${iso}
            tabindex=${active ? 0 : -1}
            aria-label=${this.formats.list([more, this.formats.day(date)])}
            ${properties({ '--lane': String(this.room - 1) })}
          >
            ${more}
          </button>`}
    </div>`;
  }

  #segment(segment: Segment, column: number, active: boolean): TemplateResult {
    const { entry } = segment;
    const time = timeOf(segment, this.formats);
    // An entry of an hour has no ends here: its day is all there is to change.
    const grips = this.renderGrips(entry, { start: segment.bar && !segment.before, end: segment.bar && !segment.after });
    return this.renderEntry(entry, {
      visible: [time, this.titleOf(entry)],
      rest: [this.formats.when(entry), entry.location],
      content: html`${this.#content(segment)}${grips}`,
      classes: [...segmentClasses(segment), ...this.moveClasses(entry)],
      tabbable: active,
      place: segmentPlace(segment, column),
      describedBy: entry.movable === true ? 'move-keys' : undefined,
    });
  }

  #ghost(segment: Segment, column: number): TemplateResult {
    return this.renderGhost(segment.entry, this.#content(segment), segmentClasses(segment), segmentPlace(segment, column));
  }

  #content(segment: Segment): TemplateResult {
    const time = timeOf(segment, this.formats);
    return html`${time === undefined ? nothing : html`<span class="time">${time}</span> `}<span class="title" dir="auto">${this.titleOf(segment.entry)}</span>`;
  }

  // ----- Moving entries -----

  override placeAt(x: number, y: number): Place | undefined {
    const rows = [...this.renderRoot.querySelectorAll('.weeks > [role="row"]')];
    const [row] = rows;
    if (row === undefined) return undefined;
    return { day: epochDay(this.from) + 7 * nearest(rows, y, 'y') + nearest(row.children, x, 'x'), minute: undefined };
  }

  override scrollArea(): ScrollArea | undefined {
    const element = this.renderRoot.querySelector('.weeks');
    if (element === null) return undefined;
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return { element, left, right, top, bottom };
  }

  override stepOf(key: string): Step | undefined {
    const forward = this.rightToLeft ? -1 : 1;
    const days = { ArrowRight: forward, ArrowLeft: -forward, ArrowDown: 7, ArrowUp: -7 }[key];
    return days === undefined ? undefined : { days };
  }

  readonly #key = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const forward = this.rightToLeft ? -1 : 1;
    const column = (epochDay(this.day) - epochDay(this.from)) % 7;
    const page = this.month === undefined ? { weeks: this.weeks } : { months: 1 };
    let day: Temporal.PlainDate;
    switch (event.key) {
      case 'ArrowRight':
        day = this.day.add({ days: forward });
        break;
      case 'ArrowLeft':
        day = this.day.subtract({ days: forward });
        break;
      case 'ArrowDown':
        day = this.day.add({ days: 7 });
        break;
      case 'ArrowUp':
        day = this.day.subtract({ days: 7 });
        break;
      case 'Home':
        day = this.day.subtract({ days: column });
        break;
      case 'End':
        day = this.day.add({ days: 6 - column });
        break;
      case 'PageDown':
        day = this.day.add(page);
        break;
      case 'PageUp':
        day = this.day.subtract(page);
        break;
      default:
        return;
    }
    event.preventDefault();
    this.moveTo(day, true);
  };
}

/** Runs `run` while an element has some styles of its own, then gives it back those that it had. */
function within<Result>(element: HTMLElement, styles: Readonly<Record<string, string>>, run: () => Result): Result {
  const before = Object.keys(styles).map((name) => [name, element.style.getPropertyValue(name)] as const);
  for (const [name, value] of Object.entries(styles)) element.style.setProperty(name, value, 'important');
  try {
    return run();
  } finally {
    for (const [name, value] of before) element.style.setProperty(name, value);
  }
}

/**
 * The first of the sizes whose height fits, as an expression of CSS: what is
 * left of the sheet, a thousand times over, is more than any size if it is
 * more than nothing, and less than none otherwise. A line is kept in reserve,
 * since a printer does not break its lines quite as a screen does.
 */
function sizeFor(heights: readonly number[]): string {
  const left = (height: number): string => `(100vh - var(--calendar-heading, 0px) - 1rem - ${String(height)}px)`;
  const fitting = PRINT_SIZES.map((size, index) => `min(${String(size)}rem, ${left(heights[index] ?? 0)} * 1000)`);
  return `max(${String(PRINT_SIZES.at(-1))}rem, ${fitting.join(', ')}, min(${String(PRINT_SIZES[0])}rem, ${left(heights.at(-1) ?? 0)} * -1000))`;
}

/** How many lanes some entries take. */
function lanesOf(segments: readonly Segment[]): number {
  return segments.reduce((most, { lane }) => Math.max(most, lane + 1), 0);
}

/** A time is worth showing on the day an entry starts. */
function timeOf({ entry, before }: Segment, formats: Formats): string | undefined {
  return entry.allDay || before ? undefined : formats.time(entry.start);
}
