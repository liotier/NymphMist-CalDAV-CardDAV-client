// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import {
  asDavError,
  hrefKey,
  isSelectable,
  isShown,
  type BusyTimesStatus,
  type CollectionContents,
  type CollectionInfo,
  type CollectionKind,
  type DavError,
  type Session,
  type SignedIn,
} from '@nymphmist/core';
import { css, html, LitElement, nothing } from 'lit';
import { collectionName, colorInput, freshColor, safeColor, sortCollections } from './collection-format.js';
import { takesOwnTime } from './availability.js';
import { controlStyles } from './control-styles.js';
import { diagnose } from './diagnosis.js';
import { BIRTHDAY_COLOR, displayFormats, displayZone, momentText } from './calendar-format.js';
import { saveExport } from './exporting.js';
import { failureDetails } from './failure.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { icon } from './icons.js';
import { defineLater, type LaterElement } from './later.js';
import { alerting, alertStyles, spokenOnlyStyles, telling } from './live-region.js';
import { ModalDialogs, pageBack } from './modal-dialogs.js';
import { PROGRESS_DELAY_MS } from './nm-sign-in.js';
import { failureNotice, type Notice } from './operation.js';
import { SessionController } from './session-controller.js';
import { swatch } from './swatch.js';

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
    }
  | {
      readonly step: 'export';
      /** The key of the collection to export. */
      readonly target: string;
    };

