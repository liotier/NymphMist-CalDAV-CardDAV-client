// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import {
  DavError,
  editOperations,
  hrefKey,
  nameFromParts,
  withFormattedName,
  type Choice,
  type Conflict,
  type ContactEdit,
  type ContactEditing,
  type DraftItem,
  type EditRefusal,
  type ItemParts,
  type ItemValue,
  type Label,
  type Operation,
  type SaveOutcome,
  type Session,
  type StoredObject,
} from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { collectionName } from './collection-format.js';
import {
  choiceOf,
  dateFromInput,
  dateInput,
  forVersion,
  LABEL_CHOICES,
  linesFromText,
  listFromText,
  newItem,
  NO_LABEL,
  partText,
  relatedProperty,
  sectionOf,
  withPart,
  type Section,
} from './contact-editing.js';
import { labelText, propertyCaption } from './contact-format.js';
import { diagnose, technicalDetail } from './diagnosis.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { PROGRESS_DELAY_MS } from './nm-sign-in.js';
import { SessionController } from './session-controller.js';

/** The detail of `nm-contact-saved`. */
export interface ContactSavedDetail {
  /** The contact's `id`. */
  readonly id: string;
  /** Someone else's changes were merged (R-UX-3). */
  readonly merged: boolean;
  /** Written, but not read back: the next refresh reads it (R-PROTO-32). */
  readonly stale: boolean;
}

/** One item of the form; `key` identifies it while items are added and removed. */
interface Row {
  readonly key: number;
  readonly item: DraftItem;
}

type Phase =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'refused'; readonly reason: EditRefusal }
  | { readonly kind: 'editing' }
  | { readonly kind: 'saving' }
  | {
      readonly kind: 'conflict';
      readonly edit: ContactEdit;
      readonly theirs: StoredObject;
      readonly conflicts: readonly Conflict[];
      readonly choices: ReadonlyMap<number, Choice>;
    }
  | { readonly kind: 'deleted'; readonly edit: ContactEdit };

