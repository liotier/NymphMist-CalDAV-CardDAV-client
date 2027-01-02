// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { type DavError, isAllowed, readServer, type Session, type SessionState } from '@nymphmist/core';
import { css, html, LitElement, nothing } from 'lit';
import { controlStyles } from './control-styles.js';
import { diagnose, technicalDetail } from './diagnosis.js';
import type { MessageKey } from './i18n/en.js';
import { Messages } from './i18n/messages.js';
import { alerting, alertStyles, telling } from './live-region.js';
import { SessionController } from './session-controller.js';

/** Progress is shown only for operations longer than this (5.4). */
export const PROGRESS_DELAY_MS = 300;

/** A failure: what is said of it, and what is shown beside that. */
interface Failure {
  /** `undefined` when nothing failed. */
  readonly said: unknown;
  readonly more: unknown;
}

/**
 * The sign-in form (7.2): a user name, a password, and, in pinned mode, an
 * advanced field for the address of the account; in open mode, a field for
 * the server. It signs in through the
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
    blocked: { state: true },
    slow: { state: true },
  };

  static override styles = [alertStyles, controlStyles, css`
    form {
      display: grid;
      gap: 1rem;
      max-inline-size: 24rem;
    }
    label {
      display: grid;
      gap: 0.25rem;
    }
    /* What has nothing to say takes no room, and is there all the same (R-UX-14). */
    form > [aria-live]:empty {
      position: absolute;
    }
    .alert p {
      margin: 0;
      color: var(--nm-error-color, CanvasText);
    }
    .alert p:first-child {
      font-weight: 600;
    }
    .hint {
      margin: 0;
    }
    button {
      justify-self: start;
    }
  `];

  declare session: Session | undefined;
  declare messages: Messages | undefined;
  /** Asks for the password of the signed-in user again (R-SIGN-10). */
  declare reauthenticate: boolean;
  /** A problem found before any request: a colon in the user name, a foreign address. */
  declare problem: { readonly key: MessageKey; readonly origin?: string } | undefined;
  /** The page's policy blocked a request of the last attempt (8.3). */
  declare blocked: boolean;
  declare slow: boolean;

  readonly #state = new SessionController(this);
  #english: Messages | undefined;
  #slowTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.reauthenticate = false;
    this.slow = false;
    this.blocked = false;
  }

  get #t(): Messages {
    return this.messages ?? (this.#english ??= new Messages());
  }

  /** Gives the focus to the first field to fill in. */
  override focus(options?: FocusOptions): void {
    this.renderRoot.querySelector<HTMLInputElement>('input:not([readonly])')?.focus(options);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener('securitypolicyviolation', this.#violation);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener('securitypolicyviolation', this.#violation);
    clearTimeout(this.#slowTimer);
  }

  /** Browsers report a request blocked by the page's policy as any failure, and here as what it is. */
  readonly #violation = (event: SecurityPolicyViolationEvent): void => {
    if (event.effectiveDirective === 'connect-src') this.blocked = true;
  };

  override render() {
    const t = this.#t;
    const state = this.#state.state;
    if (this.reauthenticate) {
      return this.#renderReauthentication(t, state);
    }
    const busy = state?.status === 'signing-in';
    const refused = state?.status === 'failed' && state.error.kind === 'unauthorized';
    return html`
      <form role="none" part="form" @submit=${this.#submit}>
        <h2>${t.format('sign-in.heading')}</h2>
        ${this.#renderServer(t)}
        <label
          >${t.format('sign-in.username')}
          <input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required aria-invalid="false" />
        </label>
        <label
          >${t.format('sign-in.password')}
          <input name="password" type="password" autocomplete="current-password" required aria-invalid=${refused ? 'true' : 'false'} />
        </label>
        ${
          this.session?.servers === undefined
            ? html`<details>
                <summary>${t.format('sign-in.advanced')}</summary>
                <label
                  >${t.format('sign-in.start-url')}
                  <input name="start" autocapitalize="none" spellcheck="false" inputmode="url" aria-describedby="start-hint" />
                </label>
                <p class="hint" id="start-hint">${t.format('sign-in.start-url.hint')}</p>
              </details>`
            : nothing
        }
        <button type="submit" aria-disabled=${busy ? 'true' : 'false'}>${t.format('sign-in.submit')}</button>
        ${telling(busy && this.slow ? t.format('sign-in.progress') : nothing)} ${this.#renderFailure(state?.status === 'failed' ? state.error : undefined)}
      </form>
    `;
  }

  /** Open mode (7.2): the server, or an e-mail address whose domain is the server. */
  #renderServer(t: Messages) {
    const servers = this.session?.servers;
    if (servers === undefined) return nothing;
    const listed = servers === 'any' ? [] : servers;
    return html`
      <label
        >${t.format('sign-in.server')}
        <input
          name="server"
          autocapitalize="none"
          spellcheck="false"
          required
          aria-invalid=${this.problem?.key.startsWith('sign-in.server.') === true ? 'true' : 'false'}
          value=${listed.length === 1 ? listed.join('') : ''}
          aria-describedby="server-hint"
          @change=${this.#serverTyped}
        />
      </label>
      <p class="hint" id="server-hint">
        ${listed.length === 0 ? t.format('sign-in.server.hint') : t.format('sign-in.server.hint.listed', { servers: new Intl.ListFormat(t.locale, { type: 'unit' }).format(listed) })}
      </p>
    `;
  }

  /** An e-mail address is often the user name too. */
  #serverTyped(event: Event): void {
    const field = event.currentTarget;
    const username = this.renderRoot.querySelector<HTMLInputElement>('input[name="username"]');
    if (field instanceof HTMLInputElement && username?.value === '' && field.value.includes('@') && !field.value.includes('/')) {
      username.value = field.value.trim();
    }
  }

  /**
   * The server redirected discovery to another origin: the user, who alone
   * may know it, says whether the password goes there (R-SEC-12).
   */
  #moved(t: Messages, to: URL): Failure {
    const servers = this.session?.servers;
    const allowed = servers !== undefined && isAllowed(to, servers);
    return {
      said: html`<p>${t.format('sign-in.server.moved', { server: to.origin })}</p>
        <p>${t.format(allowed ? 'sign-in.server.moved.advice' : 'sign-in.server.not-allowed')}</p>`,
      more: allowed
        ? html`<button type="button" class="continue" @click=${() => {
            this.#continueWith(to);
          }}>${t.format('sign-in.server.moved.continue', { server: to.origin })}</button>`
        : nothing,
    };
  }

  #continueWith(server: URL): void {
    const field = this.renderRoot.querySelector<HTMLInputElement>('input[name="server"]');
    if (field === null) return;
    field.value = server.href;
    field.form?.requestSubmit();
  }

  #renderReauthentication(t: Messages, state: SessionState | undefined) {
    if (state?.status !== 'signed-in') {
      return nothing;
    }
    const reauthentication = state.reauthentication;
    const busy = reauthentication?.status === 'checking';
    const refused = reauthentication?.status === 'failed' && reauthentication.error.kind === 'unauthorized';
    return html`
      <form role="none" part="form" @submit=${this.#submit}>
        <h2>${t.format('reauth.heading')}</h2>
        <p>${t.format('reauth.explanation')}</p>
        <label
          >${t.format('sign-in.username')}
          <input name="username" autocomplete="username" readonly .value=${state.username} />
        </label>
        <label
          >${t.format('sign-in.password')}
          <input name="password" type="password" autocomplete="current-password" required aria-invalid=${refused ? 'true' : 'false'} />
        </label>
        <button type="submit" aria-disabled=${busy ? 'true' : 'false'}>${t.format('reauth.submit')}</button>
        ${telling(busy && this.slow ? t.format('reauth.progress') : nothing)}
        ${this.#renderFailure(reauthentication?.status === 'failed' ? reauthentication.error : undefined)}
      </form>
    `;
  }

  /** Why the sign-in failed, in a region that is there before it does (R-UX-14). */
  #renderFailure(error: DavError | undefined) {
    const { said, more } = this.#failure(this.#t, error);
    return html`${alerting(said)} ${more}`;
  }

  #failure(t: Messages, error: DavError | undefined): Failure {
    if (this.problem !== undefined) {
      return { said: html`<p>${t.format(this.problem.key, { origin: this.problem.origin ?? '' })}</p>`, more: nothing };
    }
    if (error === undefined) {
      return { said: undefined, more: nothing };
    }
    const open = this.session?.servers !== undefined;
    const elsewhere = open && error.kind === 'moved' && error.url !== undefined ? URL.parse(error.url) : null;
    if (elsewhere !== null) return this.#moved(t, elsewhere);
    const diagnosis = diagnose(error, { open, blocked: this.blocked });
    return {
      said: html`<p>${t.format(diagnosis.message)}</p>
        <p>${t.format(diagnosis.advice)}</p>`,
      more: html`<details>
        <summary>${t.format('common.details')}</summary>
        <p>${t.format(diagnosis.explanation)}</p>
        <ul>
          ${technicalDetail(error, t).map((line) => html`<li>${line}</li>`)}
        </ul>
      </details>`,
    };
  }

  /** The server is being asked already. */
  #checking(): boolean {
    const state = this.#state.state;
    return state?.status === 'signing-in' || (state?.status === 'signed-in' && state.reauthentication?.status === 'checking');
  }

  async #submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const session = this.session;
    const form = event.currentTarget;
    if (session === undefined || !(form instanceof HTMLFormElement) || this.#checking()) {
      return;
    }
    const data = new FormData(form);
    const password = field(data, 'password');
    this.problem = undefined;
    this.blocked = false;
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
    const options: { start?: URL; server?: string } = {};
    if (session.servers !== undefined) {
      const server = field(data, 'server');
      const address = readServer(server, session.servers);
      if (!address.ok) {
        this.problem = { key: `sign-in.server.${address.problem}` };
        return;
      }
      options.server = server;
    } else if (startText !== '' && session.base !== undefined) {
      const start = URL.parse(startText, session.base);
      if (start?.origin !== session.base.origin) {
        this.problem = { key: 'sign-in.start-url.invalid', origin: session.base.origin };
        return;
      }
      options.start = start;
    }

    const state = await this.#whileSlow(() => session.signIn({ username, password }, options));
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
