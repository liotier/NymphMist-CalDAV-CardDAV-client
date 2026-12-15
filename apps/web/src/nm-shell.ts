// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { indexedDbCacheProvider, Session, webTabs } from '@nymphmist/core';
import { domXmlParser, type MapLinks, Messages, type NmContacts, SessionController } from '@nymphmist/elements';
import { css, html, LitElement, nothing } from 'lit';
import { type AppConfig, type ConfigLoad, DEFAULT_TITLE, loadConfig } from './config.js';
import { tabCredentialStore } from './credential-store.js';
import { startRefreshTriggers } from './refresh-triggers.js';

/** The channel on which the tabs of this origin speak (R-ARCH-8). */
const TABS_CHANNEL = 'nymphmist';

type ShellState = { readonly kind: 'starting' } | { readonly kind: 'ready'; readonly config: AppConfig } | Exclude<ConfigLoad, { kind: 'loaded' }>;

/**
 * Application shell: loads and validates `config.json` (7.6), creates the
 * session on the configured DAV base, and lays out the application: the
 * sign-in form until the session is signed in (7.2), then the workspace:
 * the synchronisation status and the collections found (7.3) beside the
 * contacts (5.2). An invalid configuration stops the application with an
 * explicit message, the technical detail behind a disclosure (R-SIGN-1).
 *
 * The session keeps its data in IndexedDB and coordinates with the other
 * tabs (2.5, R-ARCH-8); the shell refreshes it on the triggers of
 * R-PROTO-20, asks for the password again over the current screen after a
 * 401 (R-SIGN-10), and offers to forget the data kept on this browser
 * (R-SIGN-11).
 */
export class NmShell extends LitElement {
  static override properties = {
    state: { state: true },
    session: { state: true },
    forgetting: { state: true },
    dismissed: { state: true },
  };

  static override styles = css`
    :host {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr) auto;
      block-size: 100dvh;
    }
    header,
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
    .account {
      display: flex;
      align-items: center;
      gap: 0.75rem;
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
    nm-sync-status {
      grid-area: status;
    }
    nm-collection-list {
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
      nm-contacts {
        block-size: 85dvh;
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
  `;

  declare state: ShellState;
  declare session: Session | undefined;
  /** The outcome of "forget data on this browser", once asked. */
  declare forgetting: 'running' | 'done' | 'failed' | undefined;
  /** The user closed the re-authentication dialog; a button opens it again. */
  declare dismissed: boolean;
  readonly #messages = new Messages();
  readonly #session = new SessionController(this);
  #stopTriggers: (() => void) | undefined;
  #maps: { readonly config: AppConfig; readonly links: MapLinks } | undefined;

  constructor() {
    super();
    this.state = { kind: 'starting' };
    this.forgetting = undefined;
    this.dismissed = false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.state.kind === 'starting') {
      void this.#start();
    } else {
      this.#startTriggers();
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#stopTriggers?.();
    this.#stopTriggers = undefined;
  }

  protected override willUpdate(): void {
    if (!this.#reauthenticating()) {
      this.dismissed = false;
    }
    if (this.#session.state?.status === 'signed-in') {
      this.forgetting = undefined;
    }
  }

