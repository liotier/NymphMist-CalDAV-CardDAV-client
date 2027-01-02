// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import {
  asDavError,
  editOperations,
  forVersion,
  hrefKey,
  imageFromUri,
  nameFromParts,
  relatedProperty,
  withFormattedName,
  type Choice,
  type Conflict,
  type ContactEdit,
  type ContactEditing,
  type DavError,
  type DraftItem,
  type EditRefusal,
  type ItemParts,
  type ItemValue,
  type Label,
  type Operation,
  type SaveOutcome,
  type Session,
  type StoredObject,
  type UndoableChange,
  type WithChange,
} from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import { collectionName } from './collection-format.js';
import {
  choiceOf,
  dateFields,
  dateOrder,
  LABEL_CHOICES,
  linesFromText,
  listFromText,
  newItem,
  NO_DATE,
  NO_LABEL,
  partsOf,
  partText,
  readDate,
  sectionOf,
  withPart,
  type DateFields,
  type DateReading,
  type Section,
} from './contact-editing.js';
import { browserRegion, displayLocale } from './calendar-format.js';
import { labelText, propertyCaption, propertyHeading } from './contact-format.js';
import { diagnose } from './diagnosis.js';
import { failureDetails, failureText } from './failure.js';
import { formStyles } from './form-styles.js';
import type { MessageKey } from './i18n/en.js';
import { icon } from './icons.js';
import { thumbnail, thumbnailStyles, valueText } from './item-values.js';
import { Messages } from './i18n/messages.js';
import { LeaveGuard } from './leave-guard.js';
import { alerting, telling } from './live-region.js';
import { focusedElement, ModalDialogs, pageBack } from './modal-dialogs.js';
import { PROGRESS_DELAY_MS } from './nm-sign-in.js';
import { withoutChoicesOn } from './operation.js';
import { drawRegion, encodePhoto, initialCrop, loadPicture, MAX_ZOOM, moved, workingCopy, zoomed, zoomOf, type Crop, type Size } from './photo-editing.js';
import type { NewContact } from './requests.js';
import { SessionController } from './session-controller.js';
import { press } from './shortcuts.js';

/** The detail of `nm-contact-saved`. */
export interface ContactSavedDetail {
  /** The contact's `id`. */
  readonly id: string;
  /** Someone else's changes were merged (R-UX-3). */
  readonly merged: boolean;
  /** Written, but not read back: the next refresh reads it (R-PROTO-32). */
  readonly stale: boolean;
  /** What `session.undo` takes back (R-UX-8); `undefined` for what it cannot. */
  readonly change: UndoableChange | undefined;
}

/** A picture being framed before it becomes the photo (R-DATA-14). */
interface Framing {
  readonly source: CanvasImageSource;
  readonly size: Size;
  readonly crop: Crop;
}

/** The side, in pixels, of the canvas that shows the frame. */
const FRAME = 400;

/** One item of the form; `key` identifies it while items are added and removed. */
interface Row {
  readonly key: number;
  readonly item: DraftItem;
}

type DateProblem = Extract<DateReading, { problem: unknown }>;

type Phase =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'refused'; readonly reason: EditRefusal }
  /** The contact could not be read from the cache. */
  | { readonly kind: 'failed'; readonly error: DavError }
  | { readonly kind: 'editing' }
  | { readonly kind: 'saving' }
  | {
      readonly kind: 'conflict';
      readonly edit: ContactEdit;
      readonly theirs: StoredObject;
      readonly conflicts: readonly Conflict[];
      readonly choices: ReadonlyMap<number, Choice>;
      /** The contact changed once more while the user was choosing. */
      readonly again: boolean;
    }
  | { readonly kind: 'deleted'; readonly edit: ContactEdit };

/** The phases without a form, hence without anything to lose. */
const FORMLESS: ReadonlySet<Phase['kind']> = new Set(['idle', 'loading', 'refused', 'failed']);

/** Sections of items in lists, in the order of the form, with the property a new item gets. */
const LISTS: readonly (readonly [Section, MessageKey, MessageKey, MessageKey])[] = [
  ['phone', 'contact-view.section.phone', 'editor.add.phone', 'editor.value.phone'],
  ['email', 'contact-view.section.email', 'editor.add.email', 'editor.value.email'],
  ['address', 'contact-view.section.address', 'editor.add.address', 'editor.street'],
  ['url', 'contact-view.section.url', 'editor.add.url', 'editor.value.url'],
  ['messaging', 'contact-view.section.messaging', 'editor.add.messaging', 'editor.value.messaging'],
  ['related', 'contact-view.section.related', 'editor.add.related', 'editor.value.related'],
  ['date', 'contact-view.section.date', 'editor.add.date', 'property.date'],
];

/** Properties edited as one value in a list, with a label and, for some, a preference. */
const PREFERABLE: ReadonlySet<string> = new Set(['TEL', 'EMAIL', 'ADR', 'URL', 'IMPP']);

/** Properties of the fixed fields, given an empty item when the contact has none, so that a field is there to type in. */
const FIXED: readonly (readonly [string, ItemParts])[] = [
  ['N', [[''], [''], [''], [''], ['']]],
  ['FN', [['']]],
  ['NICKNAME', [[]]],
  ['X-PHONETIC-FIRST-NAME', [['']]],
  ['X-PHONETIC-LAST-NAME', [['']]],
  ['ORG', [[''], ['']]],
  ['TITLE', [['']]],
  ['ROLE', [['']]],
  ['BDAY', [['']]],
  ['NOTE', [['']]],
  ['CATEGORIES', [[]]],
];

/** Properties a new contact starts with an empty item of, beside the fixed fields. */
const STARTERS: readonly (readonly [string, ItemParts])[] = [
  ['TEL', [['']]],
  ['EMAIL', [['']]],
];

/**
 * Edits a contact of a session, or creates one (M4, 5.4, R-DATA-13 to
 * R-DATA-16): names, work, telephone numbers, e-mail and postal addresses,
 * web and messaging addresses, related people, dates and notes, with
 * Apple's custom labels, and the photo, framed and reduced in the browser.
 * Items the form does not show are kept as they are; so is every item the
 * user leaves alone (R-DATA-1, R-DATA-3).
 *
 * Saving merges the edit into a version written meanwhile elsewhere, or asks
 * the user to choose where both changed the same field, or to re-create a
 * contact deleted meanwhile (5.5). Leaving with unsaved changes asks for
 * confirmation, and so does closing the page.
 *
 * Give `contact` to edit a contact, or leave it undefined and give
 * `collection` to create one there.
 *
 * @fires nm-contact-saved - the contact was written; detail `ContactSavedDetail`
 * @fires nm-contact-closed - the editor was left without saving
 */
