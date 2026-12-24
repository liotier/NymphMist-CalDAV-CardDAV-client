// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, html, nothing, type ReactiveController, type TemplateResult } from 'lit';
import type { CalendarEntry } from './model.js';

/** How long the pointer rests on an entry before its preview opens. */
const OPEN_DELAY = 400;
/** How long the preview stays once the pointer left, so that it can be reached. */
const CLOSE_DELAY = 200;

const ANCHOR = '--calendar-previewed';

export interface PreviewHost {
  readonly renderRoot: HTMLElement | DocumentFragment;
  addController(controller: ReactiveController): void;
  requestUpdate(): void;
  /** The entry that an element of the view stands for. */
  entryOf(element: Element): CalendarEntry | undefined;
  /** What the preview says of an entry, a line each; the first is its title. With the keyboard, also what its keys do. */
  describe(entry: CalendarEntry, keyboard: boolean): readonly string[];
}

/**
 * The preview of an entry, on hover or keyboard focus. It can be dismissed
 * with Escape, and the pointer can move onto it (WCAG 2.2, 1.4.13). It says
 * nothing that the accessible name and description of the entry do not, so
 * assistive technologies are spared it.
 */
export class Preview implements ReactiveController {
  static readonly styles = css`
    .preview {
      position: fixed;
      position-anchor: --calendar-previewed;
      position-area: block-end span-inline-end;
      position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
      inset: auto;
      margin: 0.25rem;
      max-inline-size: min(20rem, 90vw);
      box-sizing: border-box;
      padding: 0.5rem 0.75rem;
      border: 1px solid GrayText;
      border-radius: 0.375rem;
      background: Canvas;
      color: CanvasText;
      box-shadow: 0 2px 8px rgb(0 0 0 / 30%);
      font-size: 0.875rem;
      overflow-wrap: anywhere;
    }
    .preview p {
      margin: 0;
    }
    .preview p:first-child {
      font-weight: bold;
    }
  `;

  readonly #host: PreviewHost;
  #entry: CalendarEntry | undefined;
  #keyboard = false;
  #anchor: HTMLElement | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(host: PreviewHost) {
    this.#host = host;
    host.addController(this);
  }

  hostConnected(): void {
    const root = this.#host.renderRoot;
    root.addEventListener('pointerover', this.#over);
    root.addEventListener('pointerout', this.#out);
    root.addEventListener('focusin', this.#focused);
    root.addEventListener('focusout', this.close);
    root.addEventListener('keydown', this.#key);
    root.addEventListener('click', this.close);
  }

  hostDisconnected(): void {
    const root = this.#host.renderRoot;
    root.removeEventListener('pointerover', this.#over);
    root.removeEventListener('pointerout', this.#out);
    root.removeEventListener('focusin', this.#focused);
    root.removeEventListener('focusout', this.close);
    root.removeEventListener('keydown', this.#key);
    root.removeEventListener('click', this.close);
    this.close();
  }

  hostUpdated(): void {
    if (this.#entry === undefined) return;
    // The entry previewed may have left the view.
    if (this.#anchor?.isConnected !== true || this.#host.entryOf(this.#anchor) !== this.#entry) {
      this.close();
      return;
    }
    const popover = this.#host.renderRoot.querySelector<HTMLElement>('.preview');
    if (popover !== null && !popover.matches(':popover-open')) popover.showPopover();
  }

  render(): TemplateResult | typeof nothing {
    const entry = this.#entry;
    if (entry === undefined) return nothing;
    return html`<div class="preview" part="preview" popover="manual" aria-hidden="true">
      ${this.#host.describe(entry, this.#keyboard).map((line) => html`<p dir="auto">${line}</p>`)}
    </div>`;
  }

  readonly close = (): void => {
    clearTimeout(this.#timer);
    if (this.#entry === undefined) return;
    this.#anchor?.style.removeProperty('anchor-name');
    this.#entry = undefined;
    this.#anchor = undefined;
    this.#host.requestUpdate();
  };

  #open(target: HTMLElement, keyboard: boolean): void {
    const entry = this.#host.entryOf(target);
    if (entry === undefined || target === this.#anchor) return;
    this.#keyboard = keyboard;
    this.#anchor?.style.removeProperty('anchor-name');
    target.style.setProperty('anchor-name', ANCHOR);
    this.#anchor = target;
    this.#entry = entry;
    this.#host.requestUpdate();
  }

  readonly #over = (event: Event): void => {
    // A touch has no hover: it opens the entry.
    if ((event as PointerEvent).pointerType === 'touch') return;
    const target = event.target as Element;
    if (target.closest('.preview') !== null) {
      clearTimeout(this.#timer);
      return;
    }
    const button = entryElement(target);
    if (button === undefined) return;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#open(button, false);
    }, OPEN_DELAY);
  };

  readonly #out = (event: Event): void => {
    const to = (event as PointerEvent).relatedTarget as Element | null;
    const from = entryElement(event.target as Element);
    if (from !== undefined && to !== null && from.contains(to)) return;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(this.close, CLOSE_DELAY);
  };

  readonly #focused = (event: Event): void => {
    const button = entryElement(event.target as Element);
    if (button?.matches(':focus-visible') !== true) return;
    clearTimeout(this.#timer);
    this.#open(button, true);
  };

  readonly #key = (event: Event): void => {
    if ((event as KeyboardEvent).key !== 'Escape' || this.#entry === undefined) return;
    // The key closes the preview alone, not a dialog around the view.
    event.stopPropagation();
    event.preventDefault();
    this.close();
  };
}

function entryElement(element: Element): HTMLElement | undefined {
  return element.closest<HTMLElement>('[data-entry]') ?? undefined;
}
