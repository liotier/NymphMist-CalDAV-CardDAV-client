// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { Session } from '@nymphmist/core';
import { domXmlParser, Messages, SessionController } from '@nymphmist/elements';
import { css, html, LitElement, nothing } from 'lit';
import { type AppConfig, type ConfigLoad, DEFAULT_TITLE, loadConfig } from './config.js';
import { tabCredentialStore } from './credential-store.js';

type ShellState = { readonly kind: 'starting' } | { readonly kind: 'ready'; readonly config: AppConfig } | Exclude<ConfigLoad, { kind: 'loaded' }>;

/**
 * Application shell: loads and validates `config.json` (7.6), creates the
 * session on the configured DAV base, and lays out the application: the
 * sign-in form until the session is signed in (7.2), then the collections
 * found (7.3). An invalid configuration stops the application with an
 * explicit message, the technical detail behind a disclosure (R-SIGN-1).
 */
export class NmShell extends LitElement {
  static override properties = {
    state: { state: true },
    session: { state: true },
  };

  static override styles = css`
    :host {
      display: grid;
      grid-template-rows: auto 1fr auto;
      min-block-size: 100dvh;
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
  `;

  declare state: ShellState;
  declare session: Session | undefined;
  readonly #messages = new Messages();
  readonly #session = new SessionController(this);

  constructor() {
    super();
    this.state = { kind: 'starting' };
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.state.kind === 'starting') {
      void this.#start();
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
    });
    this.state = { kind: 'ready', config: load.config };
    await this.session.resume();
  }

  override render() {
    const config = this.state.kind === 'ready' ? this.state.config : undefined;
    return html`
      <header>
        <h1>${config?.branding.title ?? DEFAULT_TITLE}</h1>
        ${this.#renderAccount()}
      </header>
      <main>${this.#renderMain()}</main>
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
          ? html`<nm-collection-list .session=${this.session} .messages=${t}></nm-collection-list>`
          : html`<nm-sign-in .session=${this.session} .messages=${t}></nm-sign-in>`;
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
        <button type="button" @click=${this.#signOut}>${t.format('shell.sign-out')}</button>
      </div>
    `;
  }

  #signOut(): void {
    this.session?.signOut();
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
