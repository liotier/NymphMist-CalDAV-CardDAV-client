// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Synchronisation (specification 3.4). A refresh lists the collections of
 * each home set and synchronises only those whose sync token or ctag
 * changed (R-PROTO-22). A collection is synchronised with `sync-collection`
 * (RFC 6578) when the server offers it, and otherwise by comparing the ETags
 * of a listing with the store. Content is fetched with multiget reports.
 * Synchronisation never writes to the server (R-PROTO-21): it sends
 * PROPFIND and REPORT requests only.
 */

import { listCollections, PROPERTY, vcardVersion, type CollectionInfo } from '../dav/discovery.js';
import { asDavError, DavError, kindForStatus, type DavErrorKind } from '../dav/errors.js';
import { hrefKey, isWithin } from '../dav/href.js';
import { isSuccess, type MultiStatus } from '../dav/multistatus.js';
import { dataProperty, multigetBody, syncCollectionBody } from '../dav/requests.js';
import type { DavResponse, DavTransport } from '../dav/transport.js';
import { childNamed, NS } from '../dav/xml.js';
import type { CollectionState, StoreChange, StoredObject, SyncStore } from './store.js';

export interface SyncOptions {
  readonly signal?: AbortSignal;
  /** Hrefs per multiget, halved after a timeout. Default 100 (3.4 step 4). */
  readonly batchSize?: number;
  /**
   * Use `sync-collection` where the server offers it. Default true; false
   * forces the ETag comparison, for servers whose implementation is broken.
   */
  readonly useSyncCollection?: boolean;
  /**
   * Called after each change written to the store, so that views follow a
   * long synchronisation batch by batch (9.4: the list is usable while it
   * fills). An exception thrown here stops the synchronisation.
   */
  readonly onChange?: (collection: CollectionInfo, change: StoreChange) => void;
}

export interface SyncResult {
  readonly collection: string;
  readonly method: 'unchanged' | 'sync-collection' | 'etag-listing';
  readonly fetched: number;
  readonly removed: number;
  /** The server rejected the stored sync token: a full synchronisation was made (3.4 step 2). */
  readonly tokenReset: boolean;
  /**
   * Some members could not be fetched. The previous state is kept, so that
   * the next synchronisation asks for them again.
   */
  readonly incomplete: boolean;
}

export interface RefreshOptions extends SyncOptions {
  /** Synchronise only the collections this accepts. */
  readonly filter?: (collection: CollectionInfo) => boolean;
  /**
   * Collections just listed by discovery, so that the first refresh after
   * sign-in does not list the home sets a second time.
   */
  readonly collections?: readonly CollectionInfo[];
}

export interface RefreshResult {
  readonly collections: readonly CollectionInfo[];
  readonly results: readonly SyncResult[];
  /** Collections removed from the store because the server no longer lists them. */
  readonly forgotten: readonly string[];
  /** Collections that could not be synchronised, and why: they stay as they were, and the next refresh takes them up again. */
  readonly failures: readonly { readonly collection: string; readonly error: DavError }[];
}

const MAX_SYNC_ROUNDS = 1000;

/** Failures that every other collection would meet too: the refresh ends there. */
const FOR_ALL: ReadonlySet<DavErrorKind> = new Set(['unauthorized', 'aborted', 'network', 'cors', 'storage']);

/**
 * A refresh (R-PROTO-22): one PROPFIND per home set, then synchronisation of
 * the collections that changed or were never synchronised. One that fails by
 * itself does not keep the others from being synchronised.
 *
 * @throws DavError when the listing fails, or a collection does for a reason
 *   that holds for all: no connection, credentials refused, a store that
 *   takes nothing, or a server that lets a second collection time out
 */
