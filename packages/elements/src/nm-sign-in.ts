// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { DavError, Session, SessionState } from '@nymphmist/core';
import { css, html, LitElement, nothing } from 'lit';
import { diagnose, technicalDetail } from './diagnosis.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { SessionController } from './session-controller.js';

/** Progress is shown only for operations longer than this (5.4). */
export const PROGRESS_DELAY_MS = 300;

/**
 * The sign-in form of pinned mode (7.2): a user name, a password, and an
 * advanced field for the address of the account. It signs in through the
 * session it is given, so that the password never leaves it in an event
 * (R-EMB-7), and shows the diagnosis of a failure (7.4, R-SIGN-1).
 *
 * With `reauthenticate`, it asks a signed-in session for the password
 * again after a 401 (R-SIGN-10): the user name is fixed, and the session
 * stays signed in while the password is checked.
 *
 * The fields carry the autocomplete tokens that password managers read
 * (R-SEC-11); labels and fields share one shadow root (R-EMB-6).
 *
 * @fires nm-signed-in - after a successful sign-in or re-authentication; no detail
 * @csspart form - the form
 * @cssprop --nm-error-color - colour of error messages, `CanvasText` by default
 */
export class NmSignIn extends LitElement {
  static override properties = {
    session: { attribute: false },
    messages: { attribute: false },
    reauthenticate: { type: Boolean },
    problem: { state: true },
    slow: { state: true },
  };

