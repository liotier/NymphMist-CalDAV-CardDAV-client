// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, html, LitElement, nothing, type PropertyDeclarations, type PropertyValues, type TemplateResult } from 'lit';
import { Clock } from './clock.js';
import { dateChanged } from './dates.js';
import { Formats, type HourCycle } from './format.js';
import type { CalendarEntry } from './model.js';
import { Preview } from './preview.js';
import { type Properties, properties } from './properties.js';
import { type CalendarText, ENGLISH } from './text.js';

/** The detail of `calendar-day-change` and `calendar-day-open`. */
export interface CalendarDayDetail {
  readonly day: Temporal.PlainDate;
}

/** The detail of `calendar-entry-open`. */
export interface CalendarEntryDetail {
  readonly id: string;
}

export const DAY_CHANGE = 'calendar-day-change';
export const DAY_OPEN = 'calendar-day-open';
export const ENTRY_OPEN = 'calendar-entry-open';

/**
 * The frame, drawn over the edge of the view and not around what scrolls in it:
 * a box that scrolls loses its round corners in Firefox once its scroll bar is
 * shown.
 */
export const FRAME_STYLES = css`
  :host {
    position: relative;
    box-sizing: border-box;
    padding: 1px;
    overflow: clip;
  }
  :host::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 6;
    border: 1px solid var(--calendar-edge);
    border-radius: inherit;
    pointer-events: none;
  }
`;

/** The styles that every view shares: the look of an entry, and the hidden text. */
export const ENTRY_STYLES = css`
  :host {
    --calendar-edge: color-mix(in srgb, CanvasText 20%, Canvas);
    --calendar-shade: color-mix(in srgb, CanvasText 4%, Canvas);
    --calendar-accent: light-dark(#0b57d0, #a8c7fa);
    /* 24 px: the least target size of WCAG 2.2 (2.5.8). */
    --calendar-lane: 1.5rem;
    display: block;
    color: CanvasText;
    background: Canvas;
  }
  :host([hidden]) {
    display: none;
  }
  .hidden {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  button {
    font: inherit;
    color: inherit;
    margin: 0;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 2px solid Highlight;
    outline-offset: -2px;
  }
  .day {
    border: 0;
    border-radius: 0.25rem;
    background: none;
    padding: 0.125rem 0.375rem;
  }
  .day[aria-current] {
    background: var(--calendar-accent);
    color: Canvas;
    font-weight: bold;
  }
  /* The day of printing means nothing to whoever reads the paper. */
  @media print {
    .day[aria-current] {
      background: none;
      color: inherit;
      font-weight: inherit;
    }
  }
  .entry {
    box-sizing: border-box;
    overflow: hidden;
    text-align: start;
    white-space: nowrap;
    text-overflow: ellipsis;
    padding: 0 0.25rem;
    border: 1px solid transparent;
    border-inline-start: 0.25rem solid var(--calendar-color, var(--calendar-accent));
    border-radius: 0.1875rem;
    background-color: color-mix(in srgb, var(--calendar-color, var(--calendar-accent)) 22%, Canvas);
  }
  .entry.dot {
    background-color: transparent;
  }
  .entry.free {
    background-color: Canvas;
    border-block-color: var(--calendar-color, var(--calendar-accent));
    border-inline-end-color: var(--calendar-color, var(--calendar-accent));
  }
  .entry.background {
    border-inline-start-width: 1px;
    background-color: color-mix(in srgb, var(--calendar-color, var(--calendar-accent)) 8%, Canvas);
    color: color-mix(in srgb, CanvasText 72%, Canvas);
  }
  .entry.tentative {
    border-inline-start-style: dashed;
  }
  .entry.cancelled .title {
    text-decoration: line-through;
  }
  .entry.before {
    border-inline-start-width: 1px;
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }
  .entry.after {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }
  .entry:hover {
    background-color: color-mix(in srgb, var(--calendar-color, var(--calendar-accent)) 35%, Canvas);
  }
  /* On one line, the title gives way: cut at its own end, whichever side
     that is, so that a Latin title keeps its beginning in Arabic. */
  .entry.line {
    display: flex;
    align-items: center;
    gap: 0.375rem;
  }
  .entry.line > * {
    flex: none;
  }
  .entry.line > .title {
    flex: 0 1 auto;
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .title {
    font-weight: 600;
  }
  .background .title {
    font-weight: normal;
  }
  .more {
    border: 0;
    background: none;
    padding: 0 0.25rem;
    text-align: start;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .more:hover,
  .day:hover:not([aria-current]) {
    text-decoration: underline;
  }
`;

