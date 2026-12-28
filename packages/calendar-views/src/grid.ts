// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit';
import type { Segment } from './layout.js';
import type { CalendarEntry, CalendarPlacement } from './model.js';
import { Mover, type MoverHost, type ScrollArea } from './mover.js';
import type { Place, Step } from './placement.js';
import { percent, type Properties, properties } from './properties.js';
import { CalendarView, colorOf } from './view.js';

/** The detail of `calendar-entry-move`. */
export interface CalendarMoveDetail extends CalendarPlacement {
  readonly id: string;
}

export const ENTRY_MOVE = 'calendar-entry-move';
export const ENTRY_CREATE = 'calendar-entry-create';

export const GRID_STYLES = css`
  /* The ends that can be dragged. Of a short entry, they leave the middle half. */
  .grip {
    position: absolute;
    inset-block: 0;
    inline-size: min(0.5rem, 25%);
    cursor: ew-resize;
  }
  .grip.start {
    inset-inline-start: 0;
  }
  .grip.end {
    inset-inline-end: 0;
  }
  @media (pointer: coarse) {
    .grip {
      inline-size: min(1rem, 25%);
    }
  }
  /* A finger that rests on an entry, or on free time, takes it and selects nothing. */
  .movable,
  .grid.creatable {
    user-select: none;
  }
  .grid.dragging,
  .grid.dragging button {
    cursor: grabbing;
  }
  .entry.moving {
    opacity: 0.45;
  }
  .entry.ghost {
    z-index: 2;
    pointer-events: none;
    outline: 2px solid Highlight;
    outline-offset: -1px;
    box-shadow: 0 2px 8px rgb(0 0 0 / 40%);
  }
  .moving-to {
    position: absolute;
    inset-block-end: 0.75rem;
    inset-inline: 0.75rem;
    margin: 0 auto;
    inline-size: fit-content;
    z-index: 5;
    padding: 0.375rem 0.75rem;
    border: 1px solid GrayText;
    border-radius: 0.375rem;
    background: Canvas;
    box-shadow: 0 2px 8px rgb(0 0 0 / 30%);
    text-align: center;
  }
`;

/** Where the ends of an entry are, and which of them are in sight. */
export interface Grips {
  readonly start: boolean;
  readonly end: boolean;
}

/**
 * A view with a grid, in which the user moves entries and their ends, and
 * draws new ones. It shows where an entry would go, over the others, and
 * leaves the entry in its place until the host gives it another.
 */
export abstract class CalendarGrid extends CalendarView implements MoverHost {
  static override properties: PropertyDeclarations = {
    ...CalendarView.properties,
    creatable: { type: Boolean },
  };

  /** The user may draw new entries on free time. */
  declare creatable: boolean;

  protected readonly mover: Mover;

  protected constructor(every: 'minute' | 'day') {
    super(every);
    this.creatable = false;
    this.mover = new Mover(this);
  }

  /** @internal For the mover. */
  abstract placeAt(x: number, y: number): Place | undefined;
  /** @internal For the mover. */
  abstract scrollArea(y: number): ScrollArea | undefined;
  /** @internal For the mover. */
  abstract stepOf(key: string): Step | undefined;

  /** @internal For the mover. */
  moveStarted(): void {
    this.closePreview();
  }

  /** @internal For the mover. */
  moveEnded(id: string, { start, end, allDay }: CalendarPlacement): void {
    this.send(ENTRY_MOVE, { id, start, end, allDay });
  }

  /** @internal For the mover. */
  drawEnded({ start, end, allDay }: CalendarPlacement): void {
    this.send(ENTRY_CREATE, { start, end, allDay });
  }

  /** @internal For the preview. */
  override describe(entry: CalendarEntry, keyboard = false): readonly string[] {
    return [...super.describe(entry), ...(keyboard && entry.movable === true ? [this.text.moveKeys] : [])];
  }

