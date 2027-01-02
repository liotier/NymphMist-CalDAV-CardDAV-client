// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import {
  displayName,
  groupKey,
  hrefKey,
  isShown,
  mailAddress,
  writtenUrl,
  type ContactEntry,
  type ContactPreferences,
  type LeftReason,
  type NameOrder,
  type Session,
  type SeveralReport,
  type SortOrder,
  type UndoableChange,
  type WithChange,
} from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { live } from 'lit/directives/live.js';
import { collectionName } from './collection-format.js';
import type { MapLinks } from './contact-format.js';
import { paneStyles } from './control-styles.js';
import { saveExport } from './exporting.js';
import { closeBehindFocus } from './dropdown.js';
import { diagnose } from './diagnosis.js';
import { icon } from './icons.js';
import type { MessageKey } from './i18n/en.js';
import { defineLater } from './later.js';
import { Messages, type MessageArguments } from './i18n/messages.js';
import { SaidOnceDrawn, spokenOnlyStyles } from './live-region.js';
import { focusedElement, ModalDialogs } from './modal-dialogs.js';
import type { ContactSavedDetail, NmContactEditor } from './nm-contact-editor.js';
import type { ContactOpenDetail, ContactsChooseDetail, ContactSelectDetail, NmContactList } from './nm-contact-list.js';
import type { NmContactView } from './nm-contact-view.js';
import type { NmDuplicates } from './nm-duplicates.js';
import { failureNotice, noticePanel, noticeStyles, operate, stoppable, UndoController, type Notice, type Progress } from './operation.js';
import { requestEvent, type NewContact } from './requests.js';
import { SessionController } from './session-controller.js';
import { type Command, enter, keyOf, press, tipOf } from './shortcuts.js';

const NAME_ORDERS: readonly NameOrder[] = ['formatted', 'given-first', 'family-first'];

/** The detail of `nm-contact-change`. */
export interface ContactChangeDetail {
  /** The key of the contact shown; `undefined` for none. */
  readonly contact: string | undefined;
}

/** What the contact pane shows. */
type Mode = { readonly kind: 'view' } | { readonly kind: 'edit'; readonly id: string } | { readonly kind: 'new'; readonly collection: string; readonly person?: NewContact } | { readonly kind: 'duplicates' };

const SORT_ORDERS: readonly SortOrder[] = ['family', 'given', 'display'];

/** How many of the contacts chosen are named; the others are counted. */
const NAMED = 5;

/** Why contacts were left alone, in the order in which it is said. */
const LEFT_REASONS: readonly LeftReason[] = ['changed', 'missing', 'read-only', 'stale', 'copied', 'refused'];

/**
 * The contacts of a session (5.2): a search, a choice of group, the
 * display options, the list and the chosen contact. Wide, it shows the list
 * and the contact side by side; narrow (a container query on its own
 * width), one at a time, with a button back to the list.
 *
 * In address books the account may write, contacts can be created, edited
 * in `nm-contact-editor`, put in groups and taken out of them (R-DATA-12),
 * moved to another address book and deleted, these two after a
 * confirmation that names what is lost (5.4, M4, R-PROTO-34).
 * The contacts that the list shows, or the one chosen, can be exported to a
 * file (R-DATA-50), read-only address books included.
 * Those that may be the same person are shown, and merged, by
 * `nm-duplicates` in the place of the contact (R-DATA-73, R-DATA-74).
 * Several can be chosen in the list, then moved, deleted, put into groups,
 * taken out of them or exported together (R-PROTO-45): what was not done is
 * said, and stays chosen.
 * Choosing another contact while editing asks first; so does
 * `requestLeave()`, for a host about to remove it (signing out).
 *
 * With `withCalendar`, a contact who has an address shows their events
 * (R-DATA-77), and can be invited to a new one.
 *
 * It needs `nm-contact-list`, `nm-contact-view`, `nm-contact-editor` and
 * `nm-duplicates` registered under their default names. It is given a height by its host:
 * the list scrolls within it.
 *
 * @fires nm-contact-change - another contact is shown, or none; detail `{ contact }`, its key, for `contact` when the element is there again
 * @fires nm-event-request - with `withCalendar`, the user wants to see an event, all those of a contact, or to make one; detail `{ occurrence }`, `{ search }`, an address to search for, or `{ people }`, whom to invite
 * @fires nm-open-url - a link of a contact is about to be followed; detail `{ url }`; cancelable
 * @fires nm-compose-mail - an e-mail address is about to be opened; detail `{ addresses }`; cancelable
 * @slot first - what makes the first address book of an account without any (7.3)
 * @csspart toolbar - the search, the group and the display options
 */