export async function refresh(
  transport: DavTransport,
  store: SyncStore,
  homes: readonly URL[],
  options: RefreshOptions = {},
): Promise<RefreshResult> {
  const collections = options.collections ?? (await listCollections(transport, homes, options.signal));
  const results: SyncResult[] = [];
  const failures: { collection: string; error: DavError }[] = [];
  for (const collection of collections) {
    // The events of a calendar known by its busy times are not told.
    if (collection.busyOnly || (options.filter !== undefined && !options.filter(collection))) continue;
    try {
      results.push(await syncCollection(transport, store, collection, options));
    } catch (thrown) {
      const error = asDavError(thrown);
      if (FOR_ALL.has(error.kind)) throw error;
      if (error.kind === 'timeout' && failures.some((failure) => failure.error.kind === 'timeout')) throw error;
      failures.push({ collection: hrefKey(collection.url), error });
    }
  }
  const listed = new Set(collections.map((collection) => hrefKey(collection.url)));
  const forgotten: string[] = [];
  for (const known of await store.collections()) {
    if (!listed.has(known) && homes.some((home) => isWithin(known, home))) {
      await store.forget(known);
      forgotten.push(known);
    }
  }
  return { collections, results, forgotten, failures };
}

/** Whether a collection changed since its stored state, as far as the listing tells. */
export function needsSync(collection: CollectionInfo, state: CollectionState | undefined): boolean {
  if (state === undefined) {
    return true;
  }
  if (collection.syncToken !== undefined && state.syncToken !== undefined) {
    return collection.syncToken !== state.syncToken;
  }
  if (collection.ctag !== undefined && state.ctag !== undefined) {
    return collection.ctag !== state.ctag;
  }
  return true;
}

/** Synchronises one collection into the store. */
export async function syncCollection(
  transport: DavTransport,
  store: SyncStore,
  collection: CollectionInfo,
  options: SyncOptions = {},
): Promise<SyncResult> {
  const key = hrefKey(collection.url);
  const state = await store.state(key);
  if (!needsSync(collection, state)) {
    return { collection: key, method: 'unchanged', fetched: 0, removed: 0, tokenReset: false, incomplete: false };
  }
  if (collection.syncCollection && options.useSyncCollection !== false) {
    const result = await viaSyncCollection(transport, store, collection, state, options);
    if (result !== undefined) {
      return result;
    }
  }
  return viaListing(transport, store, collection, options);
}

interface Member {
  readonly url: URL;
  readonly etag: string | undefined;
}

/** Client errors that say nothing of a sync token: credentials (401), a slow request (408), too many of them (429). */
const NOT_ABOUT_TOKENS: ReadonlySet<number> = new Set([401, 408, 429]);

/** What the rounds of `sync-collection` tell of a collection. */
class ReportedChanges {
  readonly changed = new Map<string, Member>();
  readonly removed = new Set<string>();
  /** The server refused the token that the store held. */
  tokenReset = false;
  /** Everything that the collection holds is listed, not what changed since a token. */
  full: boolean;
  token: string;

  constructor(token: string) {
    this.token = token;
    this.full = token === '';
  }

  /** The server forgot or refuses the token: start again from nothing. */
  restart(): void {
    this.token = '';
    this.full = true;
    this.tokenReset = true;
    this.changed.clear();
    this.removed.clear();
  }

  /** Takes the answer of one round; whether there is more to ask for. */
  take({ responses, syncToken }: MultiStatus, collection: URL): boolean {
    const key = hrefKey(collection);
    let truncated = false;
    for (const member of responses) {
      // RFC 6578 section 3.6: 507 on the request-URI means "more to come".
      if (hrefKey(member.url) === key) truncated ||= member.status === 507;
      else this.#note(member);
    }
    if (syncToken === undefined || syncToken === '') {
      throw new DavError('unexpected-response', 'sync-collection returned no sync token', { url: collection.href, method: 'REPORT' });
    }
    if (truncated && syncToken === this.token) {
      throw new DavError('unexpected-response', 'sync-collection made no progress', { url: collection.href, method: 'REPORT' });
    }
    this.token = syncToken;
    return truncated;
  }

  #note(member: MultiStatus['responses'][number]): void {
    const key = hrefKey(member.url);
    if (member.status === 404 || member.status === 410) {
      this.removed.add(key);
      this.changed.delete(key);
    } else if (member.status === undefined || isSuccess(member.status)) {
      this.changed.set(key, { url: member.url, etag: member.text(PROPERTY.getEtag)?.trim() });
      this.removed.delete(key);
    }
  }
}

