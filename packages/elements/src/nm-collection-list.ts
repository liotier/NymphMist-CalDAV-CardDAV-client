// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { CollectionInfo, Session } from '@nymphmist/core';
import { css, html, LitElement, nothing } from 'lit';
import { collectionName, safeColor, sortCollections } from './collection-format.js';
import { cssProperty } from './directives/css-property.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { SessionController } from './session-controller.js';

/**
 * The calendars and address books of a signed-in session (7.3): address
 * books, event calendars, and, apart, the calendars that hold no events.
 * Each is named, so that its colour is never the only way to tell it
 * (R-UX-13).
 *
 * @csspart swatch - the colour mark of a collection
 */
export class NmCollectionList extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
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
    li {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding-block: 0.25rem;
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
  `;

  declare session: Session | undefined;
  declare messages: Messages | undefined;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;

  override render() {
    const t = this.messages ?? (this.#english ??= new Messages());
    const state = this.#state.state;
    if (state?.status !== 'signed-in') {
      return nothing;
    }
    const sorted = sortCollections(state.collections, t.locale);
    const addressBooks = sorted.filter((c) => c.kind === 'addressbook');
    const calendars = sorted.filter((c) => c.kind === 'calendar' && c.eventCalendar);
    const others = sorted.filter((c) => c.kind === 'calendar' && !c.eventCalendar);

    if (sorted.length === 0) {
      return html`
        <h2>${t.format('collections.heading')}</h2>
        <p>${t.format('collections.none')}</p>
        <p>${t.format('collections.none.advice')}</p>
      `;
    }
    return html`
      <h2>${t.format('collections.heading')}</h2>
      ${this.#group(t, 'collections.address-books', addressBooks)} ${this.#group(t, 'collections.calendars', calendars)}
      ${this.#group(t, 'collections.other-calendars', others, 'collections.other-calendars.hint')}
    `;
  }

  #group(t: Messages, heading: MessageKey, collections: readonly CollectionInfo[], hint?: MessageKey) {
    if (collections.length === 0) {
      return nothing;
    }
    return html`
      <section>
        <h3>${t.format(heading)}</h3>
        ${hint === undefined ? nothing : html`<p class="hint">${t.format(hint)}</p>`}
        <ul>
          ${collections.map((collection) => {
            const color = safeColor(collection.color);
            return html`<li>
              <span part="swatch" class="swatch" ${cssProperty('--nm-collection-color', color)}></span>
              <span>${collectionName(collection)}</span>
              ${collection.readOnly ? html`<span class="badge">${t.format('collections.read-only')}</span>` : nothing}
            </li>`;
          })}
        </ul>
      </section>
    `;
  }
}