export class NmContacts extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    mapLinks: { attribute: false },
    locale: {},
    timeZone: { attribute: 'time-zone' },
    withCalendar: { type: Boolean, attribute: 'with-calendar' },
    shortcuts: { type: Boolean },
    contact: {},
    search: { state: true },
    group: { state: true },
    selected: { state: true },
    pane: { state: true },
    mode: { state: true },
    notice: { state: true },
    deleting: { state: true },
    moving: { state: true },
    grouping: { state: true },
    working: { state: true },
    chosen: { state: true },
    progress: { state: true },
  };

  static override styles = [noticeStyles, paneStyles, spokenOnlyStyles, css`
    :host {
      display: block;
      container: nm-contacts / inline-size;
    }
    .layout {
      display: grid;
      grid-template-rows: minmax(0, 1fr) auto;
      block-size: 100%;
      --list: clamp(16rem, 34%, 22rem);
    }
    /* What concerns the list is as wide as it, and in its heading: nothing of it is over the contact. */
    .browse {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      margin-block-end: 0.75rem;
    }
    .search {
      flex: 1 1 11rem;
    }
    label {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 0.125rem;
    }
    label.check {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      min-block-size: 1.75rem;
    }
    .toolbar > label {
      flex: 1 1 100%;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      min-inline-size: 0;
    }
    .toolbar select {
      flex: 1;
      min-inline-size: 0;
    }
    .list-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.125rem;
    }
    .list-actions > button:not(.only-icon) {
      padding-inline: 0.5rem;
    }
    .show-options {
      anchor-name: --nm-options;
    }
    #display-options {
      position-anchor: --nm-options;
      inline-size: min(20rem, 100vw - 2rem);
    }
    #display-options > div {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 0.75rem;
    }
    .panes {
      display: grid;
      grid-template-columns: var(--list) minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
      gap: 1rem;
      min-block-size: 0;
    }
    nm-contact-list {
      flex: 1;
      min-block-size: 0;
    }
    .back {
      display: none;
    }
    .contact-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem;
      margin-block-end: 0.75rem;
    }
    nm-contact-view {
      margin-block-end: 1rem;
    }
    dialog {
      max-inline-size: min(36rem, 90vw);
    }
    dialog .contact-actions {
      gap: 0.5rem;
      margin-block: 1rem 0;
    }
    .several h2 {
      margin-block: 0 0.5rem;
    }
    .several > p {
      margin-block: 0 0.75rem;
    }
    .group-choices {
      display: grid;
      gap: 0.25rem;
      max-block-size: 50vh;
      overflow-y: auto;
      margin-block-end: 0.5rem;
    }
    @container nm-contacts (inline-size < 40rem) {
      .panes {
        grid-template-columns: minmax(0, 1fr);
      }
      .dropdown {
        inset: 0;
        margin: auto;
        position-area: none;
      }
      .panes:not([data-several])[data-pane='list'] .contact,
      .panes:not([data-several])[data-pane='contact'] .browse {
        display: none;
      }
      /* What is done with several is under the list that they are chosen in. */
      .panes[data-several] {
        grid-template-rows: minmax(8rem, 1fr) auto;
        gap: 0.5rem;
      }
      .panes[data-several] .back {
        display: none;
      }
      .back {
        display: inline-flex;
        margin-block-end: 0.5rem;
        margin-inline-start: -0.5rem;
        padding-inline: 0.5rem;
      }
    }
    /* On paper, the contact alone, if one is shown (R-UX-31). */
    @media print {
      .layout,
      .panes {
        display: block;
        block-size: auto;
      }
      .toolbar,
      .notice,
      .contact-actions,
      .back,
      nm-contact-list > .list-actions,
      .panes[data-pane='contact'] .browse,
      .panes[data-pane='list'] .contact {
        display: none;
      }
    }
  `];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** Where map links lead; none when undefined. */
  declare mapLinks: MapLinks | undefined;
  /** The region whose habits dates follow; the browser's by default. */
  declare locale: string | undefined;
  /** The zone to show the times of events in until the user chooses one; the browser's when undefined. */
  declare timeZone: string | undefined;
  /** The host shows the calendar too, and answers `nm-event-request`. */
  declare withCalendar: boolean;
  /** The host has the keys of the commands (`SHORTCUTS`): the buttons name theirs. The element takes none by itself. */
  declare shortcuts: boolean;
  /** The contact to show at first, by its key. */
  declare contact: string | undefined;
  declare search: string;
  declare group: string | undefined;
  declare selected: string | undefined;
  /** The pane shown when only one fits. */
  declare pane: 'list' | 'contact';
  declare mode: Mode;
  declare notice: Notice | undefined;
  /** The confirmation of a deletion is open. */
  declare deleting: boolean;
  /** The confirmation of a move is open, with the address book chosen as its target. */
  declare moving: string | undefined;
  /** The groups dialog is open: the boxes that the user touched, by the `id` of the group, and the name of a new one. */
  declare grouping: { readonly changes: ReadonlyMap<string, boolean>; readonly added: string } | undefined;
  /** A deletion, a move or a change of groups runs; shown after a while (5.4). */
  declare working: 'no' | 'quiet' | 'shown';
  /** The contacts chosen, when the user chooses several. */
  declare chosen: ReadonlySet<string> | undefined;
  declare progress: Progress | undefined;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  /** What takes the focus once rendered, if nothing has it. */
  #focusOn: string | undefined;
  readonly #undo = new UndoController(this, (change, undone) => { this.#undone(change, undone); });
  readonly #said = new SaidOnceDrawn(this);

  constructor() {
    super();
    new ModalDialogs(this, 'nm-contact-list');
    this.mapLinks = undefined;
    this.withCalendar = false;
    this.shortcuts = false;
    this.contact = undefined;
    this.search = '';
    this.group = undefined;
    this.selected = undefined;
    this.pane = 'list';
    this.mode = { kind: 'view' };
    this.notice = undefined;
    this.deleting = false;
    this.chosen = undefined;
    this.progress = undefined;
    this.moving = undefined;
    this.grouping = undefined;
    this.working = 'no';
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    if (changed.has('mode') && this.mode.kind !== 'view') {
      defineLater(this.mode.kind === 'duplicates' ? 'nm-duplicates' : 'nm-contact-editor').catch((error: unknown) => {
        if (this.mode.kind === 'duplicates') {
          this.pane = 'list';
          this.#focusOn = '.duplicates';
        }
        this.mode = { kind: 'view' };
        this.notice = failureNotice(error);
      });
    }
    // Another contact is read from its top.
    if (changed.has('selected')) this.renderRoot.querySelector('.contact > div')?.scrollTo(0, 0);
    // The list is where the user went back to, when only one of the two fits.
    const left = changed.has('pane') && this.pane === 'list';
    if (changed.has('selected') || left) {
      this.dispatchEvent(new CustomEvent<ContactChangeDetail>('nm-contact-change', { bubbles: true, composed: true, detail: { contact: left ? undefined : this.selected } }));
    }
    // What had the focus gave way to something else: an editor to the contact, a deleted contact to the list.
    const target = this.#focusOn;
    if (target === undefined || this.renderRoot.querySelector('dialog') !== null) return;
    this.#focusOn = undefined;
    // It may not be there: a contact that is read-only or no longer shown has no action, and a narrow screen has one pane.
    for (const selector of [target, '.contact-actions button', '.back', 'nm-contact-list', 'input[type="search"]']) {
      if (focusedElement() !== null) return;
      this.renderRoot.querySelector<HTMLElement>(selector)?.focus();
    }
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (!this.hasUpdated && this.contact !== undefined && this.session?.contacts?.get(this.contact) !== undefined) {
      this.selected = this.contact;
      this.pane = 'contact';
    }
    // What was said, and can be taken back, is the business of the account that has left.
    if (this.#state.state?.status !== 'signed-in') {
      this.notice = undefined;
      this.chosen = undefined;
    }
    // A group that no longer exists: every contact again.
    const group = this.group;
    const directory = this.session?.contacts;
    if (group !== undefined && directory !== undefined && directory.members(group, this.#messages().locale) === undefined) {
      this.group = undefined;
    }
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  override render() {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const t = this.#messages();
    const { session } = this;
    const preferences = state.contactPreferences;
    const groups = session?.contacts?.groups(t.locale) ?? [];
    const busy = this.working === 'no' ? 'false' : 'true';
    return html`<div class="layout">
      <div class="panes" data-pane=${this.pane} ?data-several=${this.chosen !== undefined}>
        <div class="browse">
          <div class="toolbar" part="toolbar">
            <div class="search">
              ${icon('search')}
              <input type="search" aria-label=${t.format('contacts.search')} placeholder=${t.format('contacts.search')} .value=${this.search} title=${tipOf(t, this.shortcuts, 'search')} aria-keyshortcuts=${keyOf(this.shortcuts, 'search')} @input=${this.#searched} />
            </div>
            ${this.#newCollection() === undefined || this.mode.kind !== 'view'
              ? nothing
              : html`<button type="button" class="primary new" title=${tipOf(t, this.shortcuts, 'new')} aria-keyshortcuts=${keyOf(this.shortcuts, 'new')} @click=${() => { this.#create(); }}>${icon('plus')}${t.format('contacts.new')}</button>`}
            ${groups.length === 0
              ? nothing
              : html`<label
                  >${t.format('contacts.group')}
                  <select title=${t.format('contacts.group.hint')} @change=${this.#groupChosen}>
                    <option value="" ?selected=${this.group === undefined}>${t.format('contacts.group.all')}</option>
                    ${groups.map(
                      (group) =>
                        html`<option value=${group.id} ?selected=${group.id === this.group}>
                          ${t.format('contacts.group.option', { name: group.name, size: group.size })}
                        </option>`,
                    )}
                  </select>
                </label>`}
          </div>
          <nm-contact-list
            .session=${this.session}
            .messages=${t}
            .search=${this.search}
            .group=${this.group}
            .selected=${this.selected}
            .chosen=${this.chosen}
            several
            @nm-contacts-choose=${this.#severalChosen}
            @nm-contact-select=${this.#chosen}
            @nm-contact-open=${this.#opened}
          >
            <slot name="first" slot="first"></slot>
            <div slot="actions" class="list-actions">
              ${this.chosen === undefined
                ? html`${(session?.contacts?.collections().length ?? 0) === 0
                      ? nothing
                      : html`<button type="button" class="quiet export-list" aria-disabled=${busy} aria-label=${t.format('contacts.export-list')} title=${t.format('contacts.export-list.hint')} @click=${this.#exportList}>${t.format('contacts.export')}</button>`}
                    ${this.#firstWritable() === undefined
                      ? nothing
                      : html`<button type="button" class="quiet duplicates" aria-disabled=${busy} title=${t.format('contacts.duplicates.hint')} @click=${this.#findDuplicates}>${t.format('contacts.duplicates')}</button>`}
                    ${(session?.contacts?.collections().length ?? 0) === 0
                      ? nothing
                      : html`<button type="button" class="quiet only-icon select-several" aria-label=${t.format('contacts.several')} title=${t.format('contacts.several')} @click=${this.#startChoosing}>${icon('several')}</button>`}
                    <button type="button" class="quiet only-icon show-options" popovertarget="display-options" @focusout=${closeBehindFocus} aria-label=${t.format('contacts.options')} title=${t.format('contacts.options')}>
                      ${icon('options')}
                    </button>
                    ${this.#options(t, preferences)}`
                : html`<button type="button" class="quiet select-all" @click=${this.#chooseAll}>${t.format('contacts.several.all')}</button>
                    <button type="button" class="quiet end-several" @click=${this.#stopChoosing}>${t.format('contacts.several.end')}</button>`}
            </div>
          </nm-contact-list>
        </div>
        <div class="contact pane">
          <div>
            <button type="button" class="quiet back" @click=${this.#back}>${icon('previous')}${t.format('contacts.back')}</button>
            ${this.chosen !== undefined ? this.#severalPane(t, this.chosen) : this.mode.kind === 'view' ? this.#viewPane(t) : this.mode.kind === 'duplicates' ? this.#duplicatesPane(t) : this.#editorPane(t)}
          </div>
        </div>
      </div>
      ${noticePanel(t, this, this.#undo)}${this.#said.region()}
    </div>`;
  }

  #options(t: Messages, preferences: ContactPreferences) {
    return html`<div id="display-options" class="dropdown" popover role="group" aria-label=${t.format('contacts.options')} @focusout=${closeBehindFocus}>
      <div>
        <label
          >${t.format('contacts.name-order')}
          <select
            @change=${(event: Event) => {
              this.#prefer({ nameOrder: (event.target as HTMLSelectElement).value as NameOrder });
            }}
          >
            ${NAME_ORDERS.map((order) => html`<option value=${order} ?selected=${order === preferences.nameOrder}>${t.format(`contacts.name-order.${order}`)}</option>`)}
          </select>
        </label>
        <label
          >${t.format('contacts.sort-by')}
          <select
            @change=${(event: Event) => {
              this.#prefer({ sortBy: (event.target as HTMLSelectElement).value as SortOrder });
            }}
          >
            ${SORT_ORDERS.map((order) => html`<option value=${order} ?selected=${order === preferences.sortBy}>${t.format(`contacts.sort-by.${order}`)}</option>`)}
          </select>
        </label>
        <label class="check"
          ><input
            type="checkbox"
            .checked=${preferences.groupByCompany}
            @change=${(event: Event) => {
              this.#prefer({ groupByCompany: (event.target as HTMLInputElement).checked });
            }}
          />${t.format('contacts.group-by-company')}</label
        >
      </div>
    </div>`;
  }

  /** The address book a new contact goes to: the chosen contact's, if it may be written, else the first shown that may be. */
  #newCollection(): string | undefined {
    const entry = this.selected === undefined ? undefined : this.session?.contacts?.get(this.selected);
    return entry !== undefined && this.session?.canWrite(entry.collection) === true ? entry.collection : this.#firstWritable();
  }

  /** The first address book shown that the account may write. */
  #firstWritable(): string | undefined {
    const state = this.#state.state;
    const session = this.session;
    if (state?.status !== 'signed-in' || session === undefined) return undefined;
    const book = state.collections.find((c) => c.kind === 'addressbook' && isShown(state.shown, c) && session.canWrite(hrefKey(c.url)));
    return book === undefined ? undefined : hrefKey(book.url);
  }

  #viewPane(t: Messages) {
    const entry = this.selected === undefined ? undefined : this.session?.contacts?.get(this.selected);
    return html`${entry === undefined || entry.unreadable ? nothing : this.#actionsOf(t, entry)}
      <nm-contact-view .session=${this.session} .messages=${t} .mapLinks=${this.mapLinks} .locale=${this.locale} .timeZone=${this.timeZone} .withCalendar=${this.withCalendar} .contact=${this.selected}></nm-contact-view>
      ${entry === undefined ? nothing : this.#dialogsOf(t, entry)}`;
  }

  /** What can be done with the contact chosen. */
  #actionsOf(t: Messages, entry: ContactEntry) {
    const busy = this.working === 'no' ? 'false' : 'true';
    const { session } = this;
    const meeting = this.#mayMeet(entry)
      ? html`<button type="button" class="quiet new-event" title=${t.format('contacts.new-event.hint')} @click=${() => { this.#meet(entry); }}>${t.format('event.new')}</button>`
      : nothing;
    const exported = html`<button type="button" class="quiet export" title=${t.format('contacts.export.hint')} aria-disabled=${busy} @click=${this.#exportOne}>${t.format('contacts.export')}</button>`;
    if (session?.canWrite(entry.collection) !== true) return html`<div class="contact-actions">${meeting} ${exported}</div>`;
    const filtered = this.group === undefined ? undefined : session.contacts?.groups(t.locale).find((g) => g.id === this.group);
    const removable = filtered !== undefined && session.contacts?.members(filtered.id, t.locale)?.has(entry.id) === true;
    return html`<div class="contact-actions">
      <button type="button" class="edit" title=${tipOf(t, this.shortcuts, 'edit')} aria-keyshortcuts=${keyOf(this.shortcuts, 'edit')} @click=${this.#edit}>${t.format('contacts.edit')}</button>
      ${meeting}
      <button type="button" class="quiet groups" title=${t.format('contacts.groups.hint')} aria-disabled=${busy} @click=${this.#askGroups}>${t.format('contacts.groups')}</button>
      ${removable
        ? html`<button type="button" class="quiet leave-group" aria-disabled=${busy} @click=${() => this.#leave(filtered.name)}>
            ${t.format('contacts.groups.remove', { group: filtered.name })}
          </button>`
        : nothing}
      ${session.moveTargets(entry.collection).length > 0
        ? html`<button type="button" class="quiet move" title=${t.format('contacts.move.hint')} aria-disabled=${busy} @click=${this.#askMove}>${t.format('contacts.move')}</button>`
        : nothing}
      ${exported}
      <button type="button" class="quiet danger delete" title=${tipOf(t, this.shortcuts, 'delete')} aria-keyshortcuts=${keyOf(this.shortcuts, 'delete')} aria-disabled=${busy} @click=${this.#askDelete}>${t.format('contacts.delete')}</button>
    </div>`;
  }

  /** What an action on the contact chosen asks first. */
  #dialogsOf(t: Messages, entry: ContactEntry) {
    return html`${this.deleting ? this.#deleteDialog(t, entry.collection) : nothing}
      ${this.moving === undefined ? nothing : this.#moveDialog(t, entry.collection, this.moving)}
      ${this.grouping === undefined ? nothing : this.#groupsDialog(t, [entry.id], this.grouping)}`;
  }

  /** What can be done with the contacts chosen, in the place of one (5.2, R-PROTO-45). */
  #severalPane(t: Messages, chosen: ReadonlySet<string>) {
    const ids = [...chosen];
    const writable = this.#writable(ids);
    const busy = this.working === 'no' ? 'false' : 'true';
    const movable = writable.length > 0 && this.#targetsOf(writable).length > 0;
    return html`<section class="several" aria-labelledby="several-heading">
      <h2 id="several-heading" tabindex="-1">${t.format('contacts.several.count', { count: ids.length })}</h2>
      ${ids.length === 0
        ? html`<p>${t.format('contacts.several.none')}</p>`
        : html`<p class="names">${this.#namesOf(ids)}</p>
            ${writable.length === ids.length ? nothing : html`<p class="only-read">${t.format('contacts.several.read-only', { count: ids.length - writable.length })}</p>`}
            <div class="contact-actions">
              ${writable.length === 0
                ? nothing
                : html`<button type="button" class="quiet groups" aria-disabled=${busy} @click=${this.#askGroups}>${t.format('contacts.groups')}</button>`}
              ${movable ? html`<button type="button" class="quiet move" aria-disabled=${busy} @click=${this.#askMove}>${t.format('contacts.move')}</button>` : nothing}
              <button type="button" class="quiet export" aria-disabled=${busy} @click=${this.#exportChosen}>${t.format('contacts.export')}</button>
              ${writable.length === 0
                ? nothing
                : html`<button type="button" class="quiet danger delete" title=${tipOf(t, this.shortcuts, 'delete')} aria-keyshortcuts=${keyOf(this.shortcuts, 'delete')} aria-disabled=${busy} @click=${this.#askDelete}>${t.format('contacts.delete')}</button>`}
            </div>`}
      ${this.deleting ? this.#deleteSeveral(t, writable) : nothing}
      ${this.moving === undefined ? nothing : this.#moveSeveral(t, writable, this.moving)}
      ${this.grouping === undefined ? nothing : this.#groupsDialog(t, writable, this.grouping)}
    </section>`;
  }

  /** Those of the contacts that the account may change. */
  #writable(ids: readonly string[]): readonly string[] {
    const { session } = this;
    return ids.filter((id) => {
      const entry = session?.contacts?.get(id);
      return entry !== undefined && session?.canWrite(entry.collection) === true;
    });
  }

  /** The address books that some of the contacts can be moved to. */
  #targetsOf(ids: readonly string[]) {
    const { session } = this;
    const sources = new Set(ids.flatMap((id) => session?.contacts?.get(id)?.collection ?? []));
    return [...new Map([...sources].flatMap((source) => (session?.moveTargets(source) ?? []).map((book) => [hrefKey(book.url), book] as const))).values()];
  }

  /** The first names, and that there are others; their number is always told beside. */
  #namesOf(ids: readonly string[]): string {
    const names = ids.slice(0, NAMED).map((id) => this.#nameOf(id));
    const more = ids.length > NAMED;
    return new Intl.ListFormat(this.#messages().locale, { type: more ? 'unit' : 'conjunction' }).format(more ? [...names, '…'] : names);
  }

  /** Whether the contact can be invited to a new event (5.2): by an address, where a calendar can be written. */
  #mayMeet(entry: ContactEntry | undefined): entry is ContactEntry {
    const state = this.#state.state;
    return (
      this.withCalendar &&
      entry?.email !== undefined &&
      mailAddress(entry.email) !== undefined &&
      state?.status === 'signed-in' &&
      state.collections.some((collection) => collection.eventCalendar && this.session?.canWrite(hrefKey(collection.url)) === true)
    );
  }

  #meet(entry: ContactEntry): void {
    const address = mailAddress(entry.email ?? '');
    if (address !== undefined) requestEvent(this, { people: [{ name: displayName(entry, 'formatted') ?? '', address }] });
  }

  #editorPane(t: Messages) {
    const mode = this.mode;
    return html`<nm-contact-editor
      .session=${this.session}
      .messages=${t}
      .contact=${mode.kind === 'edit' ? mode.id : undefined}
      .collection=${mode.kind === 'new' ? mode.collection : undefined}
      .person=${mode.kind === 'new' ? mode.person : undefined}
      .locale=${this.locale}
      @nm-contact-saved=${this.#saved}
      @nm-contact-closed=${this.#closed}
    ></nm-contact-editor>`;
  }

  #duplicatesPane(t: Messages) {
    return html`<nm-duplicates .session=${this.session} .messages=${t} .mapLinks=${this.mapLinks} .locale=${this.locale}></nm-duplicates>`;
  }

  #nameOf(id: string): string {
    const state = this.#state.state;
    const entry = this.session?.contacts?.get(id);
    const order = state?.status === 'signed-in' ? state.contactPreferences.nameOrder : 'formatted';
    return (entry === undefined ? undefined : displayName(entry, order)) ?? this.#messages().format('contact-list.no-name');
  }

  /** The name of an address book as listed, empty when it is not. */
  #bookName(collection: string): string {
    const state = this.#state.state;
    const book = state?.status === 'signed-in' ? state.collections.find((c) => hrefKey(c.url) === collection) : undefined;
    return book === undefined ? '' : collectionName(book);
  }

  #deleteSeveral(t: Messages, ids: readonly string[]) {
    return html`<dialog aria-labelledby="delete-question" aria-describedby="delete-names" @cancel=${this.#keep}>
      <p id="delete-question">${t.format('contacts.several.delete', { count: ids.length })}</p>
      <p id="delete-names">${this.#namesOf(ids)}</p>
      <div class="contact-actions">
        <button type="button" class="primary danger confirm-delete" @click=${() => this.#deleteAll(ids)}>${t.format('contacts.delete.confirm')}</button>
        <button type="button" autofocus @click=${this.#keep}>${t.format('contacts.delete.cancel')}</button>
      </div>
    </dialog>`;
  }

  #moveSeveral(t: Messages, ids: readonly string[], target: string) {
    const directory = this.session?.contacts;
    const moved = ids.filter((id) => directory?.get(id)?.collection !== target);
    const groups = [...new Set(moved.flatMap((id) => (directory?.cardGroupsOf(id, t.locale) ?? []).map(({ name }) => name)))];
    return html`<dialog aria-labelledby="move-question" @cancel=${this.#keepHere}>
      <p id="move-question">${t.format('contacts.several.move', { count: moved.length })}</p>
      <label
        >${t.format('contacts.move.target')}
        <select class="move-target" autofocus @change=${this.#targetChosen}>
          ${this.#targetsOf(ids).map((c) => html`<option value=${hrefKey(c.url)} ?selected=${hrefKey(c.url) === target}>${collectionName(c)}</option>`)}
        </select>
      </label>
      ${groups.length === 0 ? nothing : html`<p>${t.format('contacts.several.move.groups', { groups: new Intl.ListFormat(t.locale, { type: 'conjunction' }).format(groups) })}</p>`}
      <div class="contact-actions">
        <button type="button" class="primary confirm-move" @click=${() => this.#moveAll(moved, target)}>${t.format('contacts.move.confirm')}</button>
        <button type="button" @click=${this.#keepHere}>${t.format('contacts.move.cancel')}</button>
      </div>
    </dialog>`;
  }

  #deleteDialog(t: Messages, collection: string) {
    const id = this.selected ?? '';
    return html`<dialog aria-labelledby="delete-question" @cancel=${this.#keep}>
      <p id="delete-question">${t.format('contacts.delete.question', { name: this.#nameOf(id), book: this.#bookName(collection) })}</p>
      <div class="contact-actions">
        <button type="button" class="primary danger confirm-delete" @click=${this.#delete}>${t.format('contacts.delete.confirm')}</button>
        <button type="button" autofocus @click=${this.#keep}>${t.format('contacts.delete.cancel')}</button>
      </div>
    </dialog>`;
  }

  /**
   * The confirmation of a move (R-PROTO-34), which names what is lost (5.4):
   * the groups that only group cards of the contact's own address book give
   * it (R-DATA-12).
   */
  #moveDialog(t: Messages, collection: string, target: string) {
    const session = this.session;
    const id = this.selected ?? '';
    const targets = session?.moveTargets(collection) ?? [];
    const groups = session?.contacts?.cardGroupsOf(id, t.locale) ?? [];
    const book = this.#bookName(collection);
    return html`<dialog aria-labelledby="move-question" @cancel=${this.#keepHere}>
      <p id="move-question">${t.format('contacts.move.question', { name: this.#nameOf(id), book })}</p>
      <label
        >${t.format('contacts.move.target')}
        <select class="move-target" autofocus @change=${this.#targetChosen}>
          ${targets.map((c) => html`<option value=${hrefKey(c.url)} ?selected=${hrefKey(c.url) === target}>${collectionName(c)}</option>`)}
        </select>
      </label>
      ${groups.length === 0
        ? nothing
        : html`<p>
            ${t.format('contacts.move.groups', {
              count: groups.length,
              groups: new Intl.ListFormat(t.locale, { type: 'conjunction' }).format(groups.map((group) => group.name)),
              book,
            })}
          </p>`}
      <div class="contact-actions">
        <button type="button" class="primary confirm-move" @click=${this.#move}>${t.format('contacts.move.confirm')}</button>
        <button type="button" @click=${this.#keepHere}>${t.format('contacts.move.cancel')}</button>
      </div>
    </dialog>`;
  }

  /** Whether the contacts are in a group: all of them, none, or some (`undefined`). */
  #memberOf(ids: readonly string[], group: string): boolean | undefined {
    const members = this.session?.contacts?.members(group, this.#messages().locale);
    const count = ids.filter((id) => members?.has(id) === true).length;
    return count === ids.length ? true : count === 0 ? false : undefined;
  }

  /**
   * The groups of one contact, or of several (R-DATA-12): one box for each
   * group of the list, and a field for a new one. The box of a group that
   * holds some of them has a third state, which leaves it so.
   */
  #groupsDialog(t: Messages, ids: readonly string[], grouping: { readonly changes: ReadonlyMap<string, boolean>; readonly added: string }) {
    const groups = this.session?.contacts?.groups(t.locale) ?? [];
    const stateOf = (id: string) => grouping.changes.get(id) ?? this.#memberOf(ids, id);
    const toggle = (id: string) => {
      const changes = new Map(grouping.changes);
      // From some to all, to none, and back to some.
      if (stateOf(id) === false && this.#memberOf(ids, id) === undefined) changes.delete(id);
      else changes.set(id, stateOf(id) !== true);
      this.grouping = { ...grouping, changes };
    };
    return html`<dialog aria-labelledby="groups-heading" aria-describedby=${groups.length === 0 ? 'no-groups' : nothing} @cancel=${this.#closeGroups}>
      <p id="groups-heading">${this.chosen === undefined ? t.format('contacts.groups.heading', { name: this.#nameOf(ids[0] ?? '') }) : t.format('contacts.several.groups', { count: ids.length })}</p>
      <form role="none" @submit=${this.#saveGroups}>
        ${groups.length === 0
          ? html`<p id="no-groups">${t.format('contacts.groups.none')}</p>`
          : html`<div class="group-choices">
              ${groups.map(
                (group) =>
                  html`<label class="check"
                    ><input
                      type="checkbox"
                      .checked=${live(stateOf(group.id) === true)}
                      .indeterminate=${live(stateOf(group.id) === undefined)}
                      @change=${() => {
                        toggle(group.id);
                      }}
                    />${group.name}</label
                  >`,
              )}
            </div>`}
        <label
          >${t.format('contacts.groups.new')}
          <input
            type="text"
            .value=${grouping.added}
            @input=${(event: Event) => {
              this.grouping = { ...grouping, added: (event.target as HTMLInputElement).value };
            }}
          />
        </label>
        <div class="contact-actions">
          <button type="submit" class="save-groups">${t.format('contacts.groups.save')}</button>
          <button type="button" @click=${this.#closeGroups}>${t.format('contacts.groups.cancel')}</button>
        </div>
      </form>
    </dialog>`;
  }

  /** Exports the contacts that the list shows, and with a whole group the cards that make it (R-DATA-50). */
  async #exportList(): Promise<void> {
    const { session, group: id, search } = this;
    const state = this.#state.state;
    const directory = session?.contacts;
    if (session === undefined || state?.status !== 'signed-in' || directory === undefined || this.working !== 'no') return;
    const t = this.#messages();
    const group = id === undefined ? undefined : directory.groups(t.locale).find((candidate) => candidate.id === id);
    const listing = directory.list({ preferences: state.contactPreferences, locale: t.locale, search, ...(id === undefined ? {} : { group: id }) });
    const contacts = listing.rows.flatMap((row) => (row.kind === 'contact' ? [row.entry] : []));
    const cards = search.trim() === '' ? (group?.cards ?? []).flatMap((card) => directory.get(card) ?? []) : [];
    this.notice = undefined;
    await operate(this, async () => {
      this.notice = saveExport(await session.exportItems('addressbook', [...contacts, ...cards]), 'addressbook', group?.name ?? t.format('shell.section.contacts'));
    });
  }

  async #exportOne(): Promise<void> {
    const { session, selected } = this;
    const entry = selected === undefined ? undefined : session?.contacts?.get(selected);
    if (session === undefined || entry === undefined || this.working !== 'no') return;
    this.notice = undefined;
    await operate(this, async () => {
      this.notice = saveExport(await session.exportItems('addressbook', [entry]), 'addressbook', this.#nameOf(entry.id));
    });
  }

  #create(person?: NewContact): void {
    const collection = this.#newCollection();
    if (collection === undefined) return;
    this.notice = undefined;
    this.chosen = undefined;
    this.mode = { kind: 'new', collection, ...(person === undefined ? {} : { person }) };
    this.pane = 'contact';
  }

  /**
   * Shows a contact that the host knows of, from an event for instance. The
   * host first asks (`requestLeave`) whether an editor may be left.
   */
  async showContact(id: string): Promise<void> {
    this.notice = undefined;
    this.chosen = undefined;
    this.mode = { kind: 'view' };
    this.selected = id;
    this.pane = 'contact';
    await this.updateComplete;
    this.renderRoot.querySelector<NmContactView>('nm-contact-view')?.focusName();
  }

  /** Opens the form of a new contact with what the host knows of somebody; nothing is written before the user saves it. */
  async newContact(person: NewContact): Promise<void> {
    await this.updateComplete;
    this.#create(person);
  }

  /** Shows the contacts that may be the same person (R-DATA-73), in the place of the one chosen. */
  async #findDuplicates(): Promise<void> {
    if (this.mode.kind === 'duplicates') {
      this.renderRoot.querySelector<NmDuplicates>('nm-duplicates:defined')?.focusHeading();
      return;
    }
    if (this.working !== 'no') return;
    // Before the editor is asked to close: what its save says stays there.
    this.notice = undefined;
    if (!(await this.#mayLeave())) return;
    this.selected = undefined;
    this.mode = { kind: 'duplicates' };
    this.pane = 'contact';
  }

  #edit(): void {
    if (this.selected === undefined) return;
    this.notice = undefined;
    this.mode = { kind: 'edit', id: this.selected };
    this.pane = 'contact';
  }

  #askDelete(): void {
    if (this.working !== 'no') return;
    this.notice = undefined;
    this.deleting = true;
  }

  #keep(event?: Event): void {
    event?.preventDefault();
    this.deleting = false;
  }

  #askGroups(): void {
    if ((this.selected === undefined && this.chosen === undefined) || this.working !== 'no') return;
    this.notice = undefined;
    this.grouping = { changes: new Map(), added: '' };
  }

  #closeGroups(event?: Event): void {
    event?.preventDefault();
    this.grouping = undefined;
  }

  /** Joins the groups ticked and leaves those unticked (R-DATA-12), a new one included. */
  async #saveGroups(event: Event): Promise<void> {
    event.preventDefault();
    const { session, selected, chosen, grouping } = this;
    this.grouping = undefined;
    const directory = session?.contacts;
    const ids = chosen === undefined ? (selected === undefined ? [] : [selected]) : this.#writable([...chosen]);
    if (session === undefined || directory === undefined || ids.length === 0 || grouping === undefined) return;
    const groups = directory.groups(this.#messages().locale);
    const changes = new Map(groups.flatMap(({ id, name }) => {
      const member = grouping.changes.get(id);
      return member === undefined || member === this.#memberOf(ids, id) ? [] : [[id, { name, member }] as const];
    }));
    // A "new" group that exists already is that group, ticked.
    const added = grouping.added.trim();
    if (added !== '') changes.set(groupKey(added), { name: groups.find(({ id }) => id === groupKey(added))?.name ?? added, member: true });
    if (chosen !== undefined) {
      await this.#actOnSeveral(ids, 'contacts.several.saved', (options) => session.changeGroups(ids, [...changes.values()], options));
      return;
    }
    const name = this.#nameOf(ids[0] ?? '');
    await operate(this, async () => {
      const { left, ended, change } = await session.changeGroups(ids, [...changes.values()]);
      const [failure] = left;
      const cause = ended ?? failure?.cause;
      if (cause !== undefined) throw cause;
      this.notice =
        failure === undefined
          ? { message: 'contacts.groups.saved', args: { name }, alert: false, undo: change }
          : { message: failure.reason === 'read-only' || failure.reason === 'stale' ? `editor.refused.${failure.reason}` : 'contacts.gone', alert: true };
    });
  }

  /** Does what the button of a command does, for a host that has keys for them (R-UX-16); false when there is nothing of it to do. */
  command(command: Command): boolean {
    if (this.renderRoot.querySelector('dialog') !== null) return false;
    switch (command) {
      case 'search':
        return enter(this.renderRoot.querySelector('.search input'));
      case 'new':
        return press(this.renderRoot.querySelector<HTMLElement>('.toolbar .new'));
      case 'edit':
      case 'delete':
        return press(this.renderRoot.querySelector<HTMLElement>(`.contact-actions .${command}`));
      case 'later':
      case 'earlier':
        return this.mode.kind === 'view' && this.#list()?.step(command === 'later' ? 1 : -1) === true;
      case 'cancel':
        return press(this.renderRoot.querySelector<HTMLElement>('.end-several')) || this.renderRoot.querySelector<NmContactEditor>('nm-contact-editor:defined')?.cancel() === true;
      default:
        return false;
    }
  }

  // ----- Several contacts (R-PROTO-45) -----

  async #startChoosing(): Promise<void> {
    if (this.working !== 'no') return;
    this.notice = undefined;
    if (!(await this.#mayLeave())) return;
    this.chosen = new Set();
    this.pane = 'list';
    await this.updateComplete;
    this.#list()?.focus();
  }

  #stopChoosing(): void {
    this.chosen = undefined;
    this.#focusOn = '.select-several';
  }

  #chooseAll(): void {
    this.#list()?.chooseAll();
  }

  #list(): NmContactList | null {
    return this.renderRoot.querySelector<NmContactList>('nm-contact-list');
  }

  /** The list has begun already: an editor that the user does not leave takes the choice back. */
  async #severalChosen({ detail: { contacts } }: CustomEvent<ContactsChooseDetail>): Promise<void> {
    if (contacts !== undefined && this.chosen === undefined) {
      this.notice = undefined;
      if (!(await this.#mayLeave())) {
        const list = this.#list();
        if (list !== null) list.chosen = undefined;
        return;
      }
      this.pane = 'list';
    }
    this.chosen = contacts;
  }

  /** Runs an action on several contacts, then says what was done, what was not and why; those of whom it was not stay chosen. */
  async #actOnSeveral(ids: readonly string[], done: MessageKey, action: (options: ReturnType<typeof stoppable>) => Promise<WithChange<SeveralReport>>, args: MessageArguments = {}): Promise<void> {
    const { session } = this;
    const t = this.#messages();
    const names = new Map(ids.map((id) => [id, this.#nameOf(id)]));
    await operate(this, async () => {
      const report = await action(stoppable(this));
      const rest = new Set([...report.left.map(({ id }) => id), ...report.untried]);
      const left = LEFT_REASONS.flatMap((reason) => {
        const who = report.left.filter((one) => one.reason === reason).map(({ id }) => names.get(id) ?? '');
        if (who.length === 0) return [];
        const shown = who.length > NAMED ? [...who.slice(0, NAMED), `… (${new Intl.NumberFormat(t.locale).format(who.length)})`] : who;
        return [t.format(`contacts.several.left.${reason}`, { names: new Intl.ListFormat(t.locale, { type: 'unit' }).format(shown) })];
      });
      if (report.untried.length > 0) left.push(t.format('contacts.several.untried', { count: report.untried.length }));
      const error = report.ended?.kind === 'aborted' ? undefined : (report.ended ?? report.left.find(({ cause }) => cause !== undefined)?.cause);
      const nothingDone = report.done.length === 0 && report.ended !== undefined && error !== undefined;
      this.notice = {
        message: nothingDone ? diagnose(error).message : done,
        args: nothingDone ? {} : { ...args, count: report.done.length },
        alert: left.length > 0,
        ...(error === undefined ? {} : { error, advice: report.ended !== undefined }),
        undo: report.change,
        left,
      };
      const listed = session?.contacts;
      const kept = [...rest].filter((id) => listed?.get(id) !== undefined);
      this.chosen = kept.length === 0 ? undefined : new Set(kept);
      if (kept.length === 0) {
        // The contact that was open may have gone with them.
        if (this.selected !== undefined && listed?.get(this.selected) === undefined) this.selected = undefined;
        this.#focusOn = 'nm-contact-list';
      }
    });
  }

  async #deleteAll(ids: readonly string[]): Promise<void> {
    const { session } = this;
    this.deleting = false;
    if (session !== undefined) await this.#actOnSeveral(ids, 'contacts.several.deleted', (options) => session.deleteContacts(ids, options));
  }

  async #moveAll(ids: readonly string[], target: string): Promise<void> {
    const { session } = this;
    this.moving = undefined;
    if (session !== undefined) await this.#actOnSeveral(ids, 'contacts.several.moved', (options) => session.moveContacts(ids, target, options), { book: this.#bookName(target) });
  }

  async #exportChosen(): Promise<void> {
    const { session, chosen } = this;
    const entries = [...(chosen ?? [])].flatMap((id) => session?.contacts?.get(id) ?? []);
    if (session === undefined || entries.length === 0 || this.working !== 'no') return;
    this.notice = undefined;
    await operate(this, async () => {
      this.notice = saveExport(await session.exportItems('addressbook', entries), 'addressbook', this.#messages().format('shell.section.contacts'));
    });
  }

  /** Takes the contact out of the group the list shows (R-DATA-12). */
  async #leave(group: string): Promise<void> {
    const session = this.session;
    const id = this.selected;
    if (session === undefined || id === undefined || this.working !== 'no') return;
    const name = this.#nameOf(id);
    this.notice = undefined;
    await operate(this, async () => {
      const outcome = await session.setMembership(id, group, false);
      // The button that had the focus is there only for a member.
      this.#focusOn = '.contact-actions button';
      this.notice = outcome.status === 'gone' ? { message: 'contacts.gone', alert: true } : { message: 'contacts.groups.removed', args: { name, group }, alert: false, undo: outcome.change };
    });
  }

  #askMove(): void {
    const [first] = this.#targetsOf(this.chosen === undefined ? (this.selected === undefined ? [] : [this.selected]) : this.#writable([...this.chosen]));
    if (first === undefined || this.working !== 'no') return;
    this.notice = undefined;
    this.moving = hrefKey(first.url);
  }

  #targetChosen(event: Event): void {
    this.moving = (event.target as HTMLSelectElement).value;
  }

  #keepHere(event?: Event): void {
    event?.preventDefault();
    this.moving = undefined;
  }

  async #delete(): Promise<void> {
    const session = this.session;
    const id = this.selected;
    this.deleting = false;
    if (session === undefined || id === undefined) return;
    const name = this.#nameOf(id);
    await operate(this, async () => {
      const start = await session.startChange(id);
      if (start.status === 'refused') {
        this.notice = { message: `editor.refused.${start.reason}`, alert: true };
        return;
      }
      const outcome = await session.deleteContact(start.collection, start.object);
      if (outcome.status === 'deleted') {
        this.notice = { message: 'contacts.deleted', args: { name }, alert: false, undo: outcome.change };
        this.#gone(id);
      } else {
        // Nothing deleted: the view shows the newer version (R-UX-7).
        this.notice = { message: 'contacts.delete.changed', alert: true };
      }
    });
  }

  /** The contact is no longer there to show: the list again, unless another one was opened while the server answered. */
  #gone(id: string): void {
    if (this.selected !== id) return;
    this.selected = undefined;
    this.pane = 'list';
    this.#focusOn = 'nm-contact-list';
  }

  /** Moves the contact to the chosen address book (R-PROTO-34); the selection follows it there when that one is listed. */
  async #move(): Promise<void> {
    const session = this.session;
    const id = this.selected;
    const target = this.moving;
    this.moving = undefined;
    if (session === undefined || id === undefined || target === undefined) return;
    const name = this.#nameOf(id);
    const targetName = this.#bookName(target);
    await operate(
      this,
      async () => {
        const start = await session.startChange(id);
        if (start.status === 'refused') {
          this.notice = { message: `editor.refused.${start.reason}`, alert: true };
          return;
        }
        const book = this.#bookName(start.collection);
        const outcome = await session.moveContact(start.collection, start.object, target);
        switch (outcome.status) {
          case 'moved': {
            const moved = hrefKey(writtenUrl(outcome.written));
            const listed = session.contacts?.get(moved) !== undefined;
            this.notice = { message: listed ? 'contacts.moved' : 'contacts.moved.hidden', args: { name, book: targetName }, alert: false, undo: outcome.change };
            if (!listed) this.#gone(id);
            else if (this.selected === id) {
              this.selected = moved;
              this.#focusOn = '.contact-actions button';
            }
            break;
          }
          case 'copied':
            this.notice = { message: 'contacts.move.copied', args: { name, target: targetName, book }, error: outcome.cause, alert: true };
            break;
          case 'changed':
            // Nothing moved: the view shows the newer version (R-UX-7).
            this.notice = { message: 'contacts.move.changed', alert: true };
            break;
          case 'gone':
            this.notice = { message: 'contacts.move.gone', alert: true };
            this.#gone(id);
            break;
        }
      },
      (failure) => (failure.kind === 'conflict' ? { message: 'contacts.move.refused', args: { target: targetName }, error: failure, alert: true } : undefined),
    );
  }

  #saved(event: CustomEvent<ContactSavedDetail>): void {
    const { id, merged, stale, change } = event.detail;
    this.mode = { kind: 'view' };
    this.selected = id;
    this.#focusOn = '.contact-actions button';
    this.notice = { message: stale ? 'contacts.saved.stale' : merged ? 'contacts.saved.merged' : 'contacts.saved', alert: false, undo: change };
  }

  /** The contact is back as it was, and shown; one that had been created is gone. Of several, none is shown in the place of another. */
  #undone({ before, several }: UndoableChange, undone: boolean): void {
    if (undone && several === undefined) {
      this.selected = before && hrefKey(before.url);
      this.pane = before === undefined ? 'list' : 'contact';
    }
    this.#focusOn = this.pane === 'list' || this.selected === undefined ? 'nm-contact-list' : '.contact-actions button';
    this.requestUpdate();
  }

  #closed(): void {
    // Orca 46 takes the first button of the contact for known as soon as the form is gone, and says nothing of it.
    if (this.mode.kind === 'edit') this.#said.say(this.#nameOf(this.mode.id));
    if (this.mode.kind === 'new') this.pane = 'list';
    this.#focusOn = this.mode.kind === 'new' ? '.new' : '.contact-actions button';
    this.mode = { kind: 'view' };
  }

  /** The list moved its selection before asking; the user kept editing, so it moves back. */
  #restoreSelection(): void {
    const list = this.renderRoot.querySelector<HTMLElement & { selected: string | undefined }>('nm-contact-list');
    if (list !== null) list.selected = this.selected;
  }

  /** What is open in the place of the contact, and may hold something that is not on the server yet. */
  #open(): NmContactEditor | NmDuplicates | null {
    return this.renderRoot.querySelector<NmContactEditor | NmDuplicates>('nm-contact-editor:defined, nm-duplicates:defined');
  }

  /**
   * Asks before unsaved changes of the editor are lost (5.4): resolves true
   * at once without any, else true when the user discards them and false
   * when the user keeps editing. A save under way is waited for.
   */
  requestLeave(): Promise<boolean> {
    return this.#mayLeave();
  }

  /** Whether the contact pane may change: always, unless the editor holds changes the user wants to keep (5.4), or what was being written failed. */
  async #mayLeave(): Promise<boolean> {
    const { mode } = this;
    if (mode.kind === 'view') return true;
    const leave = (await this.#open()?.requestLeave()) ?? true;
    // Meanwhile it may have closed by itself, and another one opened.
    if (leave && this.mode === mode) this.mode = { kind: 'view' };
    return leave;
  }

  #searched(event: Event): void {
    this.search = (event.target as HTMLInputElement).value;
  }

  #groupChosen(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.group = value === '' ? undefined : value;
  }

  #prefer(change: Partial<ContactPreferences>): void {
    void this.session?.setContactPreferences(change);
  }

  async #chosen(event: CustomEvent<ContactSelectDetail>): Promise<void> {
    if (event.detail.id === this.selected && this.mode.kind !== 'new') return;
    this.notice = undefined;
    if (!(await this.#mayLeave())) {
      this.#restoreSelection();
      return;
    }
    this.selected = event.detail.id;
  }

  async #opened({ detail: { id, keyboard } }: CustomEvent<ContactOpenDetail>): Promise<void> {
    if (id !== this.selected && !(await this.#mayLeave())) {
      this.#restoreSelection();
      return;
    }
    this.selected = id;
    this.pane = 'contact';
    await this.updateComplete;
    // The focus follows to the contact, when only that pane fits, and for
    // whoever opens it with the keyboard, whom a screen reader then tells
    // whose it is.
    const alone = this.renderRoot.querySelector<HTMLButtonElement>('.back')?.checkVisibility() === true;
    if (alone || keyboard) this.renderRoot.querySelector<NmContactView>('nm-contact-view')?.focusName();
  }

  async #back(): Promise<void> {
    // An editor left open behind the list would ask its question there, unseen, and the page would answer to nothing.
    if (!(await this.#mayLeave())) return;
    this.pane = 'list';
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>('nm-contact-list')?.focus();
  }
}
