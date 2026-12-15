// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { ContactPreferences, NameOrder, Session, SortOrder } from '@nymphmist/core';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import type { MapLinks } from './contact-format.js';
import { Messages } from './i18n/messages.js';
import type { ContactSelectDetail } from './nm-contact-list.js';
import { SessionController } from './session-controller.js';

const NAME_ORDERS: readonly NameOrder[] = ['formatted', 'given-first', 'family-first'];
const SORT_ORDERS: readonly SortOrder[] = ['family', 'given', 'display'];

/**
 * The contacts of a session (5.2): a search, a choice of group, the
 * display options, the list and the chosen contact. Wide, it shows the list
 * and the contact side by side; narrow (a container query on its own
 * width), one at a time, with a button back to the list.
 *
 * It needs `nm-contact-list` and `nm-contact-view` registered under their
 * default names. It is given a height by its host: the list scrolls within
 * it.
 *
 * @csspart toolbar - the search, the group and the display options
 */
export class NmContacts extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    mapLinks: { attribute: false },
    search: { state: true },
    group: { state: true },
    selected: { state: true },
    pane: { state: true },
  };

  static override styles = css`
    :host {
      display: block;
      container: nm-contacts / inline-size;
    }
    .layout {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr);
      gap: 0.5rem;
      block-size: 100%;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: 0.5rem 1rem;
    }
    label {
      display: grid;
      font-size: 0.875rem;
    }
    input[type='search'] {
      min-inline-size: 12rem;
    }
    details {
      font-size: 0.875rem;
    }
    details[open] {
      flex-basis: 100%;
    }
    details > div {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: 0.5rem 1rem;
      padding-block: 0.5rem;
    }
    label.check {
      display: flex;
      align-items: center;
      gap: 0.25rem;
    }
    .panes {
      display: grid;
      grid-template-columns: minmax(14rem, 22rem) minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
      gap: 1rem;
      min-block-size: 0;
    }
    nm-contact-list {
      min-block-size: 0;
    }
    .contact {
      overflow-y: auto;
      min-block-size: 0;
    }
    .back {
      display: none;
    }
    @container nm-contacts (inline-size < 40rem) {
      .panes {
        grid-template-columns: minmax(0, 1fr);
      }
      .panes[data-pane='list'] .contact,
      .panes[data-pane='contact'] nm-contact-list {
        display: none;
      }
      .back {
        display: inline-block;
        margin-block-end: 0.5rem;
      }
    }
  `;

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** Where map links lead; none when undefined. */
  declare mapLinks: MapLinks | undefined;
  declare search: string;
  declare group: string | undefined;
  declare selected: string | undefined;
  /** The pane shown when only one fits. */
  declare pane: 'list' | 'contact';

  readonly #state = new SessionController(this);
  #english: Messages | undefined;

  constructor() {
    super();
    this.mapLinks = undefined;
    this.search = '';
    this.group = undefined;
    this.selected = undefined;
    this.pane = 'list';
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    // A group that no longer exists: every contact again.
    const group = this.group;
    const directory = this.session?.contacts;
    if (group !== undefined && directory !== undefined && directory.members(group, this.#messages().locale) === undefined) {
      this.group = undefined;
    }
  }

  #messages(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  override render() {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const t = this.#messages();
    const preferences = state.contactPreferences;
    const groups = this.session?.contacts?.groups(t.locale) ?? [];
    return html`<div class="layout">
      <div class="toolbar" part="toolbar">
        <label
          >${t.format('contacts.search')}
          <input type="search" .value=${this.search} @input=${this.#searched} />
        </label>
        ${groups.length === 0
          ? nothing
          : html`<label
              >${t.format('contacts.group')}
              <select @change=${this.#groupChosen}>
                <option value="" ?selected=${this.group === undefined}>${t.format('contacts.group.all')}</option>
                ${groups.map(
                  (group) =>
                    html`<option value=${group.id} ?selected=${group.id === this.group}>
                      ${t.format('contacts.group.option', { name: group.name, size: group.size })}
                    </option>`,
                )}
              </select>
            </label>`}
        <details>
          <summary>${t.format('contacts.options')}</summary>
          <div>
            <label
              >${t.format('contacts.name-order')}
              <select
                @change=${(event: Event) => {
                  this.#prefer({ nameOrder: (event.target as HTMLSelectElement).value as NameOrder });
                }}
              >
                ${NAME_ORDERS.map(
                  (order) =>
                    html`<option value=${order} ?selected=${order === preferences.nameOrder}>${t.format(`contacts.name-order.${order}`)}</option>`,
                )}
              </select>
            </label>
            <label
              >${t.format('contacts.sort-by')}
              <select
                @change=${(event: Event) => {
                  this.#prefer({ sortBy: (event.target as HTMLSelectElement).value as SortOrder });
                }}
              >
                ${SORT_ORDERS.map(
                  (order) => html`<option value=${order} ?selected=${order === preferences.sortBy}>${t.format(`contacts.sort-by.${order}`)}</option>`,
                )}
              </select>
            </label>
            <label class="check"
              ><input
                type="checkbox"
                .checked=${preferences.groupByCompany}
                @change=${(event: Event) => {
                  this.#prefer({ groupByCompany: (event.target as HTMLInputElement).checked });
                }}
              />${t.format('contacts.group-by-company')}</label
            >
          </div>
        </details>
      </div>
      <div class="panes" data-pane=${this.pane}>
        <nm-contact-list
          .session=${this.session}
          .messages=${t}
          .search=${this.search}
          .group=${this.group}
          .selected=${this.selected}
          @nm-contact-select=${this.#chosen}
          @nm-contact-open=${this.#opened}
        ></nm-contact-list>
        <div class="contact">
          <button type="button" class="back" @click=${this.#back}>${t.format('contacts.back')}</button>
          <nm-contact-view .session=${this.session} .messages=${t} .mapLinks=${this.mapLinks} .contact=${this.selected}></nm-contact-view>
        </div>
      </div>
    </div>`;
  }

  #searched(event: Event): void {
    this.search = (event.target as HTMLInputElement).value;
  }

  #groupChosen(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.group = value === '' ? undefined : value;
  }

  #prefer(change: Partial<ContactPreferences>): void {
    void this.session?.setContactPreferences(change);
  }

  #chosen(event: CustomEvent<ContactSelectDetail>): void {
    this.selected = event.detail.id;
  }

  async #opened(event: CustomEvent<ContactSelectDetail>): Promise<void> {
    this.selected = event.detail.id;
    this.pane = 'contact';
    await this.updateComplete;
    // Only one pane fits: the focus follows to the contact.
    const back = this.renderRoot.querySelector<HTMLButtonElement>('.back');
    if (back?.checkVisibility() === true) back.focus();
  }

  async #back(): Promise<void> {
    this.pane = 'list';
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>('nm-contact-list')?.focus();
  }
}
