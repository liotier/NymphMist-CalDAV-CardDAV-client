// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Session } from '@nymphmist/core';
import { css, html, LitElement, nothing } from 'lit';
import { formStyles } from './form-styles.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { SessionController } from './session-controller.js';
import { type Command, keycap, keyName } from './shortcuts.js';

/** What each command does in the calendar and among the contacts, in the words of the button that does the same. */
const ROWS: readonly (readonly [command: Command, calendar: MessageKey, contacts?: MessageKey])[] = [
  ['new', 'event.new', 'contacts.new'],
  ['edit', 'event.edit', 'contacts.edit'],
  ['delete', 'event.delete', 'contacts.delete'],
  ['search', 'calendar.search', 'contacts.search'],
  ['later', 'calendar.later', 'shortcuts.next'],
  ['earlier', 'calendar.earlier', 'shortcuts.previous'],
  ['today', 'calendar.today'],
  ['day', 'calendar.view.day'],
  ['week', 'calendar.view.week'],
  ['month', 'calendar.view.month'],
  ['weeks', 'calendar.view.weeks'],
  ['agenda', 'calendar.view.agenda'],
  ['switch', 'shell.section.contacts', 'shell.section.calendar'],
  ['refresh', 'sync.refresh', 'sync.refresh'],
  ['help', 'shortcuts.heading', 'shortcuts.heading'],
];

/**
 * The list of the keyboard shortcuts of the application (R-UX-16), in a
 * dialog that `show()` opens. It says whether they are on, which is a
 * preference of the user (R-PROTO-50).
 */
export class NmShortcuts extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
  };

  static override styles = [
    formStyles,
    css`
      dialog {
        inline-size: min(36rem, calc(100vw - 2rem));
      }
      table {
        border-collapse: collapse;
        inline-size: 100%;
        margin-block: 0.75rem;
      }
      th,
      td {
        padding: 0.25rem 0.5rem;
        border-block-end: 1px solid var(--_edge);
        text-align: start;
        font-weight: inherit;
        overflow-wrap: anywhere;
      }
      thead th {
        font-size: var(--_small);
        color: var(--_muted);
      }
      tbody th {
        white-space: nowrap;
      }
      kbd {
        display: inline-block;
        box-sizing: border-box;
        min-inline-size: 1.5rem;
        padding: 0.0625rem 0.375rem;
        border: 1px solid var(--_edge);
        border-block-end-width: 2px;
        border-radius: 0.25rem;
        font: inherit;
        text-align: center;
      }
    `,
  ];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  readonly #state = new SessionController(this);
  #english: Messages | undefined;

  /** Opens the dialog; nothing happens unless the session is signed in. */
  async show(): Promise<void> {
    // It comes later than its host, which may ask for the dialog before it is drawn.
    await this.updateComplete;
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog !== null && !dialog.open) dialog.showModal();
  }

  override render() {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const t = this.messages ?? (this.#english ??= new Messages());
    const control = (key: string) => html`${keycap(t.format('shortcuts.key.ctrl'))} + ${keycap(key)}`;
    const row = (keys: unknown, calendar: MessageKey, contacts?: MessageKey) => html`<tr>
      <th scope="row">${keys}</th>
      <td>${t.format(calendar)}</td>
      <td>${contacts === undefined ? nothing : t.format(contacts)}</td>
    </tr>`;
    return html`<dialog aria-labelledby="heading" aria-describedby="about">
      <h2 id="heading">${t.format('shortcuts.heading')}</h2>
      <p id="about">${t.format(state.applicationPreferences.shortcuts ? 'shortcuts.on' : 'shortcuts.off')}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">${t.format('shortcuts.key')}</th>
            <th scope="col">${t.format('shell.section.calendar')}</th>
            <th scope="col">${t.format('shell.section.contacts')}</th>
          </tr>
        </thead>
        <tbody>
          ${ROWS.map(([command, calendar, contacts]) => row(keycap(keyName(t, command)), calendar, contacts))}
          ${row(control(t.format('shortcuts.key.enter')), 'editor.save', 'editor.save')} ${row(keycap(keyName(t, 'cancel')), 'editor.cancel', 'editor.cancel')}
          ${row(control('Z'), 'common.undo', 'common.undo')}
        </tbody>
      </table>
      <form method="dialog"><button>${t.format('preferences.close')}</button></form>
    </dialog>`;
  }
}
