// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { DEFAULT_APPLICATION_PREFERENCES, indexedDbCacheProvider, Session, webTabs } from '@nymphmist/core';
import { alerting, alertStyles, controlStyles, chooseLanguage, type DayChangeDetail, domXmlParser, type Language, loadMessages, type MapLinks, Messages, type NmCalendar, type NmContacts, type NmImportDialog, type NmPreferences, type NmSignIn, type ReminderOpenDetail, SessionController, telling } from '@nymphmist/elements';
import { css, html, LitElement, nothing } from 'lit';
import { type AppConfig, type ConfigLoad, DEFAULT_TITLE, loadConfig } from './config.js';
import { tabCredentialStore } from './credential-store.js';
import { workerReader, workerStarter } from './import-reader.js';
import importWorkerUrl from './import-worker.ts?worker&url';
import { startRefreshTriggers } from './refresh-triggers.js';

/** The channel on which the tabs of this origin speak (R-ARCH-8). */
const TABS_CHANNEL = 'nymphmist';

/** The parts of the workspace; each has its address, `#calendar` or `#contacts` (R-EMB-4). */
const SECTIONS = ['calendar', 'contacts'] as const;
type Section = (typeof SECTIONS)[number];

/** Reads files to import in a Web Worker (R-DATA-46). */
const readImport = workerReader(workerStarter(importWorkerUrl));

type ShellState = { readonly kind: 'starting' } | { readonly kind: 'ready'; readonly config: AppConfig } | Exclude<ConfigLoad, { kind: 'loaded' }>;

function sectionOf(hash: string): Section | undefined {
  return SECTIONS.find((section) => hash === `#${section}`);
}

/**
 * Application shell: loads and validates `config.json` (7.6), creates the
 * session on the configured DAV base, and lays out the application: the
 * sign-in form until the session is signed in (7.2), then the workspace:
 * the calendar (5.1) or the contacts (5.2), with the synchronisation status
 * and the collections found (7.3). The part shown is in the address, so that
 * it can be bookmarked and the browser's back button works. An invalid configuration stops the application with an
 * explicit message, the technical detail behind a disclosure (R-SIGN-1).
 *
 * The session keeps its data in IndexedDB and coordinates with the other
 * tabs (2.5, R-ARCH-8); the shell refreshes it on the triggers of
 * R-PROTO-20, at the interval that the user chose, asks for the password again over the current screen after a
 * 401 (R-SIGN-10), and offers to forget the data kept on this browser
 * (R-SIGN-11).
 *
 * The dialog that imports a file is part of the shell rather than of the
 * list whose button opens it: an import goes on while the user goes from the
 * calendar to the contacts.
 */
export class NmShell extends LitElement {
  static override properties = {
    state: { state: true },
    session: { state: true },
    forgetting: { state: true },
    dismissed: { state: true },
    section: { state: true },
    messages: { state: true },
  };

  static override styles = [alertStyles, controlStyles, css`
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto minmax(0, 1fr) auto;
      block-size: 100dvh;
    }
    header,
    nm-reminders,
    main,
    footer {
      padding-inline: 1rem;
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem 1rem;
    }
    h1 {
      font-size: 1.5rem;
      margin-block: 1rem;
    }
    nav {
      display: flex;
      gap: 1rem;
      margin-inline-end: auto;
    }
    nav a {
      padding-block: 0.25rem;
    }
    [aria-current] {
      font-weight: bold;
      color: inherit;
      text-decoration-thickness: 0.1875rem;
    }
    .account {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 0.75rem;
    }
    main {
      display: grid;
      align-content: start;
      gap: 1rem;
      overflow-y: auto;
    }
    main.workspace {
      grid-template-areas:
        'status contacts'
        'collections contacts';
      grid-template-columns: minmax(12rem, 18rem) minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr);
      align-content: stretch;
      overflow: visible;
      padding-block-end: 0.5rem;
    }
    main.workspace.calendar {
      grid-template-areas: 'calendar';
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
    }
    nm-calendar {
      grid-area: calendar;
      min-block-size: 0;
    }
    .contacts nm-sync-status {
      grid-area: status;
    }
    .contacts nm-collection-list {
      grid-area: collections;
      overflow-y: auto;
      min-block-size: 0;
    }
    nm-contacts {
      grid-area: contacts;
      min-block-size: 0;
    }
    /* R-UX-30: narrow, one column, the contacts before the choice of collections. */
    @media (width < 48rem) {
      :host {
        block-size: auto;
        min-block-size: 100dvh;
      }
      main {
        overflow: visible;
      }
      main.workspace {
        grid-template-areas: 'status' 'contacts' 'collections';
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: none;
      }
      main.workspace.calendar {
        grid-template-rows: none;
      }
      nm-contacts {
        block-size: 85dvh;
      }
      nm-calendar {
        --nm-calendar-size: 85dvh;
      }
    }
    .forget {
      max-inline-size: 24rem;
    }
    .forget p {
      font-size: 0.875rem;
    }
    dialog {
      max-inline-size: min(28rem, calc(100vw - 2rem));
    }
  `];

