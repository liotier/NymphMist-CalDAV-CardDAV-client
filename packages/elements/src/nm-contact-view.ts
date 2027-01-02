// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import {
  asDavError,
  displayName,
  hrefKey,
  safeLinkUrl,
  type Contact,
  type ContactField,
  type ContactImage,
  type ContactRecord,
  type DavError,
  type FieldKind,
  type Meeting,
  type Meetings,
  type Session,
  type SignedIn,
} from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { answerText, browserRegion, displayFormats, displayLocale, displayZone, entryOf, statusTexts, titleOf } from './calendar-format.js';
import { collectionName, safeColor } from './collection-format.js';
import { controlStyles } from './control-styles.js';
import {
  addressLines,
  addressQuery,
  formatPartialDate,
  genderText,
  labelText,
  languageName,
  mailLink,
  mapLink,
  propertyCaption,
  telephoneLink,
  telephoneText,
  type MapLinks,
} from './contact-format.js';
import { cssProperty } from './directives/css-property.js';
import { failureDetails, failureText } from './failure.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { linkTo } from './links.js';
import { requestEvent } from './requests.js';
import { SessionController } from './session-controller.js';

/** A contact that is not on the server, such as what a merge would make (R-DATA-74). */
export interface ContactPreview {
  readonly record: ContactRecord;
  /** The names of the groups that it would be in. */
  readonly groups: readonly string[];
}

type Loaded =
  | { readonly status: 'none' }
  | { readonly status: 'loading' }
  | { readonly status: 'missing' }
  /** It is there, and could not be read. */
  | { readonly status: 'failed'; readonly error: DavError }
  | { readonly status: 'loaded'; readonly record: ContactRecord };

const SECTIONS: readonly (readonly [FieldKind, MessageKey])[] = [
  ['phone', 'contact-view.section.phone'],
  ['email', 'contact-view.section.email'],
  ['address', 'contact-view.section.address'],
  ['url', 'contact-view.section.url'],
  ['messaging', 'contact-view.section.messaging'],
  ['related', 'contact-view.section.related'],
  ['date', 'contact-view.section.date'],
  ['geo', 'contact-view.section.geo'],
  ['note', 'contact-view.section.note'],
];

const WEB: ReadonlySet<string> = new Set(['https:', 'http:']);

/** How many events of a contact are shown, to come and past alike (R-DATA-77). */
const SHOWN_EVENTS = 5;

/**
 * One contact, read in full from the session's cache (5.2), or given as it
 * is by `preview`: its name,
 * photo, organisation and every field it contains (R-DATA-15), grouped by
 * kind, with Apple's custom labels (R-DATA-13). It is read-only: nothing
 * here offers to edit (5.4).
 *
 * Telephone numbers, e-mail addresses and web addresses are links, built
 * only with the schemes of R-SEC-3; anything else is text. Addresses and
 * coordinates link to a map when the host gives `mapLinks`. A click on a
 * link first dispatches `nm-open-url` or `nm-compose-mail`; the link is
 * followed unless a listener cancels the event (R-EMB-3). A photo stored
 * elsewhere is never loaded (R-SEC-21).
 *
 * With `withCalendar`, the events that the contact organises or is invited
 * to, in the calendars shown, come last (R-DATA-77).
 *
 * @fires nm-open-url - a link is about to be followed; detail `{ url }`; cancelable
 * @fires nm-compose-mail - an e-mail address is about to be opened; detail `{ addresses }`; cancelable
 * @fires nm-event-request - with `withCalendar`, the user wants to see an event, or all those of the contact; detail `{ occurrence }`, or `{ search }`, an address to search for
 * @csspart photo - the contact's photo
 * @csspart swatch - the colour of the contact's address book
 */
