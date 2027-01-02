// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { asDavError, type CollectionKind, DavError, DEFAULT_APPLICATION_PREFERENCES, type Diagnostic, hrefKey, indexedDbCacheProvider, isSelectable, Session } from '@nymphmist/core';
import { alerting, alertStyles, closeBehindFocus, controlStyles, chooseLanguage, type DayChangeDetail, defineLater, defineRest, directionOf, domXmlParser, failureDetails, failureText, focusedElement, icon, keyOf, type Language, loadMessages, type MapLinks, Messages, type NmAvailability, type NmCalendar, type NmCollectionList, type NmContacts, type NmImportDialog, type NmPreferences, type NmSignIn, type ReminderOpenDetail, type NmShortcuts, type NmSyncStatus, type Command, type ContactChangeDetail, type ContactRequestDetail, type EventRequestDetail, SessionController, telling, tipOf } from '@nymphmist/elements';
import { css, html, LitElement, nothing } from 'lit';
import { type AppConfig, type ConfigLoad, DEFAULT_TITLE, loadConfig, START_TIMEOUT_MS } from './config.js';
import { tabCredentialStore } from './credential-store.js';
import { FileDropController } from './file-drop.js';
import { workerReader, workerStarter } from './import-reader.js';
import importWorkerUrl from './import-worker.ts?worker&url';
import { FIRST_VERSIONS, missingFunctions, otherTabs } from './platform.js';
import { startRefreshTriggers } from './refresh-triggers.js';
import { ShortcutsController } from './shortcuts.js';

/** The parts of the workspace; each has its address, `#calendar` or `#contacts` (R-EMB-4). */
const SECTIONS = ['calendar', 'contacts'] as const;
type Section = (typeof SECTIONS)[number];

/** The element of each part. */
interface Parts {
  readonly calendar: NmCalendar;
  readonly contacts: NmContacts;
}

/** Reads files to import in a Web Worker (R-DATA-46). */
const readImport = workerReader(workerStarter(importWorkerUrl));

type ShellState =
  | { readonly kind: 'starting' }
  | { readonly kind: 'ready'; readonly config: AppConfig }
  /** The browser lacks functions that the application cannot do without (R-QA-3). */
  | { readonly kind: 'outdated'; readonly config: AppConfig | undefined; readonly missing: readonly string[] }
  /** Something else that the application cannot start without failed. */
  | { readonly kind: 'failed'; readonly config: AppConfig | undefined; readonly error: DavError }
  | Exclude<ConfigLoad, { kind: 'loaded' }>;

/** The configuration, once it is there and valid: it says the title and the links of the page even where nothing else can start. */
function configOf(state: ShellState): AppConfig | undefined {
  return 'config' in state ? state.config : undefined;
}

/** What the reader takes for the first letter, whatever it is made of. */
function initialOf(name: string): string {
  for (const { segment } of new Intl.Segmenter().segment(name)) return segment;
  return '';
}

function sectionOf(hash: string): Section | undefined {
  return SECTIONS.find((section) => hash === `#${section}`);
}

/** What the application went on without, for whoever looks into the console of the browser: never with the password (R-SEC-41). */
function logDiagnostic({ during, error }: Diagnostic): void {
  console.warn(`NymphMist (${during}): ${error.kind}, ${error.message}`, error);
}

/** Whether a contact was shown at this point of the history, which says no more of it: it outlives the session. */
const contactShown = (): boolean => (history.state as { readonly contact?: boolean } | null)?.contact === true;