/** Asks for the changes since a token, round after round; `undefined` when the server refuses the report even without one. */
async function reportedChanges(transport: DavTransport, { url }: CollectionInfo, since: string, options: SyncOptions): Promise<ReportedChanges | undefined> {
  const reported = new ReportedChanges(since);
  for (let round = 0; round < MAX_SYNC_ROUNDS; round += 1) {
    const response = await transport.report(url, '1', syncCollectionBody(reported.token, [PROPERTY.getEtag]), withSignal(options.signal));
    const { status } = response;
    const clientError = status >= 400 && status < 500 && !NOT_ABOUT_TOKENS.has(status);
    if (status === 207) {
      if (!reported.take(transport.multiStatus(response), url)) return reported;
    } else if (reported.token !== '' && clientError) {
      reported.restart();
    } else if (reported.token === '' && (clientError || status === 501)) {
      return undefined;
    } else {
      throw new DavError(kindForStatus(status), `sync-collection answered ${String(status)}`, {
        url: response.url.href,
        method: 'REPORT',
        status,
        contentType: response.contentType,
      });
    }
  }
  throw new DavError('unexpected-response', 'sync-collection did not converge', { url: url.href, method: 'REPORT' });
}

/**
 * `sync-collection` (3.4 steps 1 and 2). Returns `undefined` when the server
 * refuses the report even without a token, so that the caller falls back to
 * the listing.
 */
async function viaSyncCollection(
  transport: DavTransport,
  store: SyncStore,
  collection: CollectionInfo,
  state: CollectionState | undefined,
  options: SyncOptions,
): Promise<SyncResult | undefined> {
  const reported = await reportedChanges(transport, collection, state?.syncToken ?? '', options);
  if (reported === undefined) return undefined;
  const { changed, removed, full, token, tokenReset } = reported;
  // A report since a token names all that there is to compare; the rest of the collection stays unread.
  const known = await store.etags(hrefKey(collection.url), full ? undefined : [...changed.keys(), ...removed]);
  const removals = full ? [...known.keys()].filter((member) => !changed.has(member)) : [...removed].filter((member) => known.has(member));
  const taken = await takeChanges(transport, store, collection, options, { known, changed: changed.values(), removals, syncToken: token });
  return { ...taken, method: 'sync-collection', tokenReset };
}

/** Fetches the members that changed and brings the store up to date, its state last. */
async function takeChanges(
  transport: DavTransport,
  store: SyncStore,
  collection: CollectionInfo,
  options: SyncOptions,
  change: {
    /** The entity tags in the store. */
    readonly known: ReadonlyMap<string, string>;
    readonly changed: Iterable<Member>;
    readonly removals: readonly string[];
    readonly syncToken: string | undefined;
  },
): Promise<Pick<SyncResult, 'collection' | 'fetched' | 'removed' | 'incomplete'>> {
  const { known, syncToken } = change;
  const wanted = [...change.changed].filter((member) => member.etag === undefined || known.get(hrefKey(member.url)) !== member.etag);
  const { count, gone, incomplete } = await fetchMembers(transport, store, collection, wanted, options);
  const removals = new Set([...change.removals, ...[...gone].filter((member) => known.has(member))]);
  await applyChange(store, collection, options, {
    removals: [...removals],
    ...(incomplete ? {} : { state: { syncToken, ctag: collection.ctag } }),
  });
  return { collection: hrefKey(collection.url), fetched: count, removed: removals.size, incomplete };
}

/** ETag comparison (3.4 step 3): list the members, fetch what differs, remove what is gone. */
async function viaListing(transport: DavTransport, store: SyncStore, collection: CollectionInfo, options: SyncOptions): Promise<SyncResult> {
  const key = hrefKey(collection.url);
  const status = await transport.propfind(collection.url, '1', [PROPERTY.getEtag, PROPERTY.resourceType], withSignal(options.signal));
  const listed = new Map<string, Member>();
  for (const member of status.responses) {
    const memberKey = hrefKey(member.url);
    const type = member.prop(PROPERTY.resourceType);
    const isCollection = type !== undefined && childNamed(type, { ns: NS.DAV, name: 'collection' }) !== undefined;
    if (memberKey === key || isCollection || (member.status !== undefined && !isSuccess(member.status))) {
      continue;
    }
    listed.set(memberKey, { url: member.url, etag: member.text(PROPERTY.getEtag)?.trim() });
  }
  const known = await store.etags(key);
  const removals = [...known.keys()].filter((member) => !listed.has(member));
  const taken = await takeChanges(transport, store, collection, options, { known, changed: listed.values(), removals, syncToken: undefined });
  return { ...taken, method: 'etag-listing', tokenReset: false };
}