  /** The entry on its way as it would be, for the view to draw over the others. */
  protected get ghost(): CalendarEntry | undefined {
    const moving = this.mover.moving;
    return moving === undefined ? undefined : { ...(moving.entry ?? { id: '', title: this.text.newEntry }), ...moving.to };
  }

  protected get gridClass(): string {
    const { moving } = this.mover;
    const dragging = moving?.by === 'pointer' && moving.entry !== undefined;
    return `grid${this.creatable ? ' creatable' : ''}${dragging ? ' dragging' : ''}`;
  }

  /** The classes of the button of an entry, for what moving it takes. */
  protected moveClasses(entry: CalendarEntry): readonly string[] {
    return [entry.movable === true ? 'movable' : '', this.mover.moving?.entry?.id === entry.id ? 'moving' : ''];
  }

  /** The ends that can be dragged. They are for the pointer alone: the keyboard has Alt, Shift and the arrow keys. */
  protected renderGrips(entry: CalendarEntry, { start, end }: Grips): unknown {
    if (entry.movable !== true) return nothing;
    return html`${start ? html`<span class="grip start"></span>` : nothing}${end ? html`<span class="grip end"></span>` : nothing}`;
  }

  protected renderGhost(entry: CalendarEntry, content: unknown, classes: readonly string[], place: Properties): TemplateResult {
    return html`<div
      class=${['entry', 'ghost', ...classes].filter((name) => name !== '').join(' ')}
      part="ghost"
      aria-hidden="true"
      ${properties({ '--calendar-color': colorOf(entry.color), ...place })}
    >
      ${content}
    </div>`;
  }

  /** What the keyboard does to an entry, for all to see and for assistive technologies to say (R-UX-11). */
  protected renderMoving(): TemplateResult {
    const { moving, news } = this.mover;
    const { text, formats } = this;
    const keyboard = moving?.by === 'keyboard' ? moving : undefined;
    const title = keyboard === undefined ? undefined : this.titleOf(keyboard.entry);
    const when = keyboard === undefined ? undefined : formats.when({ ...keyboard.entry, ...keyboard.to });
    const said = {
      // What to do next is said once, not at every step.
      started: formats.list([title, when, text.moveConfirm]),
      moved: when,
      cancelled: text.moveCancelled,
      fixed: text.fixed,
    };
    // There before it has anything to say, or a screen reader would not say it.
    return html`<p class="hidden news" aria-live="polite" aria-atomic="true">${news === undefined ? nothing : said[news]}</p>
      <span id="move-keys" hidden>${text.moveKeys}</span>
      ${keyboard !== undefined
        ? html`<div class="moving-to" part="moving" aria-hidden="true">
            <strong dir="auto">${title}</strong> <span>${when}</span><br /><small>${text.moveConfirm}</small>
          </div>`
        : news === 'fixed'
          ? html`<div class="moving-to" part="moving" aria-hidden="true">${text.fixed}</div>`
          : nothing}`;
  }
}

export function segmentClasses({ bar, before, after }: Segment): string[] {
  return ['line', bar ? 'bar' : 'dot', before ? 'before' : '', after ? 'after' : ''];
}

/** Where a segment is drawn, from the cell of a column. */
export function segmentPlace({ lane, from, to }: Segment, column: number): Properties {
  return { '--lane': String(lane), '--column': percent(from - column, 1), '--width': percent(to - from + 1, 1) };
}

/** The number of the element nearest to a position along one axis. */
export function nearest(elements: Iterable<Element>, at: number, axis: 'x' | 'y'): number {
  let best = 0;
  let least = Number.POSITIVE_INFINITY;
  [...elements].forEach((element, index) => {
    const box = element.getBoundingClientRect();
    const [from, to] = axis === 'x' ? [box.left, box.right] : [box.top, box.bottom];
    const distance = Math.max(from - at, at - to, 0);
    if (distance < least) [best, least] = [index, distance];
  });
  return best;
}
