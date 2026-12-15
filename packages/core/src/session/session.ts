// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { ContactDirectory, type ContactEntry } from '../contacts/directory.js';
import { CONTACT_PREFERENCES, readContactPreferences, type ContactPreferences } from '../contacts/names.js';
import { readContact, type Contact } from '../contacts/vcard.js';
import { discover, readPrincipal, type CollectionInfo, type Principal } from '../dav/discovery.js';
import { DavError } from '../dav/errors.js';
import { hrefKey } from '../dav/href.js';
import { DavTransport, type Credentials } from '../dav/transport.js';
import type { XmlParser } from '../dav/xml.js';
import { parseComponent } from '../model/content-line.js';
import { MemoryCache, memoryCacheProvider, type AccountCache, type CacheProvider } from '../sync/cache.js';
import { databaseName } from '../sync/indexeddb-store.js';
import type { StoreChange } from '../sync/store.js';
import { refresh, type RefreshResult } from '../sync/sync.js';
import { singleTab, type TabCoordinator, type TabMessage } from './tabs.js';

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
  /** Where synchronised data is kept (2.5); in memory, for this session only, otherwise. */
  readonly cache?: CacheProvider;
  /** Coordination with other tabs (R-ARCH-8); none otherwise. */
  readonly tabs?: TabCoordinator;
  /** The clock, in milliseconds, that paces the publication of a long synchronisation; `Date.now` otherwise. */
  readonly now?: () => number;
}

export interface SignInOptions {
  /**
   * A principal or collection URL typed by the user when discovery from the
   * base fails (7.2, "advanced"). It must be on the base's origin.
   */
  readonly start?: string | URL;
}

/** The last refresh of a signed-in session (R-ARCH-5). */
export interface SyncStatus {
  readonly running: boolean;
  /** When the last refresh that succeeded ended. */
  readonly lastSuccess: Date | undefined;
  /** Why the last refresh failed; `undefined` after a success. */
  readonly error: DavError | undefined;
}

/**
 * The server refused the credentials during the session (R-SIGN-10): the
 * password must be typed again, over the current screen.
 */
export type Reauthentication =
  | { readonly status: 'needed' }
  | { readonly status: 'checking' }
  | { readonly status: 'failed'; readonly error: DavError };

export interface SignedIn {
  readonly status: 'signed-in';
  readonly username: string;
  readonly principal: Principal;
  /** The collections of the last listing, by discovery or by a refresh. */
  readonly collections: readonly CollectionInfo[];
  /**
   * Keys (`hrefKey`) of the collections the user chose to show (7.3), or
   * `undefined` until the first choice: then every selectable collection is
   * shown. Only shown collections are synchronised.
   */
  readonly shown: ReadonlySet<string> | undefined;
  readonly sync: SyncStatus;
  /** Grows whenever the cache changes, here or in another tab: views read it again. */
  readonly revision: number;
  readonly reauthentication: Reauthentication | undefined;
  /** The contacts of the cache are in `Session.contacts`; until then, the contact list is loading. */
  readonly contactsLoaded: boolean;
  readonly contactPreferences: ContactPreferences;
}

/** A contact read from the cache for display (5.2). */
export interface ContactRecord {
  readonly entry: ContactEntry;
  /** `undefined` when the resource is not a readable vCard. */
  readonly contact: Contact | undefined;
}

/** What a session is doing; every change is published to subscribers (R-ARCH-5). */
export type SessionState =
  | { readonly status: 'signed-out' }
  | { readonly status: 'signing-in'; readonly username: string }
  | { readonly status: 'failed'; readonly username: string; readonly error: DavError }
  | SignedIn;

/** The local preference that holds the shown collections (7.3). */
export const SHOWN_COLLECTIONS = 'shown-collections';

/**
 * During a synchronisation, changes are published at most this often, the
 * first time this long after it started, so that a list of thousands of
 * contacts fills visibly without being sorted again for every batch (9.4).
 */
export const PROGRESS_INTERVAL_MS = 300;

/**
 * Whether a collection can be shown: address books and event calendars.
 * Task-only calendars are listed apart and never shown (7.3, R-DATA-21).
 */
export function isSelectable(collection: CollectionInfo): boolean {
  return collection.kind === 'addressbook' || collection.eventCalendar;
}

