// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { readPerson, writePerson, type ApplicationPreferences, type Session, type SignedIn } from '@nymphmist/core';
import { css, html, LitElement, nothing } from 'lit';
import { live } from 'lit/directives/live.js';
import { formStyles } from './form-styles.js';
import { type Language, LANGUAGES, ownName } from './i18n/languages.js';
import { Messages } from './i18n/messages.js';
import { telling } from './live-region.js';
import { askNotifications, notificationAccess, type NotificationAccess } from './platform/notifications.js';
import { SessionController } from './session-controller.js';

/** Minutes between two refreshes that are offered (R-PROTO-20); 0 for none but those asked for. */
const REFRESH_CHOICES: readonly number[] = [1, 2, 5, 10, 15, 30, 60, 0];

const REMINDER_CHOICES: readonly ApplicationPreferences['reminders'][] = ['page', 'system', 'none'];

/**
 * The preferences of the application as a whole, in a dialog that `show()`
 * opens; those of the calendar and of the contacts are beside them. It says
 * where all of them are kept: on the server, or on this browser when the
 * server does not take them (R-PROTO-50). A choice holds at once, without a
 * button to confirm it.
 *
 * The reminders of the system need a permission that belongs to the browser,
 * not to the user's preferences: it is asked for when the user presses a
 * button, on each browser.
 */
