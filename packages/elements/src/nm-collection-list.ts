// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { DavError, hrefKey, isSelectable, isShown, type CollectionContents, type CollectionInfo, type CollectionKind, type Session, type SignedIn } from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { collectionName, colorInput, safeColor, sortCollections } from './collection-format.js';
import { diagnose } from './diagnosis.js';
import { cssProperty } from './directives/css-property.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { PROGRESS_DELAY_MS } from './nm-sign-in.js';
import { SessionController } from './session-controller.js';

/** The colour a new collection starts with. */
const NEW_COLOR = '#3a7bd5';

/** The dialog open on the collections (3.6): the form to create or edit one, or the confirmation of a deletion. */
type Managing =
  | {
      readonly step: 'form';
      readonly kind: CollectionKind;
      /** The collection edited; undefined to create one. */
      readonly collection: CollectionInfo | undefined;
      readonly name: string;
      /** `#rrggbb`, or undefined for no colour. */
      readonly color: string | undefined;
    }
  | {
      readonly step: 'delete';
      readonly collection: CollectionInfo;
      /** What it holds, as the server last said. */
      readonly contents: CollectionContents;
      /** The contents changed since the user was first told. */
      readonly changed: boolean;
      /** Whether the server tells the other participants of its events (R-PROTO-38), `undefined` when it cannot be told. */
      readonly schedules: boolean | undefined;
    };

/** What the last operation on a collection left to say. */
interface Notice {
  readonly message: MessageKey;
  readonly args: Readonly<Record<string, string | number>>;
  /** The server did not keep the colour asked for (3.6). */
  readonly colorRefused?: CollectionKind | undefined;
}