/**
 * Application shell: loads and validates `config.json` (7.6), creates the
 * session on the configured DAV base, and lays out the application: the
 * sign-in form until the session is signed in (7.2), then the workspace:
 * the calendar (5.1) or the contacts (5.2), with the synchronisation status
 * and the collections found (7.3). The part shown is in the address, so that
 * it can be bookmarked and the browser's back button works. An invalid configuration stops the application with an
 * explicit message, the technical detail behind a disclosure (R-SIGN-1). So
 * does a browser that lacks what the application needs (R-QA-3).
 *
 * Nothing fails without a word (7.4): what no part of the application
 * handled is told here, in the last resort.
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
    unfetched: { state: true },
    absent: { state: true },
    unexpected: { state: true },
  };

  static override styles = [alertStyles, controlStyles, css`
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto minmax(0, 1fr) auto;
      block-size: 100dvh;
      /* The frame is tinted; what the user came for is on Canvas, as cards (R-UX-41). */
      background: var(--nm-frame-color, color-mix(in srgb, color-mix(in srgb, var(--_accent), CanvasText) 6%, Canvas));
      /* The width of the side of both parts, which the header follows. */
      --side: 15rem;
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
      gap: 0.25rem 1rem;
      padding-block: 0.5rem;
      box-sizing: border-box;
      min-block-size: 3.25rem;
    }
    h1 {
      box-sizing: border-box;
      min-inline-size: var(--side);
      margin: 0;
      font-size: var(--_title);
      font-weight: 700;
      line-height: 1.3;
      letter-spacing: -0.01em;
    }
    nav {
      display: flex;
      gap: 0.25rem;
      margin-inline-end: auto;
    }
    nav a {
      display: flex;
      align-items: center;
      min-block-size: var(--_control);
      box-sizing: border-box;
      padding-inline: 0.75rem;
      border-radius: var(--_radius);
      font-weight: 500;
      color: inherit;
      text-decoration: none;
    }
    nav a:hover {
      background: var(--_hover);
    }
    /* Underlined as well as coloured (R-UX-13). */
    nav [aria-current] {
      color: var(--_accent);
      background: var(--_tint);
      box-shadow: inset 0 -2px 0 var(--_accent);
      border-end-start-radius: 0;
      border-end-end-radius: 0;
    }
    /* The button is an item of the bar; what is said of the connection has a line of its own. */
    header nm-sync-status {
      display: contents;
    }
    nm-sync-status::part(news) {
      order: 1;
      flex-basis: 100%;
    }
    .account {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .open-account {
      anchor-name: --nm-account;
      padding-inline: 0.375rem;
    }
    /* Drawn, not written: the text of the button is the name that follows. */
    .initial::before {
      content: attr(data-initial);
    }
    .initial {
      display: grid;
      place-content: center;
      inline-size: 1.5rem;
      block-size: 1.5rem;
      border-radius: 50%;
      font-size: var(--_small);
      font-weight: 600;
      text-transform: uppercase;
      color: var(--_on-accent);
      background: var(--_accent);
    }
    .user {
      max-inline-size: 12rem;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    #account {
      position-anchor: --nm-account;
      min-inline-size: 12rem;
      max-inline-size: min(20rem, 100vw - 2rem);
      padding: 0.375rem;
    }
    #account p {
      margin: 0;
      padding: 0.375rem 0.625rem 0.5rem;
      border-block-end: 1px solid var(--_edge);
      margin-block-end: 0.375rem;
      color: var(--_muted);
      overflow-wrap: anywhere;
    }
    #account button {
      inline-size: 100%;
      justify-content: start;
      padding-inline: 0.625rem;
    }
    main {
      display: grid;
      align-content: start;
      gap: 0.75rem 1rem;
      overflow-y: auto;
    }
    /* Signed out, one card in the middle. */
    main:not(.workspace) {
      justify-content: center;
      grid-template-columns: minmax(0, 26rem);
      padding-block: 8vh 1rem;
    }
    main > nm-sign-in {
      padding: 1.5rem;
      border: 1px solid var(--_edge);
      border-radius: 0.75rem;
      background: Canvas;
    }
    main.workspace {
      grid-template-areas: 'collections contacts';
      grid-template-columns: var(--side) minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
      align-content: stretch;
      overflow: visible;
      /* The dialogs are items too, without a height: no gap for them. */
      row-gap: 0;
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
    .contacts nm-collection-list {
      grid-area: collections;
      overflow-y: auto;
      min-block-size: 0;
    }
    nm-contacts {
      grid-area: contacts;
      min-block-size: 0;
    }
    /* A part whose code has not come yet is empty: what it is given to hold would stand alone. */
    nm-calendar:not(:defined) {
      visibility: hidden;
    }
    .absent {
      grid-row: 1;
      grid-column: 1 / -1;
      place-self: start center;
    }
    /* Over the page, whatever of it failed; also while it is empty, so that what it says is no new box for a screen reader. */
    .unexpected {
      position: fixed;
      inset-block-end: 1rem;
      inset-inline: 1rem;
      z-index: 10;
      box-sizing: border-box;
      max-inline-size: 32rem;
      max-block-size: 50dvh;
      margin-inline: auto;
      overflow-y: auto;
      border-radius: var(--_radius);
      background: Canvas;
    }
    /* R-UX-30: narrow, one column, the contacts before the choice of collections. */
    @media (width < 48rem) {
      :host {
        block-size: auto;
        min-block-size: 100dvh;
      }
      h1 {
        flex-basis: 100%;
      }
      .user {
        display: none;
      }
      main {
        overflow: visible;
      }
      main:not(.workspace) {
        padding-block-start: 1rem;
      }
      main.workspace {
        grid-template-areas: 'contacts' 'collections';
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: none;
      }
      main.workspace.calendar {
        grid-template-rows: none;
      }
      nm-contacts {
        block-size: 85dvh;
        margin-block-end: 0.75rem;
      }
      nm-calendar {
        --nm-calendar-size: 85dvh;
      }
    }
    /* On paper, the calendar or the contact, without what surrounds it on the screen (R-UX-31). */
    @media print {
      :host {
        display: block;
        block-size: auto;
        min-block-size: 0;
        background: none;
      }
      header,
      nm-reminders,
      footer,
      .unexpected,
      .contacts nm-collection-list {
        display: none;
      }
      main,
      main.workspace.calendar {
        display: block;
        padding: 0;
        overflow: visible;
      }
      nm-contacts {
        block-size: auto;
      }
    }
    .forget {
      padding-inline: calc(1.5rem + 1px);
    }
    .forget p {
      margin-block: 0.25rem;
      font-size: var(--_small);
      color: var(--_muted);
    }
    footer p {
      display: flex;
      flex-wrap: wrap;
      column-gap: 1.5rem;
      margin: 0;
      padding-block: 0.25rem;
      font-size: var(--_small);
    }
    footer nm-source-link {
      font-size: inherit;
      --nm-link-color: var(--_muted);
    }
    footer a {
      color: var(--_muted);
    }
    dialog {
      max-inline-size: min(28rem, calc(100vw - 2rem));
    }
    .drop {
      position: fixed;
      inset: 0.5rem;
      z-index: 10;
      margin: 0;
      display: grid;
      place-content: center;
      border: 2px dashed var(--_accent);
      border-radius: 0.5rem;
      background: color-mix(in srgb, Canvas 90%, transparent);
      font-size: var(--_title);
      font-weight: bold;
      text-align: center;
      /* What is under it still tells what the drag is over. */
      pointer-events: none;
    }
  `];

  declare state: ShellState;
  declare session: Session | undefined;
  /** The outcome of "forget data on this browser", once asked. */
  declare forgetting: 'running' | 'done' | DavError | undefined;
  /** The user closed the re-authentication dialog; a button opens it again. */
  declare dismissed: boolean;
  /** The part of the workspace shown; undefined until signed in. */
  declare section: Section | undefined;
  /** The words of the interface, in the language chosen (R-UX-23). */
  declare messages: Messages;
  /** Why what a menu opens could not be fetched. */
  declare unfetched: DavError | undefined;
  /** Why a part of the workspace could not. */
  declare absent: { readonly section: Section; readonly error: DavError } | undefined;
  /** What nothing else has told the user, until they have read it. */
  declare unexpected: DavError | undefined;
  /** The language that the interface has, or is about to have. */
  #language: Language = 'en';
  readonly #session = new SessionController(this);
  readonly #files = new FileDropController(this, () => this.#importable(), (file) => {
    this.#import(file);
  });
  /** The triggers that run, and the minutes between their refreshes. */
  #triggers: { readonly minutes: number; readonly stop: () => void } | undefined;
  /** Where the user was in the calendar, to find it again after the contacts. */
  #day: Temporal.PlainDate | undefined;
  /** The contact shown last, which is there again when the user comes back to the contacts. */
  #contact: string | undefined;
  /** The part whose code was last asked for. */
  #fetched: Section | undefined;
  /** The elements that come later have been asked for. */
  #complete = false;
  #maps: { readonly config: AppConfig; readonly links: MapLinks } | undefined;

  constructor() {
    super();
    new ShortcutsController(this, () => this.#hasShortcuts(), (command, over) => this.#command(command, over));
    this.state = { kind: 'starting' };
    this.forgetting = undefined;
    this.dismissed = false;
    this.unfetched = undefined;
    this.absent = undefined;
    this.unexpected = undefined;
    this.section = undefined;
    this.messages = new Messages();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('hashchange', this.#addressChanged);
    window.addEventListener('unhandledrejection', this.#unhandled);
    window.addEventListener('error', this.#unhandled);
    if (this.state.kind === 'starting') {
      void this.#start();
    } else {
      this.#followTriggers();
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('hashchange', this.#addressChanged);
    window.removeEventListener('unhandledrejection', this.#unhandled);
    window.removeEventListener('error', this.#unhandled);
    this.#triggers?.stop();
    this.#triggers = undefined;
  }

  /** The last resort (7.4): what no part of the application handled. The browser writes it to its console as well. */
  readonly #unhandled = (event: PromiseRejectionEvent | ErrorEvent): void => {
    const thrown: unknown = 'reason' in event ? event.reason : event.error;
    // A message without an error is no failure of a script: a size observed too late, for one.
    if (thrown == null) return;
    // The first one, mostly the cause of the others; and one that comes back at each rendering must not ask for another.
    this.unexpected ??= asDavError(thrown);
  };

  /** What is shown follows the session; what follows from that, outside the element, is for `updated`. */
  protected override willUpdate(): void {
    if (!this.#reauthenticating()) {
      this.dismissed = false;
    }
    const state = this.#session.state;
    if (state?.status === 'signed-in') {
      this.forgetting = undefined;
      // Settled once: a calendar that appears later must not take the place of the contacts. An account without anything begins with its first calendar (7.3).
      this.section ??= sectionOf(location.hash) ?? (state.collections.length === 0 || state.collections.some(({ eventCalendar }) => eventCalendar) ? 'calendar' : 'contacts');
    } else {
      this.section = undefined;
      this.#day = undefined;
      this.#contact = undefined;
    }
  }

  protected override updated(): void {
    const title = configOf(this.state)?.branding.title ?? DEFAULT_TITLE;
    document.title = this.section === undefined ? title : `${this.messages.format(`shell.section.${this.section}`)} - ${title}`;
    if (this.section !== undefined) {
      // The address says it from the beginning: the back button returns to the first part too.
      if (sectionOf(location.hash) === undefined) history.replaceState(history.state, '', `#${this.section}`);
      this.#fetch(this.section);
    }
    this.#fetchRest();
    this.#followTriggers();
    if (this.state.kind === 'ready') void this.#speak(this.#wantedLanguage(this.state.config));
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

  /** Has a part of the workspace come, once: each is fetched when it is shown, and the other after the first refresh (9.4). */
  #fetch(section: Section): void {
    if (this.#fetched === section) return;
    this.#fetched = section;
    const name = `nm-${section}` as const;
    defineLater(name).catch((error: unknown) => {
      const absent = { section, error: asDavError(error) };
      this.absent = absent;
      // It is asked for again with the rest, and when the user comes back to it. (Firefox ESR 153 does so after a reload alone.)
      void customElements.whenDefined(name).then(() => {
        if (this.absent === absent) this.absent = undefined;
      });
    });
  }

  /** The first screen is there: what it did not need is fetched now, to be at hand even without the network (9.4). */
  #fetchRest(): void {
    const state = this.#session.state;
    if (this.#complete || state?.status !== 'signed-in' || state.sync.lastSuccess === undefined) return;
    this.#complete = true;
    // What cannot be fetched is asked for again when it is needed.
    defineRest().catch(() => undefined);
  }

  /** Starts the application, or says why it cannot be (7.6): whatever fails here would otherwise leave a blank page. */
  async #start(): Promise<void> {
    let config: AppConfig | undefined;
    try {
      const missing = missingFunctions();
      if (missing.length > 0) {
        await this.#refuse(missing);
        return;
      }
      // The part that the address names, or else the calendar, comes along with the configuration and not after the sign-in.
      this.#fetch(sectionOf(location.hash) ?? 'calendar');
      // The words come before the first screen, which is thus not rewritten in another language.
      const browserLanguage = this.#speak(this.#defaultLanguage());
      const load = await this.#loadConfig();
      const words = Promise.all([browserLanguage, ...(load.kind === 'loaded' ? [this.#speak(this.#defaultLanguage(load.config))] : [])]);
      // They are not worth waiting for for ever: there are always those in English.
      await Promise.race([words, new Promise((resolve) => setTimeout(resolve, START_TIMEOUT_MS))]);
      if (load.kind !== 'loaded') {
        this.state = load;
        return;
      }
      ({ config } = load);
      this.session = new Session({
        ...(config.dav.mode === 'open' ? { servers: config.dav.servers } : { base: config.dav.base }),
        fetch: (input, init) => fetch(input, init),
        xml: domXmlParser,
        credentialStore: tabCredentialStore(() => sessionStorage),
        cache: indexedDbCacheProvider(indexedDB),
        tabs: otherTabs(),
        importLimits: config.importLimits,
        onDiagnostic: logDiagnostic,
      });
      this.state = { kind: 'ready', config };
    } catch (error) {
      this.state = { kind: 'failed', config, error: asDavError(error) };
      return;
    }
    await this.session.resume();
  }

  #loadConfig(): Promise<ConfigLoad> {
    return loadConfig((input, init) => fetch(input, init), new URL('config.json', document.baseURI));
  }

  /**
   * Says that the browser is too old (R-QA-3). The site's title, language and
   * links are wanted there too, but a browser may be too old even to read
   * them: Firefox 115 has no `URL.parse`.
   */
  async #refuse(missing: readonly string[]): Promise<void> {
    const load = await this.#loadConfig().catch(() => undefined);
    const config = load?.kind === 'loaded' ? load.config : undefined;
    await this.#speak(this.#defaultLanguage(config));
    this.state = { kind: 'outdated', config, missing };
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
      document.documentElement.dir = directionOf(language);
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
    const config = configOf(this.state);
    return html`
      <header>
        <h1>${config?.branding.title ?? DEFAULT_TITLE}</h1>
        ${this.#renderSections()} ${this.#renderStatus(config)} ${this.#renderAccount()}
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
        ${this.#workspace() ? this.#renderAbsent() : this.#renderProblem()} ${this.#renderMain()}
      </main>
      <footer>
        ${config === undefined
          ? nothing
          : html`<p><nm-source-link source-url=${config.sourceUrl.href} version=${NYMPHMIST_VERSION} .messages=${this.messages}></nm-source-link>${config.accessibilityUrl === null
              ? nothing
              : html`<a href=${config.accessibilityUrl.href} rel="noopener noreferrer">${this.messages.format('accessibility-link.label')}</a>`}</p>`}
      </footer>
      ${this.#renderUnexpected()}
      ${this.#files.dragged === undefined ? nothing : html`<p class="drop">${this.messages.format(this.#files.dragged === 'one' ? 'import.drop' : 'import.drop.several')}</p>`}
    `;
  }

  /** Why the part of the workspace to show is not there. */
  #renderAbsent() {
    const t = this.messages;
    const error = this.absent?.section === this.section ? this.absent?.error : undefined;
    return html`<div class="absent">${alerting(error && failureText(t, error))} ${error === undefined ? nothing : failureDetails(t, error)}</div>`;
  }

  #renderUnexpected() {
    const t = this.messages;
    const { unexpected: error } = this;
    return html`<div class="unexpected">
      ${alerting(error && failureText(t, error))}
      ${error === undefined
        ? nothing
        : html`${failureDetails(t, error)}
            <button
              type="button"
              class="quiet"
              @click=${() => {
                this.unexpected = undefined;
              }}
            >
              ${t.format('preferences.close')}
            </button>`}
    </div>`;
  }

  /** Why the application cannot start, in a region that is there before it is known. */
  #renderProblem() {
    const t = this.messages;
    switch (this.state.kind) {
      case 'starting':
      case 'ready':
        return alerting(undefined);
      case 'outdated':
        return alerting(html`<p>${t.format('browser.outdated')}</p>
          <p>${t.format('browser.outdated.advice', FIRST_VERSIONS)}</p>`);
      case 'failed':
        return alerting(html`<p>${t.format('shell.failed')}</p>
          <p>${t.format('shell.failed.advice')}</p>`);
      default:
        return alerting(html`<p>${t.format('config.failed')}</p>
          <p>${t.format('config.failed.advice')}</p>`);
    }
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
              <nm-availability
                .session=${this.session}
                .messages=${t}
                .locale=${this.state.config.defaults.locale ?? undefined}
                .timeZone=${this.state.config.defaults.timeZone ?? undefined}
              ></nm-availability>
              <nm-shortcuts .session=${this.session} .messages=${t}></nm-shortcuts>
              <nm-preferences .session=${this.session} .messages=${t} .defaultLanguage=${this.#defaultLanguage(this.state.config)}></nm-preferences>
            `
          : html`
              <nm-sign-in .session=${this.session} .messages=${t} @nm-signed-in=${this.#signedIn}></nm-sign-in>
              ${this.#renderForget()}
            `;
      case 'failed':
        return failureDetails(t, this.state.error);
      default:
        return html`
          <details>
            <summary>${t.format('common.details')}</summary>
            ${this.state.kind === 'outdated' ? this.#renderMissing(this.state.missing) : this.#renderConfigDetail(this.state)}
          </details>
        `;
    }
  }

  #renderCalendar(config: AppConfig) {
    const t = this.messages;
    const { defaults } = config;
    return html`<nm-calendar
      .session=${this.session}
      .messages=${t}
      .locale=${defaults.locale ?? undefined}
      .timeZone=${defaults.timeZone ?? undefined}
      .day=${this.#day}
      .mapLinks=${this.#mapLinks(config)}
      .withContacts=${true}
      .shortcuts=${this.#hasShortcuts()}
      @nm-day-change=${(event: CustomEvent<DayChangeDetail>) => {
        this.#day = event.detail.day;
      }}
      @nm-contact-request=${this.#contactRequested}
    >
      <nm-collection-list
        slot="side"
        first="calendar"
        .session=${this.session}
        .messages=${t}
        .locale=${defaults.locale ?? undefined}
        .timeZone=${defaults.timeZone ?? undefined}
        @nm-import-request=${() => { this.#import(); }}
        @nm-availability-request=${this.#showAvailability}
      ></nm-collection-list>
      ${this.#firstCollection('calendar')}
    </nm-calendar>`;
  }

  #renderContacts(config: AppConfig) {
    const t = this.messages;
    return html`
      <nm-collection-list
        .session=${this.session}
        .messages=${t}
        .locale=${config.defaults.locale ?? undefined}
        .timeZone=${config.defaults.timeZone ?? undefined}
        @nm-import-request=${() => { this.#import(); }}
        @nm-availability-request=${this.#showAvailability}
      ></nm-collection-list>
      <nm-contacts
        .session=${this.session}
        .messages=${t}
        .mapLinks=${this.#mapLinks(config)}
        .locale=${config.defaults.locale ?? undefined}
        .timeZone=${config.defaults.timeZone ?? undefined}
        .withCalendar=${true}
        .shortcuts=${this.#hasShortcuts()}
        .contact=${this.#contact}
        @nm-contact-change=${(event: CustomEvent<ContactChangeDetail>) => {
          this.#contact = event.detail.contact;
          const shown = this.#contact !== undefined;
          if (this.section === 'contacts' && shown !== contactShown()) history.replaceState({ contact: shown }, '');
        }}
        @nm-event-request=${this.#eventRequested}
        >${this.#firstCollection('addressbook')}</nm-contacts
      >
    `;
  }

  /** In the place of what the account has no collection for yet: the button that makes the first one, if the server allows it (7.3). */
  #firstCollection(kind: CollectionKind) {
    const state = this.#session.state;
    if (state?.status !== 'signed-in' || state.collections.some((collection) => (kind === 'calendar' ? collection.eventCalendar : collection.kind === kind))) return nothing;
    if (this.session?.canCreateCollection(kind) !== true) return nothing;
    return html`<button type="button" class="primary first" slot="first" @click=${() => { this.renderRoot.querySelector<NmCollectionList>('nm-collection-list:defined')?.create(kind); }}>
      ${icon('plus')}${this.messages.format(`collections.new.${kind}`)}
    </button>`;
  }

  /** From a reminder to its event, in the calendar, unless unsaved changes keep the user where they are (5.4). */
  async #showReminded({ detail: { occurrence } }: CustomEvent<ReminderOpenDetail>): Promise<void> {
    await (await this.#goTo('calendar'))?.showEvent(occurrence);
  }

  /** From a contact to the calendar (4.12); the back button returns to the contact. */
  async #eventRequested({ detail }: CustomEvent<EventRequestDetail>): Promise<void> {
    const calendar = await this.#goTo('calendar');
    if ('occurrence' in detail) await calendar?.showEvent(detail.occurrence);
    else if ('search' in detail) await calendar?.searchFor(detail.search);
    else await calendar?.newEvent(detail.people);
  }

  /** From an event to the contacts (4.12); the back button returns to the calendar. */
  async #contactRequested({ detail }: CustomEvent<ContactRequestDetail>): Promise<void> {
    const contacts = await this.#goTo('contacts');
    if ('contact' in detail) await contacts?.showContact(detail.contact);
    else await contacts?.newContact(detail.person);
  }

  /** Goes to a part, unless unsaved changes keep the user where they are (5.4); `undefined` then, and where it cannot be fetched, which the page says. */
  async #goTo<S extends Section>(section: S): Promise<Parts[S] | undefined> {
    if (!(await this.#leaveSection())) return undefined;
    this.section = section;
    location.hash = `#${section}`;
    await this.updateComplete;
    await defineLater(`nm-${section}`).catch(() => undefined);
    return this.renderRoot.querySelector<Parts[S]>(`nm-${section}:defined`) ?? undefined;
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

  /** A dialog gives the focus back to what had it, which must still be there: the button, and not what was in its menu. */
  #closeAccount(): void {
    this.renderRoot.querySelector<HTMLElement>('.open-account')?.focus();
    this.renderRoot.querySelector<HTMLElement>('#account')?.hidePopover();
  }

  async #showPreferences(): Promise<void> {
    if (!(await this.#defined('nm-preferences'))) return;
    this.#closeAccount();
    await this.renderRoot.querySelector<NmPreferences>('nm-preferences')?.show();
  }

  /** The user has the shortcuts, unless a preference says otherwise (R-UX-16). */
  #hasShortcuts(): boolean {
    const state = this.#session.state;
    return state?.status === 'signed-in' && state.applicationPreferences.shortcuts;
  }

  /** Does what a shortcut says, which is what its button does. In the dialog of an event there are those of its own buttons only, and none in any other, nor in a menu. */
  #command(command: Command, over: HTMLElement | undefined): boolean {
    const part = this.renderRoot.querySelector<NmCalendar | NmContacts>('nm-calendar:defined, nm-contacts:defined');
    if (over !== undefined) return over instanceof HTMLDialogElement && over.getRootNode() === part?.shadowRoot && part.command(command);
    switch (command) {
      case 'switch':
        void this.#goTo(this.section === 'calendar' ? 'contacts' : 'calendar').then(this.#keepFocus);
        return true;
      case 'help':
        void this.#showShortcuts();
        return true;
      case 'refresh':
        return this.renderRoot.querySelector<NmSyncStatus>('nm-sync-status')?.command(command) === true;
      default:
        return part?.command(command) === true;
    }
  }

  async #showShortcuts(fromMenu = false): Promise<void> {
    if (!(await this.#defined('nm-shortcuts'))) return;
    if (fromMenu) this.#closeAccount();
    await this.renderRoot.querySelector<NmShortcuts>('nm-shortcuts')?.show();
  }

  /** Fetches what a menu opens; false when it cannot be, which the menu says. */
  async #defined(name: 'nm-preferences' | 'nm-shortcuts'): Promise<boolean> {
    this.unfetched = undefined;
    try {
      await defineLater(name);
      return true;
    } catch (error) {
      this.unfetched = asDavError(error);
      return false;
    }
  }

  #showAvailability(): void {
    this.renderRoot.querySelector<NmAvailability>('nm-availability')?.show();
  }

  #import(file?: File): void {
    this.renderRoot.querySelector<NmImportDialog>('nm-import-dialog')?.show(file);
  }

  /** Whether a file dropped on the page can be imported (5.3): the user may write somewhere, the dialog has come, and no other is open. */
  #importable(): boolean {
    const state = this.#session.state;
    return (
      state?.status === 'signed-in' &&
      state.collections.some((collection) => isSelectable(collection) && this.session?.canWrite(hrefKey(collection.url)) === true) &&
      customElements.get('nm-import-dialog') !== undefined &&
      focusedElement()?.closest('dialog') == null
    );
  }

  #renderSections() {
    if (!this.#workspace()) return nothing;
    const t = this.messages;
    return html`<nav aria-label=${t.format('shell.sections')}>
      ${SECTIONS.map(
        (section) =>
          html`<a
            href=${`#${section}`}
            aria-current=${section === this.section ? 'page' : nothing}
            title=${section === this.section ? nothing : tipOf(t, this.#hasShortcuts(), 'switch')}
            aria-keyshortcuts=${section === this.section ? nothing : keyOf(this.#hasShortcuts(), 'switch')}
            >${t.format(`shell.section.${section}`)}</a>`,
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
      // Back to where a contact was shown: it is there again. By the link, the list is.
      if (!contactShown()) this.#contact = undefined;
      this.section = wanted;
      await this.#keepFocus();
    } else {
      history.replaceState(history.state, '', `#${current}`);
    }
  }

  /** The part that is left takes the focus with it, unless a click put it on the link of the other: it goes there (R-UX-15). */
  readonly #keepFocus = async (): Promise<void> => {
    await this.updateComplete;
    if (focusedElement() === null) this.renderRoot.querySelector<HTMLElement>('nav [aria-current]')?.focus();
  };

  /** Whether the calendar or the contacts may be left: at once, unless there are unsaved changes and the user keeps them. */
  async #leaveSection(): Promise<boolean> {
    // A part that has not come yet holds nothing to lose.
    const section = this.renderRoot.querySelector<NmCalendar | NmContacts>('nm-calendar:defined, nm-contacts:defined');
    return section === null || (await section.requestLeave());
  }

  /** The refresh, at the same place in both parts. */
  #renderStatus(config: AppConfig | undefined) {
    if (config === undefined || !this.#workspace()) return nothing;
    const { locale, timeZone } = config.defaults;
    return html`<nm-sync-status .shortcuts=${this.#hasShortcuts()} .session=${this.session} .messages=${this.messages} .locale=${locale ?? undefined} .timeZone=${timeZone ?? undefined}></nm-sync-status>`;
  }

  #renderAccount() {
    const state = this.#session.state;
    if (state?.status !== 'signed-in') {
      return nothing;
    }
    const t = this.messages;
    const { unfetched } = this;
    const who =
      this.session?.servers === undefined
        ? t.format('shell.signed-in-as', { user: state.username })
        : t.format('shell.signed-in-as-on', { user: state.username, server: state.principal.url.host });
    return html`
      <div class="account">
        ${state.reauthentication !== undefined && this.dismissed
          ? html`<button type="button" @click=${this.#reopen}>${t.format('reauth.heading')}</button>`
          : nothing}
        <button type="button" class="quiet open-account" popovertarget="account" @focusout=${closeBehindFocus} aria-label=${who} title=${who}>
          <span class="initial" aria-hidden="true" data-initial=${initialOf(state.username)}></span><span class="user" dir="auto">${state.username}</span>${icon('down')}
        </button>
        <div id="account" class="dropdown" popover role="group" aria-label=${who} @focusout=${closeBehindFocus}>
          <p>${who}</p>
          <button type="button" class="quiet preferences" @click=${this.#showPreferences}>${t.format('shell.preferences')}</button>
          <button
            type="button"
            class="quiet shortcuts"
            title=${tipOf(t, this.#hasShortcuts(), 'help')}
            aria-keyshortcuts=${keyOf(this.#hasShortcuts(), 'help')}
            @click=${() => this.#showShortcuts(true)}
          >
            ${t.format('shell.shortcuts')}
          </button>
          <button type="button" class="quiet sign-out" @click=${this.#signOut}>${t.format('shell.sign-out')}</button>
          ${alerting(unfetched && failureText(t, unfetched))} ${unfetched === undefined ? nothing : failureDetails(t, unfetched)}
        </div>
      </div>
    `;
  }

  #renderForget() {
    const t = this.messages;
    const failure = this.forgetting instanceof DavError ? this.forgetting : undefined;
    return html`
      <section class="forget">
        <button type="button" aria-disabled=${this.forgetting === 'running' ? 'true' : 'false'} @click=${this.#forget} aria-describedby="forget-hint">
          ${t.format('shell.forget')}
        </button>
        <p id="forget-hint">${t.format('shell.forget.hint')}</p>
        ${telling(this.forgetting === 'done' ? html`<p>${t.format('shell.forget.done')}</p>` : nothing)} ${alerting(failure && t.format('shell.forget.failed'))}
        ${failure === undefined ? nothing : failureDetails(t, failure)}
      </section>
    `;
  }

  /** Signs out, once the user has confirmed that unsaved changes are discarded (5.4). */
  async #signOut(): Promise<void> {
    this.#closeAccount();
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
    } catch (error) {
      this.forgetting = asDavError(error);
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

  #renderMissing(missing: readonly string[]) {
    return html`
      <p>${this.messages.format('browser.missing')}</p>
      <ul>
        ${missing.map((name) => html`<li><code>${name}</code></li>`)}
      </ul>
    `;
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