/** Sections of items in lists, in the order of the form, with the property a new item gets. */
const LISTS: readonly (readonly [Section, MessageKey, MessageKey, MessageKey])[] = [
  ['phone', 'contact-view.section.phone', 'editor.add.phone', 'editor.value.phone'],
  ['email', 'contact-view.section.email', 'editor.add.email', 'editor.value.email'],
  ['address', 'contact-view.section.address', 'editor.add.address', 'editor.street'],
  ['url', 'contact-view.section.url', 'editor.add.url', 'editor.value.url'],
  ['messaging', 'contact-view.section.messaging', 'editor.add.messaging', 'editor.value.messaging'],
  ['related', 'contact-view.section.related', 'editor.add.related', 'editor.value.related'],
  ['date', 'contact-view.section.date', 'editor.add.date', 'editor.value.date'],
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
 * Apple's custom labels. Items the form does not show are kept as they are;
 * so is every item the user leaves alone (R-DATA-1, R-DATA-3).
 *
 * Saving merges the edit into a version written meanwhile elsewhere, or asks
 * the user to choose where both changed the same field, or to re-create a
 * contact deleted meanwhile (5.5). Leaving with unsaved changes asks for
 * confirmation, and so does closing the page.
 *
 * Give `contact` to edit a contact, or leave it undefined and give
 * `collection` to create one there.
 *
 * @fires nm-contact-saved - the contact was written; detail `{ id, merged, stale }`
 * @fires nm-contact-closed - the editor was left without saving
 */
export class NmContactEditor extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    contact: {},
    collection: {},
    rows: { state: true },
    phase: { state: true },
    error: { state: true },
    slow: { state: true },
    discarding: { state: true },
  };

  static override styles = css`
    :host {
      display: block;
    }
    h2 {
      font-size: 1.5rem;
      margin-block: 0.25rem 1rem;
    }
    fieldset {
      border: 1px solid GrayText;
      border-radius: 0.25rem;
      margin-block: 0 1rem;
      padding: 0.5rem 0.75rem 0.75rem;
    }
    legend {
      font-weight: bold;
    }
    .fields {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem 1rem;
      align-items: end;
    }
    label {
      display: grid;
      font-size: 0.875rem;
      gap: 0.125rem;
    }
    label.check {
      display: flex;
      align-items: center;
      gap: 0.25rem;
    }
    input:not([type='checkbox'], [type='radio']),
    select,
    textarea {
      font: inherit;
      min-inline-size: 10rem;
    }
    textarea {
      min-block-size: 3rem;
    }
    .item {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem 1rem;
      align-items: end;
      padding-block: 0.5rem;
      border-block-end: 1px dotted GrayText;
    }
    .hint {
      font-size: 0.8125rem;
      color: GrayText;
      margin: 0.25rem 0 0;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
      position: sticky;
      inset-block-end: 0;
      background: Canvas;
      padding-block: 0.5rem;
    }
    [role='alert'] {
      border: 1px solid;
      padding: 0.5rem;
      margin-block-end: 1rem;
    }
    dialog {
      max-inline-size: min(40rem, 90vw);
    }
    dialog fieldset label {
      display: flex;
      align-items: baseline;
      gap: 0.25rem;
      font-size: 1rem;
    }
  `;

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The `id` of the contact to edit; undefined to create one. */
  declare contact: string | undefined;
  /** The `hrefKey` of the address book a new contact goes to. */
  declare collection: string | undefined;
  declare rows: readonly Row[];
  declare phase: Phase;
  declare error: DavError | undefined;
  /** The operation in progress has run long enough to be shown (5.4). */
  declare slow: boolean;
  /** The confirmation that discards the changes is open. */
  declare discarding: boolean;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  /** The version edited, with its items; undefined for a new contact. */
  #editing: ContactEditing | undefined;
  /** What the form was loaded for. */
  #loadedFor: string | undefined;
  #nextKey = 0;
  /** FN follows N while the user has not typed it, and it was N's form or empty (R-DATA-16). */
  #nameFollows = true;
  #slowTimer: ReturnType<typeof setTimeout> | undefined;
  #leaving: ((leave: boolean) => void) | undefined;
  readonly #beforeUnload = (event: BeforeUnloadEvent) => {
    if (this.dirty) event.preventDefault();
  };

  constructor() {
    super();
    this.contact = undefined;
    this.collection = undefined;
    this.rows = [];
    this.phase = { kind: 'idle' };
    this.error = undefined;
    this.slow = false;
    this.discarding = false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('beforeunload', this.#beforeUnload);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('beforeunload', this.#beforeUnload);
    clearTimeout(this.#slowTimer);
  }

  /** Whether the form holds changes not saved. */
  get dirty(): boolean {
    if (this.phase.kind === 'idle' || this.phase.kind === 'loading' || this.phase.kind === 'refused') return false;
    if (this.#editing === undefined) return this.#items(false).some((item) => item.parts.some((part) => part.some((text) => text.trim() !== '')));
    return this.#operations(false).length > 0;
  }

  /**
   * Asks before the editor is left (5.4): resolves true at once without
   * unsaved changes, else when the user confirms that the changes are
   * discarded, and false when the user keeps editing.
   */
  requestLeave(): Promise<boolean> {
    if (!this.dirty) return Promise.resolve(true);
    this.#leaving?.(false);
    this.discarding = true;
    return new Promise((resolve) => {
      this.#leaving = resolve;
    });
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    const target = this.contact === undefined ? (this.collection === undefined ? undefined : `new\n${this.collection}`) : `edit\n${this.contact}`;
    if (target === this.#loadedFor) return;
    this.#loadedFor = target;
    this.error = undefined;
    if (target === undefined) {
      this.phase = { kind: 'idle' };
      return;
    }
    if (this.contact === undefined) {
      this.#start(undefined, 'new');
      return;
    }
    this.phase = { kind: 'loading' };
    void this.#load(this.contact, target);
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    // Dialogs are modal (5.4): opened once rendered.
    for (const dialog of this.renderRoot.querySelectorAll('dialog')) {
      if (!dialog.open) dialog.showModal();
    }
    if (changed.has('phase') && this.phase.kind === 'editing' && changed.get('phase')?.kind === 'loading') {
      this.renderRoot.querySelector<HTMLInputElement>('input, select, textarea')?.focus();
    }
  }

  async #load(id: string, target: string): Promise<void> {
    const start = await this.session?.startEdit(id);
    if (this.#loadedFor !== target) return;
    if (start === undefined) {
      this.phase = { kind: 'refused', reason: 'missing' };
    } else if (start.status === 'refused') {
      this.phase = { kind: 'refused', reason: start.reason };
    } else {
      this.#start(start.editing, 'loading');
    }
  }

  #start(editing: ContactEditing | undefined, from: 'loading' | 'new'): void {
    this.#editing = editing;
    const items: DraftItem[] = editing === undefined ? [] : [...editing.items];
    const present = new Set(items.map((item) => item.property));
    for (const [property, parts] of editing === undefined ? [...FIXED, ...STARTERS] : FIXED) {
      if (!present.has(property)) items.push(newItem(property, parts));
    }
    const fn = items.find((item) => item.property === 'FN');
    const n = items.find((item) => item.property === 'N');
    const fnText = fn === undefined ? '' : partText(fn.parts, 0, ' ').trim();
    this.#nameFollows = fnText === '' || (n !== undefined && fnText === nameFromParts(n.parts));
    this.rows = items.map((item) => ({ key: this.#nextKey++, item }));
    this.phase = { kind: 'editing' };
    // A loaded contact gets the focus in updated(); a new one here.
    if (from === 'new') void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLInputElement>('input')?.focus());
  }

  #version(): '3.0' | '4.0' {
    if (this.#editing !== undefined) return this.#editing.version;
    return this.collection === undefined ? '4.0' : (this.session?.newContactVersion(this.collection) ?? '4.0');
  }

  /**
   * The items to write: custom labels left empty become no label; with
   * `fill`, an empty or missing FN is made from the other fields (R-DATA-16).
   */
  #items(fill = true): DraftItem[] {
    const items = this.rows.map(({ item }) =>
      item.label.custom !== undefined && item.label.custom.trim() === '' ? { ...item, label: NO_LABEL } : item,
    );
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

  #remove(key: number, section: Section): void {
    this.rows = this.rows.filter((row) => row.key !== key);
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
        return html`<p role="status">${t.format('editor.loading')}</p>`;
      case 'refused':
        return html`<p role="alert">${t.format(`editor.refused.${phase.reason}`)}</p>
          <div class="actions"><button type="button" @click=${this.#close}>${t.format('editor.cancel')}</button></div>`;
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
    return html`<form novalidate @submit=${this.#submitted} aria-labelledby="editor-heading" aria-busy=${busy ? 'true' : 'false'}>
      <h2 id="editor-heading">${heading}</h2>
      ${this.#errorPanel(t)} ${editing === undefined ? this.#bookChoice(t) : nothing} ${this.#nameSection(t)} ${this.#workSection(t)}
      ${LISTS.map(([section, legend, add, value]) => this.#listSection(t, section, legend, add, value))} ${this.#noteSection(t)}
      <div class="actions">
        <button type="submit" ?disabled=${busy}>${t.format('editor.save')}</button>
        <button type="button" ?disabled=${busy} @click=${this.#cancelled}>${t.format('editor.cancel')}</button>
        ${busy && this.slow ? html`<span role="status">${t.format('editor.saving')}</span>` : nothing}
      </div>
      ${this.#dialogs(t)}
    </form>`;
  }

  #errorPanel(t: Messages) {
    const error = this.error;
    if (error === undefined) return nothing;
    const specific: Partial<Record<string, MessageKey>> = {
      'too-large': 'editor.error.too-large',
      'precondition-failed': 'editor.error.changing',
      forbidden: 'editor.error.forbidden',
      unauthorized: 'editor.error.unauthorized',
    };
    const key = specific[error.kind];
    const diagnosis = diagnose(error);
    return html`<div role="alert">
      <p>${t.format('editor.error')} ${t.format(key ?? diagnosis.message)}</p>
      ${key === undefined ? html`<p>${t.format(diagnosis.advice)}</p>` : nothing}
      <details>
        <summary>${t.format('common.details')}</summary>
        ${technicalDetail(error, t).map((line) => html`<p>${line}</p>`)}
      </details>
    </div>`;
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
      <button type="button" data-add=${section} @click=${() => {
        this.#add(section);
      }}>${t.format(add)}</button>
    </fieldset>`;
  }

  #itemRow(t: Messages, section: Section, row: Row, index: number, value: MessageKey, what: string) {
    const item = row.item;
    const property = item.property;
    // The birthday is a field of its own, not removed by a button.
    const birthday = property === 'BDAY';
    return html`<div class="item" data-row=${row.key} role="group" aria-label=${`${what} ${String(index + 1)}`}>
      ${birthday ? nothing : this.#labelChoice(t, row)} ${this.#value(t, section, row, value)}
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
      ${birthday
        ? nothing
        : html`<button
            type="button"
            aria-label=${t.format('editor.remove.label', { what: propertyCaption(property, t), position: index + 1 })}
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

  #date(t: Messages, row: Row) {
    const raw = partText(row.item.parts, 0, '');
    const input = dateInput(raw);
    const label = t.format(row.item.property === 'BDAY' ? 'editor.birthday' : 'editor.value.date');
    if (input === undefined) {
      // A date without a year, or with a time: kept as written unless typed again.
      return this.#text(`${label} (${t.format('editor.value.date.as-written')})`, raw, (text) => {
        this.#setParts(row.key, [[text]]);
      });
    }
    return this.#text(
      label,
      input,
      (text) => {
        this.#setParts(row.key, [[dateFromInput(text, this.#version())]]);
      },
      { type: 'date' },
    );
  }

  // ----- Dialogs -----

  #dialogs(t: Messages): TemplateResult | typeof nothing {
    const phase = this.phase;
    if (this.discarding) {
      return html`<dialog aria-labelledby="discard-question" @cancel=${this.#keepEditing}>
        <p id="discard-question">${t.format('editor.discard.question')}</p>
        <div class="actions">
          <button type="button" @click=${this.#discard}>${t.format('editor.discard.confirm')}</button>
          <button type="button" autofocus @click=${this.#keepEditing}>${t.format('editor.discard.keep')}</button>
        </div>
      </dialog>`;
    }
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
          <button type="button" @click=${this.#discard}>${t.format('conflict.discard')}</button>
        </div>
      </dialog>`;
    }
    return nothing;
  }

  #conflictDialog(t: Messages, phase: Extract<Phase, { kind: 'conflict' }>) {
    const kept = phase.edit.operations.length - phase.conflicts.length;
    const complete = phase.conflicts.every((conflict) => phase.choices.has(conflict.operation));
    const choose = (operation: number, choice: Choice) => {
      const choices = new Map(phase.choices);
      choices.set(operation, choice);
      this.phase = { ...phase, choices };
    };
    return html`<dialog aria-labelledby="conflict-heading" aria-describedby="conflict-explanation" @cancel=${this.#backToEditing}>
      <h3 id="conflict-heading">${t.format('conflict.heading')}</h3>
      <p id="conflict-explanation">${t.format('conflict.explanation')}</p>
      ${phase.conflicts.map((conflict) => {
        const name = `conflict-${String(conflict.operation)}`;
        const radio = (choice: Choice, text: string) =>
          html`<label
            ><input
              type="radio"
              name=${name}
              .checked=${phase.choices.get(conflict.operation) === choice}
              @change=${() => {
                choose(conflict.operation, choice);
              }}
            />${text}</label
          >`;
        return html`<fieldset>
          <legend>${t.format('conflict.field', { field: propertyCaption(conflict.property, t) })}</legend>
          ${radio('mine', t.format('conflict.mine', { value: this.#valueText(t, conflict.mine) }))}
          ${radio('theirs', t.format('conflict.theirs', { value: this.#valueText(t, conflict.theirs) }))}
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

  /** An item's value in one line, with its label: what a conflict compares. */
  #valueText(t: Messages, value: ItemValue | undefined): string {
    if (value === undefined) return t.format('conflict.removed');
    const text = value.parts
      .flat()
      .map((part) => part.trim())
      .filter((part) => part !== '')
      .join(', ');
    const label = labelText(value.label, t);
    return label === '' ? text : `${text} (${label})`;
  }

  // ----- Actions -----

  #submitted(event: SubmitEvent): void {
    event.preventDefault();
    void this.#save();
  }

  async #save(): Promise<void> {
    const session = this.session;
    if (session === undefined || this.phase.kind !== 'editing') return;
    const editing = this.#editing;
    if (editing === undefined) {
      const collection = this.collection;
      if (collection === undefined) return;
      const items = this.#items();
      await this.#busy(async () => {
        const id = await session.createContact(collection, items);
        this.#loadedFor = undefined;
        this.#saved({ id, merged: false, stale: session.contacts?.get(id) === undefined });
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
  async #persist(task: (session: Session, collection: string) => Promise<SaveOutcome>, choices?: ReadonlyMap<number, Choice>): Promise<void> {
    const session = this.session;
    const editing = this.#editing;
    if (session === undefined || editing === undefined) return;
    const operations = this.#operations();
    const edit: ContactEdit = { base: editing.object, operations };
    await this.#busy(async () => {
      const outcome = await task(session, editing.collection);
      switch (outcome.status) {
        case 'saved':
          this.#saved({ id: editing.id, merged: outcome.merged, stale: outcome.written.status === 'stale' });
          return;
        case 'conflict':
          this.phase = { kind: 'conflict', edit, theirs: outcome.theirs, conflicts: outcome.conflicts, choices: new Map(choices ?? []) };
          return;
        case 'deleted':
          this.phase = { kind: 'deleted', edit };
          return;
      }
    });
  }

  /** Shows the operation in progress after a while (5.4), and its failure. */
  async #busy(task: () => Promise<void>): Promise<void> {
    this.phase = { kind: 'saving' };
    this.error = undefined;
    this.slow = false;
    clearTimeout(this.#slowTimer);
    this.#slowTimer = setTimeout(() => {
      this.slow = true;
    }, PROGRESS_DELAY_MS);
    try {
      await task();
    } catch (error) {
      this.error = error instanceof DavError ? error : new DavError('unexpected-response', String(error), { cause: error });
    } finally {
      clearTimeout(this.#slowTimer);
      this.slow = false;
      // The task may have moved on to a dialog; otherwise the form is back.
      if (this.#phaseNow().kind === 'saving') this.phase = { kind: 'editing' };
    }
  }

  /** The phase as it is now, which an awaited task may have changed. */
  #phaseNow(): Phase {
    return this.phase;
  }

  #saved(detail: ContactSavedDetail): void {
    this.#editing = undefined;
    this.rows = [];
    this.phase = { kind: 'idle' };
    this.dispatchEvent(new CustomEvent<ContactSavedDetail>('nm-contact-saved', { detail, bubbles: true, composed: true }));
  }

  #close(): void {
    this.#leaving?.(true);
    this.#leaving = undefined;
    this.discarding = false;
    this.#editing = undefined;
    this.rows = [];
    this.phase = { kind: 'idle' };
    this.dispatchEvent(new CustomEvent('nm-contact-closed', { bubbles: true, composed: true }));
  }

  #cancelled(): void {
    if (!this.dirty) {
      this.#close();
      return;
    }
    this.discarding = true;
  }

  #discard(): void {
    this.#close();
  }

  #keepEditing(event?: Event): void {
    event?.preventDefault();
    this.discarding = false;
    this.#leaving?.(false);
    this.#leaving = undefined;
  }

  #backToEditing(event?: Event): void {
    event?.preventDefault();
    this.phase = { kind: 'editing' };
  }
}
