// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { hrefKey, type ContactListing, type ContactRow, type Session, type SignedIn } from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { collectionName, safeColor } from './collection-format.js';
import { themeStyles } from './control-styles.js';
import { cssProperty } from './directives/css-property.js';
import { Messages } from './i18n/messages.js';
import { icon } from './icons.js';
import { SaidOnceDrawn, spokenOnlyStyles } from './live-region.js';
import { SessionController } from './session-controller.js';

/** Rows rendered beyond each edge of the visible part of the list. */
const OVERSCAN = 8;
/** How long, in milliseconds, a finger rests on a contact before it begins to choose several: the long press of Android. */
const HOLD_MS = 500;
/** How far a resting finger may slip, in pixels. */
const HOLD_SLIP = 10;

interface ListingFacts {
  /** The contacts listed. */
  readonly ids: ReadonlySet<string>;
  /** The position of each row among contacts, headings aside (aria-posinset). */
  readonly positions: Int32Array;
  /** Whether the rows come from more than one address book, which their swatch tells apart. */
  readonly several: boolean;
}

/** The detail of `nm-contact-select`. */
export interface ContactSelectDetail {
  readonly id: string;
}

/** The detail of `nm-contact-open`. */
export interface ContactOpenDetail extends ContactSelectDetail {
  /** Opened with the keyboard: the focus is to follow. */
  readonly keyboard: boolean;
}

/** The detail of `nm-contacts-choose`. */
export interface ContactsChooseDetail {
  /** The keys of the contacts chosen; `undefined` when the user no longer chooses several. */
  readonly contacts: ReadonlySet<string> | undefined;
}

/**
 * The contacts of a session's shown address books (5.2), filtered by a
 * search and a group, sorted and named by the user's preferences.
 *
 * The list is virtualised: only the rows in view, and a few beyond, are in
 * the document, so that 10,000 contacts scroll as easily as ten (9.4).
 * Rows have one height, set in CSS (`--nm-contact-row-height`) and measured
 * in pixels. It is an ARIA listbox: the list itself holds the focus, the
 * arrow keys, Page Up, Page Down, Home and End move the active contact,
 * which is also the selected one, and every option carries its position
 * and the size of the list, which assistive technologies cannot count when
 * most options are not rendered.
 *
 * Enter, or a click, also opens the chosen contact, for a host that shows
 * the list and the contact one at a time.
 *
 * With `several`, the user may choose more than one (R-PROTO-45): a click
 * with Ctrl or Shift, a finger that rests, Shift and an arrow or Ctrl+A give
 * each contact a box to tick. From then on a click or the space bar ticks,
 * the arrows move without ticking, and Escape ends it. What is chosen is
 * always in the list: a contact that leaves it is no longer chosen.
 *
 * @fires nm-contact-select - a contact was chosen; detail `{ id }`
 * @fires nm-contact-open - the chosen contact was opened, by Enter or a click; detail `{ id, keyboard }`
 * @fires nm-contacts-choose - with `several`, other contacts are chosen, or the choice has ended; detail `{ contacts }`, a `Set` of keys, or `undefined`
 * @slot actions - what can be done with the list, beside the number of its contacts
 * @slot first - what makes the first address book of an account without any (7.3)
 * @cssprop --nm-contact-row-height - the height of a row, 3.25rem by default
 * @csspart list - the scrolling listbox
 * @csspart swatch - the colour of the address book of a contact
 */
