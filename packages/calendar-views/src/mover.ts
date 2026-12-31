// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { ReactiveController } from 'lit';
import type { CalendarEntry, CalendarPlacement } from './model.js';
import { dragged, drawn, type Grip, halfHour, type Place, pointed, samePlacement, type Step, stepped } from './placement.js';

/** How far the pointer goes, in pixels, before a press is a drag and not a click. */
const THRESHOLD = 4;
/** How long, in milliseconds, a finger rests on an entry before it takes it, or on free time before it draws; until then, it scrolls. Less than the long press of a system, 400 on Android, which has uses of its own. */
const HOLD_DELAY = 350;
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

/** An entry on its way: where it is, and where it would go. A new one, which only the pointer draws, is nowhere yet. */
export type Moving = { readonly to: CalendarPlacement } & (
  | { readonly by: 'keyboard'; readonly entry: CalendarEntry }
  | { readonly by: 'pointer'; readonly entry: CalendarEntry | undefined }
);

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
  /** Whether the user may draw new entries on free time. */
  readonly creatable: boolean;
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
  /** An entry is taken, or drawn: anything shown about one is in the way. */
  moveStarted(): void;
  /** The user put the entry down somewhere else. */
  moveEnded(id: string, to: CalendarPlacement): void;
  /** The user drew a new entry, or pointed at the place of one. */
  drawEnded(to: CalendarPlacement): void;
}

/** What the keyboard last came to: the live region of the view says it. */
export type MoverNews = 'started' | 'moved' | 'cancelled' | 'fixed';

interface Press {
  readonly pointer: number;
  /** None on free time. */
  readonly entry: CalendarEntry | undefined;
  readonly grip: Grip;
  readonly from: Place;
  readonly startX: number;
  readonly startY: number;
  readonly touch: boolean;
  x: number;
  y: number;
  /** It is a drag, not a click or a finger that rests. */
  moved: boolean;
}

/**
 * Moves the entries of a view, and their ends: by dragging them, with a
 * mouse or a pen at once and with a finger after a short rest, so that a
 * finger that moves still scrolls; or with Alt and the arrow keys (with
 * Shift, the end), then Enter, or Escape to give up. The view shows where
 * the entry would go; nothing changes until its host hears of it.
 *
 * Where the view takes new entries, the same gestures draw one on free time;
 * so do two clicks, or a finger that rests and goes no further, for an hour.
 */
