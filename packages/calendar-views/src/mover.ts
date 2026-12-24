// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { ReactiveController } from 'lit';
import type { CalendarEntry, CalendarPlacement } from './model.js';
import { dragged, type Grip, type Place, samePlacement, type Step, stepped } from './placement.js';

/** How far the pointer goes, in pixels, before a press is a drag and not a click. */
const THRESHOLD = 4;
/** How long a finger rests on an entry before it takes it; until then, it scrolls. */
const HOLD_DELAY = 500;
/** How far a resting finger may slip. */
const HOLD_SLIP = 10;
/** Within this distance of an edge, in pixels, the view scrolls under the entry dragged. */
const SCROLL_EDGE = 32;
/** How long, in milliseconds, the pointer stays at an edge before the view scrolls: an entry that only crosses one, from the whole days to the hours, is not to find them elsewhere. */
const SCROLL_DELAY = 300;
/** The greatest speed, in pixels per millisecond, at the edge itself and beyond. */
const SCROLL_SPEED = 0.85;
/** A frame that comes later than this, in milliseconds, scrolls no further. */
const SLOW_FRAME = 50;

/** An entry on its way: where it is, and where it would go. */
export interface Moving {
  readonly entry: CalendarEntry;
  readonly to: CalendarPlacement;
  readonly by: 'pointer' | 'keyboard';
}

/** What scrolls under an entry dragged, and the part of it that entries are seen in. */
export interface ScrollArea {
  readonly element: Element;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface MoverHost extends EventTarget {
  readonly renderRoot: HTMLElement | DocumentFragment;
  addController(controller: ReactiveController): void;
  requestUpdate(): void;
  /** The entry that an element of the view stands for. */
  entryOf(element: Element): CalendarEntry | undefined;
  /** The entry of an id, if the view still has it. */
  entryById(id: string): CalendarEntry | undefined;
  /** The place of the view nearest to a point of the window. */
  placeAt(x: number, y: number): Place | undefined;
  scrollArea(y: number): ScrollArea | undefined;
  /** What an arrow key stands for in the view. */
  stepOf(key: string): Step | undefined;
  /** An entry is taken: anything shown about it is in the way. */
  moveStarted(): void;
  /** The user put the entry down somewhere else. */
  moveEnded(id: string, to: CalendarPlacement): void;
}

/** What the keyboard last came to: the live region of the view says it. */
export type MoverNews = 'started' | 'moved' | 'cancelled' | 'fixed';

interface Press {
  readonly pointer: number;
  readonly entry: CalendarEntry;
  readonly grip: Grip;
  readonly from: Place;
  readonly startX: number;
  readonly startY: number;
  readonly touch: boolean;
  x: number;
  y: number;
}

/**
 * Moves the entries of a view, and their ends: by dragging them, with a
 * mouse or a pen at once and with a finger after a short rest, so that a
 * finger that moves still scrolls; or with Alt and the arrow keys (with
 * Shift, the end), then Enter, or Escape to give up. The view shows where
 * the entry would go; nothing changes until its host hears of it.
 */
export class Mover implements ReactiveController {
  readonly #host: MoverHost;
  #press: Press | undefined;
  #hold: ReturnType<typeof setTimeout> | undefined;
  #frame: number | undefined;
  /** When the pointer came to an edge that the view scrolls at, and the time of the last frame there. */
  #edge: { readonly since: number; last: number } | undefined;
  #moving: Moving | undefined;
  #news: MoverNews | undefined;
  /** The click that ends a drag opens nothing. */
  #swallow = false;

  constructor(host: MoverHost) {
    this.#host = host;
    host.addController(this);
  }

  get moving(): Moving | undefined {
    return this.#moving;
  }

  get news(): MoverNews | undefined {
    return this.#news;
  }

