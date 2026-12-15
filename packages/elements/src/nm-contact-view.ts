// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import {
  displayName,
  hrefKey,
  safeLinkUrl,
  type Contact,
  type ContactField,
  type ContactImage,
  type ContactRecord,
  type FieldKind,
  type Session,
} from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { collectionName, safeColor } from './collection-format.js';
import {
  addressLines,
  addressQuery,
  formatPartialDate,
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
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { SessionController } from './session-controller.js';

/** The detail of `nm-open-url`. */
export interface OpenUrlDetail {
  readonly url: string;
}

/** The detail of `nm-compose-mail`. */
export interface ComposeMailDetail {
  readonly addresses: readonly string[];
}

type Loaded =
  | { readonly status: 'none' }
  | { readonly status: 'loading' }
  | { readonly status: 'missing' }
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

/**
 * One contact, read in full from the session's cache (5.2): its name,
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
 * @fires nm-open-url - a link is about to be followed; detail `{ url }`; cancelable
 * @fires nm-compose-mail - an e-mail address is about to be opened; detail `{ addresses }`; cancelable
 * @csspart photo - the contact's photo
 * @csspart swatch - the colour of the contact's address book
 */
export class NmContactView extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    mapLinks: { attribute: false },
    contact: {},
    loaded: { state: true },
  };

  static override styles = css`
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
      margin-block: 0.25rem;
      font-size: 1.5rem;
    }
    header p {
      margin: 0;
    }
    h3 {
      font-size: 1rem;
      margin-block: 1rem 0.25rem;
    }
    dl {
      display: grid;
      grid-template-columns: minmax(6rem, max-content) 1fr;
      gap: 0.25rem 1rem;
      margin: 0;
    }
    dt {
      color: GrayText;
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
      font-size: 0.75rem;
    }
    .swatch {
      display: inline-block;
      inline-size: 0.75rem;
      block-size: 0.75rem;
      border-radius: 50%;
      border: 1px solid CanvasText;
      background: var(--nm-collection-color, transparent);
      forced-color-adjust: none;
      margin-inline-end: 0.25rem;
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
      border: 1px solid GrayText;
      border-radius: 1rem;
      padding-inline: 0.5rem;
    }
  `;

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** Where map links lead; none when undefined. */
  declare mapLinks: MapLinks | undefined;
  /** The `id` of the contact shown. */
  declare contact: string | undefined;
  declare loaded: Loaded;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  /** What the shown record was read for: the contact and its entity tag. */
  #readFor: string | undefined;

  constructor() {
    super();
    this.mapLinks = undefined;
    this.contact = undefined;
    this.loaded = { status: 'none' };
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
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

  async #read(id: string, key: string): Promise<void> {
    let record: ContactRecord | undefined;
    try {
      record = await this.session?.contact(id);
    } catch {
      record = undefined;
    }
    if (this.#readFor !== key) return;
    this.loaded = record === undefined ? { status: 'missing' } : { status: 'loaded', record };
  }

  override render() {
    const t = this.messages ?? (this.#english ??= new Messages());
    switch (this.loaded.status) {
      case 'none':
        return html`<p>${t.format('contact-view.empty')}</p>`;
      case 'loading':
        return html`<p role="status">${t.format('contact-view.loading')}</p>`;
      case 'missing':
        return html`<p>${t.format('contact-view.missing')}</p>`;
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
            <span class="swatch" part="swatch" ${cssProperty('--nm-collection-color', safeColor(book.color))}></span>${t.format(
              'contact-view.address-book',
              { name: collectionName(book) },
            )}
          </p>`;
    const contact = record.contact;
    if (contact === undefined) {
      return html`<article>
        <p role="alert">${t.format('contact-view.unreadable')}</p>
        ${bookLine}
      </article>`;
    }
    const name = displayName(record.entry, state.contactPreferences.nameOrder) ?? t.format('contact-list.no-name');
    const directory = this.session?.contacts;
    const groups =
      directory === undefined
        ? []
        : directory.groups(t.locale).filter((group) => directory.members(group.id, t.locale)?.has(record.entry.id) === true);
    const sections = SECTIONS.map(([kind, heading]) => {
      const fields = contact.fields.filter((field) => field.kind === kind);
      return fields.length === 0 ? nothing : this.#section(t, heading, fields);
    });
    const other = contact.fields.filter((field) => field.kind === 'text' || field.kind === 'binary');
    return html`<article aria-labelledby="name">
      <header class=${contact.photos[0]?.kind === 'inline' ? 'with-photo' : ''}>
        ${this.#photo(t, contact.photos[0], name)}
        <h2 id="name">${name}</h2>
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
              ${contact.categories.map((category) => html`<li>${category}</li>`)}
            </ul>
          </section>`}
      ${groups.length === 0
        ? nothing
        : html`<section>
            <h3>${t.format('contact-view.section.groups')}</h3>
            <ul class="chips">
              ${groups.map((group) => html`<li>${group.name}</li>`)}
            </ul>
          </section>`}
    </article>`;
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
    return lines.map((line) => html`<p>${line}</p>`);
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
        if (address === undefined) return field.text;
        const query = addressQuery(address);
        const map = query === '' ? undefined : mapLink(links?.address, { query });
        return html`<address>${addressLines(address).map((line) => html`${line}<br />`)}</address>
          ${map === undefined ? nothing : this.#mapLink(t, map, query)}`;
      }
      case 'geo': {
        const coordinates = field.coordinates;
        if (coordinates === undefined) return field.text;
        const place = `${String(coordinates.latitude)}, ${String(coordinates.longitude)}`;
        const map = mapLink(links?.coordinates, { latitude: String(coordinates.latitude), longitude: String(coordinates.longitude) });
        return html`${place} ${map === undefined ? nothing : this.#mapLink(t, map, place)}`;
      }
      case 'url':
      case 'messaging':
        return this.#link(safeLinkUrl(field.text), field.text);
      case 'related':
        return this.#link(safeLinkUrl(field.text, WEB), field.text);
      case 'date':
        return field.date === undefined ? field.text : formatPartialDate(field.date, t.locale);
      case 'note':
        return html`<p class="note">${field.text}</p>`;
      case 'binary':
        return t.format('contact-view.binary');
      case 'text':
        return field.property === 'LANG' ? languageName(field.text, t.locale) : field.text;
    }
  }

  #gender(t: Messages, contact: Contact) {
    const gender = contact.gender;
    if (gender === undefined) return nothing;
    const known: Readonly<Record<string, MessageKey>> = {
      M: 'contact-view.gender.M',
      F: 'contact-view.gender.F',
      O: 'contact-view.gender.O',
      N: 'contact-view.gender.N',
      U: 'contact-view.gender.U',
    };
    const sexKey = gender.sex === undefined ? undefined : known[gender.sex];
    const sex = gender.sex === undefined ? undefined : sexKey === undefined ? gender.sex : t.format(sexKey);
    const words = [sex, gender.identity].filter((word) => word !== undefined);
    return html`<dt>${t.format('contact-view.gender')}</dt>
      <dd>${words.join(', ')}</dd>`;
  }

  #mapLink(t: Messages, url: string, place: string) {
    return html`<a href=${url} target="_blank" rel="noopener noreferrer" aria-label=${t.format('contact-view.map.label', { place })} @click=${(
        event: MouseEvent,
      ) => {
        this.#follow(event, url, undefined);
      }}
      >${t.format('contact-view.map')}</a
    >`;
  }

  /** A link when `url` passed the scheme allowlist, the text alone otherwise (R-SEC-3). */
  #link(url: string | undefined, text: string, mail?: string) {
    if (url === undefined) return text;
    const web = url.startsWith('https:') || url.startsWith('http:');
    return html`<a
      href=${url}
      target=${web ? '_blank' : nothing}
      rel=${web ? 'noopener noreferrer' : nothing}
      @click=${(event: MouseEvent) => {
        this.#follow(event, url, mail);
      }}
      >${text}</a
    >`;
  }

  /** Tells the host first (R-EMB-3); a host that cancels the event handles the link itself. */
  #follow(event: MouseEvent, url: string, mail: string | undefined): void {
    const detail = mail === undefined ? { url } : { addresses: [mail] };
    const announced = new CustomEvent(mail === undefined ? 'nm-open-url' : 'nm-compose-mail', {
      detail,
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    if (!this.dispatchEvent(announced)) event.preventDefault();
  }
}