  declare state: ShellState;
  declare session: Session | undefined;
  /** The outcome of "forget data on this browser", once asked. */
  declare forgetting: 'running' | 'done' | 'failed' | undefined;
  /** The user closed the re-authentication dialog; a button opens it again. */
  declare dismissed: boolean;
  /** The part of the workspace shown; undefined until signed in. */
  declare section: Section | undefined;
  /** The words of the interface, in the language chosen (R-UX-23). */
  declare messages: Messages;
  /** The language that the interface has, or is about to have. */
  #language: Language = 'en';
  readonly #session = new SessionController(this);
  /** The triggers that run, and the minutes between their refreshes. */
  #triggers: { readonly minutes: number; readonly stop: () => void } | undefined;
  /** Where the user was in the calendar, to find it again after the contacts. */
  #day: Temporal.PlainDate | undefined;
  #maps: { readonly config: AppConfig; readonly links: MapLinks } | undefined;

  constructor() {
    super();
    this.state = { kind: 'starting' };
    this.forgetting = undefined;
    this.dismissed = false;
    this.section = undefined;
    this.messages = new Messages();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('hashchange', this.#addressChanged);
    if (this.state.kind === 'starting') {
      void this.#start();
    } else {
      this.#followTriggers();
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('hashchange', this.#addressChanged);
    this.#triggers?.stop();
    this.#triggers = undefined;
  }

  protected override willUpdate(): void {
    if (!this.#reauthenticating()) {
      this.dismissed = false;
    }
    const state = this.#session.state;
    if (state?.status === 'signed-in') {
      this.forgetting = undefined;
      // Settled once: a calendar that appears later must not take the place of the contacts.
      this.section ??= sectionOf(location.hash) ?? (state.collections.some((c) => c.kind === 'calendar' && c.eventCalendar) ? 'calendar' : 'contacts');
    } else {
      this.section = undefined;
      this.#day = undefined;
    }
    this.#followTriggers();
    if (this.state.kind === 'ready') void this.#speak(this.#wantedLanguage(this.state.config));
  }

  protected override updated(): void {
    const title = this.state.kind === 'ready' ? this.state.config.branding.title : DEFAULT_TITLE;
    document.title = this.section === undefined ? title : `${this.messages.format(`shell.section.${this.section}`)} - ${title}`;
    // The dialog follows the session: open while the password is asked for
    // again, unless the user closed it; closed otherwise.
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog === null) {
      return;
    }
    const asked = this.#reauthenticating();
    if (asked && !this.dismissed && !dialog.open) {
      dialog.showModal();
      // The browser gives the focus to the first button outside the form: "Sign out".
      void this.#focusSignIn();
    } else if (!asked && dialog.open) {
      dialog.close();
    }
  }

  async #start(): Promise<void> {
    // The words come before the first screen, which is thus not rewritten in another language.
    const browserLanguage = this.#speak(this.#defaultLanguage());
    const load = await loadConfig((input, init) => fetch(input, init), new URL('config.json', document.baseURI));
    await Promise.all([browserLanguage, ...(load.kind === 'loaded' ? [this.#speak(this.#defaultLanguage(load.config))] : [])]);
    if (load.kind !== 'loaded') {
      this.state = load;
      return;
    }
    this.session = new Session({
      ...(load.config.dav.mode === 'open' ? { servers: load.config.dav.servers } : { base: load.config.dav.base }),
      fetch: (input, init) => fetch(input, init),
      xml: domXmlParser,
      credentialStore: tabCredentialStore(sessionStorage),
      cache: indexedDbCacheProvider(indexedDB),
      tabs: webTabs(navigator.locks, new BroadcastChannel(TABS_CHANNEL)),
      importLimits: load.config.importLimits,
    });
    this.state = { kind: 'ready', config: load.config };
    await this.session.resume();
  }

  /** The language of whoever chose none: that of the site if it names one (7.6), otherwise that of the browser. */
  #defaultLanguage(config?: AppConfig): Language {
    return chooseLanguage([...(config?.defaults.locale == null ? [] : [config.defaults.locale]), ...navigator.languages]);
  }

  #wantedLanguage(config: AppConfig): Language {
    const state = this.#session.state;
    const chosen = state?.status === 'signed-in' ? state.applicationPreferences.language : undefined;
    return chosen === undefined ? this.#defaultLanguage(config) : chooseLanguage([chosen, this.#defaultLanguage(config)]);
  }

  /** Changes the language of the interface; it stays as it was when the catalogue cannot be fetched. */
  async #speak(language: Language): Promise<void> {
    if (language === this.#language) return;
    this.#language = language;
    try {
      const messages = await loadMessages(language);
      if (this.#language !== language) return;
      this.messages = messages;
      document.documentElement.lang = language;
    } catch {
      // The site was upgraded since this page was loaded, or the network failed: another language is better than no word.
    }
  }

  /** Refreshes at the interval that the user chose (R-PROTO-20); 0 is for whoever refreshes by hand. */
  #followTriggers(): void {
    const { session } = this;
    const state = this.#session.state;
    if (session === undefined || !this.isConnected) return;
    const { refreshMinutes: minutes } = state?.status === 'signed-in' ? state.applicationPreferences : DEFAULT_APPLICATION_PREFERENCES;
    if (this.#triggers?.minutes === minutes) return;
    this.#triggers?.stop();
    if (minutes === 0) {
      this.#triggers = { minutes, stop: () => undefined };
      return;
    }
    const stop = startRefreshTriggers(
      {
        document,
        window,
        setInterval: (handler, ms) => setInterval(handler, ms),
        clearInterval: (id) => {
          clearInterval(id as ReturnType<typeof setInterval>);
        },
        now: () => Date.now(),
      },
      () => void session.refresh(),
      { intervalMs: minutes * 60_000 },
    );
    this.#triggers = { minutes, stop };
  }

  #workspace(): boolean {
    return this.state.kind === 'ready' && this.#session.state?.status === 'signed-in';
  }

  /** The map links of the configuration (7.6), as the contact view takes them; one object, so that it is not a change at every render. */
  #mapLinks(config: AppConfig): MapLinks {
    if (this.#maps?.config !== config) {
      this.#maps = { config, links: { address: config.maps.address ?? undefined, coordinates: config.maps.coordinates ?? undefined } };
    }
    return this.#maps.links;
  }

  #reauthenticating(): boolean {
    const state = this.#session.state;
    return state?.status === 'signed-in' && state.reauthentication !== undefined;
  }

  override render() {
    const config = this.state.kind === 'ready' ? this.state.config : undefined;
    return html`
      <header>
        <h1>${config?.branding.title ?? DEFAULT_TITLE}</h1>
        ${this.#renderSections()} ${this.#renderAccount()}
      </header>
      <nm-reminders
        .session=${this.session}
        .messages=${this.messages}
        .locale=${config?.defaults.locale ?? undefined}
        .timeZone=${config?.defaults.timeZone ?? undefined}
        @nm-reminder-open=${this.#showReminded}
        @nm-reminders-done=${this.#remindersDone}
      ></nm-reminders>
      <main class=${this.#workspace() ? `workspace ${this.section ?? ''}` : ''}>
        ${this.#workspace() ? nothing : this.#renderProblem()} ${this.#renderMain()}
      </main>
      <footer>
        ${config === undefined
          ? nothing
          : html`<p><nm-source-link source-url=${config.sourceUrl.href} .messages=${this.messages}></nm-source-link></p>`}
      </footer>
    `;
  }

  /** Why the application cannot start, in a region that is there before it is known. */
  #renderProblem() {
    const t = this.messages;
    return alerting(
      this.state.kind === 'starting' || this.state.kind === 'ready'
        ? undefined
        : html`<p>${t.format('config.failed')}</p>
            <p>${t.format('config.failed.advice')}</p>`,
    );
  }