export class Mover implements ReactiveController {
  readonly #host: MoverHost;
  #press: Press | undefined;
  #hold: ReturnType<typeof setTimeout> | undefined;
  #frame: number | undefined;
  /** When the pointer came to an edge that the view scrolls at, and the time of the last frame there. */
  #edge: { readonly since: number; last: number } | undefined;
  #moving: Moving | undefined;
  /** Lets scroll again what a finger that holds an entry keeps still. */
  #release: (() => void) | undefined;
  #news: MoverNews | undefined;
  /** The click that ends a drag opens nothing. */
  #swallow = false;
  /** Where the last click fell, if on free time: another one there makes a new entry. */
  #clickedAt: Place | undefined;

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
    root.addEventListener('dblclick', this.#clickedTwice);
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
    root.removeEventListener('dblclick', this.#clickedTwice);
    root.removeEventListener('keydown', this.#key, { capture: true });
    root.removeEventListener('focusout', this.#left);
    this.#end();
  }

  hostUpdate(): void {
    if (this.#moving === undefined && this.#press === undefined) return;
    // The entry may have left the view meanwhile, or may not be moved any more.
    const id = (this.#moving ?? this.#press)?.entry?.id;
    const allowed = id === undefined ? this.#host.creatable : this.#host.entryById(id)?.movable === true;
    if (!allowed) this.#end();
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
    const place = this.#host.placeAt(x, y);
    const allowed = element === null ? this.#host.creatable && isFree(target as Element) : entry?.movable === true;
    if (!allowed || place === undefined) return;
    this.#end();
    const touch = pointerType === 'touch';
    // A finger that rests on free time gets an hour, and draws from its start.
    const from = touch && entry === undefined ? halfHour(place) : place;
    this.#press = { pointer: pointerId, entry, grip: element === null ? 'whole' : gripAt(element, x, y), from, startX: x, startY: y, touch, x, y, moved: false };
    if (touch) this.#hold = setTimeout(this.#take, HOLD_DELAY);
  };

  readonly #dragged = (event: Event): void => {
    const { pointerId, clientX, clientY } = event as PointerEvent;
    const press = this.#press;
    if (press?.pointer !== pointerId) return;
    press.x = clientX;
    press.y = clientY;
    press.moved ||= Math.hypot(clientX - press.startX, clientY - press.startY) >= (press.touch ? HOLD_SLIP : THRESHOLD);
    if (this.#moving === undefined) {
      if (press.touch && press.moved) this.#forget();
      if (press.touch || !press.moved) return;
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
    // What a finger touches holds it at first, and loses it to the grid when the entry is taken.
    if (event.type === 'lostpointercapture' && event.target !== this.#host.renderRoot.querySelector('[role="grid"]')) return;
    if (this.#press?.pointer === (event as PointerEvent).pointerId) this.#end();
  };

  readonly #touched = (event: Event): void => {
    if (this.#moving?.by === 'pointer' || (event.type === 'contextmenu' && this.#press?.touch === true)) event.preventDefault();
  };

  readonly #clicked = (event: Event): void => {
    const { detail, target, clientX, clientY } = event as MouseEvent;
    const swallowed = this.#swallow;
    this.#swallow = false;
    // The first of two clicks has chosen a day, for which the host may show others: what is under the second was not aimed at.
    if (!swallowed && detail > 1 && this.#clickedAt !== undefined) {
      handled(event);
      return;
    }
    this.#clickedAt = !swallowed && this.#host.creatable && isFree(target as Element) ? this.#host.placeAt(clientX, clientY) : undefined;
    if (swallowed) handled(event);
  };

  readonly #clickedTwice = (): void => {
    const place = this.#clickedAt;
    this.#clickedAt = undefined;
    if (place !== undefined && this.#host.creatable) this.#host.drawEnded(pointed(place));
  };

  readonly #take = (): void => {
    const press = this.#press;
    if (press === undefined) return;
    clearTimeout(this.#hold);
    this.#moving = { entry: press.entry, to: press.entry ?? pointed(press.from), by: 'pointer' };
    this.#news = undefined;
    try {
      this.#host.renderRoot.querySelector('[role="grid"]')?.setPointerCapture(press.pointer);
    } catch {
      // The pointer is gone already: its release was not seen.
      this.#end();
      return;
    }
    if (press.touch) {
      // Firefox asks the page whether a finger may scroll once, when it first
      // moves, and every finger trembles while it rests: to refuse the moves
      // that follow is not enough.
      this.#release = keptStill(this.#host.scrollArea(press.y)?.element);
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

  /** The entry goes where the pointer is; a new one goes as far. */
  #follow(): void {
    const press = this.#press;
    const place = press === undefined ? undefined : this.#host.placeAt(press.x, press.y);
    if (press === undefined || place === undefined) return;
    const { entry, grip, from, moved } = press;
    if (entry !== undefined) this.#place(dragged(entry, grip, from, place));
    else if (moved) this.#place(drawn(from, place));
  }

  readonly #scroll = (now: number): void => {
    const press = this.#press;
    if (press === undefined) return;
    this.#frame = requestAnimationFrame(this.#scroll);
    // A finger may rest at an edge: nothing scrolls before it draws.
    const area = press.entry === undefined && !press.moved ? undefined : this.#host.scrollArea(press.y);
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
    if (entry === undefined) this.#host.drawEnded(to);
    else if (!samePlacement(entry, to)) this.#host.moveEnded(entry.id, to);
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
    this.#release?.();
    this.#release = undefined;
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

/** Whether an element of a view is free time: a click there chooses the day. */
function isFree(element: Element): boolean {
  return element.closest('[data-cell]') !== null && element.closest('button') === null;
}

/**
 * Keeps an element where it is, and all that scrolls around it, whatever a
 * finger does: a page scrolls in the place of what does not. The program may
 * still scroll them, as the view does at its edges. Returns what gives them
 * back.
 */
function keptStill(element: Element | undefined): () => void {
  const held: { readonly style: CSSStyleDeclaration; readonly overflow: string; readonly scrollbarGutter: string }[] = [];
  for (let at = element; at !== undefined; at = around(at)) {
    if (!(at instanceof HTMLElement) || (at.scrollHeight <= at.clientHeight && at.scrollWidth <= at.clientWidth)) continue;
    if (at !== document.scrollingElement && !/auto|scroll/u.test(getComputedStyle(at).overflow)) continue;
    const { style } = at;
    held.push({ style, overflow: style.overflow, scrollbarGutter: style.scrollbarGutter });
    style.overflow = 'hidden';
    // The days stay where they are when the bar that scrolled them goes.
    if (at.scrollHeight > at.clientHeight) style.scrollbarGutter = 'stable';
  }
  return () => {
    for (const { style, overflow, scrollbarGutter } of held) Object.assign(style, { overflow, scrollbarGutter });
  };
}

/** The element that holds another, out of a shadow tree too. */
function around(element: Element): Element | undefined {
  if (element.assignedSlot !== null) return element.assignedSlot;
  const parent = element.parentNode;
  return parent instanceof ShadowRoot ? parent.host : parent instanceof Element ? parent : undefined;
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