/** What the last operation on a collection left to say. */
interface Outcome extends Notice {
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
 * What a calendar or an address book holds can be exported to a file
 * (R-DATA-50). A file is imported by another element, `nm-import-dialog`,
 * which outlives this one when the user goes elsewhere in the application:
 * the host opens it.
 *
 * What is listed first is for the host to say, with `first`: the calendars
 * beside a calendar, the address books beside contacts.
 *
 * @fires nm-import-request - the user wants to import a file; `nm-import-dialog` is registered by then
 * @fires nm-availability-request - the user wants the text of their free times; `nm-availability` is registered by then
 * @csspart swatch - the colour mark of a collection
 */
export class NmCollectionList extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    locale: {},
    timeZone: { attribute: 'time-zone' },
    first: {},
    managing: { state: true },
    working: { state: true },
    failure: { state: true },
    notice: { state: true },
  };

  static override styles = [alertStyles, controlStyles, spokenOnlyStyles, css`
    section {
      margin-block-end: 0.5rem;
    }
    /* The buttons at the end of the lines make a column, that of the heading included. */
    .heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      min-block-size: var(--_control);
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
      min-block-size: var(--_control);
      border-radius: var(--_radius);
    }
    li:hover {
      background: var(--_hover);
    }
    li:has(.busy-failure) {
      flex-wrap: wrap;
    }
    li > label {
      flex: 1;
      min-block-size: var(--_control);
    }
    li .name {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .badge {
      margin-inline-start: auto;
      padding-inline-end: 0.5rem;
      font-size: var(--_small);
      color: var(--_muted);
    }
    button.edit {
      color: var(--_muted);
    }
    /* Under the name, past the box and the swatch. */
    .busy-failure {
      flex-basis: 100%;
      margin-block: 0 0.5rem;
      padding-inline-start: 1.5rem;
      font-size: var(--_small);
      color: var(--_muted);
    }
    .hint {
      margin-block: 0 0.25rem;
    }
    .files {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 0.75rem;
      padding-block-start: 0.5rem;
      border-block-start: 1px solid var(--_edge);
    }
    /* The drawings are under the headings, not the frames that they do not have, on each line. */
    .files button {
      padding-inline: 0.5rem;
      margin-inline-start: -0.5rem;
    }
    dialog ul {
      list-style: disc;
      padding-inline-start: 1.25rem;
    }
    dialog li {
      display: list-item;
      min-block-size: 0;
    }
    dialog {
      max-inline-size: min(32rem, 90vw);
    }
    dialog h3 {
      margin-block-end: 0.75rem;
      font-size: var(--_title);
      overflow-wrap: anywhere;
    }
    dialog label {
      margin-block-end: 0.75rem;
    }
    /* A field is under its label, as in the editors; a box is before it. */
    dialog label:not(:has([type='checkbox'])) {
      display: grid;
      justify-items: start;
      gap: 0.125rem;
    }
    dialog [type='text'] {
      inline-size: 100%;
      min-inline-size: min(18rem, 70vw);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-block-start: 1rem;
    }
  `];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The locale of numbers and dates: the browser's by default, not the interface language (R-UX-20). */
  declare locale: string | undefined;
  /** The zone of whoever chose none (R-DATA-32); the browser's by default. */
  declare timeZone: string | undefined;
  /** The kind of collections to list first; the address books by default. */
  declare first: CollectionKind | undefined;
  declare managing: Managing | undefined;
  /** An operation on a collection is running; 'shown' once it has run long enough to say so (5.4). */
  declare working: 'no' | 'quiet' | 'shown';
  /** Why the operation of the open dialog failed. */
  declare failure: DavError | undefined;
  declare notice: Outcome | undefined;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;

  constructor() {
    super();
    this.managing = undefined;
    this.working = 'no';
    this.failure = undefined;
    this.notice = undefined;
    new ModalDialogs(this, 'input, button');
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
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

    const books = this.#group(t, state, 'collections.address-books', addressBooks, 'addressbook');
    const events = html`${this.#group(t, state, 'collections.calendars', calendars, 'calendar')} ${this.#group(t, state, 'collections.other-calendars', others)}`;

    return html`
      <h2 class="spoken-only">${t.format('collections.heading')}</h2>
      ${sorted.length === 0
        ? html`<p>${t.format('collections.none')}</p>
            <p>${t.format(creatable('calendar') || creatable('addressbook') ? 'collections.none.create' : 'collections.none.advice')}</p>`
        : nothing}
      ${this.first === 'calendar' ? html`${events} ${books}` : html`${books} ${events}`} ${this.#files(t, sorted)}
      ${this.#outcome(t)} ${this.#dialog(t)}
    `;
  }

  /** What the last operation left to say, and, of a failure, what can be done about it and its details (7.4). */
  #outcome(t: Messages) {
    const { notice } = this;
    const { error, alert = false, colorRefused } = notice ?? {};
    const text =
      notice === undefined
        ? undefined
        : html`<p class="notice">${t.format(notice.message, notice.args ?? {})}${colorRefused === undefined ? nothing : html` ${t.format(`collections.color-refused.${colorRefused}`)}`}</p>
            ${error === undefined ? nothing : html`<p>${t.format(diagnose(error).advice)}</p>`}`;
    return html`${alerting(alert ? text : undefined)} ${telling(alert || text === undefined ? nothing : text)} ${error === undefined ? nothing : failureDetails(t, error)}`;
  }

  /** One section of the list. Those of a `kind` can be managed: calendars without events, which this application does not show, cannot. */
  #group(t: Messages, state: SignedIn, heading: MessageKey, collections: readonly CollectionInfo[], kind?: CollectionKind) {
    const creatable = kind !== undefined && this.session?.canCreateCollection(kind) === true;
    if (collections.length === 0 && !creatable) {
      return nothing;
    }
    // The birthdays have a colour, whatever the calendars have.
    const marked = kind === 'calendar' || collections.some(({ color }) => safeColor(color) !== undefined);
    return html`
      <section>
        <div class="heading">
          <h3>${t.format(heading)}</h3>
          ${creatable
            ? html`<button
                type="button"
                class=${`quiet only-icon new-${kind}`}
                aria-label=${t.format(`collections.new.${kind}`)}
                title=${t.format(`collections.new.${kind}`)}
                @click=${() => {
                  this.#edit(kind);
                }}
              >
                ${icon('plus')}
              </button>`
            : nothing}
        </div>
        ${kind === undefined ? html`<p class="hint">${t.format('collections.other-calendars.hint')}</p>` : nothing}
        ${kind !== undefined && collections.length === 0 && state.collections.length > 0 ? html`<p class="hint">${t.format(`collections.empty.${kind}`)}</p>` : nothing}
        <ul>
          ${collections.map((collection) => {
            return html`<li>
              ${this.#entry(state, collection, marked)}
              ${collection.readOnly ? html`<span class="badge">${t.format(collection.busyOnly ? 'collections.busy-only' : 'collections.read-only')}</span>` : nothing}
              ${kind !== undefined && !collection.readOnly
                ? html`<button
                    type="button"
                    class="quiet only-icon edit"
                    aria-label=${t.format(`collections.edit.label.${kind}`, { name: collectionName(collection) })}
                    title=${t.format(`collections.edit.label.${kind}`, { name: collectionName(collection) })}
                    @click=${() => {
                      this.#edit(kind, collection);
                    }}
                  >
                    ${icon('edit')}
                  </button>`
                : nothing}
              ${collection.busyOnly && isShown(state.shown, collection) ? this.#busyFailure(t, state, state.busyTimes.get(hrefKey(collection.url))) : nothing}
            </li>`;
          })}
          ${kind === 'calendar' ? this.#birthdays(t, state) : nothing}
        </ul>
      </section>
    `;
  }

  /** The birthdays of the contacts: no calendar of the server, but shown or not like one (R-DATA-72). */
  #birthdays(t: Messages, state: SignedIn) {
    if (!state.collections.some((collection) => collection.kind === 'addressbook')) return nothing;
    return html`<li>
      <label class="birthdays">
        <input
          type="checkbox"
          .checked=${state.calendarPreferences.birthdays}
          @change=${(event: Event) => {
            void this.session?.setCalendarPreferences({ birthdays: (event.target as HTMLInputElement).checked });
          }}
        />
        ${this.#named(BIRTHDAY_COLOR, t.format('calendar.birthdays'), true)}
      </label>
    </li>`;
  }

  /** Asks the host for a dialog that comes later, once its code is there. */
  async #askFor(name: LaterElement, request: string): Promise<void> {
    this.notice = undefined;
    try {
      await defineLater(name);
    } catch (error) {
      this.notice = failureNotice(error);
      return;
    }
    this.dispatchEvent(new CustomEvent(request, { bubbles: true, composed: true }));
  }

  readonly #importAsked = (): Promise<void> => this.#askFor('nm-import-dialog', 'nm-import-request');

  readonly #availabilityAsked = (): Promise<void> => this.#askFor('nm-availability', 'nm-availability-request');

  #named(color: string | undefined, name: string, marked: boolean) {
    return html`
      ${marked ? swatch(color, { place: true }) : nothing}
      <span class="name"><bdi>${name}</bdi></span>
    `;
  }

  /** A collection by its colour and its name, with the choice of showing it if it can be shown. */
  #entry(state: SignedIn, collection: CollectionInfo, marked: boolean) {
    const name = this.#named(collection.color, collectionName(collection), marked);
    if (!isSelectable(collection)) return name;
    return html`<label>
      <input
        type="checkbox"
        .checked=${isShown(state.shown, collection)}
        @change=${(event: Event) => {
          this.#choose(collection, event);
        }}
      />
      ${name}
    </label>`;
  }

  /** That the busy times of someone could not be read again, and since when (R-DATA-71). */
  #busyFailure(t: Messages, state: SignedIn, times: BusyTimesStatus | undefined) {
    if (times?.failure === undefined) return nothing;
    const { calendarPreferences } = state;
    const when = times.fetchedAt === undefined ? undefined : momentText(times.fetchedAt, displayFormats(calendarPreferences, t, this.locale), displayZone(calendarPreferences, this.timeZone));
    return html`<p class="busy-failure">
      ${t.format(`collections.busy-times.${times.failure}`)}${when === undefined ? nothing : html` ${t.format('sync.as-of', { time: when })}`}
    </p>`;
  }

  /** From and to files (R-DATA-40 to R-DATA-47, R-DATA-50 to R-DATA-52): an import needs a collection that may be written, an export one whose content is known. */
  #files(t: Messages, collections: readonly CollectionInfo[]) {
    const [first] = this.#exportable();
    const importable = collections.some((collection) => isSelectable(collection) && this.session?.canWrite(hrefKey(collection.url)) === true);
    if (first === undefined && !importable) return nothing;
    return html`<div class="files">
      ${importable
        ? html`<button
            type="button"
            class="quiet import"
            title=${t.format('collections.import.hint')}
            @click=${this.#importAsked}
          >
            ${icon('import')}${t.format('collections.import')}
          </button>`
        : nothing}
      ${first === undefined
        ? nothing
        : html`<button
            type="button"
            class="quiet export"
            title=${t.format('collections.export.hint')}
            @click=${() => {
              this.failure = undefined;
              this.notice = undefined;
              this.managing = { step: 'export', target: hrefKey(first.url) };
            }}
          >
            ${icon('export')}${t.format('collections.export')}
          </button>`}
      ${collections.some(takesOwnTime) ? html`<button type="button" class="quiet availability" title=${t.format('availability.open.hint')} @click=${this.#availabilityAsked}>${icon('calendar')}${t.format('availability.open')}</button>` : nothing}
    </div>`;
  }

  /** The collections shown, which the session holds: address books first, as in the list. */
  #exportable(): CollectionInfo[] {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return [];
    const shown = sortCollections(state.collections, this.#messages().locale).filter((collection) => isShown(state.shown, collection) && !collection.busyOnly);
    return [...shown.filter(({ kind }) => kind === 'addressbook'), ...shown.filter(({ kind }) => kind === 'calendar')];
  }

  // ----- Dialogs -----

  #dialog(t: Messages) {
    const managing = this.managing;
    if (managing === undefined) return nothing;
    if (managing.step === 'export') return this.#export(t, managing.target);
    const failed = this.failure;
    const failure = alerting(failed === undefined ? undefined : html`<p>${t.format('collections.error')} ${this.#why(t, managing, failed)}</p>`);
    const progress = telling(this.working === 'shown' ? t.format('collections.working') : nothing);
    return managing.step === 'delete' ? this.#deletion(t, managing, failure, progress) : this.#form(t, managing, failure, progress);
  }

  /** Why the open dialog did not do what it was asked. */
  #why(t: Messages, managing: Managing, failed: DavError): string {
    // Nothing in WebDAV gives a deletion this answer: Radicale does, for a collection that others use (3.8).
    if (managing.step === 'delete' && failed.kind === 'conflict') return t.format('collections.delete.conflict', { name: collectionName(managing.collection) });
    return t.format(diagnose(failed).message);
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
    const told = kind === 'calendar' && items > 0 && schedules !== false;
    // All that would be lost is read out with the question, which has the focus on the answer that loses nothing.
    const described = [...(unseen ? ['delete-unseen', 'delete-unseen-list'] : mayHoldUnseen ? ['delete-unseen'] : []), ...(told ? ['delete-scheduling'] : []), 'delete-warning'].join(' ');
    return html`<dialog aria-labelledby="delete-question" aria-describedby=${described} @cancel=${this.#close}>
      <form
        role="none"
        @submit=${(event: SubmitEvent) => {
          event.preventDefault();
          if (!busy) void this.#delete(managing);
        }}
      >
        ${telling(changed ? html`<p>${t.format(`collections.delete.changed.${kind}`)}</p>` : nothing)}
        <p id="delete-question">${t.format(`collections.delete.question.${kind}`, { name: collectionName(collection), count: items })}</p>
        ${unseen
          ? html`<p id="delete-unseen">${t.format('collections.delete.unseen')}</p>
              <ul class="unseen" id="delete-unseen-list">
                ${tasks > 0 ? html`<li>${t.format('collections.delete.unseen.tasks', { count: tasks })}</li>` : nothing}
                ${journals > 0 ? html`<li>${t.format('collections.delete.unseen.journals', { count: journals })}</li>` : nothing}
              </ul>
              <label class="check"><input type="checkbox" class="unseen-too" required aria-invalid="false" />${t.format('collections.delete.unseen.confirm')}</label>`
          : mayHoldUnseen
            ? html`<p id="delete-unseen">${t.format('collections.delete.unseen.none')}</p>`
            : nothing}
        ${told ? html`<p class="scheduling" id="delete-scheduling">${t.format(`collections.delete.scheduling.${schedules === true ? 'yes' : 'maybe'}`)}</p>` : nothing}
        <p id="delete-warning">${t.format('collections.delete.warning')}</p>
        ${failure}
        <div class="actions">
          <button type="submit" class="danger confirm-delete" aria-disabled=${busy ? 'true' : 'false'}>${t.format(`collections.delete.confirm.${kind}`)}</button>
          <button type="button" autofocus aria-disabled=${busy ? 'true' : 'false'} @click=${this.#close}>${t.format('collections.delete.keep')}</button>
          ${progress}
        </div>
      </form>
    </dialog>`;
  }

  #export(t: Messages, target: string) {
    const busy = this.working !== 'no';
    const collections = this.#exportable();
    const group = (kind: CollectionKind, label: MessageKey) => {
      const of = collections.filter((collection) => collection.kind === kind);
      if (of.length === 0) return nothing;
      return html`<optgroup label=${t.format(label)}>
        ${of.map((collection) => {
          const key = hrefKey(collection.url);
          return html`<option value=${key} ?selected=${key === target}>${collectionName(collection)}</option>`;
        })}
      </optgroup>`;
    };
    return html`<dialog aria-labelledby="export-heading" @cancel=${this.#close}>
      <form
        role="none"
        @submit=${(event: SubmitEvent) => {
          event.preventDefault();
          if (!busy) void this.#saveFile(target);
        }}
      >
        <h3 id="export-heading">${t.format('export.heading')}</h3>
        <p>${t.format('export.intro')}</p>
        <label
          >${t.format('export.which')}
          <select
            class="which"
            autofocus
            @change=${(event: Event) => {
              this.managing = { step: 'export', target: (event.target as HTMLSelectElement).value };
            }}
          >
            ${group('addressbook', 'collections.address-books')} ${group('calendar', 'collections.calendars')}
          </select></label
        >
        <div class="actions">
          <button type="submit" class="save-file" aria-disabled=${busy ? 'true' : 'false'}>${t.format('export.save')}</button>
          <button type="button" aria-disabled=${busy ? 'true' : 'false'} @click=${this.#close}>${t.format('export.cancel')}</button>
          ${telling(this.working === 'shown' ? t.format('collections.working') : nothing)}
        </div>
      </form>
    </dialog>`;
  }

  #form(t: Messages, managing: Extract<Managing, { step: 'form' }>, failure: unknown, progress: unknown) {
    const busy = this.working !== 'no';
    const { kind, collection, name, color } = managing;
    const heading = collection === undefined ? t.format(`collections.dialog.new.${kind}`) : t.format(`collections.dialog.edit.${kind}`, { name: collectionName(collection) });
    const named = name.trim() !== '';
    // The heading describes the first field too: Orca 46 names no dialog that opens on a text field.
    return html`<dialog aria-labelledby="form-heading" @cancel=${this.#close}>
      <form
        role="none"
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
            aria-invalid="false"
            aria-describedby="form-heading"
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
            .value=${color ?? this.#colorFor(kind, collection)}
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
              this.#change({ color: (event.target as HTMLInputElement).checked ? undefined : this.#colorFor(kind, collection) });
            }}
          />${t.format('collections.no-color')}</label
        >
        ${failure}
        <div class="actions">
          <button type="submit" ?disabled=${!named} aria-disabled=${busy ? 'true' : 'false'}>${t.format(collection === undefined ? 'collections.create' : 'collections.save')}</button>
          <button type="button" aria-disabled=${busy ? 'true' : 'false'} @click=${this.#close}>${t.format('collections.cancel')}</button>
          ${collection === undefined
            ? nothing
            : html`<button
                type="button"
                class="quiet danger delete"
                aria-disabled=${busy ? 'true' : 'false'}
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

  /** The colour that a collection has, or else one to tell it from the others of its kind. */
  #colorFor(kind: CollectionKind, collection?: CollectionInfo): string {
    const state = this.#state.state;
    const others = state?.status === 'signed-in' ? state.collections.filter((other) => other.kind === kind && other !== collection) : [];
    return colorInput(collection?.color) ?? freshColor(others.map((other) => other.color));
  }

  /** Asks for the name and the colour of a new calendar or address book, for a host that offers it in another place. */
  create(kind: CollectionKind): void {
    if (this.working === 'no') this.#edit(kind);
  }

  #edit(kind: CollectionKind, collection?: CollectionInfo): void {
    this.failure = undefined;
    this.notice = undefined;
    this.managing =
      collection === undefined
        ? { step: 'form', kind, collection, name: '', color: this.#colorFor(kind) }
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

  /** Runs an operation of the open dialog: its progress after a while (5.4), its failure in the dialog, unless `failed` tells it elsewhere. */
  async #run(task: () => Promise<void>, failed?: (failure: DavError) => Promise<void>): Promise<void> {
    this.working = 'quiet';
    this.failure = undefined;
    const timer = setTimeout(() => {
      if (this.working === 'quiet') this.working = 'shown';
    }, PROGRESS_DELAY_MS);
    try {
      await task();
    } catch (error) {
      const failure = asDavError(error);
      if (failed === undefined) this.failure = failure;
      else await failed(failure);
    } finally {
      clearTimeout(timer);
      this.working = 'no';
    }
  }

  async #saveFile(target: string): Promise<void> {
    const session = this.session;
    const collection = this.#exportable().find(({ url }) => hrefKey(url) === target);
    if (session === undefined || collection === undefined) return;
    await this.#run(
      async () => {
        await this.#tell(saveExport(await session.exportCollection(target), collection.kind, collectionName(collection)));
      },
      // Nothing was sent to the server, which the dialog could go on with: what failed is told outside, as the rest is.
      (failure) => this.#tell(failureNotice(failure)),
    );
  }

  /** Says what was done, once the dialog that did it is gone. */
  async #tell(notice: Outcome): Promise<void> {
    this.managing = undefined;
    await pageBack(this);
    this.notice = notice;
  }

  async #save({ kind, collection, name: typed, color }: Extract<Managing, { step: 'form' }>): Promise<void> {
    const session = this.session;
    if (session === undefined) return;
    const name = typed.trim();
    await this.#run(async () => {
      if (collection === undefined) {
        const { colorKept } = await session.createCollection(kind, name, color);
        await this.#tell({ message: `collections.created.${kind}`, args: { name }, alert: false, colorRefused: colorKept ? undefined : kind });
      } else {
        const before = colorInput(collection.color);
        const { colorKept } = await session.updateCollection(hrefKey(collection.url), {
          ...(name === collectionName(collection) ? {} : { displayName: name }),
          ...(color === before ? {} : { color: color ?? null }),
        });
        await this.#tell({ message: `collections.updated.${kind}`, args: { name }, alert: false, colorRefused: colorKept ? undefined : kind });
      }
    });
  }

  async #askDelete(collection: CollectionInfo): Promise<void> {
    const session = this.session;
    if (session === undefined || this.working !== 'no') return;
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
      await this.#tell({ message: `collections.deleted.${collection.kind}`, args: { name: collectionName(collection) }, alert: false });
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
