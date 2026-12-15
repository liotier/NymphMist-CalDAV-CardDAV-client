// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { Messages } from '@nymphmist/elements';
import { css, html, LitElement, nothing } from 'lit';
import { type AppConfig, type ConfigLoad, DEFAULT_TITLE, loadConfig } from './config.js';

type ShellState = { readonly kind: 'starting' } | { readonly kind: 'ready'; readonly config: AppConfig } | Exclude<ConfigLoad, { kind: 'loaded' }>;

/**
 * Application shell: loads and validates `config.json` (7.6), then lays out
 * the application. An invalid configuration stops the application with an
 * explicit message, the technical detail behind a disclosure (R-SIGN-1).
 */
export class NmShell extends LitElement {
  static override properties = {
    state: { state: true },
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
    h1 {
      font-size: 1.5rem;
      margin-block: 1rem;
    }
  `;

  declare state: ShellState;
  readonly #messages = new Messages();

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
    this.state = load.kind === 'loaded' ? { kind: 'ready', config: load.config } : load;
  }

  override render() {
    const config = this.state.kind === 'ready' ? this.state.config : undefined;
    return html`
      <header><h1>${config?.branding.title ?? DEFAULT_TITLE}</h1></header>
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
        return html`<p>${t.format('shell.empty')}</p>`;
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
