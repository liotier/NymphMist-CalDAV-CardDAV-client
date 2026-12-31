// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { hrefKey, type ContactListing, type ContactRow, type Session, type SignedIn } from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { collectionName, safeColor } from './collection-format.js';
import { themeStyles } from './control-styles.js';
import { cssProperty } from './directives/css-property.js';
import { Messages } from './i18n/messages.js';
import { spokenOnlyStyles, telling } from './live-region.js';
import { SessionController } from './session-controller.js';

/** Rows rendered beyond each edge of the visible part of the list. */
const OVERSCAN = 8;

interface ListingFacts {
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
 * @fires nm-contact-select - a contact was chosen; detail `{ id }`
 * @fires nm-contact-open - the chosen contact was opened, by Enter or a click; detail `{ id, keyboard }`
 * @slot actions - what can be done with the list, beside the number of its contacts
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
    .row:not(:has(.swatch)) > * {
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
  declare first: number;
  declare visible: number;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  #rowHeight = 0;
  #frame: number | undefined;
  #resize: ResizeObserver | undefined;
  /** The listbox the resize observer watches. */
  #observed: HTMLElement | null = null;
  #rows: readonly ContactRow[] = [];
  readonly #facts = new WeakMap<ContactListing, ListingFacts>();

  constructor() {
    super();
    this.search = '';
    this.group = undefined;
    this.selected = undefined;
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
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    // Another query: back to its first contacts.
    if (changed.has('search') || changed.has('group')) this.first = 0;
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    const list = this.#list();
    if (list !== null && (changed.has('search') || changed.has('group'))) list.scrollTop = 0;
    if (list !== this.#observed) {
      if (this.#observed !== null) this.#resize?.unobserve(this.#observed);
      if (list !== null) this.#resize?.observe(list);
      this.#observed = list;
    }
    if (this.#rowHeight === 0) this.#measure();
  }

  /** The listing of the current query, `undefined` while the directory is not loaded. */
  #listing(): ContactListing | undefined {
    const state = this.#state.state;
    const directory = this.session?.contacts;
    if (state?.status !== 'signed-in' || directory === undefined) return undefined;
    const t = this.messages ?? (this.#english ??= new Messages());
    return directory.list({
      preferences: state.contactPreferences,
      locale: t.locale,
      search: this.search,
      ...(this.group === undefined ? {} : { group: this.group }),
    });
  }

  override render() {
    const t = this.messages ?? (this.#english ??= new Messages());
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const listing = this.#listing();
    const ready = listing !== undefined && (state.contactsLoaded || listing.total > 0);
    return html`<div class="head">${telling(ready ? this.#count(t, listing) : t.format('contact-list.loading'), { name: 'count' })}<slot name="actions"></slot></div>
      ${ready ? this.#renderList(t, state, listing) : nothing}`;
  }

  #count(t: Messages, { count, total }: ContactListing): string {
    return count === total ? t.format('contact-list.count', { count: total }) : t.format('contact-list.filtered', { count, total });
  }

  #renderList(t: Messages, state: SignedIn, listing: ContactListing) {
    this.#rows = listing.rows;
    const books = new Map(state.collections.filter((c) => c.kind === 'addressbook').map((c) => [hrefKey(c.url), c]));
    const active = this.#activeIndex();
    const last = Math.min(listing.rows.length, this.first + this.visible + 2 * OVERSCAN);
    const indices: number[] = [];
    for (let i = Math.max(0, this.first - OVERSCAN); i < last; i++) indices.push(i);
    if (active !== -1 && !indices.includes(active)) indices.push(active);
    const { positions, several } = this.#factsOf(listing);
    const empty = listing.rows.length === 0;

    // What says that there is none is beside the list, which takes nothing but options.
    return html`
      ${empty ? html`<p class="empty" id="empty">${t.format(books.size === 0 ? 'collections.empty.addressbook' : listing.total === 0 ? 'contact-list.none' : 'contact-list.no-match')}</p>` : nothing}
      <div
        class="list"
        part="list"
        role="listbox"
        tabindex="0"
        aria-label=${t.format('contact-list.label')}
        aria-describedby=${empty ? 'empty' : nothing}
        aria-activedescendant=${active === -1 ? nothing : `row-${String(active)}`}
        @scroll=${this.#scrolled}
        @keydown=${this.#keydown}
        @click=${this.#clicked}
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
              aria-selected=${entry.id === this.selected ? 'true' : 'false'}
              aria-setsize=${String(listing.count)}
              aria-posinset=${String((positions[index] ?? 0) + 1)}
              ${cssProperty('--_index', String(index))}
            >
              ${several && book !== undefined
                ? html`<span
                    class="swatch"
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
    let position = 0;
    listing.rows.forEach((row, index) => {
      positions[index] = position;
      if (row.kind === 'contact') {
        position += 1;
        books.add(row.entry.collection);
      }
    });
    const facts = { positions, several: books.size > 1 };
    this.#facts.set(listing, facts);
    return facts;
  }

  #activeIndex(): number {
    if (this.selected === undefined) return -1;
    return this.#rows.findIndex((row) => row.kind === 'contact' && row.entry.id === this.selected);
  }

  #list(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.list');
  }

  #measure(): void {
    const list = this.#list();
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
      const list = this.#list();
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
    if (target !== -1) this.#choose(target);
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
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[role="option"]') : null;
    const index = Number(target?.dataset['index']);
    if (target === null || !Number.isInteger(index)) return;
    this.#list()?.focus();
    this.#open(index, false);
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
    const list = this.#list();
    if (list === null || this.#rowHeight === 0) return;
    const top = index * this.#rowHeight;
    const bottom = top + this.#rowHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
    this.first = Math.floor(list.scrollTop / this.#rowHeight);
  }
}