/**
 * What the views have in common: the entries, the chosen day, the locale
 * and the words, and the events they send.
 *
 * A view never changes the days it shows. When the user moves to another
 * day, it dispatches `calendar-day-change`; the host then gives it the day,
 * and the range that holds it. Dates in events are Temporal objects.
 */
export abstract class CalendarView extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static override properties: PropertyDeclarations = {
    entries: { attribute: false },
    day: { attribute: false, hasChanged: dateChanged },
    locale: {},
    hourCycle: { attribute: 'hour-cycle' },
    timeZone: { attribute: 'time-zone' },
    text: { attribute: false },
  };

  /** The entries to show; those outside the range are ignored. */
  declare entries: readonly CalendarEntry[];
  /** The chosen day: the one that holds the keyboard. */
  declare day: Temporal.PlainDate;
  /** A BCP 47 language tag; the language of the browser by default. */
  declare locale: string | undefined;
  /** 12 or 24 hours; as the locale does by default. */
  declare hourCycle: HourCycle | undefined;
  /** The zone of the wall clock that the entries are on, to tell the present; that of the browser by default. */
  declare timeZone: string | undefined;
  declare text: CalendarText;

  protected readonly clock: Clock;
  readonly #preview: Preview;
  #formats: Formats | undefined;
  #byId = new Map<string, CalendarEntry>();
  /** The user moved to another day with the keyboard: it takes the focus once shown. */
  #focusDay = false;
  /** The entry that had the focus before its button was given to another. */
  #focused: string | undefined;

  protected constructor(every: 'minute' | 'day') {
    super();
    this.clock = new Clock(this, every);
    this.#preview = new Preview(this);
    this.entries = [];
    this.day = Temporal.Now.plainDateISO();
    this.text = ENGLISH;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.renderRoot.addEventListener('click', this.#clicked);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.renderRoot.removeEventListener('click', this.#clicked);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has('locale') || changed.has('hourCycle')) this.#formats = undefined;
    if (!changed.has('entries')) return;
    this.#byId = new Map(this.entries.map((entry) => [entry.id, entry]));
    const focused = (this.renderRoot as ShadowRoot).activeElement;
    this.#focused = focused instanceof HTMLElement ? focused.dataset['entry'] : undefined;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const focused = this.#focused;
    this.#focused = undefined;
    if (focused !== undefined && ((this.renderRoot as ShadowRoot).activeElement as HTMLElement | null)?.dataset['entry'] !== focused) this.focusEntry(focused);
    if (!this.#focusDay) return;
    const target = this.renderRoot.querySelector<HTMLElement>(`[data-day="${this.day.toString()}"]`);
    if (target === null) return;
    this.#focusDay = false;
    target.focus();
  }

  /** Gives the focus to the day chosen, once it is drawn: for instance when the host shows another view of it. */
  async focusDay(): Promise<void> {
    this.#focusDay = true;
    this.requestUpdate();
    await this.updateComplete;
  }

  /**
   * Gives the focus to an entry, for instance once the host has closed what
   * the entry opened. Returns false when the view does not show it.
   */
  focusEntry(id: string): boolean {
    const target = [...this.renderRoot.querySelectorAll<HTMLElement>('[data-entry]')].find((element) => element.dataset['entry'] === id);
    target?.focus();
    return target !== undefined;
  }

  protected get formats(): Formats {
    return (this.#formats ??= new Formats(this.locale ?? navigator.language, this.hourCycle));
  }

  /** Whether the end of a line is on the left. */
  protected get rightToLeft(): boolean {
    return getComputedStyle(this).direction === 'rtl';
  }

  /** @internal For the preview. */
  entryOf(element: Element): CalendarEntry | undefined {
    const id = element instanceof HTMLElement ? element.dataset['entry'] : undefined;
    return id === undefined ? undefined : this.#byId.get(id);
  }

  /** @internal For the mover. */
  entryById(id: string): CalendarEntry | undefined {
    return this.#byId.get(id);
  }

  /** @internal For the preview. */
  describe(entry: CalendarEntry): readonly string[] {
    return [this.titleOf(entry), this.formats.when(entry), entry.location, entry.calendar, ...(entry.notes ?? [])].filter(
      (line): line is string => line !== undefined && line !== '',
    );
  }

  protected titleOf(entry: CalendarEntry): string {
    return entry.title.trim() === '' ? this.text.untitled : entry.title;
  }

  protected renderPreview(): unknown {
    return this.#preview.render();
  }

  protected closePreview(): void {
    this.#preview.close();
  }

  /**
   * The button of an entry. Its accessible name starts with the text it
   * shows (WCAG 2.2, 2.5.3), then says the rest.
   */
  protected renderEntry(
    entry: CalendarEntry,
    options: {
      /** The text of `content`, in the same order. */
      readonly visible: readonly (string | undefined)[];
      /** What the name adds, before the calendar and the notes. */
      readonly rest: readonly (string | undefined)[];
      readonly content: unknown;
      readonly classes: readonly string[];
      readonly tabbable: boolean;
      /** Tells apart the buttons of an entry shown several times. */
      readonly key?: string;
      readonly place?: Properties;
      /** The element that says more of the entry. */
      readonly describedBy?: string | undefined;
    },
  ): TemplateResult {
    const classes = ['entry', ...options.classes, entry.status ?? '', entry.free === true ? 'free' : '', entry.background === true ? 'background' : ''].filter((name) => name !== '').join(' ');
    const visible = options.visible.filter((part) => part !== undefined && part !== '');
    const calendar = visible.includes(entry.calendar) ? undefined : entry.calendar;
    const notes = (entry.notes ?? []).filter((note) => !visible.includes(note));
    const label = this.formats.list([visible.join(' '), ...options.rest, calendar, ...notes]);
    return html`<button
      type="button"
      part="entry"
      class=${classes}
      data-entry=${entry.id}
      data-key=${options.key ?? nothing}
      tabindex=${options.tabbable ? 0 : -1}
      aria-label=${label}
      aria-describedby=${options.describedBy ?? nothing}
      ${properties({ '--calendar-color': colorOf(entry.color), ...options.place })}
    >
      ${options.content}
    </button>`;
  }

  /** The accessible name of a day: what its button shows, its date, and how many entries it has. */
  protected dayLabel(day: Temporal.PlainDate, visible: string, count: number): string {
    const date = this.formats.day(day);
    return this.formats.list([includesWords(date, visible) ? undefined : visible, date, count === 0 ? undefined : this.text.count(count)]);
  }

  /** Moves to another day; the host follows. */
  protected moveTo(day: Temporal.PlainDate, focus: boolean): void {
    if (focus) this.#focusDay = true;
    if (day.equals(this.day)) {
      this.requestUpdate();
      return;
    }
    this.day = day;
    this.send(DAY_CHANGE, { day });
  }

  readonly #clicked = (event: Event): void => {
    const target = event.target as Element;
    const entry = target.closest<HTMLElement>('[data-entry]')?.dataset['entry'];
    if (entry !== undefined) {
      this.send(ENTRY_OPEN, { id: entry });
      return;
    }
    const open = target.closest<HTMLElement>('[data-open]')?.dataset['open'];
    if (open !== undefined) {
      this.send(DAY_OPEN, { day: Temporal.PlainDate.from(open) });
      return;
    }
    const cell = target.closest<HTMLElement>('[data-cell]')?.dataset['cell'];
    if (cell !== undefined && target.closest('button') === null) this.moveTo(Temporal.PlainDate.from(cell), true);
  };

  protected send(type: string, detail: object): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}

/** A colour that the browser understands, or undefined: nothing else reaches a style. */
export function colorOf(color: string | undefined): string | undefined {
  return color !== undefined && CSS.supports('color', color) ? color : undefined;
}

/** Whether a text contains another as whole words: "1 March" does not contain "1 Mar". */
function includesWords(text: string, words: string): boolean {
  const at = text.indexOf(words);
  if (at === -1) return false;
  const around = [text.slice(0, at).at(-1), text.slice(at + words.length).at(0)];
  return !around.some((character) => character !== undefined && /[\p{L}\p{N}]/u.test(character));
}
