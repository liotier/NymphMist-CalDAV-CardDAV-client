// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { Formats, type HourCycle } from '@nymphmist/calendar-views';
import { type EventAttachment, type EventRecord, hrefKey, type Occurrence, type Participant, safeLinkUrl, type Session } from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { alarmText, attendeeText, browserTimeZone, displayLocale, entryOf, hourCycleOf, issueTexts, participantName, recurrenceTexts, titleOf } from './calendar-format.js';
import { themeStyles } from './control-styles.js';
import { collectionName, safeColor } from './collection-format.js';
import { mailLink } from './contact-format.js';
import { cssProperty } from './directives/css-property.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { linkTo } from './links.js';
import { SessionController } from './session-controller.js';

const WEB: ReadonlySet<string> = new Set(['https:', 'http:']);

type Loaded =
  | { readonly status: 'none' }
  | { readonly status: 'loading' }
  | { readonly status: 'missing' }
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
 * @fires nm-open-url - a link is about to be followed; detail `{ url }`; cancelable
 * @fires nm-compose-mail - an e-mail address is about to be opened; detail `{ addresses }`; cancelable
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
    loaded: { state: true },
  };

  static override styles = [themeStyles, css`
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
      gap: 0.5rem 1rem;
      margin: 0;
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
  `];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The occurrence shown, as `Session.events` gave it. */
  declare occurrence: Occurrence | undefined;
  /** The locale of the dates; the language of the messages with the browser's region when undefined. */
  declare locale: string | undefined;
  declare hourCycle: HourCycle | undefined;
  /** The zone the occurrence's times are in; the browser's when undefined. */
  declare timeZone: string | undefined;
  declare loaded: Loaded;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  #readFor: string | undefined;

  constructor() {
    super();
    this.occurrence = undefined;
    this.loaded = { status: 'none' };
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
    void this.#read(occurrence, key);
  }

  async #read(occurrence: Occurrence, key: string): Promise<void> {
    let record: EventRecord | undefined;
    try {
      record = await this.session?.event(occurrence);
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
        return nothing;
      case 'loading':
        return html`<p>${t.format('event-view.loading')}</p>`;
      case 'missing':
        return html`<p>${t.format('event-view.missing')}</p>`;
      case 'loaded':
        return this.#renderRecord(t, this.loaded.record);
    }
  }

  #renderRecord(t: Messages, { occurrence, details, recurrence }: EventRecord) {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const formats = new Formats(this.locale ?? displayLocale(t.locale, navigator.language), this.hourCycle ?? hourCycleOf(navigator.language));
    const timeZone = this.timeZone ?? browserTimeZone();
    const calendar = state.collections.find((collection) => hrefKey(collection.url) === occurrence.collection);
    const entry = entryOf(occurrence, calendar, t);
    const zone = details.start?.type === 'zoned' ? details.start.tzid : undefined;
    const { location, url, organizer } = details;
    const status = [
      occurrence.status === 'tentative' ? t.format('calendar.note.tentative') : undefined,
      occurrence.status === 'cancelled' ? t.format('calendar.note.cancelled') : undefined,
      entry.free === true ? t.format('calendar.note.free') : undefined,
    ];
    const privacy =
      details.classification === 'PRIVATE' ? 'event-view.private' : details.classification === 'CONFIDENTIAL' ? 'event-view.confidential' : undefined;
    return html`<article>
      <h2 class=${occurrence.status === 'cancelled' ? 'cancelled' : ''}>${titleOf(occurrence.summary, calendar, t)}</h2>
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
        ${this.#row(t, 'event-view.description', [details.description === '' ? '' : html`<p class="description">${details.description}</p>`])}
        ${this.#row(t, 'event-view.organizer', organizer === undefined ? [] : [this.#person(organizer, participantName(organizer))])}
        ${this.#row(t, 'event-view.attendees', details.attendees.map((attendee) => this.#person(attendee, attendeeText(attendee, t))))}
        ${this.#row(t, 'event-view.alarms', details.alarms.map((alarm) => alarmText(alarm, t, formats, timeZone)))}
        ${this.#row(t, 'event-view.categories', [formats.list(details.categories)])}
        ${this.#row(t, 'event-view.attachments', details.attachments.map((attachment) => this.#attachment(t, attachment)))}
        ${calendar === undefined
          ? nothing
          : this.#row(t, 'event-view.calendar', [
              html`<span class="swatch" part="swatch" ${cssProperty('--nm-collection-color', safeColor(calendar.color))}></span>${collectionName(calendar)}
                ${calendar.readOnly ? html`<span class="badge">${t.format(calendar.busyOnly ? 'collections.busy-only' : 'collections.read-only')}</span>` : nothing}`,
            ])}
      </dl>
    </article>`;
  }

  /** A caption and its values, one a line; nothing without values. */
  #row(t: Messages, caption: MessageKey, values: readonly unknown[]) {
    const lines = values.filter((value) => value !== '');
    if (lines.length === 0) return nothing;
    return html`<dt>${t.format(caption)}</dt>
      <dd>${lines.length === 1 ? lines[0] : html`<ul>${lines.map((line) => html`<li>${line}</li>`)}</ul>`}</dd>`;
  }

  /** Someone, with their address, as a link when it is one of e-mail. */
  #person(person: Participant, text: string) {
    const { address } = person;
    const mail = mailLink(address);
    if (participantName(person) === address && text === address) return linkTo(this, mail, address, { mail: address });
    return html`${text} <span class="address">(${linkTo(this, mail, address, { mail: address })})</span>`;
  }

  #attachment(t: Messages, { uri, name }: EventAttachment) {
    if (uri !== undefined) return linkTo(this, safeLinkUrl(uri, WEB), name ?? uri);
    return name === undefined ? t.format('event-view.attachment.unnamed') : t.format('event-view.attachment.inside', { name });
  }
}