export class NmContactList extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    search: {},
    group: {},
    selected: {},
    several: { type: Boolean },
    chosen: { attribute: false },
    active: { state: true },
    first: { state: true },
    visible: { state: true },
  };

  static override styles = [themeStyles, spokenOnlyStyles, css`
    :host {
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      min-block-size: 0;
      overflow: clip;
      border: 1px solid var(--_edge);
      border-radius: var(--_card-radius);
      background: Canvas;
      --_row-height: var(--nm-contact-row-height, 3.25rem);
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: 0.5rem;
      padding-inline: 0.75rem 0.25rem;
      border-block-end: 1px solid var(--_edge);
    }
    .count {
      flex: 1 0 auto;
      margin: 0;
      padding-block: 0.375rem;
      font-size: var(--_small);
      color: var(--_muted);
    }
    .list {
      position: relative;
      flex: 1;
      min-block-size: 6rem;
      overflow-y: auto;
    }
    .list:focus-visible {
      outline: 2px solid var(--_accent);
      outline-offset: -1px;
    }
    .content {
      position: relative;
      block-size: calc(var(--_rows, 0) * var(--_row-height));
    }
    .row,
    .probe {
      block-size: var(--_row-height);
      box-sizing: border-box;
    }
    .row {
      position: absolute;
      inset-inline: 0;
      inset-block-start: calc(var(--_index, 0) * var(--_row-height));
      display: grid;
      grid-template-columns: auto 1fr;
      grid-template-rows: auto auto;
      align-content: center;
      column-gap: 0.625rem;
      padding-inline: 0.75rem;
      cursor: default;
    }
    .row[aria-selected='true'] {
      background: var(--_accent);
      color: var(--_on-accent);
    }
    @media (forced-colors: active) {
      .row[aria-selected='true'] {
        background: SelectedItem;
        color: SelectedItemText;
        forced-color-adjust: none;
      }
    }
    .list:focus-visible .row.active {
      outline: 2px solid var(--_accent);
      outline-offset: -2px;
    }
    /* Who is chosen is told by a mark in a box, and not by a colour alone. */
    .box {
      position: absolute;
      inset-inline-start: 0.75rem;
      inset-block-start: calc(50% - 0.5625rem);
      box-sizing: border-box;
      inline-size: 1.125rem;
      block-size: 1.125rem;
      display: grid;
      place-content: center;
      border: 1px solid currentColor;
      border-radius: 0.1875rem;
    }
    .box .icon {
      inline-size: 1rem;
      block-size: 1rem;
      stroke-width: 2;
      visibility: hidden;
    }
    .row[aria-selected='true'] .box .icon {
      visibility: visible;
    }
    .row:has(.box) {
      padding-inline-start: 2.5rem;
    }
    .heading {
      font-weight: 600;
      align-content: end;
      border-block-end: 1px solid var(--_edge);
    }
    .name,
    .detail {
      grid-column: 2;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    /* The colour is there when several address books are shown. */
    .row:not(:has(.swatch)) > :not(.box) {
      grid-column: 1 / -1;
    }
    .name {
      font-weight: 500;
    }
    .detail {
      font-size: var(--_small);
    }
    .row:not([aria-selected='true'], .heading) .detail {
      color: var(--_muted);
    }
    .placeholder {
      font-style: italic;
    }
    .swatch {
      grid-row: 1 / span 2;
      align-self: center;
      border-color: currentColor;
    }
    ::slotted([slot='first']) {
      align-self: start;
      margin-inline: 0.5rem;
    }
    .probe {
      position: absolute;
      visibility: hidden;
      inline-size: 1px;
    }
    .empty {
      padding: 0 0.75rem;
    }
  `];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The search typed by the user. */
  declare search: string;
  /** The `id` of a group of the directory, or undefined for every contact. */
  declare group: string | undefined;
  /** The `id` of the chosen contact. */
  declare selected: string | undefined;
  /** The user may choose several contacts. */
  declare several: boolean;
  /** The `id`s of the contacts chosen, each then with a box to tick; `undefined` while one is chosen at a time. */
  declare chosen: ReadonlySet<string> | undefined;
  /** Where the keyboard is while several are chosen. */
  declare active: string | undefined;
  declare first: number;
  declare visible: number;

  readonly #state = new SessionController(this);
  readonly #said = new SaidOnceDrawn(this, () => (this.#state.state?.status === 'signed-in' ? this.#count() : undefined));
  #english: Messages | undefined;
  #rowHeight = 0;
  #frame: number | undefined;
  #resize: ResizeObserver | undefined;
  /** The listbox the resize observer watches. */
  #observed: HTMLElement | null = null;
  /** What is listed, found before each drawing: the handlers go by what the user saw when they acted. `undefined` while the contacts are loading. */
  #listing: ContactListing | undefined;
  /** A finger on a contact, which begins to choose several if it rests there. */
  #touch: { readonly x: number; readonly y: number; readonly timer: ReturnType<typeof setTimeout>; held: boolean } | undefined;
  readonly #facts = new WeakMap<ContactListing, ListingFacts>();

  constructor() {
    super();
    this.search = '';
    this.group = undefined;
    this.selected = undefined;
    this.several = false;
    this.chosen = undefined;
    this.active = undefined;
    this.first = 0;
    this.visible = 20;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#resize = new ResizeObserver(() => {
      this.#measure();
    });
    this.#observed = null;
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#resize?.disconnect();
    this.#resize = undefined;
    this.#observed = null;
    if (this.#frame !== undefined) cancelAnimationFrame(this.#frame);
    this.#frame = undefined;
    this.#letGo();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('chosen') && changed.get('chosen') === undefined) this.active ??= this.selected;
    if (this.chosen === undefined) this.active = undefined;
    // Another query: back to its first contacts.
    if (changed.has('search') || changed.has('group')) this.first = 0;
    this.#listing = this.#list();
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    const list = this.#listbox();
    if (list !== null && (changed.has('search') || changed.has('group'))) list.scrollTop = 0;
    if (list !== this.#observed) {
      if (this.#observed !== null) this.#resize?.unobserve(this.#observed);
      if (list !== null) this.#resize?.observe(list);
      this.#observed = list;
    }
    if (this.#rowHeight === 0) this.#measure();
    this.#keepListed();
  }

  /** Nobody is chosen who is not seen: what leaves the list leaves the choice. */
  #keepListed(): void {
    const state = this.#state.state;
    const { chosen } = this;
    if (chosen === undefined || chosen.size === 0 || state?.status !== 'signed-in' || !state.contactsLoaded) return;
    const listing = this.#listing;
    if (listing === undefined) return;
    const { ids } = this.#factsOf(listing);
    const kept = new Set([...chosen].filter((id) => ids.has(id)));
    if (kept.size < chosen.size) this.#pick(kept);
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  /** What the current query lists; `undefined` while the directory is not loaded. */
  #list(): ContactListing | undefined {
    const state = this.#state.state;
    const directory = this.session?.contacts;
    if (state?.status !== 'signed-in' || directory === undefined) return undefined;
    const listing = directory.list({
      preferences: state.contactPreferences,
      locale: this.#messages().locale,
      search: this.search,
      ...(this.group === undefined ? {} : { group: this.group }),
    });
    return state.contactsLoaded || listing.total > 0 ? listing : undefined;
  }

  override render() {
    const t = this.#messages();
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    return html`<div class="head"><p class="count">${this.#count()}</p>${this.#said.region()}<slot name="actions"></slot></div>
      ${this.#listing === undefined ? nothing : this.#renderList(t, state, this.#listing)}`;
  }

  /** How many contacts are listed, or chosen. */
  #count(): string {
    const t = this.#messages();
    if (this.#listing === undefined) return t.format('contact-list.loading');
    if (this.chosen !== undefined) return t.format('contacts.several.count', { count: this.chosen.size });
    const { count, total } = this.#listing;
    return count === total ? t.format('contact-list.count', { count: total }) : t.format('contact-list.filtered', { count, total });
  }

  #renderList(t: Messages, state: SignedIn, listing: ContactListing) {
    const books = new Map(state.collections.filter((c) => c.kind === 'addressbook').map((c) => [hrefKey(c.url), c]));
    const active = this.#activeIndex();
    const last = Math.min(listing.rows.length, this.first + this.visible + 2 * OVERSCAN);
    const indices: number[] = [];
    for (let i = Math.max(0, this.first - OVERSCAN); i < last; i++) indices.push(i);
    if (active !== -1 && !indices.includes(active)) indices.push(active);
    const { positions, several } = this.#factsOf(listing);
    const empty = listing.rows.length === 0;
    // Without a colour for any of them, a mark before each name would tell nothing.
    const marked = several && [...books.values()].some(({ color }) => safeColor(color) !== undefined);

    // What says that there is none is beside the list, which takes nothing but options.
    return html`
      ${empty ? html`<p class="empty" id="empty">${t.format(books.size === 0 ? 'collections.empty.addressbook' : listing.total === 0 ? 'contact-list.none' : 'contact-list.no-match')}</p>` : nothing}
      ${books.size === 0 ? html`<slot name="first"></slot>` : nothing}
      <div
        class="list"
        part="list"
        role="listbox"
        tabindex="0"
        aria-label=${t.format('contact-list.label')}
        aria-describedby=${empty ? 'empty' : nothing}
        aria-multiselectable=${this.chosen === undefined ? nothing : 'true'}
        aria-activedescendant=${active === -1 ? nothing : `row-${String(active)}`}
        @scroll=${this.#scrolled}
        @keydown=${this.#keydown}
        @click=${this.#clicked}
        @mousedown=${this.#pressed}
        @pointerdown=${this.#touched}
        @pointermove=${this.#slipped}
        @pointerup=${this.#letGo}
        @pointercancel=${this.#letGo}
        @contextmenu=${this.#longPressed}
      >
        <div class="probe" aria-hidden="true"></div>
        <div class="content" role="presentation" ${cssProperty('--_rows', String(listing.rows.length))}>
          ${indices.map((index) => {
            const row = listing.rows[index];
            if (row === undefined) return nothing;
            if (row.kind === 'heading') {
              return html`<div class="row heading" role="presentation" aria-hidden="true" ${cssProperty('--_index', String(index))}>
                <span class="name">${row.organization ?? t.format('contact-list.no-company')}</span>
              </div>`;
            }
            const entry = row.entry;
            const book = books.get(entry.collection);
            const detail = entry.kind === 'org' ? (entry.email ?? entry.phone) : (entry.organization ?? entry.email ?? entry.phone);
            const name = row.name ?? t.format(entry.unreadable ? 'contact-list.unreadable' : 'contact-list.no-name');
            return html`<div
              class="row ${index === active ? 'active' : ''}"
              id="row-${String(index)}"
              role="option"
              data-index=${String(index)}
              aria-selected=${(this.chosen?.has(entry.id) ?? entry.id === this.selected) ? 'true' : 'false'}
              aria-setsize=${String(listing.count)}
              aria-posinset=${String((positions[index] ?? 0) + 1)}
              ${cssProperty('--_index', String(index))}
            >
              ${this.chosen === undefined ? nothing : html`<span class="box" aria-hidden="true">${icon('check')}</span>`}
              ${marked && book !== undefined
                ? html`<span
                    class="swatch ${safeColor(book.color) === undefined ? 'none' : ''}"
                    part="swatch"
                    aria-hidden="true"
                    title=${t.format('contact-list.address-book', { name: collectionName(book) })}
                    ${cssProperty('--_collection-color', safeColor(book.color))}
                  ></span>`
                : nothing}
              <span class="name ${row.name === undefined ? 'placeholder' : ''}"><bdi>${name}</bdi></span>
              <span class="detail"><bdi>${detail ?? ''}</bdi></span>
              ${several && book !== undefined ? html`<span class="spoken-only">${t.format('contact-list.address-book', { name: collectionName(book) })}</span>` : nothing}
            </div>`;
          })}
        </div>
      </div>
    `;
  }

  /** What a listing's rows need, computed once per listing: positions among contacts, and whether several address books are listed. */
  #factsOf(listing: ContactListing): ListingFacts {
    const known = this.#facts.get(listing);
    if (known !== undefined) return known;
    const positions = new Int32Array(listing.rows.length);
    const books = new Set<string>();
    const ids = new Set<string>();
    let position = 0;
    listing.rows.forEach((row, index) => {
      positions[index] = position;
      if (row.kind === 'contact') {
        position += 1;
        books.add(row.entry.collection);
        ids.add(row.entry.id);
      }
    });
    const facts = { ids, positions, several: books.size > 1 };
    this.#facts.set(listing, facts);
    return facts;
  }

  #activeIndex(): number {
    const active = this.chosen === undefined ? this.selected : this.active;
    if (active === undefined) return -1;
    return this.#rows.findIndex((row) => row.kind === 'contact' && row.entry.id === active);
  }

  /** The rows as they are drawn. */
  get #rows(): readonly ContactRow[] {
    return this.#listing?.rows ?? [];
  }

  #listbox(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.list');
  }

  #measure(): void {
    const list = this.#listbox();
    const probe = this.renderRoot.querySelector<HTMLElement>('.probe');
    if (list === null || probe === null) return;
    const height = probe.getBoundingClientRect().height;
    if (height > 0) this.#rowHeight = height;
    this.#scrolled();
  }

  #scrolled(): void {
    if (this.#frame !== undefined) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = undefined;
      const list = this.#listbox();
      if (list === null || this.#rowHeight === 0) return;
      this.first = Math.floor(list.scrollTop / this.#rowHeight);
      this.visible = Math.ceil(list.clientHeight / this.#rowHeight) + 1;
    });
  }

  #keydown(event: KeyboardEvent): void {
    const rows = this.#rows;
    if (rows.length === 0) return;
    const current = this.#activeIndex();
    const page = Math.max(1, this.visible - 1);
    let target: number;
    if (this.several && this.#severalKey(event, current)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        target = this.#contactFrom(current === -1 ? 0 : current + 1, 1);
        break;
      case 'ArrowUp':
        target = this.#contactFrom(current === -1 ? 0 : current - 1, -1);
        break;
      case 'PageDown':
        target = this.#contactFrom(Math.min(rows.length - 1, Math.max(0, current) + page), -1);
        break;
      case 'PageUp':
        target = this.#contactFrom(Math.max(0, current - page), 1);
        break;
      case 'Home':
        target = this.#contactFrom(0, 1);
        break;
      case 'End':
        target = this.#contactFrom(rows.length - 1, -1);
        break;
      case 'Enter':
        event.preventDefault();
        this.#open(current === -1 ? this.#contactFrom(0, 1) : current, true);
        return;
      default:
        return;
    }
    event.preventDefault();
    if (target === -1) return;
    if (this.several && event.shiftKey) this.#tick(target, true);
    else if (this.chosen === undefined) this.#choose(target);
    else this.#go(target);
  }

  /** The keys that choose several contacts; true when it was one. */
  #severalKey({ key, ctrlKey, metaKey, altKey }: KeyboardEvent, current: number): boolean {
    if (altKey) return false;
    const held = ctrlKey || metaKey;
    const choosing = this.chosen !== undefined;
    if (held && key.toLowerCase() === 'a') this.chooseAll();
    // With Ctrl, the space bar begins the choice, as a click does.
    else if ((key === ' ' && (held || choosing)) || (key === 'Enter' && choosing && !held)) this.#tick(current === -1 ? this.#contactFrom(0, 1) : current);
    else if (key === 'Escape' && choosing && !held) this.#pick(undefined);
    else return false;
    return true;
  }

  /** Goes to the next contact, or to the one before, as the arrows do; false at the end of the list. */
  step(by: 1 | -1): boolean {
    const current = this.#activeIndex();
    const target = this.#contactFrom(current === -1 ? 0 : current + by, by);
    if (target === -1) return false;
    if (this.chosen === undefined) this.#choose(target);
    else this.#go(target);
    return true;
  }

  /** Chooses all the contacts that the list shows, with `several`; none when they all are. */
  chooseAll(): void {
    const ids = this.#rows.flatMap((row) => (row.kind === 'contact' ? [row.entry.id] : []));
    if (this.several && ids.length > 0) this.#pick(new Set(this.chosen?.size === ids.length ? [] : ids));
  }

  /** Ticks a contact, or no longer; to `extend` ticks all those from the one where the keyboard or the last click was. */
  #tick(index: number, extend = false): void {
    const row = this.#rows[index];
    if (row?.kind !== 'contact') return;
    const { id } = row.entry;
    const from = this.#activeIndex();
    // The contact that was open is the first of them.
    const chosen = new Set(this.chosen ?? (from === -1 ? [] : [this.selected ?? id]));
    if (extend && from !== -1) {
      for (const between of this.#rows.slice(Math.min(from, index), Math.max(from, index) + 1)) if (between.kind === 'contact') chosen.add(between.entry.id);
    } else if (this.chosen === undefined || !chosen.delete(id)) chosen.add(id);
    this.#pick(chosen);
    this.#go(index);
  }

  /** The keyboard goes to a contact, and chooses nothing. */
  #go(index: number): void {
    const row = this.#rows[index];
    if (row?.kind !== 'contact') return;
    this.active = row.entry.id;
    this.#reveal(index);
  }

  #pick(contacts: ReadonlySet<string> | undefined): void {
    this.chosen = contacts;
    this.dispatchEvent(new CustomEvent<ContactsChooseDetail>('nm-contacts-choose', { detail: { contacts }, bubbles: true, composed: true }));
  }

  /** The first contact row from `index`, going in `direction`; -1 if none. */
  #contactFrom(index: number, direction: 1 | -1): number {
    const rows = this.#rows;
    for (let i = index; i >= 0 && i < rows.length; i += direction) {
      if (rows[i]?.kind === 'contact') return i;
    }
    for (let i = index - direction; i >= 0 && i < rows.length; i -= direction) {
      if (rows[i]?.kind === 'contact') return i;
    }
    return -1;
  }

  #clicked(event: MouseEvent): void {
    const index = this.#indexAt(event);
    if (index === undefined) return;
    this.#listbox()?.focus();
    // The finger that has just begun to choose several leaves.
    const held = this.#touch?.held === true;
    this.#touch = undefined;
    if (held) return;
    if (this.several && (this.chosen !== undefined || event.ctrlKey || event.metaKey || event.shiftKey)) this.#tick(index, event.shiftKey);
    else this.#open(index, false);
  }

  /** The row under the pointer. */
  #indexAt(event: Event): number | undefined {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>('[role="option"]') : null;
    const index = Number(row?.dataset['index']);
    return row === null || !Number.isInteger(index) ? undefined : index;
  }

  /** A click with Shift selects contacts, and not their text. */
  #pressed(event: MouseEvent): void {
    if (this.several && event.shiftKey) event.preventDefault();
  }

  #touched(event: PointerEvent): void {
    this.#letGo();
    this.#touch = undefined;
    const index = this.#indexAt(event);
    if (!this.several || event.pointerType !== 'touch' || !event.isPrimary || index === undefined) return;
    const touch = {
      x: event.clientX,
      y: event.clientY,
      held: false,
      timer: setTimeout(() => {
        touch.held = true;
        this.#tick(index);
      }, HOLD_MS),
    };
    this.#touch = touch;
  }

  #slipped(event: PointerEvent): void {
    const touch = this.#touch;
    if (touch !== undefined && Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > HOLD_SLIP) this.#letGo();
  }

  /** The finger leaves, slips or scrolls: what it held stays so until the click that may follow. */
  #letGo(): void {
    clearTimeout(this.#touch?.timer);
  }

  /** A long press chooses, and opens no menu. */
  #longPressed(event: Event): void {
    if (this.#touch !== undefined) event.preventDefault();
  }

  #open(index: number, keyboard: boolean): void {
    const row = this.#rows[index];
    if (row?.kind !== 'contact') return;
    this.#choose(index);
    this.dispatchEvent(new CustomEvent<ContactOpenDetail>('nm-contact-open', { detail: { id: row.entry.id, keyboard }, bubbles: true, composed: true }));
  }

  #choose(index: number): void {
    const row = this.#rows[index];
    if (row?.kind !== 'contact') return;
    this.#reveal(index);
    if (row.entry.id === this.selected) return;
    this.selected = row.entry.id;
    this.dispatchEvent(new CustomEvent<ContactSelectDetail>('nm-contact-select', { detail: { id: row.entry.id }, bubbles: true, composed: true }));
  }

  /** Scrolls so that row `index` is in view. */
  #reveal(index: number): void {
    const list = this.#listbox();
    if (list === null || this.#rowHeight === 0) return;
    const top = index * this.#rowHeight;
    const bottom = top + this.#rowHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
    this.first = Math.floor(list.scrollTop / this.#rowHeight);
  }
}