export class NmPreferences extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    defaultLanguage: { attribute: false },
    access: { state: true },
    address: { state: true },
  };

  static override styles = [
    formStyles,
    css`
      dialog {
        inline-size: min(32rem, calc(100vw - 2rem));
      }
      dialog > label {
        margin-block-start: 0.75rem;
      }
      .kept {
        margin-block: 1rem;
      }
    `,
  ];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** The language of whoever chose none: that of the site or of the browser, which the application knows. */
  declare defaultLanguage: Language;
  /** Whether this browser lets the site show notifications. */
  declare access: NotificationAccess;
  /** What is typed for an address and is none. */
  declare address: string | undefined;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;

  constructor() {
    super();
    this.defaultLanguage = 'en';
    this.access = notificationAccess();
    this.address = undefined;
  }

  /** Opens the dialog; nothing happens unless the session is signed in. */
  async show(): Promise<void> {
    this.access = notificationAccess();
    this.address = undefined;
    // It comes later than its host, which may ask for the dialog before it is drawn.
    await this.updateComplete;
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog !== null && !dialog.open) dialog.showModal();
  }

  override render() {
    const state = this.#state.state;
    if (state?.status !== 'signed-in') return nothing;
    const t = this.messages ?? (this.#english ??= new Messages());
    return html`<dialog aria-labelledby="heading">
      <h2 id="heading">${t.format('preferences.heading')}</h2>
      ${this.#renderLanguage(t, state)} ${this.#renderRefresh(t, state)} ${this.#renderReminders(t, state)} ${this.#renderAddress(t, state)}
      ${this.#renderShortcuts(t, state)}
      ${telling(t.format(`preferences.kept.${state.preferencesKept}`), { name: 'kept' })}
      <form method="dialog"><button>${t.format('preferences.close')}</button></form>
    </dialog>`;
  }

  /** The languages offered, each by its own name, for whoever does not read the present one. */
  #renderLanguage(t: Messages, state: SignedIn) {
    const { language: chosen } = state.applicationPreferences;
    const languages = LANGUAGES.map((language) => ({ language, name: ownName(language) })).sort((a, b) => a.name.localeCompare(b.name, t.locale));
    return html`<label
      >${t.format('preferences.language')}
      <select class="language" @change=${this.#languageChosen}>
        <option value="" .selected=${chosen === undefined}>${t.format('preferences.language.default', { language: ownName(this.defaultLanguage) })}</option>
        ${languages.map(({ language, name }) => html`<option value=${language} lang=${language} .selected=${language === chosen}>${name}</option>`)}
      </select></label
    >`;
  }

  #renderRefresh(t: Messages, state: SignedIn) {
    const { refreshMinutes } = state.applicationPreferences;
    const choices = REFRESH_CHOICES.includes(refreshMinutes) ? REFRESH_CHOICES : [refreshMinutes, ...REFRESH_CHOICES];
    return html`<label
      >${t.format('preferences.refresh')}
      <select class="refresh" @change=${this.#refreshChosen}>
        ${choices.map(
          (minutes) =>
            html`<option value=${minutes} .selected=${minutes === refreshMinutes}>
              ${minutes === 0 ? t.format('preferences.refresh.never') : t.format('preferences.refresh.every', { minutes })}
            </option>`,
        )}
      </select></label
    >`;
  }

  #renderReminders(t: Messages, state: SignedIn) {
    const { reminders } = state.applicationPreferences;
    const { access } = this;
    return html`<label
        >${t.format('preferences.reminders')}
        <select class="reminders" aria-describedby="reminders-hint" @change=${this.#remindersChosen}>
          ${REMINDER_CHOICES.map((choice) => html`<option value=${choice} .selected=${choice === reminders}>${t.format(`preferences.reminders.${choice}`)}</option>`)}
        </select></label
      >
      <p id="reminders-hint" class="hint">${t.format('preferences.reminders.hint')}</p>
      ${telling(reminders !== 'system' || access === 'granted' ? nothing : html`<p>${t.format(access === 'default' ? 'preferences.reminders.ask' : `preferences.reminders.${access}`)}</p>`, { name: 'access' })}
      ${reminders === 'system' && access === 'default' ? html`<button type="button" class="allow" @click=${this.#allow}>${t.format('preferences.reminders.allow')}</button>` : nothing}`;
  }

  async #allow(): Promise<void> {
    this.access = await askNotifications();
    await this.updateComplete;
    // The button that had the focus is gone.
    if (this.access !== 'default') this.renderRoot.querySelector<HTMLElement>('.reminders')?.focus();
  }

  /** The user's own address (R-DATA-29), where the server does not know it. */
  #renderAddress(t: Messages, state: SignedIn) {
    if (this.session?.organizer()?.source === 'server') return nothing;
    return html`<label
        >${t.format('preferences.address')}
        <input
          type="text"
          inputmode="email"
          class="address"
          autocomplete="email"
          spellcheck="false"
          .value=${live(this.address ?? state.applicationPreferences.address ?? '')}
          aria-invalid=${this.address === undefined ? nothing : 'true'}
          aria-describedby="address-hint"
          @change=${this.#addressGiven}
        />
      </label>
      <p id="address-hint" class=${this.address === undefined ? 'hint' : 'problem'}>${t.format(this.address === undefined ? 'preferences.address.hint' : 'preferences.address.invalid')}</p>`;
  }

  /** A single key that acts is a trap for whoever dictates to the computer (R-UX-16). */
  #renderShortcuts(t: Messages, state: SignedIn) {
    return html`<label class="check shortcuts"
        ><input
          type="checkbox"
          aria-describedby="shortcuts-hint"
          .checked=${live(state.applicationPreferences.shortcuts)}
          @change=${(event: Event) => void this.session?.setApplicationPreferences({ shortcuts: (event.target as HTMLInputElement).checked })}
        />${t.format('preferences.shortcuts')}</label
      >
      <p id="shortcuts-hint" class="hint">${t.format('preferences.shortcuts.hint')}</p>`;
  }

  #addressGiven(event: Event): void {
    const text = (event.target as HTMLInputElement).value.trim();
    const person = readPerson(text);
    // What is no address stays as it is typed, and is not kept.
    this.address = text === '' || person !== undefined ? undefined : text;
    if (this.address === undefined) void this.session?.setApplicationPreferences({ address: person && writePerson(person) });
  }

  #remindersChosen(event: Event): void {
    const reminders = REMINDER_CHOICES.find((choice) => choice === (event.target as HTMLSelectElement).value);
    if (reminders !== undefined) void this.session?.setApplicationPreferences({ reminders });
  }

  #languageChosen(event: Event): void {
    const { value } = event.target as HTMLSelectElement;
    void this.session?.setApplicationPreferences({ language: value === '' ? undefined : value });
  }

  #refreshChosen(event: Event): void {
    void this.session?.setApplicationPreferences({ refreshMinutes: Number((event.target as HTMLSelectElement).value) });
  }
}