  static override styles = css`
    form {
      display: grid;
      gap: 0.75rem;
      max-inline-size: 24rem;
    }
    label {
      display: grid;
      gap: 0.25rem;
    }
    h2 {
      font-size: 1.25rem;
      margin: 0;
    }
    [role='alert'] p {
      margin: 0;
      color: var(--nm-error-color, CanvasText);
    }
    [role='alert'] p:first-child {
      font-weight: bold;
    }
    .hint {
      font-size: 0.875rem;
      margin: 0;
    }
    button {
      justify-self: start;
    }
  `;

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** Asks for the password of the signed-in user again (R-SIGN-10). */
  declare reauthenticate: boolean;
  /** A problem found before any request: a colon in the user name, a foreign address. */
  declare problem: { readonly key: MessageKey; readonly origin?: string } | undefined;
  declare slow: boolean;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  #slowTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.reauthenticate = false;
    this.slow = false;
  }

  get #t(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.#slowTimer);
  }

  override render() {
    const t = this.#t;
    const state = this.#state.state;
    if (this.reauthenticate) {
      return this.#renderReauthentication(t, state);
    }
    const busy = state?.status === 'signing-in';
    return html`
      <form part="form" @submit=${this.#submit} aria-busy=${busy ? 'true' : 'false'}>
        <h2>${t.format('sign-in.heading')}</h2>
        <label
          >${t.format('sign-in.username')}
          <input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required />
        </label>
        <label
          >${t.format('sign-in.password')}
          <input name="password" type="password" autocomplete="current-password" required />
        </label>
        <details>
          <summary>${t.format('sign-in.advanced')}</summary>
          <label
            >${t.format('sign-in.start-url')}
            <input name="start" autocapitalize="none" spellcheck="false" inputmode="url" aria-describedby="start-hint" />
          </label>
          <p class="hint" id="start-hint">${t.format('sign-in.start-url.hint')}</p>
        </details>
        <button type="submit" ?disabled=${busy}>${t.format('sign-in.submit')}</button>
        ${busy && this.slow ? html`<p role="status">${t.format('sign-in.progress')}</p>` : nothing}
        ${this.#renderFailure(state?.status === 'failed' ? state.error : undefined)}
      </form>
    `;
  }

  #renderReauthentication(t: Messages, state: SessionState | undefined) {
    if (state?.status !== 'signed-in') {
      return nothing;
    }
    const reauthentication = state.reauthentication;
    const busy = reauthentication?.status === 'checking';
    return html`
      <form part="form" @submit=${this.#submit} aria-busy=${busy ? 'true' : 'false'}>
        <h2>${t.format('reauth.heading')}</h2>
        <p>${t.format('reauth.explanation')}</p>
        <label
          >${t.format('sign-in.username')}
          <input name="username" autocomplete="username" readonly .value=${state.username} />
        </label>
        <label
          >${t.format('sign-in.password')}
          <input name="password" type="password" autocomplete="current-password" required />
        </label>
        <button type="submit" ?disabled=${busy}>${t.format('reauth.submit')}</button>
        ${busy && this.slow ? html`<p role="status">${t.format('reauth.progress')}</p>` : nothing}
        ${this.#renderFailure(reauthentication?.status === 'failed' ? reauthentication.error : undefined)}
      </form>
    `;
  }

  #renderFailure(error: DavError | undefined) {
    const t = this.#t;
    if (this.problem !== undefined) {
      return html`<div role="alert"><p>${t.format(this.problem.key, { origin: this.problem.origin ?? '' })}</p></div>`;
    }
    if (error === undefined) {
      return nothing;
    }
    const diagnosis = diagnose(error);
    return html`
      <div role="alert">
        <p>${t.format(diagnosis.message)}</p>
        <p>${t.format(diagnosis.advice)}</p>
      </div>
      <details>
        <summary>${t.format('common.details')}</summary>
        <p>${t.format(diagnosis.explanation)}</p>
        <ul>
          ${technicalDetail(error, t).map((line) => html`<li>${line}</li>`)}
        </ul>
      </details>
    `;
  }

  async #submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const session = this.session;
    const form = event.currentTarget;
    if (session === undefined || !(form instanceof HTMLFormElement)) {
      return;
    }
    const data = new FormData(form);
    const password = field(data, 'password');
    this.problem = undefined;
    if (this.reauthenticate) {
      const state = await this.#whileSlow(() => session.reauthenticate(password));
      if (state.status === 'signed-in' && state.reauthentication === undefined) {
        form.reset();
        this.#signedIn();
      } else if (state.status === 'signed-in' && state.reauthentication?.status === 'failed' && state.reauthentication.error.kind === 'unauthorized') {
        await this.#selectPassword();
      }
      return;
    }

    const username = field(data, 'username');
    const startText = field(data, 'start').trim();
    // RFC 7617 section 2: Basic credentials cannot carry a colon in the user name.
    if (username.includes(':')) {
      this.problem = { key: 'sign-in.colon' };
      return;
    }
    let start: URL | undefined;
    if (startText !== '') {
      start = URL.parse(startText, session.base) ?? undefined;
      if (start?.origin !== session.base.origin) {
        this.problem = { key: 'sign-in.start-url.invalid', origin: session.base.origin };
        return;
      }
    }

    const state = await this.#whileSlow(() => session.signIn({ username, password }, start === undefined ? {} : { start }));
    if (state.status === 'signed-in') {
      this.#signedIn();
    } else if (state.status === 'failed' && state.error.kind === 'unauthorized') {
      await this.#selectPassword();
    }
  }

  /** Runs `operation`, and shows progress if it lasts more than PROGRESS_DELAY_MS (5.4). */
  async #whileSlow<T>(operation: () => Promise<T>): Promise<T> {
    this.slow = false;
    clearTimeout(this.#slowTimer);
    this.#slowTimer = setTimeout(() => {
      this.slow = true;
    }, PROGRESS_DELAY_MS);
    try {
      return await operation();
    } finally {
      clearTimeout(this.#slowTimer);
      this.slow = false;
    }
  }

  #signedIn(): void {
    this.dispatchEvent(new Event('nm-signed-in', { bubbles: true, composed: true }));
  }

  /** After a refused password, the password field is ready for typing again. */
  async #selectPassword(): Promise<void> {
    await this.updateComplete;
    const input = this.renderRoot.querySelector<HTMLInputElement>('input[name="password"]');
    input?.focus();
    input?.select();
  }
}

function field(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === 'string' ? value : '';
}
