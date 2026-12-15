// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { discover, type CollectionInfo, type Principal } from '../dav/discovery.js';
import { DavError } from '../dav/errors.js';
import { DavTransport, type Credentials } from '../dav/transport.js';
import type { XmlParser } from '../dav/xml.js';

/**
 * Where the credentials of a session are kept between page loads: memory
 * and `sessionStorage` in the application (R-SEC-10, ADR 0014), nothing in
 * tests. Injected, because the core touches no storage itself (R-ARCH-1).
 */
export interface CredentialStore {
  load(): Credentials | undefined;
  save(credentials: Credentials): void;
  clear(): void;
}

export interface SessionOptions {
  /** The DAV base; credentials go to its origin only (R-SEC-12). */
  readonly base: string | URL;
  readonly fetch: typeof fetch;
  readonly xml: XmlParser;
  readonly credentialStore?: CredentialStore;
  /** Timeout of each request, in milliseconds; the transport's default otherwise. */
  readonly timeoutMs?: number;
}

export interface SignInOptions {
  /**
   * A principal or collection URL typed by the user when discovery from the
   * base fails (7.2, "advanced"). It must be on the base's origin.
   */
  readonly start?: string | URL;
}

/** What a session is doing; every change is published to subscribers (R-ARCH-5). */
export type SessionState =
  | { readonly status: 'signed-out' }
  | { readonly status: 'signing-in'; readonly username: string }
  | { readonly status: 'failed'; readonly username: string; readonly error: DavError }
  | {
      readonly status: 'signed-in';
      readonly username: string;
      readonly principal: Principal;
      readonly collections: readonly CollectionInfo[];
    };

export type SessionListener = (state: SessionState) => void;

/**
 * One signed-in account and everything that hangs off it (R-ARCH-3,
 * ADR 0011). Several sessions may coexist in one page; none shares state
 * with another.
 *
 * The password is kept in this object and in the injected credential store
 * only; it is never part of a published state (R-EMB-7).
 */
export class Session {
  readonly base: URL;
  readonly #options: SessionOptions;
  readonly #listeners = new Set<SessionListener>();
  #state: SessionState = { status: 'signed-out' };
  #attempt: AbortController | undefined;

  constructor(options: SessionOptions) {
    // Validates the base once (HTTPS or loopback, no credentials in the URL).
    this.base = new DavTransport({ base: options.base, fetch: options.fetch, xml: options.xml }).base;
    this.#options = options;
  }

  get state(): SessionState {
    return this.#state;
  }

  /** Calls `listener` at every change of state; returns the unsubscribe function. */
  subscribe(listener: SessionListener): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /**
   * Signs in with `credentials`: discovery from the base (3.3), or from the
   * advanced URL. A new sign-in cancels one in progress. On success the
   * credentials are saved in the credential store; on failure the state
   * carries the classified error (7.4) and the store is cleared of credentials
   * that the server refused.
   */
  async signIn(credentials: Credentials, options: SignInOptions = {}): Promise<SessionState> {
    this.#attempt?.abort();
    const attempt = new AbortController();
    this.#attempt = attempt;
    this.#set({ status: 'signing-in', username: credentials.username });

    try {
      const transport = new DavTransport({
        base: this.base,
        credentials,
        fetch: this.#options.fetch,
        xml: this.#options.xml,
        ...(this.#options.timeoutMs === undefined ? {} : { timeoutMs: this.#options.timeoutMs }),
      });
      const start = options.start === undefined ? undefined : [transport.resolve(options.start)];
      const discovery = await discover(transport, { signal: attempt.signal, ...(start === undefined ? {} : { candidates: start }) });
      if (attempt.signal.aborted) {
        return this.#state;
      }
      this.#options.credentialStore?.save(credentials);
      this.#set({
        status: 'signed-in',
        username: credentials.username,
        principal: discovery.principal,
        collections: discovery.collections,
      });
    } catch (error) {
      if (attempt.signal.aborted) {
        return this.#state;
      }
      const failure = asDavError(error);
      if (failure.kind === 'unauthorized') {
        this.#options.credentialStore?.clear();
      }
      this.#set({ status: 'failed', username: credentials.username, error: failure });
    } finally {
      if (this.#attempt === attempt) {
        this.#attempt = undefined;
      }
    }
    return this.#state;
  }

  /**
   * Signs in again with the credentials of the store, after a reload
   * (R-SEC-10). Returns undefined, and changes nothing, when the store holds
   * none.
   */
  async resume(): Promise<SessionState | undefined> {
    const credentials = this.#options.credentialStore?.load();
    return credentials === undefined ? undefined : this.signIn(credentials);
  }

  /** Forgets the credentials, in memory and in the store (R-SIGN-11, R-SEC-10). */
  signOut(): void {
    this.#attempt?.abort();
    this.#attempt = undefined;
    this.#options.credentialStore?.clear();
    this.#set({ status: 'signed-out' });
  }

  #set(state: SessionState): void {
    this.#state = state;
    for (const listener of [...this.#listeners]) {
      listener(state);
    }
  }
}

/** Every failure of a sign-in as a classified error (7.4). */
function asDavError(error: unknown): DavError {
  if (error instanceof DavError) {
    return error;
  }
  return new DavError('unexpected-response', 'Signing in failed unexpectedly', { cause: error });
}