export class NmContactEditor extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    contact: {},
    collection: {},
    person: { attribute: false },
    locale: {},
    rows: { state: true },
    dates: { state: true },
    problems: { state: true },
    phase: { state: true },
    error: { state: true },
    slow: { state: true },
    framing: { state: true },
    unreadable: { state: true },
  };

  static override styles = [formStyles, thumbnailStyles, css`
    :host {
      display: block;
    }
    .photo {
      inline-size: 6rem;
      block-size: 6rem;
      object-fit: cover;
      border-radius: 50%;
    }
    .frame {
      display: block;
      inline-size: min(20rem, 70vw);
      aspect-ratio: 1;
      touch-action: none;
      cursor: move;
      margin-block-end: 0.5rem;
    }
    .caption {
      min-inline-size: 10rem;
      padding-block: calc((2rem - 1lh) / 2);
    }
    .caption::first-letter {
      text-transform: uppercase;
    }
    .date {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: 0.25rem 0.5rem;
    }
    /* On a line of its own, as wide as the fields and no wider: neither it nor the gap before it counts. */
    .date p {
      flex: none;
      inline-size: 100%;
      margin-inline-end: -0.5rem;
      contain: inline-size;
    }
    .date input,
    .date select {
      box-sizing: border-box;
      inline-size: 100%;
      min-inline-size: 3.5rem;
    }
    .date select {
      min-inline-size: 6.5rem;
    }
    .date label:has([data-date='day']) {
      inline-size: 3.5rem;
    }
    .date label:has([data-date='year']) {
      max-inline-size: 7rem;
    }
    /* What stands beside a date is on the line of its fields, whatever is said under them. */
    @media (width >= 40rem) {
      .item:has(.date) {
        align-items: start;
      }
      .item:has(.date) > :is(.caption, button) {
        margin-block-start: calc(1lh + 0.125rem);
      }
    }
  `];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The `id` of the contact to edit; undefined to create one. */
  declare contact: string | undefined;
  /** The `hrefKey` of the address book a new contact goes to. */
  declare collection: string | undefined;
  /** Somebody to make a new contact of, whose name and address the form then holds. */
  declare person: NewContact | undefined;
  /** The locale for dates; the browser's by default. */
  declare locale: string | undefined;
  declare rows: readonly Row[];
  /** The dates typed, by the `key` of their row: they are values once they are read (R-DATA-17). */
  declare dates: ReadonlyMap<number, DateFields>;
  /** What keeps the dates typed from being saved, once a save was asked for. */
  declare problems: ReadonlyMap<number, DateProblem> | undefined;
  declare phase: Phase;
  declare error: DavError | undefined;
  /** The operation in progress has run long enough to be shown (5.4). */
  declare slow: boolean;
  /** A picture chosen, being framed. */
  declare framing: Framing | undefined;
  /** The file chosen as a photo could not be read as a picture. */
  declare unreadable: boolean;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  /** The version edited, with its items; undefined for a new contact. */
  #editing: ContactEditing | undefined;
  /** What the form was loaded for. */
  #loadedFor: string | undefined;
  /** The session that the contact was loaded from. */
  #loadedFrom: Session | undefined;
  /** What tells this contact from the next one that the host gives: what becomes of the one, loaded or saved, is not about the other. */
  #visit: object | undefined;
  /** The UID of a new contact, drawn once, so that saving again after a failure never makes two (R-PROTO-30). */
  #newUid = '';
  #nextKey = 0;
  /** FN follows N while the user has not typed it, and it was N's form or empty (R-DATA-16). */
  #nameFollows = true;
  #slowTimer: ReturnType<typeof setTimeout> | undefined;
  /** The pointer dragging the picture in the frame, and where it was. */
  #drag: { readonly pointer: number; x: number; y: number } | undefined;
  readonly #guard = new LeaveGuard(this, () => this.dirty, () => this.phase.kind === 'saving');

  constructor() {
    super();
    new ModalDialogs(this, '[type="submit"]');
    this.contact = undefined;
    this.collection = undefined;
    this.person = undefined;
    this.locale = undefined;
    this.rows = [];
    this.dates = new Map();
    this.problems = undefined;
    this.phase = { kind: 'idle' };
    this.error = undefined;
    this.slow = false;
    this.framing = undefined;
    this.unreadable = false;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.#slowTimer);
  }

  /** Whether the form holds changes not saved. */
  get dirty(): boolean {
    if (FORMLESS.has(this.phase.kind)) return false;
    if (this.#wrongDates().size > 0) return true;
    if (this.#editing === undefined) return this.#items(false).some((item) => item.parts.some((part) => part.some((text) => text.trim() !== '')));
    return this.#operations(false).length > 0;
  }

  /**
   * Asks before the editor is left (5.4): resolves true at once without
   * unsaved changes, else when the user confirms that the changes are
   * discarded, and false when the user keeps editing. A save under way is
   * waited for: true once it is done, false when the user has something to
   * read first, such as why it failed.
   */
  requestLeave(): Promise<boolean> {
    return this.#guard.request();
  }

  /** Presses "Cancel", which asks first when something was changed; false when that button is not there to be pressed, or when a question is open. */
  cancel(): boolean {
    return this.renderRoot.querySelector('dialog') === null && press(this.renderRoot.querySelector<HTMLElement>('.actions .cancel'));
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    const { contact, session } = this;
    const from = contact === undefined ? undefined : session;
    const target = this.#target();
    if (target === this.#loadedFor && from === this.#loadedFrom) return;
    this.#clear();
    this.#loadedFor = target;
    this.#loadedFrom = from;
    if (target === undefined) return;
    this.#visit = {};
    if (contact === undefined) {
      this.#start(undefined, 'new');
      return;
    }
    this.phase = { kind: 'loading' };
    if (from !== undefined && target.startsWith('edit')) void this.#load(from, contact, this.#visit);
  }

  /** What the form is for. A contact comes from its session, which the host may give later, and which may still be reading its contacts. */
  #target(): string | undefined {
    const { contact, collection, session } = this;
    if (contact === undefined) return collection === undefined ? undefined : `new\n${collection}`;
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return undefined;
    const edit = `edit\n${contact}`;
    return state.contactsLoaded || this.#loadedFor === edit || session?.contacts?.get(contact) !== undefined ? edit : `wait\n${contact}`;
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    const frame = this.renderRoot.querySelector<HTMLCanvasElement>('canvas.frame');
    if (frame !== null && this.framing !== undefined && changed.has('framing')) {
      const { x, y, side } = this.framing.crop;
      drawRegion(this.framing.source, { x, y, width: side, height: side }, frame);
    }
    if (changed.has('phase') && changed.get('phase')?.kind === 'loading') {
      if (this.phase.kind === 'editing') this.renderRoot.querySelector<HTMLElement>('input:not([type="file"]), select, textarea')?.focus();
      else this.renderRoot.querySelector<HTMLElement>('.cancel')?.focus();
    }
  }

  async #load(session: Session, id: string, visit: object): Promise<void> {
    try {
      const start = await session.startEdit(id);
      if (this.#visit !== visit) return;
      if (start.status === 'refused') this.phase = { kind: 'refused', reason: start.reason };
      else this.#start(start.editing, 'loading');
    } catch (error) {
      if (this.#visit === visit) this.phase = { kind: 'failed', error: asDavError(error) };
    }
  }

  #start(editing: ContactEditing | undefined, from: 'loading' | 'new'): void {
    this.#editing = editing;
    this.#newUid = crypto.randomUUID();
    const items: DraftItem[] = editing === undefined ? [] : [...editing.items];
    const present = new Set(items.map((item) => item.property));
    const given = editing === undefined && this.person !== undefined ? partsOf(this.person) : new Map<string, ItemParts>();
    for (const [property, parts] of editing === undefined ? [...FIXED, ...STARTERS] : FIXED) {
      if (!present.has(property)) items.push(newItem(property, given.get(property) ?? parts));
    }
    const fn = items.find((item) => item.property === 'FN');
    const n = items.find((item) => item.property === 'N');
    const fnText = fn === undefined ? '' : partText(fn.parts, 0, ' ').trim();
    this.#nameFollows = fnText === '' || (n !== undefined && fnText === nameFromParts(n.parts));
    this.rows = items.map((item) => ({ key: this.#nextKey++, item }));
    this.dates = new Map();
    this.problems = undefined;
    this.framing = undefined;
    this.unreadable = false;
    this.phase = { kind: 'editing' };
    // A loaded contact gets the focus in updated(); a new one here.
    if (from === 'new') void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLInputElement>('input:not([type="file"])')?.focus());
  }

  #version(): '3.0' | '4.0' {
    if (this.#editing !== undefined) return this.#editing.version;
    return this.collection === undefined ? '4.0' : (this.session?.newContactVersion(this.collection) ?? '4.0');
  }

  /**
   * The items to write: custom labels left empty become no label, and the
   * dates typed values; with `fill`, an empty or missing FN is made from the
   * other fields (R-DATA-16).
   */
  #items(fill = true): DraftItem[] {
    const items = this.rows.map((row) => {
      const read = this.#readDate(row);
      const item = read !== undefined && 'value' in read ? { ...row.item, parts: [[read.value]] } : row.item;
      return item.label.custom !== undefined && item.label.custom.trim() === '' ? { ...item, label: NO_LABEL } : item;
    });
    return fill ? withFormattedName(items) : items;
  }

  /**
   * The operations of the edit. Without `fill`, those of the user alone: a
   * contact stored without FN gets one when the user saves a change, but
   * filling it is no change of the user's, which would write a contact the
   * user did not edit (R-PROTO-37).
   */
  #operations(fill = true): Operation[] {
    const editing = this.#editing;
    if (editing === undefined) return [];
    return editOperations(editing.items, this.#items(fill));
  }

  // ----- Dates -----

  /** What the date typed in a row says; `undefined` when it is as it was. */
  #readDate({ key, item }: Row): DateReading | undefined {
    const typed = this.dates.get(key);
    if (typed === undefined) return undefined;
    const before = partText(item.parts, 0);
    const { day, month, year } = dateFields(before) ?? NO_DATE;
    if (typed.day === day && typed.month === month && typed.year === year) return undefined;
    return readDate(typed, this.#version(), before);
  }

  #wrongDates(): Map<number, DateProblem> {
    const wrong = new Map<number, DateProblem>();
    for (const row of this.rows) {
      const read = this.#readDate(row);
      if (read !== undefined && 'problem' in read) wrong.set(row.key, read);
    }
    return wrong;
  }

  // ----- Editing the rows -----

  #change(key: number, change: (item: DraftItem) => DraftItem): void {
    this.rows = this.rows.map((row) => (row.key === key ? { key, item: change(row.item) } : row));
    this.error = undefined;
  }

  #setParts(key: number, parts: ItemParts): void {
    this.#change(key, (item) => ({ ...item, parts }));
  }

  /** A change of the structured name; FN follows it while the user has not typed one. */
  #setName(key: number, index: number, text: string): void {
    const row = this.rows.find((r) => r.key === key);
    if (row === undefined) return;
    const parts = withPart(row.item.parts, index, [text]);
    this.#setParts(key, parts);
    if (this.#nameFollows) {
      const fn = this.rows.find((r) => r.item.property === 'FN');
      if (fn !== undefined) this.#setParts(fn.key, [[nameFromParts(parts)]]);
    }
  }

  #add(section: Section): void {
    const version = this.#version();
    const property = {
      phone: 'TEL',
      email: 'EMAIL',
      address: 'ADR',
      url: 'URL',
      messaging: 'IMPP',
      related: relatedProperty(version),
      date: 'X-ABDATE',
      name: 'NOTE',
      work: 'NOTE',
      note: 'NOTE',
    }[section];
    const dateProperty = version === '4.0' && !this.rows.some((r) => r.item.property === 'ANNIVERSARY') ? 'ANNIVERSARY' : 'X-ABDATE';
    const chosen = section === 'date' ? dateProperty : property;
    const parts: ItemParts = chosen === 'ADR' ? [[''], [''], [''], [''], [''], [''], ['']] : [['']];
    const label: Label = chosen === 'X-ABDATE' ? { types: ['anniversary'], custom: undefined } : NO_LABEL;
    const key = this.#nextKey++;
    this.rows = [...this.rows, { key, item: newItem(chosen, parts, label) }];
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>(`[data-row="${String(key)}"] input, [data-row="${String(key)}"] textarea`)?.focus());
  }

  /** Removes a row; that of the birthday, a field of its own, is empty again. */
  #remove(key: number, section: Section): void {
    this.rows = this.rows.flatMap((row) => (row.key !== key ? [row] : row.item.property === 'BDAY' ? [{ key: this.#nextKey++, item: newItem('BDAY', [['']]) }] : []));
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>(`[data-add="${section}"]`)?.focus());
  }

  // ----- Rendering -----

  override render() {
    const t = this.#messages();
    const phase = this.phase;
    switch (phase.kind) {
      case 'idle':
        return nothing;
      case 'loading':
      case 'refused':
      case 'failed': {
        const why = phase.kind === 'loading' ? undefined : phase.kind === 'refused' ? t.format(`editor.refused.${phase.reason}`) : failureText(t, phase.error);
        return html`${telling(why === undefined ? t.format('editor.loading') : nothing)} ${alerting(why)} ${phase.kind === 'failed' ? failureDetails(t, phase.error) : nothing}
          ${why === undefined ? nothing : html`<div class="actions"><button type="button" class="cancel" @click=${this.#close}>${t.format('editor.cancel')}</button></div>`}`;
      }
      default:
        return this.#form(t);
    }
  }

  #form(t: Messages) {
    const editing = this.#editing;
    const fn = this.rows.find((row) => row.item.property === 'FN');
    const heading =
      editing === undefined
        ? t.format('editor.heading.new')
        : t.format('editor.heading.edit', { name: fn === undefined ? '' : partText(fn.item.parts, 0, ' ') || t.format('contact-list.no-name') });
    const busy = this.phase.kind === 'saving';
    return html`<form novalidate @submit=${this.#submitted} aria-labelledby="editor-heading">
      <h2 id="editor-heading">${heading}</h2>
      ${this.#errorPanel(t)}
      <div ?inert=${busy}>
        ${editing === undefined ? this.#bookChoice(t) : nothing} ${this.#photoSection(t)} ${this.#nameSection(t)} ${this.#workSection(t)}
        ${LISTS.map(([section, legend, add, value]) => this.#listSection(t, section, legend, add, value))} ${this.#noteSection(t)}
      </div>
      <div class="actions">
        <button type="submit" aria-disabled=${busy ? 'true' : 'false'}>${t.format('editor.save')}</button>
        <button type="button" class="cancel" aria-disabled=${busy ? 'true' : 'false'} @click=${this.#cancelled}>${t.format('editor.cancel')}</button>
        ${telling(busy && this.slow ? t.format('editor.saving') : nothing)}
      </div>
      ${this.#dialogs(t)}
    </form>`;
  }

  #errorPanel(t: Messages) {
    const error = this.error;
    const specific: Partial<Record<string, MessageKey>> = {
      'too-large': 'editor.error.too-large',
      'precondition-failed': 'editor.error.changing',
      forbidden: 'editor.error.forbidden',
      unauthorized: 'editor.error.unauthorized',
    };
    if (error === undefined) return alerting(undefined);
    const key = specific[error.kind];
    const diagnosis = diagnose(error);
    return html`${alerting(html`<p>${t.format('editor.error')} ${t.format(key ?? diagnosis.message)}</p>
        ${key === undefined ? html`<p>${t.format(diagnosis.advice)}</p>` : nothing}`)}
      ${failureDetails(t, error)}`;
  }

  #bookChoice(t: Messages) {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const session = this.session;
    const books = state.collections.filter((c) => c.kind === 'addressbook' && session?.canWrite(hrefKey(c.url)) === true);
    if (books.length < 2) return nothing;
    return html`<p>
      <label
        >${t.format('contacts.new.address-book')}
        <select
          @change=${(event: Event) => {
            this.collection = (event.target as HTMLSelectElement).value;
            this.#loadedFor = `new\n${this.collection}`;
            // What was typed follows the version of the address book chosen (R-DATA-10).
            const version = this.#version();
            this.rows = this.rows.map(({ key, item }) => ({ key, item: forVersion(item, version) }));
          }}
        >
          ${books.map((book) => {
            const key = hrefKey(book.url);
            return html`<option value=${key} ?selected=${key === this.collection}>${collectionName(book)}</option>`;
          })}
        </select>
      </label>
    </p>`;
  }

  #text(label: string, value: string, input: (text: string) => void, options: { type?: string; inputmode?: string; hint?: string } = {}) {
    return html`<label
      >${label}
      <input
        type=${options.type ?? 'text'}
        inputmode=${options.inputmode ?? nothing}
        autocomplete="off"
        .value=${value}
        @input=${(event: Event) => {
          input((event.target as HTMLInputElement).value);
        }}
      />
    </label>`;
  }

  #firstRow(property: string): Row | undefined {
    return this.rows.find((row) => row.item.property === property);
  }

  /** The photo: shown as the contact view shows it, replaced by a picture framed here, or removed (R-DATA-14). */
  #photoSection(t: Messages) {
    const row = this.#firstRow('PHOTO');
    const uri = row === undefined ? '' : partText(row.item.parts, 0);
    const image = uri === '' ? undefined : imageFromUri(uri);
    const fn = this.#firstRow('FN');
    const name = fn === undefined ? '' : partText(fn.item.parts, 0, ' ');
    let shown: TemplateResult | typeof nothing = nothing;
    if (image?.kind === 'inline') shown = html`<img class="photo" src=${image.source} alt=${t.format('contact-view.photo', { name })} />`;
    else if (image?.kind === 'external') shown = html`<p>${t.format('contact-view.photo.external', { url: image.uri })}</p>`;
    else if (image !== undefined) shown = html`<p>${t.format('contact-view.photo.unsupported')}</p>`;
    return html`<fieldset>
      <legend>${t.format('editor.section.photo')}</legend>
      ${shown}
      <div class="fields">
        <input type="file" accept="image/*" hidden @change=${this.#pictureChosen} />
        <button
          type="button"
          class="choose-photo"
          @click=${() => {
            this.renderRoot.querySelector<HTMLInputElement>('input[type="file"]')?.click();
          }}
        >
          ${t.format(image === undefined ? 'editor.photo.choose' : 'editor.photo.replace')}
        </button>
        ${row === undefined
          ? nothing
          : html`<button
              type="button"
              class="remove-photo"
              @click=${() => {
                this.rows = this.rows.filter((r) => r.key !== row.key);
                this.#focusPhoto();
              }}
            >
              ${t.format('editor.photo.remove')}
            </button>`}
      </div>
      ${alerting(this.unreadable ? t.format('editor.photo.unreadable') : undefined)}
    </fieldset>`;
  }

  #nameSection(t: Messages) {
    const n = this.#firstRow('N');
    const fn = this.#firstRow('FN');
    const nick = this.#firstRow('NICKNAME');
    const phoneticGiven = this.#firstRow('X-PHONETIC-FIRST-NAME');
    const phoneticFamily = this.#firstRow('X-PHONETIC-LAST-NAME');
    const namePart = (index: number, label: MessageKey) =>
      n === undefined
        ? nothing
        : this.#text(t.format(label), partText(n.item.parts, index), (text) => {
            this.#setName(n.key, index, text);
          });
    const single = (row: Row | undefined, label: MessageKey) =>
      row === undefined
        ? nothing
        : this.#text(t.format(label), partText(row.item.parts, 0, ' '), (text) => {
            this.#setParts(row.key, [[text]]);
          });
    return html`<fieldset>
      <legend>${t.format('editor.section.name')}</legend>
      <div class="fields">${namePart(1, 'editor.given')} ${namePart(2, 'editor.additional')} ${namePart(0, 'editor.family')}</div>
      ${fn === undefined
        ? nothing
        : html`<div class="fields">
              ${this.#text(t.format('editor.formatted'), partText(fn.item.parts, 0, ' '), (text) => {
                this.#nameFollows = false;
                this.#setParts(fn.key, [[text]]);
              })}
            </div>
            <p class="hint">${t.format('editor.formatted.hint')}</p>`}
      <details>
        <summary>${t.format('editor.more-names')}</summary>
        <div class="fields">
          ${namePart(3, 'editor.prefix')} ${namePart(4, 'editor.suffix')}
          ${nick === undefined
            ? nothing
            : this.#text(t.format('editor.nickname'), partText(nick.item.parts, 0), (text) => {
                this.#setParts(nick.key, [listFromText(text)]);
              })}
          ${single(phoneticGiven, 'editor.phonetic-given')} ${single(phoneticFamily, 'editor.phonetic-family')}
        </div>
      </details>
    </fieldset>`;
  }

  #workSection(t: Messages) {
    const org = this.#firstRow('ORG');
    const singles = (property: string, label: MessageKey) =>
      this.rows
        .filter((row) => row.item.property === property)
        .map((row) =>
          this.#text(t.format(label), partText(row.item.parts, 0, ' '), (text) => {
            this.#setParts(row.key, [[text]]);
          }),
        );
    return html`<fieldset>
      <legend>${t.format('editor.section.work')}</legend>
      <div class="fields">
        ${org === undefined
          ? nothing
          : html`${this.#text(t.format('editor.organisation'), partText(org.item.parts, 0), (text) => {
              this.#setParts(org.key, withPart(org.item.parts, 0, [text]));
            })}
            ${this.#text(t.format('editor.department'), partText(org.item.parts, 1), (text) => {
              this.#setParts(org.key, withPart(org.item.parts, 1, [text]));
            })}`}
        ${singles('TITLE', 'editor.job-title')} ${singles('ROLE', 'editor.role')}
      </div>
    </fieldset>`;
  }

  #noteSection(t: Messages) {
    const notes = this.rows.filter((row) => row.item.property === 'NOTE');
    const categories = this.#firstRow('CATEGORIES');
    return html`<fieldset>
      <legend>${t.format('contact-view.section.note')}</legend>
      ${repeat(
        notes,
        (row) => row.key,
        (row) =>
          html`<label
            >${t.format('editor.value.note')}
            <textarea
              rows="3"
              .value=${partText(row.item.parts, 0, ' ')}
              @input=${(event: Event) => {
                this.#setParts(row.key, [[(event.target as HTMLTextAreaElement).value]]);
              }}
            ></textarea>
          </label>`,
      )}
      ${categories === undefined
        ? nothing
        : html`<div class="fields">
            ${this.#text(t.format('editor.categories'), partText(categories.item.parts, 0), (text) => {
              this.#setParts(categories.key, [listFromText(text)]);
            })}
          </div>`}
    </fieldset>`;
  }

  #listSection(t: Messages, section: Section, legend: MessageKey, add: MessageKey, value: MessageKey) {
    const rows = this.rows.filter((row) => sectionOf(row.item.property) === section);
    const what = t.format(legend);
    return html`<fieldset>
      <legend>${what}</legend>
      ${repeat(
        rows,
        (row) => row.key,
        (row, index) => this.#itemRow(t, section, row, index, value, what),
      )}
      <button type="button" class="quiet" data-add=${section} @click=${() => {
        this.#add(section);
      }}>${icon('plus')}${t.format(add)}</button>
    </fieldset>`;
  }

  #itemRow(t: Messages, section: Section, row: Row, index: number, value: MessageKey, what: string) {
    const item = row.item;
    const property = item.property;
    const caption = propertyCaption(property, t);
    const birthday = property === 'BDAY';
    // The birthday is a field of its own, not removed by a button; emptying its fields does that, unless it is a text.
    const kept = birthday && dateFields(partText(item.parts, 0)) !== undefined;
    return html`<div class="item" data-row=${row.key} role="group" aria-label=${birthday ? caption : `${what} ${String(index + 1)}`}>
      ${section === 'date' && LABEL_CHOICES[property] === undefined ? html`<span class="caption">${caption}</span>` : this.#labelChoice(t, row)}
      ${this.#value(t, section, row, value)}
      ${PREFERABLE.has(property)
        ? html`<label class="check"
            ><input
              type="checkbox"
              .checked=${item.preferred}
              @change=${(event: Event) => {
                this.#change(row.key, (current) => ({ ...current, preferred: (event.target as HTMLInputElement).checked }));
              }}
            />${t.format('editor.preferred')}</label
          >`
        : nothing}
      ${kept
        ? nothing
        : html`<button
            type="button"
            class="quiet"
            aria-label=${t.format('editor.remove.label', { what: caption, position: index + 1 })}
            @click=${() => {
              this.#remove(row.key, section);
            }}
          >
            ${t.format('editor.remove')}
          </button>`}
    </div>`;
  }

  #labelChoice(t: Messages, row: Row) {
    const choices = LABEL_CHOICES[row.item.property];
    if (choices === undefined) return nothing;
    const label = row.item.label;
    const matched = choiceOf(label, choices);
    const custom = label.custom !== undefined;
    const unmatched = !custom && matched === undefined && label.types.length > 0;
    const selected = custom ? 'custom' : matched !== undefined ? `c${String(matched)}` : unmatched ? 'current' : 'none';
    const original = row.item.origin === undefined ? undefined : this.#editing?.items.find((i) => i.property === row.item.property && i.origin === row.item.origin)?.label;
    const chosen = (value: string) => {
      this.#change(row.key, (item) => {
        if (value === 'none') return { ...item, label: NO_LABEL };
        if (value === 'custom') return { ...item, label: { types: [], custom: label.custom ?? '' } };
        if (value === 'current') return { ...item, label: original ?? label };
        const index = Number(value.slice(1));
        return { ...item, label: { types: [...(choices[index]?.types ?? [])], custom: undefined } };
      });
    };
    return html`<label
        >${t.format('editor.label')}
        <select
          @change=${(event: Event) => {
            chosen((event.target as HTMLSelectElement).value);
          }}
        >
          <option value="none" ?selected=${selected === 'none'}>${t.format('editor.label.none')}</option>
          ${unmatched ? html`<option value="current" selected>${labelText(label, t)}</option>` : nothing}
          ${choices.map((c, index) => html`<option value=${`c${String(index)}`} ?selected=${selected === `c${String(index)}`}>${t.format(c.message)}</option>`)}
          <option value="custom" ?selected=${custom}>${t.format('editor.label.custom')}</option>
        </select>
      </label>
      ${custom
        ? this.#text(t.format('editor.label.custom-text'), label.custom, (text) => {
            this.#change(row.key, (item) => ({ ...item, label: { types: [], custom: text } }));
          })
        : nothing}`;
  }

  #value(t: Messages, section: Section, row: Row, value: MessageKey) {
    const parts = row.item.parts;
    const set = (text: string) => {
      this.#setParts(row.key, [[text]]);
    };
    switch (section) {
      case 'phone':
        return this.#text(t.format(value), partText(parts, 0), set, { type: 'tel' });
      case 'email':
        return this.#text(t.format(value), partText(parts, 0), set, { inputmode: 'email' });
      case 'url':
      case 'messaging':
        return this.#text(t.format(value), partText(parts, 0), set, { inputmode: 'url' });
      case 'address':
        return this.#address(t, row);
      case 'date':
        return this.#date(t, row);
      default:
        return this.#text(t.format(value), partText(parts, 0), set);
    }
  }

  #address(t: Messages, row: Row) {
    const parts = row.item.parts;
    const component = (index: number, label: MessageKey) =>
      this.#text(t.format(label), partText(parts, index), (text) => {
        this.#setParts(row.key, withPart(row.item.parts, index, [text]));
      });
    return html`<label
        >${t.format('editor.street')}
        <textarea
          rows="2"
          .value=${partText(parts, 2, '\n')}
          @input=${(event: Event) => {
            this.#setParts(row.key, withPart(row.item.parts, 2, linesFromText((event.target as HTMLTextAreaElement).value)));
          }}
        ></textarea>
      </label>
      ${component(5, 'editor.postal-code')} ${component(3, 'editor.locality')} ${component(4, 'editor.region')} ${component(6, 'editor.country')}`;
  }

  #locale(t: Messages): string {
    return displayLocale(t.locale, this.locale ?? browserRegion());
  }

  /** A date in three fields: they hold one without a year, and need no calendar for a day long gone (R-DATA-17). */
  #date(t: Messages, row: Row) {
    const written = partText(row.item.parts, 0);
    const typed = this.dates.get(row.key);
    const held = dateFields(written);
    const fields = typed ?? held ?? NO_DATE;
    const wrong = this.problems?.get(row.key);
    const explanation = `date-${String(row.key)}`;
    const locale = this.#locale(t);
    const set = (event: Event, field: keyof DateFields) => {
      this.dates = new Map(this.dates).set(row.key, { ...fields, [field]: (event.target as HTMLInputElement | HTMLSelectElement).value });
      this.error = undefined;
      if (this.problems !== undefined) this.problems = this.#wrongDates();
    };
    const invalid = (field: keyof DateFields) => (wrong?.field === field ? 'true' : nothing);
    const described = (field: keyof DateFields) => (wrong?.field === field ? explanation : nothing);
    const number = (field: 'day' | 'year', size: number) =>
      html`<input
        inputmode="numeric"
        autocomplete="off"
        maxlength=${size}
        data-date=${field}
        aria-invalid=${invalid(field)}
        aria-describedby=${described(field)}
        .value=${live(fields[field])}
        @input=${(event: Event) => {
          set(event, field);
        }}
      />`;
    const months = new Intl.DateTimeFormat(locale, { calendar: 'gregory', month: 'long', timeZone: 'UTC' });
    const controls = {
      day: html`<label>${t.format('editor.date.day')}${number('day', 2)}</label>`,
      month: html`<label
        >${t.format('editor.date.month')}<select
          data-date="month"
          aria-invalid=${invalid('month')}
          aria-describedby=${described('month')}
          @change=${(event: Event) => {
            set(event, 'month');
          }}
        >
          <option value="" .selected=${live(fields.month === '')}></option>
          ${Array.from({ length: 12 }, (_, index) => html`<option value=${index + 1} .selected=${live(fields.month === String(index + 1))}>${months.format(Date.UTC(2000, index, 1))}</option>`)}
        </select></label
      >`,
      year: html`<label>${t.format('editor.date.year')}${number('year', 4)}</label>`,
    };
    return html`<div class="date">
      ${dateOrder(locale).map((field) => controls[field])}
      ${held === undefined ? html`<p class="hint">${t.format('editor.date.as-written', { value: written })}</p>` : nothing}
      ${wrong === undefined ? nothing : html`<p class="problem" id=${explanation}>${t.format(`editor.date.${wrong.problem}`)}</p>`}
    </div>`;
  }

  // ----- Dialogs -----

  #dialogs(t: Messages): TemplateResult | typeof nothing {
    const phase = this.phase;
    const question = this.#guard.dialog(t, 'editor.discard.question', () => { this.#close(); });
    if (question !== nothing) return question;
    if (this.framing !== undefined) return this.#framingDialog(t, this.framing);
    if (phase.kind === 'conflict') return this.#conflictDialog(t, phase);
    if (phase.kind === 'deleted') {
      return html`<dialog aria-labelledby="deleted-heading" aria-describedby="deleted-explanation" @cancel=${this.#backToEditing}>
        <h3 id="deleted-heading">${t.format('conflict.recreate.heading')}</h3>
        <p id="deleted-explanation">${t.format('conflict.recreate.explanation')}</p>
        <div class="actions">
          <button
            type="button"
            @click=${() => {
              void this.#persist((session, collection) => session.recreateContact(collection, phase.edit));
            }}
          >
            ${t.format('conflict.recreate')}
          </button>
          <button type="button" @click=${this.#close}>${t.format('conflict.discard')}</button>
        </div>
      </dialog>`;
    }
    return nothing;
  }

  /**
   * Frames a picture chosen as the photo: the canvas shows the square that
   * will be written; the picture is moved by dragging it or with the arrow
   * keys, and zoomed with the slider or the + and - keys.
   */
  #framingDialog(t: Messages, framing: Framing) {
    const zoom = zoomOf(framing.crop, framing.size);
    const reframe = (crop: Crop) => {
      this.framing = { ...framing, crop };
    };
    const keyed = (event: KeyboardEvent) => {
      const step = framing.crop.side * (event.shiftKey ? 0.01 : 0.05);
      const moves: Partial<Record<string, readonly [number, number]>> = {
        ArrowLeft: [step, 0],
        ArrowRight: [-step, 0],
        ArrowUp: [0, step],
        ArrowDown: [0, -step],
      };
      const move = moves[event.key];
      if (move !== undefined) reframe(moved(framing.crop, framing.size, move[0], move[1]));
      else if (event.key === '+' || event.key === '=') reframe(zoomed(framing.crop, framing.size, zoom * 1.1));
      else if (event.key === '-') reframe(zoomed(framing.crop, framing.size, zoom / 1.1));
      else return;
      event.preventDefault();
    };
    const dragged = (event: PointerEvent) => {
      const drag = this.#drag;
      if (drag?.pointer !== event.pointerId) return;
      const canvas = event.currentTarget as HTMLCanvasElement;
      const scale = framing.crop.side / Math.max(1, canvas.getBoundingClientRect().width);
      reframe(moved(framing.crop, framing.size, (drag.x - event.clientX) * scale, (drag.y - event.clientY) * scale));
      drag.x = event.clientX;
      drag.y = event.clientY;
    };
    return html`<dialog aria-labelledby="photo-heading" @cancel=${this.#stopFraming}>
      <h3 id="photo-heading">${t.format('editor.photo.heading')}</h3>
      <canvas
        class="frame"
        width=${FRAME}
        height=${FRAME}
        tabindex="0"
        role="img"
        aria-label=${t.format('editor.photo.frame')}
        aria-describedby="photo-help"
        @keydown=${keyed}
        @pointerdown=${(event: PointerEvent) => {
          (event.currentTarget as HTMLCanvasElement).setPointerCapture(event.pointerId);
          this.#drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
        }}
        @pointermove=${dragged}
        @pointerup=${() => {
          this.#drag = undefined;
        }}
        @pointercancel=${() => {
          this.#drag = undefined;
        }}
      ></canvas>
      <p id="photo-help" class="hint">${t.format('editor.photo.help')}</p>
      <label
        >${t.format('editor.photo.zoom')}
        <input
          type="range"
          min="1"
          max=${MAX_ZOOM}
          step="0.01"
          .value=${String(zoom)}
          @input=${(event: Event) => {
            reframe(zoomed(framing.crop, framing.size, Number((event.target as HTMLInputElement).value)));
          }}
        />
      </label>
      <div class="actions">
        <button type="button" class="primary use-photo" @click=${this.#useFraming}>${t.format('editor.photo.use')}</button>
        <button type="button" @click=${this.#stopFraming}>${t.format('editor.cancel')}</button>
      </div>
    </dialog>`;
  }

  #conflictDialog(t: Messages, phase: Extract<Phase, { kind: 'conflict' }>) {
    const kept = phase.edit.operations.length - phase.conflicts.length;
    const complete = phase.conflicts.every((conflict) => phase.choices.has(conflict.operation));
    const choose = (operation: number, choice: Choice) => {
      const choices = new Map(phase.choices);
      choices.set(operation, choice);
      this.phase = { ...phase, choices };
    };
    const text = (value: ItemValue | undefined, property: string) => (value === undefined ? t.format('conflict.removed') : valueText(t, value, property, this.#locale(t)));
    return html`<dialog aria-labelledby="conflict-heading" aria-describedby="conflict-explanation" @cancel=${this.#backToEditing}>
      <h3 id="conflict-heading">${t.format('conflict.heading')}</h3>
      <p id="conflict-explanation">${t.format(phase.again ? 'conflict.again' : 'conflict.explanation')}</p>
      ${phase.conflicts.map((conflict) => {
        const name = `conflict-${String(conflict.operation)}`;
        const radio = (choice: Choice, words: string, value?: ItemValue) =>
          html`<label
            ><input
              type="radio"
              name=${name}
              .checked=${phase.choices.get(conflict.operation) === choice}
              @change=${() => {
                choose(conflict.operation, choice);
              }}
            />${words}${conflict.property === 'PHOTO' ? thumbnail(value) : nothing}</label
          >`;
        return html`<fieldset>
          <legend>${t.format('conflict.field', { field: propertyHeading(conflict.property, t) })}</legend>
          ${radio('mine', t.format('conflict.mine', { value: text(conflict.mine, conflict.property) }), conflict.mine)}
          ${radio('theirs', t.format('conflict.theirs', { value: text(conflict.theirs, conflict.property) }), conflict.theirs)}
          ${conflict.several && conflict.mine !== undefined && conflict.theirs !== undefined ? radio('both', t.format('conflict.both')) : nothing}
        </fieldset>`;
      })}
      <p>${t.format('conflict.kept', { count: kept })}</p>
      <div class="actions">
        <button
          type="button"
          ?disabled=${!complete}
          @click=${() => {
            const edit: ContactEdit = { ...phase.edit, theirs: phase.theirs, choices: phase.choices };
            void this.#persist((session, collection) => session.saveContact(collection, edit), phase.choices);
          }}
        >
          ${t.format('conflict.save')}
        </button>
        <button type="button" @click=${this.#backToEditing}>${t.format('conflict.cancel')}</button>
      </div>
    </dialog>`;
  }

  // ----- Photo -----

  async #pictureChosen(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // The same file may be chosen again.
    input.value = '';
    if (file === undefined) return;
    this.unreadable = false;
    try {
      const { source, size } = workingCopy(await loadPicture(file));
      if (size.width < 1 || size.height < 1) throw new RangeError('An empty picture');
      this.framing = { source, size, crop: initialCrop(size) };
    } catch {
      this.unreadable = true;
    }
  }

  #useFraming(): void {
    const framing = this.framing;
    if (framing === undefined) return;
    this.framing = undefined;
    this.#drag = undefined;
    let uri: string;
    try {
      uri = encodePhoto(framing.source, framing.crop);
    } catch {
      this.unreadable = true;
      return;
    }
    const row = this.#firstRow('PHOTO');
    if (row !== undefined) {
      this.#setParts(row.key, [[uri]]);
    } else {
      // A photo removed then chosen again replaces the one the contact had, in its place.
      const had = this.#editing?.items.find((item) => item.property === 'PHOTO' && !this.rows.some((r) => r.item.property === 'PHOTO' && r.item.origin === item.origin));
      const item = had === undefined ? newItem('PHOTO', [[uri]]) : { ...had, parts: [[uri]] };
      this.rows = [...this.rows, { key: this.#nextKey++, item }];
    }
    this.#focusPhoto();
  }

  #stopFraming(event?: Event): void {
    event?.preventDefault();
    this.framing = undefined;
    this.#drag = undefined;
    this.#focusPhoto();
  }

  #focusPhoto(): void {
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>('.choose-photo')?.focus());
  }

  // ----- Actions -----

  #submitted(event: SubmitEvent): void {
    event.preventDefault();
    void this.#save();
  }

  async #save(): Promise<void> {
    const session = this.session;
    if (session === undefined || this.phase.kind !== 'editing') return;
    this.problems = this.#wrongDates();
    const [wrong] = this.problems;
    if (wrong !== undefined) {
      const [key, { field }] = wrong;
      await this.updateComplete;
      this.renderRoot.querySelector<HTMLElement>(`[data-row="${String(key)}"] [data-date="${field}"]`)?.focus();
      return;
    }
    const editing = this.#editing;
    if (editing === undefined) {
      const collection = this.collection;
      if (collection === undefined) return;
      const items = this.#items();
      const uid = this.#newUid;
      await this.#busy(async () => {
        const { id, stale, change } = await session.createContact(collection, items, uid);
        return () => {
          this.#loadedFor = undefined;
          this.#saved({ id, merged: false, stale, change });
        };
      });
      return;
    }
    if (this.#operations(false).length === 0) {
      this.#close();
      return;
    }
    const edit: ContactEdit = { base: editing.object, operations: this.#operations() };
    await this.#persist((s, collection) => s.saveContact(collection, edit));
  }

  /** Runs a save, re-creation or settlement of conflicts, and follows its outcome. */
  async #persist(task: (session: Session, collection: string) => Promise<WithChange<SaveOutcome>>, choices?: ReadonlyMap<number, Choice>): Promise<void> {
    const session = this.session;
    const editing = this.#editing;
    if (session === undefined || editing === undefined) return;
    const operations = this.#operations();
    const edit: ContactEdit = { base: editing.object, operations };
    await this.#busy(async () => {
      const outcome = await task(session, editing.collection);
      return () => {
        switch (outcome.status) {
          case 'saved':
            this.#saved({ id: editing.id, merged: outcome.merged, stale: outcome.written.status === 'stale', change: outcome.change });
            return;
          case 'conflict':
            // A choice that no longer holds is a conflict again, to be made anew: the user has not seen that value yet.
            this.phase = { kind: 'conflict', edit, theirs: outcome.theirs, conflicts: outcome.conflicts, choices: withoutChoicesOn(outcome.conflicts, choices), again: choices !== undefined };
            return;
          case 'deleted':
            this.phase = { kind: 'deleted', edit };
            return;
        }
      };
    });
  }

  /**
   * Shows the operation in progress after a while (5.4), and its failure,
   * or does what its outcome asks for. A host may give the editor another
   * contact in the meantime: the outcome is not about that one.
   */
  async #busy(task: () => Promise<() => void>): Promise<void> {
    const visit = this.#visit;
    const current = () => this.#visit === visit;
    this.phase = { kind: 'saving' };
    this.error = undefined;
    this.slow = false;
    clearTimeout(this.#slowTimer);
    this.#slowTimer = setTimeout(() => {
      this.slow = true;
    }, PROGRESS_DELAY_MS);
    try {
      // The outcome is not read out if it comes sooner after a dialog (R-UX-14).
      await pageBack(this);
      const follow = await task();
      if (current()) follow();
    } catch (error) {
      if (current()) this.error = asDavError(error);
    }
    if (!current()) return;
    clearTimeout(this.#slowTimer);
    this.slow = false;
    // The outcome may ask for a dialog; otherwise the form is back.
    if (this.#phaseNow().kind !== 'saving') return;
    this.phase = { kind: 'editing' };
    await this.updateComplete;
    // What had the focus lost it while the fields were inert.
    if (focusedElement() === null) this.renderRoot.querySelector<HTMLElement>('[type="submit"]')?.focus();
  }

  /** The phase as it is now, which an awaited task may have changed. */
  #phaseNow(): Phase {
    return this.phase;
  }

  /** Nothing to edit any more, or not yet. */
  #clear(): void {
    this.#guard.closed();
    clearTimeout(this.#slowTimer);
    this.#visit = undefined;
    this.#editing = undefined;
    this.rows = [];
    this.phase = { kind: 'idle' };
    this.error = undefined;
    this.slow = false;
  }

  #saved(detail: ContactSavedDetail): void {
    this.#clear();
    this.dispatchEvent(new CustomEvent<ContactSavedDetail>('nm-contact-saved', { detail, bubbles: true, composed: true }));
  }

  #close(): void {
    this.#clear();
    this.dispatchEvent(new CustomEvent('nm-contact-closed', { bubbles: true, composed: true }));
  }

  #cancelled(): void {
    if (this.phase.kind !== 'saving' && this.#guard.cancel()) this.#close();
  }

  #backToEditing(event?: Event): void {
    event?.preventDefault();
    this.phase = { kind: 'editing' };
  }
}