export class NmContactView extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    mapLinks: { attribute: false },
    locale: {},
    timeZone: { attribute: 'time-zone' },
    withCalendar: { type: Boolean, attribute: 'with-calendar' },
    contact: {},
    preview: { attribute: false },
    loaded: { state: true },
  };

  static override styles = [controlStyles, css`
    :host {
      display: block;
      overflow-wrap: anywhere;
    }
    header.with-photo {
      display: grid;
      grid-template-columns: auto 1fr;
      column-gap: 1rem;
      align-items: center;
    }
    header.with-photo > :not(.photo) {
      grid-column: 2;
    }
    .photo {
      grid-row: 1 / span 6;
      inline-size: 6rem;
      block-size: 6rem;
      object-fit: cover;
      border-radius: 50%;
    }
    h2 {
      margin-block-end: 0.25rem;
    }
    header p {
      margin: 0;
    }
    h3 {
      margin-block: 1.25rem 0.25rem;
    }
    dl {
      display: grid;
      grid-template-columns: minmax(6rem, max-content) 1fr;
      gap: 0.25rem 1rem;
      margin: 0;
    }
    dt {
      color: var(--_muted);
    }
    dd {
      margin: 0;
    }
    address {
      font-style: normal;
    }
    .note {
      white-space: pre-wrap;
      margin: 0;
    }
    .pref {
      font-size: var(--_small);
      color: var(--_muted);
    }
    .swatch {
      margin-inline-end: 0.25rem;
    }
    /* The times and the titles of both lists stand in the same two columns. */
    .meetings {
      display: grid;
      grid-template-columns: fit-content(60%) minmax(0, 1fr);
      column-gap: 1rem;
    }
    .meetings > *,
    ul.events > li,
    button.event {
      grid-column: 1 / -1;
    }
    ul.events,
    ul.events > li,
    button.event {
      display: grid;
      grid-template-columns: subgrid;
    }
    ul.events {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    button.event {
      align-items: baseline;
      gap: normal;
      padding: 0.25rem 0.5rem;
      margin-inline: -0.5rem;
      font-weight: inherit;
      text-align: start;
    }
    button.event.cancelled .title {
      text-decoration: line-through;
    }
    button.event .time,
    button.event .status {
      color: var(--_muted);
    }
    h4 {
      margin: 0.5rem 0 0;
      font-size: var(--_small);
      font-weight: 600;
      color: var(--_muted);
    }
    .events-of p {
      margin: 0;
    }
    .all-events {
      margin: 0.25rem 0 0 -0.75rem;
    }
    ul.chips {
      list-style: none;
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem;
      padding: 0;
      margin: 0;
    }
    ul.chips li {
      border: 1px solid var(--_edge);
      border-radius: 1rem;
      padding-inline: 0.5rem;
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
  /** Whoever listens shows the calendar, and the events asked for. */
  declare withCalendar: boolean;
  /** The `id` of the contact shown. */
  declare contact: string | undefined;
  /** What to show instead of a contact of the session. */
  declare preview: ContactPreview | undefined;
  declare loaded: Loaded;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  /** What the shown record was read for: the contact and its entity tag. */
  #readFor: string | undefined;
  /** The events of the contact, and what they were looked for with: once, and not at each drawing. */
  #met: { readonly key: string; readonly meetings: Meetings } | undefined;
  /** The name is to take the focus once the contact is read. */
  #focusWanted = false;

  constructor() {
    super();
    this.mapLinks = undefined;
    this.withCalendar = false;
    this.contact = undefined;
    this.preview = undefined;
    this.loaded = { status: 'none' };
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (this.preview !== undefined) {
      this.#readFor = undefined;
      this.loaded = { status: 'loaded', record: this.preview.record };
      return;
    }
    const state = this.#state.state;
    const id = this.contact;
    const entry = id === undefined ? undefined : this.session?.contacts?.get(id);
    if (state?.status !== 'signed-in' || id === undefined) {
      this.#readFor = undefined;
      this.loaded = { status: 'none' };
      return;
    }
    if (entry === undefined) {
      this.#readFor = undefined;
      this.loaded = state.contactsLoaded ? { status: 'missing' } : { status: 'loading' };
      return;
    }
    // Read again only when the contact itself changed, not at every change of the cache.
    const key = `${id}\n${entry.etag}`;
    if (key === this.#readFor) return;
    const same = this.loaded.status === 'loaded' && this.loaded.record.entry.id === id;
    this.#readFor = key;
    if (!same) this.loaded = { status: 'loading' };
    void this.#read(id, key);
  }

  /** Gives the focus to the name of the contact, or to what stands for it, as soon as it is there. */
  focusName(): void {
    this.#focusWanted = true;
    this.requestUpdate();
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    if (!this.#focusWanted || this.loaded.status === 'loading') return;
    this.#focusWanted = false;
    this.renderRoot.querySelector<HTMLElement>('[tabindex="-1"]')?.focus();
  }

  async #read(id: string, key: string): Promise<void> {
    let loaded: Loaded;
    try {
      const record = await this.session?.contact(id);
      loaded = record === undefined ? { status: 'missing' } : { status: 'loaded', record };
    } catch (error) {
      loaded = { status: 'failed', error: asDavError(error) };
    }
    if (this.#readFor === key) this.loaded = loaded;
  }

  override render() {
    const t = this.messages ?? (this.#english ??= new Messages());
    switch (this.loaded.status) {
      case 'none':
        return html`<p>${t.format('contact-view.empty')}</p>`;
      case 'loading':
        return html`<p>${t.format('contact-view.loading')}</p>`;
      case 'missing':
        return html`<p tabindex="-1">${t.format('contact-view.missing')}</p>`;
      case 'failed':
        return html`<div tabindex="-1">${failureText(t, this.loaded.error)}</div>
          ${failureDetails(t, this.loaded.error)}`;
      case 'loaded':
        return this.#renderRecord(t, this.loaded.record);
    }
  }

  #renderRecord(t: Messages, record: ContactRecord) {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const book = state.collections.find((c) => hrefKey(c.url) === record.entry.collection);
    const bookLine =
      book === undefined
        ? nothing
        : html`<p>
            <span class="swatch" part="swatch" ${cssProperty('--_collection-color', safeColor(book.color))}></span>${t.format(
              'contact-view.address-book',
              { name: collectionName(book) },
            )}
          </p>`;
    const contact = record.contact;
    if (contact === undefined) {
      return html`<article>
        <p tabindex="-1">${t.format('contact-view.unreadable')}</p>
        ${bookLine}
      </article>`;
    }
    const name = displayName(record.entry, state.contactPreferences.nameOrder) ?? t.format('contact-list.no-name');
    const directory = this.session?.contacts;
    const groups =
      this.preview?.groups ??
      directory?.groups(t.locale).flatMap((group) => (directory.members(group.id, t.locale)?.has(record.entry.id) === true ? [group.name] : [])) ??
      [];
    const sections = SECTIONS.map(([kind, heading]) => {
      const fields = contact.fields.filter((field) => field.kind === kind);
      return fields.length === 0 ? nothing : this.#section(t, heading, fields);
    });
    const other = contact.fields.filter((field) => field.kind === 'text' || field.kind === 'binary');
    return html`<article aria-labelledby="name">
      <header class=${contact.photos[0]?.kind === 'inline' ? 'with-photo' : ''}>
        ${this.#photo(t, contact.photos[0], name)}
        <h2 id="name" tabindex="-1"><bdi>${name}</bdi></h2>
        ${this.#identity(t, contact)} ${bookLine}
      </header>
      ${sections}
      ${other.length === 0 && contact.gender === undefined
        ? nothing
        : html`<section>
            <h3>${t.format('contact-view.section.other')}</h3>
            <dl>
              ${contact.gender === undefined ? nothing : this.#gender(t, contact)} ${other.map((field) => this.#entry(t, field))}
            </dl>
          </section>`}
      ${contact.categories.length === 0
        ? nothing
        : html`<section>
            <h3>${t.format('contact-view.section.categories')}</h3>
            <ul class="chips">
              ${contact.categories.map((category) => html`<li><bdi>${category}</bdi></li>`)}
            </ul>
          </section>`}
      ${groups.length === 0
        ? nothing
        : html`<section>
            <h3>${t.format('contact-view.section.groups')}</h3>
            <ul class="chips">
              ${groups.map((group) => html`<li><bdi>${group}</bdi></li>`)}
            </ul>
          </section>`}
      ${this.withCalendar && this.preview === undefined ? this.#events(t, state, record) : nothing}
    </article>`;
  }

  /** The events of the contact (R-DATA-77), for one who has an address, in an account that has calendars. */
  #events(t: Messages, state: SignedIn, { entry }: ContactRecord) {
    const events = this.session?.events;
    if (events === undefined || entry.emails.length === 0 || entry.kind === 'group' || !state.collections.some((collection) => collection.eventCalendar)) return nothing;
    const timeZone = displayZone(state.calendarPreferences, this.timeZone);
    const key = JSON.stringify([events.version, entry.id, entry.etag, timeZone]);
    if (this.#met?.key !== key) this.#met = { key, meetings: events.meetings({ addresses: entry.emails, timeZone, now: Date.now(), limit: SHOWN_EVENTS }) };
    const { coming, past, events: count, address } = this.#met.meetings;
    const list = (heading: MessageKey, meetings: readonly Meeting[]) =>
      meetings.length === 0 ? nothing : html`<h4>${t.format(heading)}</h4><ul class="events">${meetings.map((meeting) => html`<li>${this.#meeting(t, state, meeting)}</li>`)}</ul>`;
    return html`<section class="events-of">
      <h3>${t.format('contact-view.section.events')}</h3>
      ${count === 0
        ? html`<p>${t.format('contact-view.events.none')}</p>`
        : html`<p class="hint">${t.format('contact-view.events.limit')}</p>
            <div class="meetings">${list('calendar.search.coming', coming)}${list('calendar.search.past', past)}</div>`}
      ${count > coming.length + past.length && address !== undefined
        ? html`<button type="button" class="quiet all-events" @click=${() => { requestEvent(this, { search: address }); }}>${t.format('contact-view.events.all')}</button>`
        : nothing}
    </section>`;
  }

  #meeting(t: Messages, state: SignedIn, { occurrence, declined }: Meeting) {
    const calendar = state.collections.find(({ url }) => hrefKey(url) === occurrence.collection);
    const entry = entryOf(occurrence, calendar, t);
    const notes = [...statusTexts({ status: occurrence.status, answer: undefined }, t), ...(declined ? [answerText('DECLINED', t)] : [])];
    return html`<button type="button" class=${`quiet event${occurrence.status === 'cancelled' ? ' cancelled' : ''}`} @click=${() => { requestEvent(this, { occurrence }); }}>
      <span class="time">${displayFormats(state.calendarPreferences, t, this.locale).when(entry, { year: true })}</span>
      <span><bdi class="title">${titleOf(occurrence.summary, calendar, t)}</bdi>${notes.map((note) => html` <span class="status">(${note})</span>`)}</span>
    </button>`;
  }

  #photo(t: Messages, photo: ContactImage | undefined, name: string) {
    if (photo === undefined) return nothing;
    switch (photo.kind) {
      case 'inline':
        return html`<img class="photo" part="photo" src=${photo.source} alt=${t.format('contact-view.photo', { name })} />`;
      case 'external':
        // Never loaded automatically (R-SEC-21): a link, when its scheme is allowed.
        return html`<p>${this.#link(safeLinkUrl(photo.uri, WEB), t.format('contact-view.photo.external', { url: photo.uri }))}</p>`;
      case 'unsupported':
        return html`<p>${t.format('contact-view.photo.unsupported')}</p>`;
    }
  }

  #identity(t: Messages, contact: Contact) {
    const lines: (string | TemplateResult)[] = [];
    const phonetic = contact.phonetic;
    if (phonetic !== undefined) {
      const spoken = [phonetic.given, phonetic.middle, phonetic.family].filter((part) => part !== undefined && part !== '').join(' ');
      if (spoken !== '') lines.push(t.format('contact-view.phonetic', { name: spoken }));
    }
    if (contact.nicknames.length > 0) {
      lines.push(t.format('contact-view.nicknames', { names: new Intl.ListFormat(t.locale, { type: 'unit' }).format(contact.nicknames) }));
    }
    const roles = [...contact.titles, ...contact.roles].filter((role) => role.trim() !== '');
    if (roles.length > 0) lines.push(roles.join(', '));
    if (contact.organization !== undefined) {
      const organisation = [contact.organization.name, ...contact.organization.units].filter((part) => part !== '').join(', ');
      if (contact.kind !== 'org' || contact.organization.units.length > 0) lines.push(organisation);
      if (phonetic?.organization !== undefined) lines.push(t.format('contact-view.phonetic', { name: phonetic.organization }));
    }
    if (contact.kind === 'org') lines.push(t.format('contact-view.company'));
    return lines.map((line) => html`<p><bdi>${line}</bdi></p>`);
  }

  #section(t: Messages, heading: MessageKey, fields: readonly ContactField[]) {
    return html`<section>
      <h3>${t.format(heading)}</h3>
      <dl>
        ${fields.map((field) => this.#entry(t, field))}
      </dl>
    </section>`;
  }

  #caption(t: Messages, field: ContactField): string {
    const label = labelText(field.label, t);
    return label === '' ? propertyCaption(field.property, t) : label;
  }

  #entry(t: Messages, field: ContactField) {
    return html`<dt>
        ${this.#caption(t, field)}
        ${field.preferred ? html` <span class="pref">(${t.format('contact-view.preferred')})</span>` : nothing}
      </dt>
      <dd>${this.#value(t, field)}</dd>`;
  }

  #value(t: Messages, field: ContactField) {
    const links = this.mapLinks;
    switch (field.kind) {
      case 'phone':
        return this.#link(telephoneLink(field.text), telephoneText(field.text));
      case 'email':
        return this.#link(mailLink(field.text), field.text, field.text);
      case 'address': {
        const address = field.address;
        if (address === undefined) return html`<bdi>${field.text}</bdi>`;
        const query = addressQuery(address);
        const map = query === '' ? undefined : mapLink(links?.address, { query });
        return html`<address>${addressLines(address).map((line) => html`<bdi>${line}</bdi><br />`)}</address>
          ${map === undefined ? nothing : this.#mapLink(t, map, query)}`;
      }
      case 'geo': {
        const coordinates = field.coordinates;
        if (coordinates === undefined) return html`<bdi>${field.text}</bdi>`;
        const place = `${String(coordinates.latitude)}, ${String(coordinates.longitude)}`;
        const map = mapLink(links?.coordinates, { latitude: String(coordinates.latitude), longitude: String(coordinates.longitude) });
        return html`<bdi>${place}</bdi> ${map === undefined ? nothing : this.#mapLink(t, map, place)}`;
      }
      case 'url':
      case 'messaging':
        return this.#link(safeLinkUrl(field.text), field.text);
      case 'related':
        return this.#link(safeLinkUrl(field.text, WEB), field.text);
      case 'date':
        return field.date === undefined ? html`<bdi>${field.text}</bdi>` : formatPartialDate(field.date, displayLocale(t.locale, this.locale ?? browserRegion()));
      case 'note':
        return html`<p class="note" dir="auto">${field.text}</p>`;
      case 'binary':
        return t.format('contact-view.binary');
      case 'text':
        return html`<bdi>${field.property === 'LANG' ? languageName(field.text, t.locale) : field.text}</bdi>`;
    }
  }

  #gender(t: Messages, contact: Contact) {
    const gender = contact.gender;
    if (gender === undefined) return nothing;
    return html`<dt>${t.format('contact-view.gender')}</dt>
      <dd>${genderText(gender, t)}</dd>`;
  }

  #mapLink(t: Messages, url: string, place: string) {
    return linkTo(this, url, t.format('contact-view.map'), { label: t.format('contact-view.map.label', { place }) });
  }

  #link(url: string | undefined, text: string, mail?: string) {
    return linkTo(this, url, text, { mail });
  }
}