/** Whether a collection is shown, given the user's choice (7.3). */
export function isShown(shown: ReadonlySet<string> | undefined, collection: CollectionInfo): boolean {
  return isSelectable(collection) && (shown === undefined || shown.has(hrefKey(collection.url)));
}

export type SessionListener = (state: SessionState) => void;

/** What hangs off a signed-in account, for as long as it is signed in. */
interface Account {
  transport: DavTransport;
  readonly cache: AccountCache;
  /** Aborted at sign-out: requests in flight stop, late results are ignored. */
  readonly ended: AbortController;
  readonly stopListening: () => void;
  /** Discovery's listing, which the first refresh reuses (R-PROTO-22). */
  listing: readonly CollectionInfo[] | undefined;
  refreshing: Promise<void> | undefined;
  /**
   * Counts the changes that a refresh must take into account (the choice of
   * collections): a refresh that started before the last one runs again.
   */
  generation: number;
  /** The contacts of the shown address books (5.2). */
  readonly directory: ContactDirectory;
  /** Runs refreshes and loads of the directory one after the other, so that a load never undoes a refresh's changes. */
  queue: Promise<void>;
  /** When synchronisation progress was last published. */
  published: number;
}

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
  readonly #cache: CacheProvider;
  readonly #tabs: TabCoordinator;
  readonly #listeners = new Set<SessionListener>();
  #state: SessionState = { status: 'signed-out' };
  #attempt: AbortController | undefined;
  #account: Account | undefined;

  constructor(options: SessionOptions) {
    // Validates the base once (HTTPS or loopback, no credentials in the URL).
    this.base = new DavTransport({ base: options.base, fetch: options.fetch, xml: options.xml }).base;
    this.#options = options;
    this.#cache = options.cache ?? memoryCacheProvider();
    this.#tabs = options.tabs ?? singleTab();
  }

  get state(): SessionState {
    return this.#state;
  }

  /**
   * The contacts of the shown address books (5.2), `undefined` when signed
   * out. The directory changes as the cache does; the state's `revision`
   * grows with it, which is when views read it again.
   */
  get contacts(): ContactDirectory | undefined {
    return this.#account?.directory;
  }

  /** Reads a listed contact from the cache, in full, for display; `undefined` if it is no longer there. */
  async contact(id: string): Promise<ContactRecord | undefined> {
    const account = this.#account;
    const entry = account?.directory.get(id);
    if (account === undefined || entry === undefined) {
      return undefined;
    }
    const object = await account.cache.object(entry.collection, id);
    if (object === undefined) {
      return undefined;
    }
    try {
      return { entry, contact: readContact(parseComponent(object.text)) };
    } catch {
      return { entry, contact: undefined };
    }
  }

  /** Records the user's choices for the contact list (5.2), locally, and tells the other tabs. */
  async setContactPreferences(change: Partial<ContactPreferences>): Promise<void> {
    const account = this.#account;
    const state = this.#state;
    if (account === undefined || state.status !== 'signed-in') {
      return;
    }
    const preferences = readContactPreferences({ ...state.contactPreferences, ...change });
    this.#update(account, (current) => ({ ...current, contactPreferences: preferences }));
    await account.cache.setPreference(CONTACT_PREFERENCES, preferences);
    this.#tabs.announce({ type: 'changed', cache: account.cache.name });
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
   * advanced URL. A new sign-in cancels one in progress and ends the current
   * account. On success the credentials are saved in the credential store,
   * the account's cache is opened and a first refresh starts (R-PROTO-20);
   * on failure the state carries the classified error (7.4) and the store
   * is cleared of credentials that the server refused.
   */
  async signIn(credentials: Credentials, options: SignInOptions = {}): Promise<SessionState> {
    this.#attempt?.abort();
    this.#endAccount();
    const attempt = new AbortController();
    this.#attempt = attempt;
    this.#set({ status: 'signing-in', username: credentials.username });

    try {
      const transport = this.#transport(credentials);
      const start = options.start === undefined ? undefined : [transport.resolve(options.start)];
      const discovery = await discover(transport, { signal: attempt.signal, ...(start === undefined ? {} : { candidates: start }) });
      const cache = await this.#openCache(credentials.username);
      const shown = readShown(await cache.preference(SHOWN_COLLECTIONS).catch(() => undefined));
      const contactPreferences = readContactPreferences(await cache.preference(CONTACT_PREFERENCES).catch(() => undefined));
      if (attempt.signal.aborted) {
        cache.close();
        return this.#state;
      }
      this.#options.credentialStore?.save(credentials);
      const account: Account = {
        transport,
        cache,
        ended: new AbortController(),
        stopListening: this.#tabs.listen((message) => {
          void this.#heard(account, message);
        }),
        listing: discovery.collections,
        refreshing: undefined,
        generation: 0,
        directory: new ContactDirectory(),
        queue: Promise.resolve(),
        published: 0,
      };
      this.#account = account;
      this.#set({
        status: 'signed-in',
        username: credentials.username,
        principal: discovery.principal,
        collections: discovery.collections,
        shown,
        sync: { running: false, lastSuccess: undefined, error: undefined },
        revision: 0,
        reauthentication: undefined,
        contactsLoaded: false,
        contactPreferences,
      });
      void this.#serial(account, () => this.#loadDirectory(account, 'all'));
      void this.refresh();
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

  /** Forgets the credentials, in memory and in the store (R-SIGN-11, R-SEC-10); the cache stays. */
  signOut(): void {
    this.#attempt?.abort();
    this.#attempt = undefined;
    this.#endAccount();
    this.#options.credentialStore?.clear();
    this.#set({ status: 'signed-out' });
  }

  /**
   * "Forget data on this browser" (R-SIGN-11): signs out, erases the cache
   * of every account, and tells the other tabs, which sign out too, since a
   * tab still signed in would fill the cache again.
   */
  async forgetLocalData(): Promise<void> {
    this.signOut();
    await this.#cache.forgetAll();
    this.#tabs.announce({ type: 'forgotten' });
  }

  /**
   * Refreshes the shown collections (R-PROTO-22), under a lock that the
   * same account's refresh in another tab waits for (R-ARCH-8). A call while
   * a refresh runs joins it. Failures are published in the state, never
   * thrown; a 401 asks for the password again (R-SIGN-10).
   */
  refresh(): Promise<void> {
    const account = this.#account;
    if (account === undefined) {
      return Promise.resolve();
    }
    account.refreshing ??= this.#refreshUntilDone(account);
    return account.refreshing;
  }

  /** Records the user's choice of collections (7.3), locally, and synchronises those newly shown. */
  async setShown(keys: Iterable<string>): Promise<void> {
    const account = this.#account;
    if (account === undefined) {
      return;
    }
    const shown = new Set(keys);
    await account.cache.setPreference(SHOWN_COLLECTIONS, [...shown]);
    if (!this.#update(account, (state) => ({ ...state, shown }))) {
      return;
    }
    this.#tabs.announce({ type: 'changed', cache: account.cache.name });
    // Hidden address books leave the list at once; those shown again come
    // back from the cache before the refresh brings them up to date.
    if (this.#dropHidden(account)) {
      this.#update(account, (state) => ({ ...state, revision: state.revision + 1 }));
    }
    void this.#serial(account, () => this.#loadDirectory(account, 'missing'));
    // A refresh in progress used the former choice: it runs again.
    account.generation += 1;
    await this.refresh();
  }

  /**
   * Checks a password typed again after a 401 (R-SIGN-10), without leaving
   * the signed-in state, so that nothing on screen is lost. On success the
   * credentials are saved and a refresh starts.
   */
  async reauthenticate(password: string): Promise<SessionState> {
    const account = this.#account;
    const state = this.#state;
    if (account === undefined || state.status !== 'signed-in') {
      return this.#state;
    }
    const credentials = { username: state.username, password };
    const transport = this.#transport(credentials);
    this.#update(account, (current) => ({ ...current, reauthentication: { status: 'checking' } }));
    try {
      await readPrincipal(transport, state.principal.url, account.ended.signal);
      if (account.ended.signal.aborted) {
        return this.#state;
      }
      account.transport = transport;
      this.#options.credentialStore?.save(credentials);
      this.#update(account, (current) => ({ ...current, reauthentication: undefined, sync: { ...current.sync, error: undefined } }));
      void this.refresh();
    } catch (error) {
      if (!account.ended.signal.aborted) {
        const failure = asDavError(error);
        this.#update(account, (current) => ({ ...current, reauthentication: { status: 'failed', error: failure } }));
      }
    }
    return this.#state;
  }

  async #refreshUntilDone(account: Account): Promise<void> {
    try {
      let served: number;
      do {
        served = account.generation;
        await this.#refreshOnce(account);
      } while (account.generation !== served && !account.ended.signal.aborted);
    } finally {
      account.refreshing = undefined;
    }
  }

  async #refreshOnce(account: Account): Promise<void> {
    const signal = account.ended.signal;
    // Progress is published once the refresh has run for a while: a short
    // refresh publishes its changes at the end only.
    account.published = (this.#options.now ?? Date.now)();
    const started = this.#update(account, (state) =>
      state.reauthentication === undefined ? { ...state, sync: { ...state.sync, running: true } } : state,
    );
    if (started === undefined || started.reauthentication !== undefined) {
      return;
    }
    let result: RefreshResult;
    try {
      result = await this.#serial(account, () =>
        this.#tabs.exclusive(account.cache.name, () => {
        // The lock may have been granted after a sign-out.
        signal.throwIfAborted();
        const listing = account.listing;
        account.listing = undefined;
        const homes = [...started.principal.calendarHomes, ...started.principal.addressbookHomes];
        // The choice as it is now, after waiting for the lock.
        const current = this.#state;
        const shown = current.status === 'signed-in' ? current.shown : undefined;
        return refresh(account.transport, account.cache, homes, {
          signal,
          filter: (collection) => isShown(shown, collection),
          onChange: (collection, change) => {
            this.#synchronised(account, collection, change);
          },
          ...(listing === undefined ? {} : { collections: listing }),
        });
        }),
      );
    } catch (error) {
      if (signal.aborted) {
        return;
      }
      const failure = asDavError(error);
      if (failure.kind === 'unauthorized') {
        this.#options.credentialStore?.clear();
      }
      this.#update(account, (state) => ({
        ...state,
        sync: { ...state.sync, running: false, error: failure },
        ...(failure.kind === 'unauthorized' ? { reauthentication: { status: 'needed' } as const } : {}),
      }));
      return;
    }
    if (signal.aborted) {
      return;
    }
    for (const forgotten of result.forgotten) {
      account.directory.drop(forgotten);
    }
    const changed =
      result.forgotten.length > 0 || result.results.some((sync) => sync.fetched > 0 || sync.removed > 0 || sync.tokenReset);
    this.#update(account, (state) => ({
      ...state,
      collections: result.collections,
      sync: { running: false, lastSuccess: new Date(), error: undefined },
      revision: changed ? state.revision + 1 : state.revision,
    }));
    // Address books that the listing no longer shows (removed, or no longer
    // an address book) leave the directory.
    if (this.#dropHidden(account) && !changed) {
      this.#update(account, (state) => ({ ...state, revision: state.revision + 1 }));
    }
    if (changed) {
      this.#tabs.announce({ type: 'changed', cache: account.cache.name });
    }
  }

  /** A change written by the refresh: the directory follows, and progress is published now and then (9.4). */
  #synchronised(account: Account, collection: CollectionInfo, change: StoreChange): void {
    const state = this.#state;
    if (this.#account !== account || state.status !== 'signed-in' || collection.kind !== 'addressbook' || !isShown(state.shown, collection)) {
      return;
    }
    if (!account.directory.apply(hrefKey(collection.url), change)) {
      return;
    }
    const now = (this.#options.now ?? Date.now)();
    if (now - account.published >= PROGRESS_INTERVAL_MS) {
      account.published = now;
      this.#update(account, (current) => ({ ...current, revision: current.revision + 1 }));
    }
  }

  /** The keys of the address books the directory should hold: those shown, as last listed. */
  #wantedAddressBooks(): Set<string> {
    const state = this.#state;
    if (state.status !== 'signed-in') {
      return new Set();
    }
    return new Set(state.collections.filter((c) => c.kind === 'addressbook' && isShown(state.shown, c)).map((c) => hrefKey(c.url)));
  }

  /** Drops from the directory the address books no longer shown; returns whether any was. */
  #dropHidden(account: Account): boolean {
    const wanted = this.#wantedAddressBooks();
    let dropped = false;
    for (const key of account.directory.collections()) {
      if (!wanted.has(key)) {
        dropped = account.directory.drop(key) || dropped;
      }
    }
    return dropped;
  }

  /**
   * Loads the directory from the cache: every shown address book, or only
   * those it does not hold yet. Runs in the account's queue, never during a
   * refresh. A cache that cannot be read leaves the directory as it is: the
   * next refresh fills it.
   */
  async #loadDirectory(account: Account, which: 'all' | 'missing'): Promise<void> {
    let changed = this.#dropHidden(account);
    for (const key of this.#wantedAddressBooks()) {
      if (account.ended.signal.aborted) {
        return;
      }
      if (which === 'missing' && account.directory.has(key)) {
        continue;
      }
      try {
        const objects = await account.cache.objects(key);
        if (this.#wantedAddressBooks().has(key)) {
          changed = account.directory.replace(key, objects) || changed;
        }
      } catch {
        // Unreadable cache: the refresh will bring the data.
      }
    }
    this.#update(account, (state) =>
      changed || !state.contactsLoaded ? { ...state, contactsLoaded: true, revision: changed ? state.revision + 1 : state.revision } : state,
    );
  }

  /** Runs `task` after the account's previous tasks, whatever their outcome. */
  #serial<T>(account: Account, task: () => Promise<T>): Promise<T> {
    const run = account.queue.then(task, task);
    account.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  /** Another tab spoke (R-ARCH-8). */
  async #heard(account: Account, message: TabMessage): Promise<void> {
    if (message.type === 'forgotten') {
      if (this.#account === account) {
        this.signOut();
      }
      return;
    }
    if (message.cache !== account.cache.name) {
      return;
    }
    const shown = readShown(await account.cache.preference(SHOWN_COLLECTIONS).catch(() => undefined));
    const stored = await account.cache.preference(CONTACT_PREFERENCES).catch(() => undefined);
    this.#update(account, (state) => ({
      ...state,
      shown: shown ?? state.shown,
      contactPreferences: stored === undefined ? state.contactPreferences : readContactPreferences(stored),
      revision: state.revision + 1,
    }));
    await this.#serial(account, () => this.#loadDirectory(account, 'all'));
  }

  async #openCache(username: string): Promise<AccountCache> {
    try {
      return await this.#cache.open(this.base, username);
    } catch {
      // IndexedDB may be unavailable or hold a newer schema than this
      // version knows: the session works without keeping anything (R-ARCH-7).
      return new MemoryCache(databaseName(this.base, username));
    }
  }

  #transport(credentials: Credentials): DavTransport {
    return new DavTransport({
      base: this.base,
      credentials,
      fetch: this.#options.fetch,
      xml: this.#options.xml,
      ...(this.#options.timeoutMs === undefined ? {} : { timeoutMs: this.#options.timeoutMs }),
    });
  }

  #endAccount(): void {
    const account = this.#account;
    this.#account = undefined;
    if (account !== undefined) {
      account.ended.abort();
      account.stopListening();
      account.cache.close();
    }
  }

  /** Changes the signed-in state of `account`, if it is still the current one; returns the new state. */
  #update(account: Account, change: (state: SignedIn) => SignedIn): SignedIn | undefined {
    const state = this.#state;
    if (this.#account !== account || state.status !== 'signed-in') {
      return undefined;
    }
    const next = change(state);
    if (next !== state) {
      this.#set(next);
    }
    return next;
  }

  #set(state: SessionState): void {
    this.#state = state;
    for (const listener of [...this.#listeners]) {
      listener(state);
    }
  }
}

/** The stored choice of collections, if it is one (7.3). */
function readShown(value: unknown): ReadonlySet<string> | undefined {
  if (!Array.isArray(value) || !value.every((key) => typeof key === 'string')) {
    return undefined;
  }
  return new Set<string>(value);
}

/** Every failure of a sign-in or a refresh as a classified error (7.4). */
function asDavError(error: unknown): DavError {
  if (error instanceof DavError) {
    return error;
  }
  return new DavError('unexpected-response', 'The operation failed unexpectedly', { cause: error });
}