/**
 * Fetches members with multiget reports of `batchSize` hrefs, one request
 * ahead: the next report is sent before the answer to the current one is
 * parsed and stored, so that the server's work overlaps the client's
 * (3.4 step 4, measured in M3: the two are of the same order with 10,000
 * contacts). Answers are applied in order. After a timeout the batch is
 * halved and the report sent again, the request ahead abandoned; when the
 * synchronisation stops, the request ahead is aborted.
 */
async function fetchMembers(
  transport: DavTransport,
  store: SyncStore,
  collection: CollectionInfo,
  members: readonly Member[],
  options: SyncOptions,
): Promise<{ count: number; gone: string[]; incomplete: boolean }> {
  const data = dataProperty(collection.kind, vcardVersion(collection));
  let size = Math.max(1, Math.floor(options.batchSize ?? 100));
  let count = 0;
  let incomplete = false;
  const gone: string[] = [];
  const stop = new AbortController();
  const signal = options.signal === undefined ? stop.signal : AbortSignal.any([options.signal, stop.signal]);
  interface Sent {
    readonly start: number;
    readonly batch: readonly Member[];
    readonly controller: AbortController;
    readonly response: Promise<DavResponse>;
  }
  const send = (start: number): Sent | undefined => {
    const batch = members.slice(start, start + size);
    if (batch.length === 0) return undefined;
    const controller = new AbortController();
    const response = transport.report(
      collection.url,
      '1',
      multigetBody(
        collection.kind,
        batch.map((member) => `${member.url.pathname}${member.url.search}`),
        [PROPERTY.getEtag, data],
      ),
      { signal: AbortSignal.any([signal, controller.signal]) },
    );
    // A request ahead may be abandoned; its failure is then nobody's concern.
    response.catch(() => undefined);
    return { start, batch, controller, response };
  };
  try {
    let current = send(0);
    while (current !== undefined) {
      let response: DavResponse;
      try {
        response = await current.response;
      } catch (error) {
        if (error instanceof DavError && error.kind === 'timeout' && size > 1) {
          size = Math.max(1, Math.floor(size / 2));
          current = send(current.start);
          continue;
        }
        throw error;
      }
      const { start, batch } = current;
      const ahead = send(start + batch.length);
      try {
        const status = transport.multiStatus(response);
        const expected = new Map(batch.map((member) => [hrefKey(member.url), member]));
        const upserts: StoredObject[] = [];
        for (const returned of status.responses) {
          const returnedKey = hrefKey(returned.url);
          const member = expected.get(returnedKey);
          if (member === undefined) {
            continue;
          }
          if (returned.status === 404 || returned.status === 410 || returned.propStatus(data) === 404) {
            gone.push(returnedKey);
            expected.delete(returnedKey);
            continue;
          }
          const text = returned.text(data);
          if (text === undefined) {
            continue;
          }
          upserts.push({ url: member.url.href, etag: returned.text(PROPERTY.getEtag)?.trim() ?? member.etag ?? '', text });
          expected.delete(returnedKey);
        }
        if (expected.size > 0) {
          incomplete = true;
        }
        await applyChange(store, collection, options, { upserts });
        count += upserts.length;
      } catch (error) {
        ahead?.controller.abort();
        throw error;
      }
      current = ahead;
    }
  } finally {
    stop.abort();
  }
  return { count, gone, incomplete };
}

/** Writes a change to the store, then tells the caller (`onChange`). */
async function applyChange(store: SyncStore, collection: CollectionInfo, options: SyncOptions, change: StoreChange): Promise<void> {
  await store.apply(hrefKey(collection.url), change);
  options.onChange?.(collection, change);
}

function withSignal(signal: AbortSignal | undefined): { readonly signal?: AbortSignal } {
  return signal === undefined ? {} : { signal };
}
