// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { DavError, hrefKey, isSelectable, isShown, type CollectionInfo, type Session, type SignedIn } from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { collectionName, colorInput, safeColor, sortCollections } from './collection-format.js';
import { diagnose } from './diagnosis.js';
import { cssProperty } from './directives/css-property.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { PROGRESS_DELAY_MS } from './nm-sign-in.js';
import { SessionController } from './session-controller.js';

/** The colour a new address book starts with. */
const NEW_COLOR = '#3a7bd5';

/** The dialog open on the address books (3.6): the form to create or edit one, or the confirmation of a deletion. */
type Managing =
  | {
      readonly kind: 'form';
      /** The address book edited; undefined to create one. */
      readonly book: CollectionInfo | undefined;
      readonly name: string;
      /** `#rrggbb`, or undefined for no colour. */
      readonly color: string | undefined;
    }
  | {
      readonly kind: 'delete';
      readonly book: CollectionInfo;
      /** What it holds, as the server last said. */
      readonly count: number;
      /** The number changed since the user was first told. */
      readonly changed: boolean;
    };

/** What the last operation on an address book left to say. */
interface Notice {
  readonly message: MessageKey;
  readonly args?: Readonly<Record<string, string | number>>;
  readonly alert: boolean;
  /** The server did not keep the colour asked for (3.6). */
  readonly colorRefused?: boolean;
}

/**
 * The calendars and address books of a signed-in session (7.3): address
 * books, event calendars, and, apart, the calendars that hold no events.
 * Each is named, so that its colour is never the only way to tell it
 * (R-UX-13). A check box chooses whether an address book or an event
 * calendar is shown; the choice is kept by the session, in the local
 * cache, and only shown collections are synchronised.
 *
 * Address books can be created, renamed, recoloured and deleted (3.6);
 * a deletion names the number of contacts it loses, and deletes nothing if
 * that number changed meanwhile.
 *
 * @csspart swatch - the colour mark of a collection
 */
