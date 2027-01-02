// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { Formats, type HourCycle } from '@nymphmist/calendar-views';
import { asDavError, type ContactEntry, type DavError, type EventAttachment, type EventRecord, hrefKey, isShown, type NamedContact, type Occurrence, type Participant, readableAddress, safeLinkUrl, sameAddress, type Session } from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { alarmText, attendeeText, browserRegion, browserTimeZone, displayLocale, entryOf, hourCycleOf, issueTexts, participantName, recurrenceTexts, statusTexts, titleOf } from './calendar-format.js';
import { themeStyles } from './control-styles.js';
import { collectionName, safeColor } from './collection-format.js';
import { mailLink, messageLink } from './contact-format.js';
import { cssProperty } from './directives/css-property.js';
import { saveExport } from './exporting.js';
import { failureDetails, failureText } from './failure.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { icon } from './icons.js';
import { type ComposeMailDetail, linkTo } from './links.js';
import { failureNotice, type Notice, noticePanel, noticeStyles } from './operation.js';
import { requestContact } from './requests.js';
import { SessionController } from './session-controller.js';

const WEB: ReadonlySet<string> = new Set(['https:', 'http:']);

/** The detail of `nm-card-request`. */
export interface CardRequestDetail {
  /** The key of the contact. */
  readonly contact: string;
}

type Loaded =
  | { readonly status: 'none' }
  | { readonly status: 'loading' }
  | { readonly status: 'missing' }
  /** It is there, and could not be read. */
  | { readonly status: 'failed'; readonly error: DavError }
  | { readonly status: 'loaded'; readonly record: EventRecord };

/**
 * One occurrence of an event, read in full from the session's cache (5.1):
 * its dates in the zone of the display, its repetition in words, its place,
 * people, reminders and description. It only shows: what can
 * be done with the event is offered around it, by `nm-calendar`, and a task
 * never comes here (R-DATA-20).
 *
 * Web and e-mail addresses are links, built only with the schemes of
 * R-SEC-3; a click first dispatches `nm-open-url` or `nm-compose-mail`
 * (R-EMB-3). Attachments and images are named, never loaded (R-SEC-21).
 *
 * Where the server tells nobody of the user's own events, those invited are
 * told by the user (R-DATA-29): a message to all of them, and the invitation
 * as a file to attach to it.
 *
 * With `withCards`, the name of somebody who has a card (R-DATA-76) is a
 * button that asks for it; with `withContacts`, somebody who has none can
 * be added to the contacts.
 *
 * @fires nm-open-url - a link is about to be followed; detail `{ url }`; cancelable
 * @fires nm-compose-mail - an e-mail address is about to be opened; detail `{ addresses, subject, body }`, the last two for a message to all those invited; cancelable
 * @fires nm-card-request - the user wants to see the card of somebody; detail `{ contact }`, its key; it does not bubble
 * @fires nm-contact-request - the user wants to make a contact of somebody; detail `{ person: { name, email } }`
 * @csspart swatch - the colour of the event's calendar
 */
