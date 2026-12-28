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
import { DavError, kindForStatus, type DavErrorKind } from '../dav/errors.js';
import { hrefKey, isWithin } from '../dav/href.js';
import { isSuccess } from '../dav/multistatus.js';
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
  /**
   * Collections that the server does not list, kept under an address of
   * their own (R-DATA-60): the others found there in the store are
   * forgotten, as those of the home sets are.
   */
  readonly kept?: { readonly home: URL; readonly keys: ReadonlySet<string> };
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
const FOR_ALL: ReadonlySet<DavErrorKind> = new Set(['unauthorized', 'aborted', 'network', 'cors']);

/**
 * A refresh (R-PROTO-22): one PROPFIND per home set, then synchronisation of
 * the collections that changed or were never synchronised. One that fails by
 * itself does not keep the others from being synchronised.
 *
 * @throws DavError when the listing fails, or a collection does for a reason
 *   that holds for all: no connection, credentials refused, or a server that
 *   lets a second collection time out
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
    // The events of a subscription are not on the server, and those of a calendar known by its busy times are not told.
    if (collection.source !== undefined || collection.busyOnly || (options.filter !== undefined && !options.filter(collection))) continue;
    try {
      results.push(await syncCollection(transport, store, collection, options));
    } catch (error) {
      if (!(error instanceof DavError) || FOR_ALL.has(error.kind)) throw error;
      if (error.kind === 'timeout' && failures.some((failure) => failure.error.kind === 'timeout')) throw error;
      failures.push({ collection: hrefKey(collection.url), error });
    }
  }
  const listed = new Set(collections.map((collection) => hrefKey(collection.url)));
  const forgotten: string[] = [];
  const { kept } = options;
  for (const known of await store.collections()) {
    if (!listed.has(known) && kept?.keys.has(known) !== true && [...homes, ...(kept === undefined ? [] : [kept.home])].some((home) => isWithin(known, home))) {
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
  const key = hrefKey(collection.url);
  let token = state?.syncToken ?? '';
  let full = token === '';
  let tokenReset = false;
  const changed = new Map<string, Member>();
  const removed = new Set<string>();

  for (let round = 0; ; round += 1) {
    if (round >= MAX_SYNC_ROUNDS) {
      throw new DavError('unexpected-response', 'sync-collection did not converge', { url: collection.url.href, method: 'REPORT' });
    }
    const response = await transport.report(collection.url, '1', syncCollectionBody(token, [PROPERTY.getEtag]), withSignal(options.signal));
    if (response.status !== 207) {
      const clientError = response.status >= 400 && response.status < 500 && !NOT_ABOUT_TOKENS.has(response.status);
      if (token !== '' && clientError) {
        // The server forgot or refuses the token: start again from nothing.
        token = '';
        full = true;
        tokenReset = true;
        changed.clear();
        removed.clear();
        continue;
      }
      if (token === '' && (clientError || response.status === 501)) {
        return undefined;
      }
      throw new DavError(kindForStatus(response.status), `sync-collection answered ${String(response.status)}`, {
        url: response.url.href,
        method: 'REPORT',
        status: response.status,
        contentType: response.contentType,
      });
    }
    const status = transport.multiStatus(response);
    let truncated = false;
    for (const member of status.responses) {
      const memberKey = hrefKey(member.url);
      if (memberKey === key) {
        // RFC 6578 section 3.6: 507 on the request-URI means "more to come".
        truncated ||= member.status === 507;
        continue;
      }
      if (member.status === 404 || member.status === 410) {
        removed.add(memberKey);
        changed.delete(memberKey);
      } else if (member.status === undefined || isSuccess(member.status)) {
        changed.set(memberKey, { url: member.url, etag: member.text(PROPERTY.getEtag)?.trim() });
        removed.delete(memberKey);
      }
    }
    if (status.syncToken === undefined || status.syncToken === '') {
      throw new DavError('unexpected-response', 'sync-collection returned no sync token', { url: collection.url.href, method: 'REPORT' });
    }
    if (truncated && status.syncToken === token) {
      throw new DavError('unexpected-response', 'sync-collection made no progress', { url: collection.url.href, method: 'REPORT' });
    }
    token = status.syncToken;
    if (!truncated) {
      break;
    }
  }

  const known = await store.etags(key);
  const removals = new Set([...removed].filter((member) => known.has(member)));
  if (full) {
    for (const member of known.keys()) {
      if (!changed.has(member)) {
        removals.add(member);
      }
    }
  }
  const wanted = [...changed.values()].filter((member) => member.etag === undefined || known.get(hrefKey(member.url)) !== member.etag);
  const fetched = await fetchMembers(transport, store, collection, wanted, options);
  for (const gone of fetched.gone) {
    if (known.has(gone)) {
      removals.add(gone);
    }
  }
  await applyChange(store, collection, options, {
    removals: [...removals],
    ...(fetched.incomplete ? {} : { state: { syncToken: token, ctag: collection.ctag } }),
  });
  return {
    collection: key,
    method: 'sync-collection',
    fetched: fetched.count,
    removed: removals.size,
    tokenReset,
    incomplete: fetched.incomplete,
  };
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
  const removals = new Set([...known.keys()].filter((member) => !listed.has(member)));
  const wanted = [...listed.values()].filter((member) => member.etag === undefined || known.get(hrefKey(member.url)) !== member.etag);
  const fetched = await fetchMembers(transport, store, collection, wanted, options);
  for (const gone of fetched.gone) {
    if (known.has(gone)) {
      removals.add(gone);
    }
  }
  await applyChange(store, collection, options, {
    removals: [...removals],
    ...(fetched.incomplete ? {} : { state: { syncToken: undefined, ctag: collection.ctag } }),
  });
  return {
    collection: key,
    method: 'etag-listing',
    fetched: fetched.count,
    removed: removals.size,
    tokenReset: false,
    incomplete: fetched.incomplete,
  };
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