  #renderMain() {
    const t = this.messages;
    switch (this.state.kind) {
      case 'starting':
        return nothing;
      case 'ready':
        return this.#session.state?.status === 'signed-in'
          ? html`
              ${this.section === 'calendar' ? this.#renderCalendar(this.state.config) : this.#renderContacts(this.state.config)}
              <dialog aria-label=${t.format('reauth.heading')} @close=${this.#dialogClosed}>
                <nm-sign-in reauthenticate .session=${this.session} .messages=${t}></nm-sign-in>
                <p><button type="button" @click=${this.#signOut}>${t.format('shell.sign-out')}</button></p>
              </dialog>
              <nm-import-dialog
                .session=${this.session}
                .messages=${t}
                .reader=${readImport}
                .locale=${this.state.config.defaults.locale ?? undefined}
                .timeZone=${this.state.config.defaults.timeZone ?? undefined}
              ></nm-import-dialog>
              <nm-preferences .session=${this.session} .messages=${t} .defaultLanguage=${this.#defaultLanguage(this.state.config)}></nm-preferences>
            `
          : html`
              <nm-sign-in .session=${this.session} .messages=${t} @nm-signed-in=${this.#signedIn}></nm-sign-in>
              ${this.#renderForget()}
            `;
      default:
        return html`
          <details>
            <summary>${t.format('common.details')}</summary>
            ${this.#renderConfigDetail(this.state)}
          </details>
        `;
    }
  }

  #renderCalendar({ defaults }: AppConfig) {
    const t = this.messages;
    return html`<nm-calendar
      .session=${this.session}
      .messages=${t}
      .locale=${defaults.locale ?? undefined}
      .timeZone=${defaults.timeZone ?? undefined}
      .day=${this.#day}
      @nm-day-change=${(event: CustomEvent<DayChangeDetail>) => {
        this.#day = event.detail.day;
      }}
    >
      <nm-sync-status slot="toolbar" .session=${this.session} .messages=${t} .locale=${defaults.locale ?? undefined} .timeZone=${defaults.timeZone ?? undefined}></nm-sync-status>
      <nm-collection-list slot="side" .session=${this.session} .messages=${t} @nm-import-request=${this.#import}></nm-collection-list>
    </nm-calendar>`;
  }

  #renderContacts(config: AppConfig) {
    const t = this.messages;
    return html`
      <nm-sync-status
        .session=${this.session}
        .messages=${t}
        .locale=${config.defaults.locale ?? undefined}
        .timeZone=${config.defaults.timeZone ?? undefined}
      ></nm-sync-status>
      <nm-collection-list .session=${this.session} .messages=${t} @nm-import-request=${this.#import}></nm-collection-list>
      <nm-contacts .session=${this.session} .messages=${t} .mapLinks=${this.#mapLinks(config)}></nm-contacts>
    `;
  }

  /** From a reminder to its event, in the calendar, unless unsaved changes keep the user where they are (5.4). */
  async #showReminded({ detail: { occurrence } }: CustomEvent<ReminderOpenDetail>): Promise<void> {
    if (!(await this.#leaveSection())) return;
    this.section = 'calendar';
    location.hash = '#calendar';
    await this.updateComplete;
    await this.renderRoot.querySelector<NmCalendar>('nm-calendar')?.showEvent(occurrence);
  }

  /** The form that had the focus is gone: the user is told where they are, unless they went on already. */
  async #signedIn(): Promise<void> {
    await this.updateComplete;
    if (this.shadowRoot?.activeElement == null) this.renderRoot.querySelector<HTMLElement>('nav [aria-current]')?.focus();
  }

  /** The last reminder went away with the focus. */
  #remindersDone(): void {
    this.renderRoot.querySelector<HTMLElement>('nav [aria-current]')?.focus();
  }

  #showPreferences(): void {
    this.renderRoot.querySelector<NmPreferences>('nm-preferences')?.show();
  }

  #import(): void {
    this.renderRoot.querySelector<NmImportDialog>('nm-import-dialog')?.show();
  }

  #renderSections() {
    if (!this.#workspace()) return nothing;
    const t = this.messages;
    return html`<nav aria-label=${t.format('shell.sections')}>
      ${SECTIONS.map(
        (section) =>
          html`<a href=${`#${section}`} aria-current=${section === this.section ? 'page' : nothing}>${t.format(`shell.section.${section}`)}</a>`,
      )}
    </nav>`;
  }

  /** Follows the address, by a link or the back button, once the user agrees to lose unsaved changes (5.4). */
  readonly #addressChanged = (): void => {
    void this.#follow();
  };

  async #follow(): Promise<void> {
    const wanted = sectionOf(location.hash);
    const current = this.section;
    if (wanted === undefined || current === undefined || wanted === current) return;
    if (await this.#leaveSection()) {
      this.section = wanted;
    } else {
      history.replaceState(history.state, '', `#${current}`);
    }
  }

  /** Whether the calendar or the contacts may be left: at once, unless there are unsaved changes and the user keeps them. */
  async #leaveSection(): Promise<boolean> {
    const section = this.renderRoot.querySelector<NmCalendar | NmContacts>('nm-calendar, nm-contacts');
    return section === null || (await section.requestLeave());
  }

  #renderAccount() {
    const state = this.#session.state;
    if (state?.status !== 'signed-in') {
      return nothing;
    }
    const t = this.messages;
    return html`
      <div class="account">
        <span
          >${
            this.session?.servers === undefined
              ? t.format('shell.signed-in-as', { user: state.username })
              : t.format('shell.signed-in-as-on', { user: state.username, server: state.principal.url.host })
          }</span
        >
        ${state.reauthentication !== undefined && this.dismissed
          ? html`<button type="button" @click=${this.#reopen}>${t.format('reauth.heading')}</button>`
          : nothing}
        <button type="button" class="preferences" @click=${this.#showPreferences}>${t.format('shell.preferences')}</button>
        <button type="button" class="sign-out" @click=${this.#signOut}>${t.format('shell.sign-out')}</button>
      </div>
    `;
  }

  #renderForget() {
    const t = this.messages;
    return html`
      <section class="forget">
        <button type="button" aria-disabled=${this.forgetting === 'running' ? 'true' : 'false'} @click=${this.#forget} aria-describedby="forget-hint">
          ${t.format('shell.forget')}
        </button>
        <p id="forget-hint">${t.format('shell.forget.hint')}</p>
        ${telling(this.forgetting === 'done' ? html`<p>${t.format('shell.forget.done')}</p>` : nothing)} ${alerting(this.forgetting === 'failed' ? t.format('shell.forget.failed') : undefined)}
      </section>
    `;
  }

  /** Signs out, once the user has confirmed that unsaved changes are discarded (5.4). */
  async #signOut(): Promise<void> {
    if (!(await this.#leaveSection())) return;
    this.forgetting = undefined;
    this.session?.signOut();
    await this.updateComplete;
    // The button went with the workspace.
    if (this.shadowRoot?.activeElement == null) await this.#focusSignIn();
  }

  /** Gives the focus to the form shown: the one of the dialog when the password is asked for again. */
  async #focusSignIn(): Promise<void> {
    const form = this.renderRoot.querySelector<NmSignIn>('dialog[open] nm-sign-in, main nm-sign-in');
    await form?.updateComplete;
    form?.focus();
  }

  async #forget(): Promise<void> {
    const session = this.session;
    if (session === undefined || this.forgetting === 'running') {
      return;
    }
    this.forgetting = 'running';
    try {
      await session.forgetLocalData();
      this.forgetting = 'done';
    } catch {
      this.forgetting = 'failed';
    }
  }

  #dialogClosed(): void {
    // Closed by the user (Escape) while the password is still asked for.
    if (this.#reauthenticating()) {
      this.dismissed = true;
    }
  }

  #reopen(): void {
    this.dismissed = false;
  }

  #renderConfigDetail(failure: Exclude<ConfigLoad, { kind: 'loaded' }>) {
    const t = this.messages;
    const url = failure.url.href;
    switch (failure.kind) {
      case 'unreachable':
        return html`<p>${t.format('config.unreachable', { url })}</p>`;
      case 'status':
        return html`<p>${t.format('config.status', { url, status: String(failure.status) })}</p>`;
      case 'not-json':
        return html`<p>${t.format('config.not-json', { url })}</p>`;
      case 'invalid':
        return html`
          <p>${t.format('config.invalid', { url })}</p>
          <ul>
            ${failure.problems.map(
              (problem) => html`<li>${t.format(`config.problem.${problem.code}`, { path: problem.path })}</li>`,
            )}
          </ul>
        `;
    }
  }
}