  protected override updated(): void {
    // The dialog follows the session: open while the password is asked for
    // again, unless the user closed it; closed otherwise.
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog === null) {
      return;
    }
    const asked = this.#reauthenticating();
    if (asked && !this.dismissed && !dialog.open) {
      dialog.showModal();
    } else if (!asked && dialog.open) {
      dialog.close();
    }
  }

  async #start(): Promise<void> {
    const load = await loadConfig((input, init) => fetch(input, init), new URL('config.json', document.baseURI));
    if (load.kind !== 'loaded') {
      this.state = load;
      return;
    }
    this.session = new Session({
      base: load.config.dav.base,
      fetch: (input, init) => fetch(input, init),
      xml: domXmlParser,
      credentialStore: tabCredentialStore(sessionStorage),
      cache: indexedDbCacheProvider(indexedDB),
      tabs: webTabs(navigator.locks, new BroadcastChannel(TABS_CHANNEL)),
    });
    this.state = { kind: 'ready', config: load.config };
    this.#startTriggers();
    await this.session.resume();
  }

  #startTriggers(): void {
    const session = this.session;
    if (session === undefined || this.#stopTriggers !== undefined) {
      return;
    }
    this.#stopTriggers = startRefreshTriggers(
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
    );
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
        ${this.#renderAccount()}
      </header>
      <main class=${this.#workspace() ? 'workspace' : ''}>${this.#renderMain()}</main>
      <footer>
        ${config === undefined
          ? nothing
          : html`<p><nm-source-link source-url=${config.sourceUrl.href} .messages=${this.#messages}></nm-source-link></p>`}
      </footer>
    `;
  }

  #renderMain() {
    const t = this.#messages;
    switch (this.state.kind) {
      case 'starting':
        return nothing;
      case 'ready':
        return this.#session.state?.status === 'signed-in'
          ? html`
              <nm-sync-status .session=${this.session} .messages=${t}></nm-sync-status>
              <nm-collection-list .session=${this.session} .messages=${t}></nm-collection-list>
              <nm-contacts .session=${this.session} .messages=${t} .mapLinks=${this.#mapLinks(this.state.config)}></nm-contacts>
              <dialog aria-label=${t.format('reauth.heading')} @close=${this.#dialogClosed}>
                <nm-sign-in reauthenticate .session=${this.session} .messages=${t}></nm-sign-in>
                <p><button type="button" @click=${this.#signOut}>${t.format('shell.sign-out')}</button></p>
              </dialog>
            `
          : html`
              <nm-sign-in .session=${this.session} .messages=${t}></nm-sign-in>
              ${this.#renderForget()}
            `;
      default:
        return html`
          <div role="alert">
            <p>${t.format('config.failed')}</p>
            <p>${t.format('config.failed.advice')}</p>
          </div>
          <details>
            <summary>${t.format('common.details')}</summary>
            ${this.#renderConfigDetail(this.state)}
          </details>
        `;
    }
  }

  #renderAccount() {
    const state = this.#session.state;
    if (state?.status !== 'signed-in') {
      return nothing;
    }
    const t = this.#messages;
    return html`
      <div class="account">
        <span>${t.format('shell.signed-in-as', { user: state.username })}</span>
        ${state.reauthentication !== undefined && this.dismissed
          ? html`<button type="button" @click=${this.#reopen}>${t.format('reauth.heading')}</button>`
          : nothing}
        <button type="button" @click=${this.#signOut}>${t.format('shell.sign-out')}</button>
      </div>
    `;
  }

  #renderForget() {
    const t = this.#messages;
    return html`
      <section class="forget">
        <button type="button" ?disabled=${this.forgetting === 'running'} @click=${this.#forget} aria-describedby="forget-hint">
          ${t.format('shell.forget')}
        </button>
        <p id="forget-hint">${t.format('shell.forget.hint')}</p>
        <p role="status">${this.forgetting === 'done' ? t.format('shell.forget.done') : nothing}</p>
        ${this.forgetting === 'failed' ? html`<p role="alert">${t.format('shell.forget.failed')}</p>` : nothing}
      </section>
    `;
  }

  /** Signs out, once the user has confirmed that unsaved changes of a contact are discarded (5.4). */
  async #signOut(): Promise<void> {
    const contacts = this.renderRoot.querySelector<NmContacts>('nm-contacts');
    if (contacts !== null && !(await contacts.requestLeave())) return;
    this.forgetting = undefined;
    this.session?.signOut();
  }

  async #forget(): Promise<void> {
    const session = this.session;
    if (session === undefined) {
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
    const t = this.#messages;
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