export class NmCollectionList extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    managing: { state: true },
    working: { state: true },
    failure: { state: true },
    notice: { state: true },
  };

  static override styles = css`
    h2 {
      font-size: 1.25rem;
    }
    h3 {
      font-size: 1rem;
      margin-block-end: 0.25rem;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li,
    label {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    li {
      padding-block: 0.25rem;
      flex-wrap: wrap;
    }
    .swatch {
      inline-size: 0.875rem;
      block-size: 0.875rem;
      border-radius: 50%;
      border: 1px solid CanvasText;
      background: var(--nm-collection-color, transparent);
      forced-color-adjust: none;
      flex: none;
    }
    .badge {
      font-size: 0.875rem;
    }
    .hint {
      margin-block-start: 0;
      font-size: 0.875rem;
    }
    dialog {
      max-inline-size: min(32rem, 90vw);
    }
    dialog label {
      margin-block: 0.5rem;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-block-start: 1rem;
    }
    [role='alert'] {
      border: 1px solid;
      padding: 0.5rem;
    }
  `;

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  declare managing: Managing | undefined;
  /** An operation on an address book is running; 'shown' once it has run long enough to say so (5.4). */
  declare working: 'no' | 'quiet' | 'shown';
  /** Why the operation of the open dialog failed. */
  declare failure: DavError | undefined;
  declare notice: Notice | undefined;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;

  constructor() {
    super();
    this.managing = undefined;
    this.working = 'no';
    this.failure = undefined;
    this.notice = undefined;
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    // Dialogs are modal (5.4): opened once rendered.
    const root = this.renderRoot as ShadowRoot;
    for (const dialog of root.querySelectorAll('dialog')) {
      if (!dialog.open) dialog.showModal();
      // A control disabled while an operation runs cannot take the focus
      // when the dialog opens, which then focuses itself (HTML, dialog
      // focusing steps), and a disabled control loses it: once the controls
      // are enabled again, the one meant to have it gets it back.
      const focused = root.activeElement;
      if (focused === null || focused === dialog || !dialog.contains(focused)) dialog.querySelector<HTMLElement>('[autofocus]:not(:disabled)')?.focus();
    }
  }

  override render() {
    const t = this.#messages();
    const state = this.#state.state;
    if (state?.status !== 'signed-in') {
      return nothing;
    }
    const sorted = sortCollections(state.collections, t.locale);
    const addressBooks = sorted.filter((c) => c.kind === 'addressbook');
    const calendars = sorted.filter((c) => c.kind === 'calendar' && c.eventCalendar);
    const others = sorted.filter((c) => c.kind === 'calendar' && !c.eventCalendar);
    const creatable = this.session?.canCreateAddressBook() === true;

    return html`
      <h2>${t.format('collections.heading')}</h2>
      ${sorted.length === 0
        ? html`<p>${t.format('collections.none')}</p>
            <p>${t.format(creatable ? 'collections.none.create' : 'collections.none.advice')}</p>`
        : nothing}
      ${state.shown === undefined && sorted.length > 0 ? html`<p class="hint">${t.format('collections.choose')}</p>` : nothing}
      ${this.#group(t, state, 'collections.address-books', addressBooks, undefined, creatable)}
      ${this.#group(t, state, 'collections.calendars', calendars)}
      ${this.#group(t, state, 'collections.other-calendars', others, 'collections.other-calendars.hint')}
      ${this.notice === undefined
        ? nothing
        : html`<p role=${this.notice.alert ? 'alert' : 'status'} class="notice">
            ${t.format(this.notice.message, this.notice.args)}${this.notice.colorRefused === true ? html` ${t.format('collections.color-refused')}` : nothing}
          </p>`}
      ${this.#dialog(t)}
    `;
  }

  #group(t: Messages, state: SignedIn, heading: MessageKey, collections: readonly CollectionInfo[], hint?: MessageKey, creatable = false) {
    if (collections.length === 0 && !creatable) {
      return nothing;
    }
    const books = heading === 'collections.address-books';
    return html`
      <section>
        <h3>${t.format(heading)}</h3>
        ${hint === undefined ? nothing : html`<p class="hint">${t.format(hint)}</p>`}
        <ul>
          ${collections.map((collection) => {
            const color = safeColor(collection.color);
            const name = html`
              <span part="swatch" class="swatch" ${cssProperty('--nm-collection-color', color)}></span>
              <span>${collectionName(collection)}</span>
            `;
            return html`<li>
              ${isSelectable(collection)
                ? html`<label>
                    <input
                      type="checkbox"
                      .checked=${isShown(state.shown, collection)}
                      @change=${(event: Event) => {
                        this.#choose(collection, event);
                      }}
                    />
                    ${name}
                  </label>`
                : name}
              ${collection.readOnly ? html`<span class="badge">${t.format('collections.read-only')}</span>` : nothing}
              ${books && !collection.readOnly
                ? html`<button
                    type="button"
                    class="edit-book"
                    aria-label=${t.format('collections.edit.label', { name: collectionName(collection) })}
                    @click=${() => {
                      this.#edit(collection);
                    }}
                  >
                    ${t.format('collections.edit')}
                  </button>`
                : nothing}
            </li>`;
          })}
        </ul>
        ${books && creatable
          ? html`<button
              type="button"
              class="new-book"
              @click=${() => {
                this.#edit(undefined);
              }}
            >
              ${t.format('collections.new')}
            </button>`
          : nothing}
      </section>
    `;
  }

  // ----- Dialogs -----

  #dialog(t: Messages) {
    const managing = this.managing;
    if (managing === undefined) return nothing;
    const busy = this.working !== 'no';
    const failure =
      this.failure === undefined
        ? nothing
        : html`<p role="alert">${t.format('collections.error')} ${t.format(diagnose(this.failure).message)}</p>`;
    const progress = this.working === 'shown' ? html`<span role="status">${t.format('collections.working')}</span>` : nothing;
    if (managing.kind === 'delete') {
      const name = collectionName(managing.book);
      return html`<dialog aria-labelledby="delete-book-question" aria-describedby="delete-book-warning" @cancel=${this.#close}>
        ${managing.changed ? html`<p>${t.format('collections.delete.changed')}</p>` : nothing}
        <p id="delete-book-question">${t.format('collections.delete.question', { name, count: managing.count })}</p>
        <p id="delete-book-warning">${t.format('collections.delete.warning')}</p>
        ${failure}
        <div class="actions">
          <button
            type="button"
            class="confirm-delete-book"
            ?disabled=${busy}
            @click=${() => {
              void this.#delete(managing.book, managing.count);
            }}
          >
            ${t.format('collections.delete.confirm')}
          </button>
          <button type="button" autofocus ?disabled=${busy} @click=${this.#close}>${t.format('collections.delete.keep')}</button>
          ${progress}
        </div>
      </dialog>`;
    }
    const heading = managing.book === undefined ? t.format('collections.dialog.new') : t.format('collections.dialog.edit', { name: collectionName(managing.book) });
    const named = managing.name.trim() !== '';
    return html`<dialog aria-labelledby="book-heading" @cancel=${this.#close}>
      <form
        @submit=${(event: SubmitEvent) => {
          event.preventDefault();
          if (named && !busy) void this.#save(managing);
        }}
      >
        <h3 id="book-heading">${heading}</h3>
        <label
          >${t.format('collections.name')}
          <input
            type="text"
            class="book-name"
            autocomplete="off"
            autofocus
            required
            .value=${managing.name}
            @input=${(event: Event) => {
              this.#change({ name: (event.target as HTMLInputElement).value });
            }}
          />
        </label>
        <label
          >${t.format('collections.color')}
          <input
            type="color"
            ?disabled=${managing.color === undefined}
            .value=${managing.color ?? NEW_COLOR}
            @input=${(event: Event) => {
              this.#change({ color: (event.target as HTMLInputElement).value });
            }}
          />
        </label>
        <label
          ><input
            type="checkbox"
            .checked=${managing.color === undefined}
            @change=${(event: Event) => {
              this.#change({ color: (event.target as HTMLInputElement).checked ? undefined : NEW_COLOR });
            }}
          />${t.format('collections.no-color')}</label
        >
        ${failure}
        <div class="actions">
          <button type="submit" ?disabled=${!named || busy}>${t.format(managing.book === undefined ? 'collections.create' : 'collections.save')}</button>
          <button type="button" ?disabled=${busy} @click=${this.#close}>${t.format('collections.cancel')}</button>
          ${managing.book === undefined
            ? nothing
            : html`<button
                type="button"
                class="delete-book"
                ?disabled=${busy}
                @click=${() => {
                  if (managing.book !== undefined) void this.#askDelete(managing.book);
                }}
              >
                ${t.format('collections.delete')}
              </button>`}
          ${progress}
        </div>
      </form>
    </dialog>`;
  }

  #edit(book: CollectionInfo | undefined): void {
    this.failure = undefined;
    this.notice = undefined;
    this.managing =
      book === undefined
        ? { kind: 'form', book, name: '', color: NEW_COLOR }
        : { kind: 'form', book, name: collectionName(book), color: colorInput(book.color) };
  }

  #change(change: { readonly name?: string; readonly color?: string | undefined }): void {
    const managing = this.managing;
    if (managing?.kind !== 'form') return;
    this.managing = { ...managing, ...change };
    this.failure = undefined;
  }

  #close(event?: Event): void {
    event?.preventDefault();
    if (this.working !== 'no') return;
    this.managing = undefined;
    this.failure = undefined;
  }

  /** Runs an operation of the open dialog: its progress after a while (5.4), its failure in the dialog. */
  async #run(task: () => Promise<void>): Promise<void> {
    this.working = 'quiet';
    this.failure = undefined;
    const timer = setTimeout(() => {
      if (this.working === 'quiet') this.working = 'shown';
    }, PROGRESS_DELAY_MS);
    try {
      await task();
    } catch (error) {
      this.failure = error instanceof DavError ? error : new DavError('unexpected-response', String(error), { cause: error });
    } finally {
      clearTimeout(timer);
      this.working = 'no';
    }
  }

  async #save(form: Extract<Managing, { kind: 'form' }>): Promise<void> {
    const session = this.session;
    if (session === undefined) return;
    const name = form.name.trim();
    await this.#run(async () => {
      if (form.book === undefined) {
        const { colorKept } = await session.createAddressBook(name, form.color);
        this.notice = { message: 'collections.created', args: { name }, alert: false, colorRefused: !colorKept };
      } else {
        const before = colorInput(form.book.color);
        const { colorKept } = await session.updateAddressBook(hrefKey(form.book.url), {
          ...(name === collectionName(form.book) ? {} : { displayName: name }),
          ...(form.color === before ? {} : { color: form.color ?? null }),
        });
        this.notice = { message: 'collections.updated', args: { name }, alert: false, colorRefused: !colorKept };
      }
      this.managing = undefined;
    });
  }

  async #askDelete(book: CollectionInfo): Promise<void> {
    const session = this.session;
    if (session === undefined) return;
    await this.#run(async () => {
      const count = await session.addressBookSize(hrefKey(book.url));
      this.managing = { kind: 'delete', book, count, changed: false };
    });
  }

  async #delete(book: CollectionInfo, count: number): Promise<void> {
    const session = this.session;
    if (session === undefined) return;
    await this.#run(async () => {
      const outcome = await session.deleteAddressBook(hrefKey(book.url), count);
      if (outcome.status === 'changed') {
        this.managing = { kind: 'delete', book, count: outcome.count, changed: true };
        return;
      }
      this.managing = undefined;
      this.notice = { message: 'collections.deleted', args: { name: collectionName(book) }, alert: false };
    });
  }

  /** Shows or hides a collection; the first choice starts from the default, every selectable collection. */
  #choose(collection: CollectionInfo, event: Event): void {
    const input = event.currentTarget;
    const state = this.session?.state;
    if (!(input instanceof HTMLInputElement) || state?.status !== 'signed-in') {
      return;
    }
    const keys = new Set(state.shown ?? state.collections.filter(isSelectable).map((c) => hrefKey(c.url)));
    const key = hrefKey(collection.url);
    if (input.checked) {
      keys.add(key);
    } else {
      keys.delete(key);
    }
    void this.session?.setShown(keys);
  }
}