export class NmEventView extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    occurrence: { attribute: false },
    locale: {},
    hourCycle: { attribute: 'hour-cycle' },
    timeZone: { attribute: 'time-zone' },
    withCards: { type: Boolean, attribute: 'with-cards' },
    withContacts: { type: Boolean, attribute: 'with-contacts' },
    loaded: { state: true },
    schedules: { state: true },
    saved: { state: true },
  };

  static override styles = [themeStyles, noticeStyles, css`
    :host {
      display: block;
      overflow-wrap: anywhere;
    }
    h2 {
      margin-block-end: 0.75rem;
    }
    h2.cancelled {
      text-decoration: line-through;
    }
    p {
      margin: 0;
    }
    dl {
      display: grid;
      grid-template-columns: minmax(6rem, max-content) minmax(0, 1fr);
      gap: 0.375rem 1rem;
      margin: 0;
      /* As high as what can be pressed in it (WCAG 2.2, 2.5.8). */
      line-height: 1.5rem;
    }
    dt {
      color: var(--_muted);
    }
    dd {
      margin: 0;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li + li {
      margin-block-start: 0.125rem;
    }
    .issue {
      border: 1px solid var(--_error);
      border-inline-start-width: 0.25rem;
      border-radius: var(--_radius);
      padding: 0.5rem 0.75rem;
      margin-block-end: 0.5rem;
    }
    .description {
      white-space: pre-wrap;
    }
    .badge,
    .address {
      font-size: var(--_small);
      color: var(--_muted);
    }
    .swatch {
      margin-inline-end: 0.25rem;
    }
    .card {
      display: inline;
      min-block-size: 0;
      padding: 0;
      border: 0;
      font-weight: inherit;
      text-align: start;
      text-decoration: underline;
      color: var(--nm-link-color, var(--_accent));
      background: none;
    }
    .add {
      inline-size: 1.5rem;
      min-block-size: 1.5rem;
      vertical-align: top;
    }
    .unreached {
      display: block;
      color: var(--_error);
    }
    .unsent {
      margin-block-start: 1rem;
    }
    .unsent p {
      margin-block-end: 0.5rem;
    }
    .unsent .ways {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 1rem;
    }
  `];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The occurrence shown, as `Session.events` gave it. */
  declare occurrence: Occurrence | undefined;
  /** The locale of the dates; the language of the messages with the browser's region when undefined. */
  declare locale: string | undefined;
  declare hourCycle: HourCycle | undefined;
  /** Whoever listens shows the card of a person, when asked. */
  declare withCards: boolean;
  /** Whoever listens shows the contacts, and makes new ones. */
  declare withContacts: boolean;
  /** The zone the occurrence's times are in; the browser's when undefined. */
  declare timeZone: string | undefined;
  declare loaded: Loaded;
  /** Whether the server tells those invited by itself, when the user invites someone; `undefined` when it cannot be told, or as long as it is not known. */
  declare schedules: boolean | undefined;
  /** What became of the invitation saved. */
  declare saved: Notice | undefined;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  #readFor: string | undefined;

  constructor() {
    super();
    this.occurrence = undefined;
    this.withCards = false;
    this.withContacts = false;
    this.loaded = { status: 'none' };
    this.schedules = undefined;
    this.saved = undefined;
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    const state = this.#state.state;
    const occurrence = this.occurrence;
    if (state?.status !== 'signed-in' || occurrence === undefined) {
      this.#readFor = undefined;
      this.loaded = { status: 'none' };
      return;
    }
    // Read again when the resource changes under the reader, not at every change of the cache.
    const current = this.session?.events?.get(occurrence.collection, occurrence.resource)?.etag;
    const key = `${occurrence.id}\n${occurrence.etag}\n${current ?? ''}`;
    if (key === this.#readFor) return;
    this.#readFor = key;
    this.loaded = { status: 'loading' };
    this.saved = undefined;
    void this.#read(occurrence, key);
  }

  async #read(occurrence: Occurrence, key: string): Promise<void> {
    let loaded: Loaded;
    try {
      const record = await this.session?.event(occurrence);
      loaded = record === undefined ? { status: 'missing' } : { status: 'loaded', record };
    } catch (error) {
      loaded = { status: 'failed', error: asDavError(error) };
    }
    if (this.#readFor !== key) return;
    this.loaded = loaded;
    if (loaded.status !== 'loaded' || this.#invited(loaded.record).length === 0) return;
    const schedules = await this.session?.schedules();
    if (this.#readFor === key) this.schedules = schedules;
  }

  /** Those whom the user invites to an event of their own; nobody for the event of someone else. */
  #invited({ details: { organizer, attendees } }: EventRecord): readonly Participant[] {
    const own = (this.session?.ownAddresses() ?? []).map(readableAddress);
    const mine = ({ address }: Participant): boolean => own.some((other) => sameAddress(other, address));
    return organizer !== undefined && mine(organizer) ? attendees.filter((attendee) => !mine(attendee)) : [];
  }

  override render() {
    const t = this.messages ?? (this.#english ??= new Messages());
    switch (this.loaded.status) {
      case 'none':
        return nothing;
      case 'loading':
        return html`<p>${t.format('event-view.loading')}</p>`;
      case 'missing':
        return html`<p>${t.format('event-view.missing')}</p>`;
      case 'failed':
        return html`${failureText(t, this.loaded.error)} ${failureDetails(t, this.loaded.error)}`;
      case 'loaded':
        return this.#renderRecord(t, this.loaded.record);
    }
  }

  #renderRecord(t: Messages, record: EventRecord) {
    const { occurrence, details, recurrence } = record;
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const formats = new Formats(this.locale ?? displayLocale(t.locale, browserRegion()), this.hourCycle ?? hourCycleOf(browserRegion()));
    const timeZone = this.timeZone ?? browserTimeZone();
    const calendar = state.collections.find((collection) => hrefKey(collection.url) === occurrence.collection);
    const entry = entryOf(occurrence, calendar, t);
    const zone = details.start?.type === 'zoned' ? details.start.tzid : undefined;
    const { location, url, organizer } = details;
    const status = [...statusTexts(occurrence, t), entry.free === true ? t.format('calendar.note.free') : undefined];
    const privacy =
      details.classification === 'PRIVATE' ? 'event-view.private' : details.classification === 'CONFIDENTIAL' ? 'event-view.confidential' : undefined;
    return html`<article>
      <h2 class=${entry.status === 'cancelled' ? 'cancelled' : ''}><bdi>${titleOf(occurrence.summary, calendar, t)}</bdi></h2>
      ${calendar?.busyOnly === true ? html`<p class="hint">${t.format('event-view.busy-only')}</p>` : nothing}
      ${issueTexts(occurrence.issues, t).map((issue) => html`<p class="issue">${issue}</p>`)}
      <dl>
        ${this.#row(t, 'event-view.when', [
          formats.when(entry, { year: true }),
          ...(zone === undefined || zone === timeZone ? [] : [t.format('event-view.own-zone', { zone })]),
        ])}
        ${this.#row(t, 'event-view.repeats', recurrence === undefined ? [] : recurrenceTexts(recurrence, t, formats, timeZone))}
        ${this.#row(t, 'event-view.status', [formats.list(status), ...(privacy === undefined ? [] : [t.format(privacy)])])}
        ${this.#row(t, 'event-view.location', [linkTo(this, safeLinkUrl(location, WEB), location)])}
        ${this.#row(t, 'event-view.conference', details.conferences.map(({ uri, label }) => linkTo(this, safeLinkUrl(uri), label ?? uri)))}
        ${this.#row(t, 'event-view.url', [url === undefined ? '' : linkTo(this, safeLinkUrl(url), url)])}
        ${this.#row(t, 'event-view.description', [details.description === '' ? '' : html`<p class="description" dir="auto">${details.description}</p>`])}
        ${this.#row(t, 'event-view.organizer', organizer === undefined ? [] : [this.#person(t, organizer, participantName)])}
        ${this.#row(
          t,
          'event-view.attendees',
          details.attendees.map(
            (attendee) => html`${this.#person(t, attendee, (person) => attendeeText(person, t))}${attendee.unreached ? html`<span class="unreached">${t.format('event-view.attendee.unreached')}</span>` : nothing}`,
          ),
        )}
        ${this.#row(t, 'event-view.alarms', details.alarms.map((alarm) => alarmText(alarm, t, formats, timeZone)))}
        ${this.#row(t, 'event-view.categories', [formats.list(details.categories)])}
        ${this.#row(t, 'event-view.attachments', details.attachments.map((attachment) => this.#attachment(t, attachment)))}
        ${calendar === undefined
          ? nothing
          : this.#row(t, 'event-view.calendar', [
              html`<span class="swatch" part="swatch" ${cssProperty('--_collection-color', safeColor(calendar.color))}></span><bdi>${collectionName(calendar)}</bdi>
                ${calendar.readOnly ? html`<span class="badge">${t.format(calendar.busyOnly ? 'collections.busy-only' : 'collections.read-only')}</span>` : nothing}`,
            ])}
      </dl>
      ${this.schedules === false
        ? this.#unsent(t, record, {
            subject: occurrence.summary,
            // The zone is that of the reader here, not of whoever reads the message.
            body: [occurrence.summary, `${formats.when(entry, { year: true })}${occurrence.allDay ? '' : ` (${timeZone})`}`, location, ...details.conferences.map(({ uri }) => uri)].filter((line) => line !== '').join('\n'),
          })
        : nothing}
    </article>`;
  }

  /** Those invited, where the server tells nobody: how to tell them (R-DATA-29). */
  #unsent(t: Messages, record: EventRecord, message: Omit<ComposeMailDetail, 'addresses'>) {
    const invited = this.#invited(record);
    if (invited.length === 0) return nothing;
    const mail = { ...message, addresses: invited.map(({ address }) => address) };
    const link = messageLink(mail);
    return html`<div class="unsent">
      <p>${t.format('event-view.unsent')}</p>
      <p class="ways">
        <button type="button" class="invitation" @click=${() => { void this.#saveInvitation(record, t); }}>${icon('export')}${t.format('event-view.unsent.save')}</button>
        ${link === undefined ? nothing : linkTo(this, link, t.format('event-view.unsent.write'), { mail })}
      </p>
      ${noticePanel(t, { notice: this.saved, working: 'no' })}
    </div>`;
  }

  async #saveInvitation({ occurrence }: EventRecord, t: Messages): Promise<void> {
    try {
      const file = await this.session?.exportInvitation(occurrence.collection, occurrence.resource);
      this.saved = file === undefined ? { message: 'event-view.missing', alert: true } : saveExport(file, 'calendar', occurrence.summary || t.format('calendar.untitled'));
    } catch (error) {
      this.saved = failureNotice(error);
    }
  }

  /** A caption and its values, one a line; nothing without values. */
  #row(t: Messages, caption: MessageKey, values: readonly unknown[]) {
    const lines = values.filter((value) => value !== '');
    if (lines.length === 0) return nothing;
    return html`<dt>${t.format(caption)}</dt>
      <dd>${lines.length === 1 ? lines[0] : html`<ul>${lines.map((line) => html`<li>${line}</li>`)}</ul>`}</dd>`;
  }

  /** Someone, with their address, as a link when it is one of e-mail, and what leads to their card. */
  #person(t: Messages, person: Participant, textOf: (person: Participant) => string) {
    const { address } = person;
    const mail = mailLink(address);
    const cards = this.#cardsOf(t, address);
    const [card, another] = cards;
    // The address says who it is, and the card how they are called, where the event does not.
    const unnamed = participantName(person) === address;
    const text = textOf(unnamed && card?.name !== undefined && another === undefined ? { ...person, name: card.name } : person);
    const add = card === undefined && this.#mayAdd(person) ? this.#adding(t, person) : nothing;
    // Someone without a name is known by the address: once is enough.
    if (card === undefined && unnamed) return html`${linkTo(this, mail, text, { mail: address })} ${add}`;
    return html`${card !== undefined && another === undefined ? this.#card(card.entry, text) : text}
      <span class="address">(${linkTo(this, mail, address, { mail: address })})</span>
      ${another === undefined ? add : cards.map(({ entry, name }) => html` ${this.#card(entry, name ?? address, this.#bookOf(entry))}`)}`;
  }

  /** The cards of somebody (R-DATA-76). */
  #cardsOf(t: Messages, address: string): readonly NamedContact[] {
    const state = this.#state.state;
    if (!this.withCards || state?.status !== 'signed-in') return [];
    return this.session?.contacts?.who(address, { preferences: state.contactPreferences, locale: t.locale }) ?? [];
  }

  #card({ id }: ContactEntry, text: string, book?: string) {
    return html`<button type="button" class="card" title=${book ?? nothing} @click=${() => { this.dispatchEvent(new CustomEvent<CardRequestDetail>('nm-card-request', { detail: { contact: id } })); }}><bdi>${text}</bdi></button>`;
  }

  /** The address book of one of several cards: they may have the same name. */
  #bookOf({ collection }: ContactEntry): string | undefined {
    const state = this.#state.state;
    const book = state?.status === 'signed-in' ? state.collections.find(({ url }) => hrefKey(url) === collection) : undefined;
    return book === undefined ? undefined : collectionName(book);
  }

  /** Whether somebody can be added to the contacts: a person whom mail reaches, other than the user, where an address book can be written. */
  #mayAdd({ address, type }: Participant): boolean {
    const { session } = this;
    const state = this.#state.state;
    if (!this.withContacts || session === undefined || state?.status !== 'signed-in' || mailLink(address) === undefined || !['INDIVIDUAL', 'UNKNOWN'].includes(type)) return false;
    return (
      !session.ownAddresses().some((own) => sameAddress(readableAddress(own), address)) &&
      state.collections.some((collection) => collection.kind === 'addressbook' && isShown(state.shown, collection) && session.canWrite(hrefKey(collection.url)))
    );
  }

  #adding(t: Messages, person: Participant) {
    const label = t.format('event-view.add-contact', { name: participantName(person) });
    const name = participantName(person) === person.address ? '' : participantName(person);
    return html`<button type="button" class="quiet only-icon add" aria-label=${label} title=${label} @click=${() => { requestContact(this, { person: { name, email: person.address } }); }}>${icon('add-contact')}</button>`;
  }

  #attachment(t: Messages, { uri, name }: EventAttachment) {
    if (uri !== undefined) return linkTo(this, safeLinkUrl(uri, WEB), name ?? uri);
    return name === undefined ? t.format('event-view.attachment.unnamed') : t.format('event-view.attachment.inside', { name });
  }
}