  hostConnected(): void {
    const root = this.#host.renderRoot;
    root.addEventListener('pointerdown', this.#pressed);
    root.addEventListener('pointermove', this.#dragged);
    root.addEventListener('pointerup', this.#released);
    root.addEventListener('pointercancel', this.#lost);
    root.addEventListener('lostpointercapture', this.#lost);
    // Once a finger holds an entry, it does not scroll: only a listener that
    // is not passive can say so. Chromium looks for these on elements, and
    // misses one on a shadow root.
    this.#host.addEventListener('touchmove', this.#touched, { passive: false });
    root.addEventListener('contextmenu', this.#touched);
    root.addEventListener('click', this.#clicked, { capture: true });
    root.addEventListener('keydown', this.#key, { capture: true });
    root.addEventListener('focusout', this.#left);
  }

  hostDisconnected(): void {
    const root = this.#host.renderRoot;
    root.removeEventListener('pointerdown', this.#pressed);
    root.removeEventListener('pointermove', this.#dragged);
    root.removeEventListener('pointerup', this.#released);
    root.removeEventListener('pointercancel', this.#lost);
    root.removeEventListener('lostpointercapture', this.#lost);
    this.#host.removeEventListener('touchmove', this.#touched);
    root.removeEventListener('contextmenu', this.#touched);
    root.removeEventListener('click', this.#clicked, { capture: true });
    root.removeEventListener('keydown', this.#key, { capture: true });
    root.removeEventListener('focusout', this.#left);
    this.#end();
  }

  hostUpdate(): void {
    // The entry may have left the view meanwhile, or may not be moved any more.
    const id = (this.#moving?.entry ?? this.#press?.entry)?.id;
    if (id !== undefined && this.#host.entryById(id)?.movable !== true) this.#end();
  }

  // ----- The pointer -----

  readonly #pressed = (event: Event): void => {
    const { target, pointerId, pointerType, isPrimary, button, clientX: x, clientY: y } = event as PointerEvent;
    this.#swallow = false;
    if (!isPrimary) {
      // A second finger pinches or scrolls.
      if (this.#moving?.by === 'pointer') this.#end();
      this.#forget();
      return;
    }
    if (button !== 0) return;
    const element = (target as Element).closest<HTMLElement>('[data-entry]');
    const entry = element === null ? undefined : this.#host.entryOf(element);
    const from = this.#host.placeAt(x, y);
    if (element === null || entry?.movable !== true || from === undefined) return;
    this.#end();
    const touch = pointerType === 'touch';
    this.#press = { pointer: pointerId, entry, grip: gripAt(element, x, y), from, startX: x, startY: y, touch, x, y };
    if (touch) this.#hold = setTimeout(this.#take, HOLD_DELAY);
  };

  readonly #dragged = (event: Event): void => {
    const { pointerId, clientX, clientY } = event as PointerEvent;
    const press = this.#press;
    if (press?.pointer !== pointerId) return;
    press.x = clientX;
    press.y = clientY;
    if (this.#moving === undefined) {
      const distance = Math.hypot(clientX - press.startX, clientY - press.startY);
      if (press.touch && distance > HOLD_SLIP) this.#forget();
      if (press.touch || distance < THRESHOLD) return;
      this.#take();
    }
    this.#follow();
  };

  readonly #released = (event: Event): void => {
    const press = this.#press;
    if (press?.pointer !== (event as PointerEvent).pointerId) return;
    const moving = this.#moving;
    if (moving === undefined) {
      this.#forget();
      return;
    }
    this.#swallow = true;
    // The click comes with the release, or not at all.
    setTimeout(() => {
      this.#swallow = false;
    });
    this.#end();
    this.#settle(moving);
  };

  /** The browser took the pointer back, to scroll for instance. */
  readonly #lost = (event: Event): void => {
    if (this.#press?.pointer === (event as PointerEvent).pointerId) this.#end();
  };

  readonly #touched = (event: Event): void => {
    if (this.#moving?.by === 'pointer' || (event.type === 'contextmenu' && this.#press?.touch === true)) event.preventDefault();
  };

  readonly #clicked = (event: Event): void => {
    if (!this.#swallow) return;
    this.#swallow = false;
    event.stopPropagation();
    event.preventDefault();
  };

  readonly #take = (): void => {
    const press = this.#press;
    if (press === undefined) return;
    clearTimeout(this.#hold);
    this.#moving = { entry: press.entry, to: press.entry, by: 'pointer' };
    this.#news = undefined;
    try {
      this.#host.renderRoot.querySelector('[role="grid"]')?.setPointerCapture(press.pointer);
    } catch {
      // The pointer is gone already: its release was not seen.
      this.#end();
      return;
    }
    // The focus may be elsewhere: some platforms do not give it to a button that is pressed.
    window.addEventListener('keydown', this.#escaped, { capture: true });
    this.#frame = requestAnimationFrame(this.#scroll);
    this.#host.moveStarted();
    this.#host.requestUpdate();
  };

  readonly #escaped = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    event.preventDefault();
    this.#end();
  };

  /** The entry goes where the pointer is. */
  #follow(): void {
    const press = this.#press;
    const place = press === undefined ? undefined : this.#host.placeAt(press.x, press.y);
    if (press === undefined || place === undefined) return;
    this.#place(dragged(press.entry, press.grip, press.from, place));
  }

  readonly #scroll = (now: number): void => {
    const press = this.#press;
    if (press === undefined) return;
    this.#frame = requestAnimationFrame(this.#scroll);
    const area = this.#host.scrollArea(press.y);
    const across = area === undefined ? 0 : speed(press.x, area.left, area.right);
    const down = area === undefined ? 0 : speed(press.y, area.top, area.bottom);
    if (area === undefined || (across === 0 && down === 0)) {
      this.#edge = undefined;
      return;
    }
    this.#edge ??= { since: now, last: now };
    // By the time that went by, whatever the rate of the screen.
    const elapsed = Math.min(now - this.#edge.last, SLOW_FRAME);
    this.#edge.last = now;
    if (now - this.#edge.since < SCROLL_DELAY) return;
    const pixels = (rate: number) => Math.sign(rate) * Math.ceil(Math.abs(rate) * elapsed);
    const { scrollLeft, scrollTop } = area.element;
    area.element.scrollBy({ left: pixels(across), top: pixels(down), behavior: 'instant' });
    if (area.element.scrollLeft !== scrollLeft || area.element.scrollTop !== scrollTop) this.#follow();
  };

  // ----- The keyboard -----

  readonly #key = (event: Event): void => {
    const { key, altKey, ctrlKey, metaKey, shiftKey } = event as KeyboardEvent;
    const moving = this.#moving;
    if (moving?.by === 'pointer') return;
    const step = ctrlKey || metaKey ? undefined : this.#host.stepOf(key);
    if (moving === undefined) {
      const element = (event.target as Element).closest('[data-entry]');
      const entry = element === null ? undefined : this.#host.entryOf(element);
      if (entry === undefined || step === undefined || !altKey) {
        this.#silence();
        return;
      }
      // Not left to the browser when the entry may not be moved: Alt and an arrow go back in its history.
      handled(event);
      this.#news = entry.movable === true ? 'started' : 'fixed';
      if (entry.movable === true) {
        this.#host.moveStarted();
        this.#moving = { entry, to: stepped(entry, shiftKey ? 'end' : 'whole', step), by: 'keyboard' };
      }
      this.#host.requestUpdate();
      return;
    }
    if (step !== undefined) {
      handled(event);
      this.#news = 'moved';
      this.#place(stepped(moving.to, shiftKey ? 'end' : 'whole', step));
    } else if (key === 'Enter' || key === ' ') {
      handled(event);
      this.#end();
      this.#settle(moving);
    } else if (key === 'Escape') {
      handled(event);
      this.#cancel();
    }
  };

  /** The focus leaves the entry that the keyboard moves: nothing was confirmed. */
  readonly #left = (): void => {
    if (this.#moving?.by === 'keyboard') this.#cancel();
    else this.#silence();
  };

  #silence(): void {
    if (this.#news === undefined) return;
    this.#news = undefined;
    this.#host.requestUpdate();
  }

  // ----- Both -----

  #place(to: CalendarPlacement): void {
    const moving = this.#moving;
    if (moving === undefined || samePlacement(moving.to, to)) return;
    this.#moving = { ...moving, to };
    this.#host.requestUpdate();
  }

  #settle({ entry, to }: Moving): void {
    if (!samePlacement(entry, to)) this.#host.moveEnded(entry.id, to);
  }

  #cancel(): void {
    this.#end();
    this.#news = 'cancelled';
  }

  #forget(): void {
    clearTimeout(this.#hold);
    this.#press = undefined;
  }

  #end(): void {
    const press = this.#press;
    this.#forget();
    if (this.#frame !== undefined) cancelAnimationFrame(this.#frame);
    this.#frame = undefined;
    this.#edge = undefined;
    window.removeEventListener('keydown', this.#escaped, { capture: true });
    if (this.#moving === undefined) return;
    this.#moving = undefined;
    this.#news = undefined;
    const grid = this.#host.renderRoot.querySelector('[role="grid"]');
    if (press !== undefined && grid?.hasPointerCapture(press.pointer) === true) grid.releasePointerCapture(press.pointer);
    this.#host.requestUpdate();
  }
}

function handled(event: Event): void {
  event.preventDefault();
  event.stopPropagation();
}

/** Which part of an entry is under a point: the marks of its ends say how far they go. */
function gripAt(element: Element, x: number, y: number): Grip {
  const on = (grip: Element | null): boolean => {
    if (grip === null) return false;
    const { left, right, top, bottom } = grip.getBoundingClientRect();
    return x >= left && x <= right && y >= top && y <= bottom;
  };
  if (on(element.querySelector('.grip.end'))) return 'end';
  return on(element.querySelector('.grip.start')) ? 'start' : 'whole';
}

/** In pixels per millisecond: faster nearer to an edge, and beyond it; none in the middle. */
function speed(at: number, from: number, to: number): number {
  const before = from + SCROLL_EDGE - at;
  const after = at - (to - SCROLL_EDGE);
  const depth = before > 0 ? -before : Math.max(after, 0);
  return Math.sign(depth) * (Math.min(Math.abs(depth), SCROLL_EDGE) / SCROLL_EDGE) * SCROLL_SPEED;
}