/**
 * The calendars and address books of a signed-in session (7.3): address
 * books, event calendars, and, apart, the calendars that hold no events.
 * Each is named, so that its colour is never the only way to tell it
 * (R-UX-13). A check box chooses whether an address book or an event
 * calendar is shown; the choice is kept by the session, in the local
 * cache, and only shown collections are synchronised.
 *
 * Address books and event calendars can be created, renamed, recoloured
 * and deleted (3.6). A deletion names what it loses, and deletes nothing if
 * that changed meanwhile. Tasks and journal entries, which are not shown,
 * are counted, and lost only once the user has agreed to that too
 * (R-PROTO-40).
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
    .check {
      align-items: baseline;
    }
    [role='alert'] {
      border: 1px solid;
      padding: 0.5rem;
    }
  `;

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  declare managing: Managing | undefined;
  /** An operation on a collection is running; 'shown' once it has run long enough to say so (5.4). */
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
    const creatable = (kind: CollectionKind) => this.session?.canCreateCollection(kind) === true;
    const { notice } = this;

    return html`
      <h2>${t.format('collections.heading')}</h2>
      ${sorted.length === 0
        ? html`<p>${t.format('collections.none')}</p>
            <p>${t.format(creatable('calendar') || creatable('addressbook') ? 'collections.none.create' : 'collections.none.advice')}</p>`
        : nothing}
      ${state.shown === undefined && sorted.length > 0 ? html`<p class="hint">${t.format('collections.choose')}</p>` : nothing}
      ${this.#group(t, state, 'collections.address-books', addressBooks, 'addressbook')}
      ${this.#group(t, state, 'collections.calendars', calendars, 'calendar')}
      ${this.#group(t, state, 'collections.other-calendars', others)}
      ${notice === undefined
        ? nothing
        : html`<p role="status" class="notice">
            ${t.format(notice.message, notice.args)}${notice.colorRefused === undefined ? nothing : html` ${t.format(`collections.color-refused.${notice.colorRefused}`)}`}
          </p>`}
      ${this.#dialog(t)}
    `;
  }

  /** One section of the list. Those of a `kind` can be managed: calendars without events, which this application does not show, cannot. */
  #group(t: Messages, state: SignedIn, heading: MessageKey, collections: readonly CollectionInfo[], kind?: CollectionKind) {
    const creatable = kind !== undefined && this.session?.canCreateCollection(kind) === true;
    if (collections.length === 0 && !creatable) {
      return nothing;
    }
    return html`
      <section>
        <h3>${t.format(heading)}</h3>
        ${kind === undefined ? html`<p class="hint">${t.format('collections.other-calendars.hint')}</p>` : nothing}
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
              ${kind !== undefined && !collection.readOnly
                ? html`<button
                    type="button"
                    class="edit"
                    aria-label=${t.format(`collections.edit.label.${kind}`, { name: collectionName(collection) })}
                    @click=${() => {
                      this.#edit(kind, collection);
                    }}
                  >
                    ${t.format('collections.edit')}
                  </button>`
                : nothing}
            </li>`;
          })}
        </ul>
        ${creatable
          ? html`<button
              type="button"
              class=${`new-${kind}`}
              @click=${() => {
                this.#edit(kind);
              }}
            >
              ${t.format(`collections.new.${kind}`)}
            </button>`
          : nothing}
      </section>
    `;
  }

  // ----- Dialogs -----

  #dialog(t: Messages) {
    const managing = this.managing;
    if (managing === undefined) return nothing;
    const failure =
      this.failure === undefined
        ? nothing
        : html`<p role="alert">${t.format('collections.error')} ${t.format(diagnose(this.failure).message)}</p>`;
    const progress = this.working === 'shown' ? html`<span role="status">${t.format('collections.working')}</span>` : nothing;
    return managing.step === 'delete' ? this.#deletion(t, managing, failure, progress) : this.#form(t, managing, failure, progress);
  }

  /** What a deletion loses, in full (R-PROTO-40, R-PROTO-42). */
  #deletion(t: Messages, managing: Extract<Managing, { step: 'delete' }>, failure: unknown, progress: unknown) {
    const busy = this.working !== 'no';
    const { collection, contents, changed, schedules } = managing;
    const { kind, components } = collection;
    const { items, tasks, journals } = contents;
    const unseen = tasks + journals > 0;
    // A calendar that takes tasks has none now: worth saying, since they would not be seen here.
    const mayHoldUnseen = kind === 'calendar' && (components === undefined || components.includes('VTODO') || components.includes('VJOURNAL'));
    return html`<dialog aria-labelledby="delete-question" aria-describedby="delete-warning" @cancel=${this.#close}>
      <form
        @submit=${(event: SubmitEvent) => {
          event.preventDefault();
          if (!busy) void this.#delete(managing);
        }}
      >
        ${changed ? html`<p>${t.format(`collections.delete.changed.${kind}`)}</p>` : nothing}
        <p id="delete-question">${t.format(`collections.delete.question.${kind}`, { name: collectionName(collection), count: items })}</p>
        ${unseen
          ? html`<p>${t.format('collections.delete.unseen')}</p>
              <ul class="unseen">
                ${tasks > 0 ? html`<li>${t.format('collections.delete.unseen.tasks', { count: tasks })}</li>` : nothing}
                ${journals > 0 ? html`<li>${t.format('collections.delete.unseen.journals', { count: journals })}</li>` : nothing}
              </ul>
              <label class="check"><input type="checkbox" class="unseen-too" required ?disabled=${busy} />${t.format('collections.delete.unseen.confirm')}</label>`
          : mayHoldUnseen
            ? html`<p>${t.format('collections.delete.unseen.none')}</p>`
            : nothing}
        ${kind === 'calendar' && items > 0 && schedules !== false ? html`<p class="scheduling">${t.format(`collections.delete.scheduling.${schedules === true ? 'yes' : 'maybe'}`)}</p>` : nothing}
        <p id="delete-warning">${t.format('collections.delete.warning')}</p>
        ${failure}
        <div class="actions">
          <button type="submit" class="confirm-delete" ?disabled=${busy}>${t.format(`collections.delete.confirm.${kind}`)}</button>
          <button type="button" autofocus ?disabled=${busy} @click=${this.#close}>${t.format('collections.delete.keep')}</button>
          ${progress}
        </div>
      </form>
    </dialog>`;
  }

  #form(t: Messages, managing: Extract<Managing, { step: 'form' }>, failure: unknown, progress: unknown) {
    const busy = this.working !== 'no';
    const { kind, collection, name, color } = managing;
    const heading = collection === undefined ? t.format(`collections.dialog.new.${kind}`) : t.format(`collections.dialog.edit.${kind}`, { name: collectionName(collection) });
    const named = name.trim() !== '';
    return html`<dialog aria-labelledby="form-heading" @cancel=${this.#close}>
      <form
        @submit=${(event: SubmitEvent) => {
          event.preventDefault();
          if (named && !busy) void this.#save(managing);
        }}
      >
        <h3 id="form-heading">${heading}</h3>
        <label
          >${t.format('collections.name')}
          <input
            type="text"
            class="name"
            autocomplete="off"
            autofocus
            required
            .value=${name}
            @input=${(event: Event) => {
              const input = event.target as HTMLInputElement;
              // The browser says it at the field when the form is submitted.
              input.setCustomValidity(this.#taken(kind, collection, input.value) ? t.format(`collections.name.taken.${kind}`) : '');
              this.#change({ name: input.value });
            }}
          />
        </label>
        <label
          >${t.format('collections.color')}
          <input
            type="color"
            ?disabled=${color === undefined}
            .value=${color ?? NEW_COLOR}
            @input=${(event: Event) => {
              this.#change({ color: (event.target as HTMLInputElement).value });
            }}
          />
        </label>
        <label
          ><input
            type="checkbox"
            .checked=${color === undefined}
            @change=${(event: Event) => {
              this.#change({ color: (event.target as HTMLInputElement).checked ? undefined : NEW_COLOR });
            }}
          />${t.format('collections.no-color')}</label
        >
        ${failure}
        <div class="actions">
          <button type="submit" ?disabled=${!named || busy}>${t.format(collection === undefined ? 'collections.create' : 'collections.save')}</button>
          <button type="button" ?disabled=${busy} @click=${this.#close}>${t.format('collections.cancel')}</button>
          ${collection === undefined
            ? nothing
            : html`<button
                type="button"
                class="delete"
                ?disabled=${busy}
                @click=${() => {
                  void this.#askDelete(collection);
                }}
              >
                ${t.format(`collections.delete.${kind}`)}
              </button>`}
          ${progress}
        </div>
      </form>
    </dialog>`;
  }

  /** Whether another collection of the kind has the name: two calendars should not (RFC 4791 section 5.3.1), nor can the user tell two address books apart. */
  #taken(kind: CollectionKind, collection: CollectionInfo | undefined, typed: string): boolean {
    const state = this.#state.state;
    const name = typed.trim();
    if (state?.status !== 'signed-in' || (collection !== undefined && name === collectionName(collection))) return false;
    return state.collections.some((other) => other.kind === kind && collectionName(other) === name);
  }

  #edit(kind: CollectionKind, collection?: CollectionInfo): void {
    this.failure = undefined;
    this.notice = undefined;
    this.managing =
      collection === undefined
        ? { step: 'form', kind, collection, name: '', color: NEW_COLOR }
        : { step: 'form', kind, collection, name: collectionName(collection), color: colorInput(collection.color) };
  }

  #change(change: { readonly name?: string; readonly color?: string | undefined }): void {
    const managing = this.managing;
    if (managing?.step !== 'form') return;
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

  async #save({ kind, collection, name: typed, color }: Extract<Managing, { step: 'form' }>): Promise<void> {
    const session = this.session;
    if (session === undefined) return;
    const name = typed.trim();
    await this.#run(async () => {
      if (collection === undefined) {
        const { colorKept } = await session.createCollection(kind, name, color);
        this.notice = { message: `collections.created.${kind}`, args: { name }, colorRefused: colorKept ? undefined : kind };
      } else {
        const before = colorInput(collection.color);
        const { colorKept } = await session.updateCollection(hrefKey(collection.url), {
          ...(name === collectionName(collection) ? {} : { displayName: name }),
          ...(color === before ? {} : { color: color ?? null }),
        });
        this.notice = { message: `collections.updated.${kind}`, args: { name }, colorRefused: colorKept ? undefined : kind };
      }
      this.managing = undefined;
    });
  }

  async #askDelete(collection: CollectionInfo): Promise<void> {
    const session = this.session;
    if (session === undefined) return;
    await this.#run(async () => {
      const [contents, schedules] = await Promise.all([session.collectionContents(hrefKey(collection.url)), collection.kind === 'calendar' ? session.schedules() : false]);
      this.managing = { step: 'delete', collection, contents, changed: false, schedules };
    });
  }

  async #delete(managing: Extract<Managing, { step: 'delete' }>): Promise<void> {
    const session = this.session;
    if (session === undefined) return;
    const { collection, contents } = managing;
    await this.#run(async () => {
      const outcome = await session.deleteCollection(hrefKey(collection.url), contents);
      if (outcome.status === 'changed') {
        // What was agreed to is no longer what would be lost: asked again from the beginning.
        const agreed = this.renderRoot.querySelector<HTMLInputElement>('.unseen-too');
        if (agreed !== null) agreed.checked = false;
        this.managing = { ...managing, contents: outcome.contents, changed: true };
        return;
      }
      this.managing = undefined;
      this.notice = { message: `collections.deleted.${collection.kind}`, args: { name: collectionName(collection) } };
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
