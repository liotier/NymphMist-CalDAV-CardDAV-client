// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Published calendars (4.8): their addresses, their transport through the
 * feed fetcher of the site (8.4), and what a new version changes in the
 * cache, where each event has an object of its own, as if a server had
 * given it (R-DATA-63).
 */

import { DavError } from '../dav/errors.js';
import { hrefKey } from '../dav/href.js';
import type { DavTransport } from '../dav/transport.js';
import type { ImportItem } from '../io/item.js';
import type { StoreChange, StoredObject } from '../sync/store.js';

/**
 * Why a published calendar could not be read. The feed fetcher says most of
 * it (8.4); `fetcher`: it is not there, or did not answer as itself;
 * `too-many`: more events than a file may hold (R-DATA-46); `already`: the
 * account is subscribed to it.
 */
export const FEED_FAILURES = [
  'address',
  'scheme',
  'port',
  'private',
  'unreachable',
  'redirects',
  'timeout',
  'status',
  'too-large',
  'not-a-calendar',
  'busy',
  'fetcher',
  'too-many',
  'already',
] as const;
export type FeedFailure = (typeof FEED_FAILURES)[number];

const isFailure = (value: unknown): value is FeedFailure => FEED_FAILURES.some((failure) => failure === value);

export class FeedError extends Error {
  override readonly name = 'FeedError';
  readonly kind: FeedFailure;
  /** What the host of the calendar answered, for `status`. */
  readonly status: number | undefined;

  constructor(kind: FeedFailure, message: string, options: ErrorOptions & { readonly status?: number | undefined } = {}) {
    super(message, options);
    this.kind = kind;
    this.status = options.status;
  }
}

/**
 * The address of a published calendar, as people copy it: `webcal:` says
 * that it is one to subscribe to, and names what https gives; without a
 * scheme, https. `undefined` for what is no such address, or holds
 * credentials.
 */
export function readFeedAddress(typed: string): URL | undefined {
  const text = typed.trim();
  const [, scheme, rest = ''] = /^(?:([a-z][a-z\d+.-]*):\/\/)?(\S+)$/iu.exec(text) ?? [];
  // What stands before a colon is a host only when a port follows.
  if (scheme === undefined && /^[^/]*:(?!\d)/u.test(rest)) return undefined;
  const url = URL.parse(`${scheme === undefined || /^webcals?$/iu.test(scheme) ? 'https' : scheme}://${rest}`);
  if (url === null || !/^https?:$/u.test(url.protocol) || url.username !== '' || url.password !== '') return undefined;
  url.hash = '';
  return url;
}

/** What the host said of the version that the cache has, given back to learn whether it changed. */
export interface FeedValidators {
  readonly etag?: string | undefined;
  readonly lastModified?: string | undefined;
}

export type FetchedFeed =
  | { readonly status: 'unchanged' }
  | ({
      readonly status: 'read';
      readonly content: Blob;
      /** What the host says that the content is encoded in. */
      readonly charset: string | undefined;
    } & FeedValidators);

/** Longer than the fetcher takes to give up, and to say why. */
const FETCH_TIMEOUT_MS = 40_000;

/**
 * Asks the feed fetcher for a calendar.
 *
 * @throws FeedError when it cannot be had
 * @throws DavError when the fetcher cannot be reached, or refuses the user
 */
export async function fetchFeed(transport: DavTransport, fetcher: URL, source: URL, known: FeedValidators, options: { readonly signal?: AbortSignal } = {}): Promise<FetchedFeed> {
  const { status, headers, contentType, text, bytes } = await transport.request({
    method: 'GET',
    url: fetcher,
    headers: {
      'Feed-URL': source.href,
      ...(known.etag === undefined ? {} : { 'If-None-Match': known.etag }),
      ...(known.lastModified === undefined ? {} : { 'If-Modified-Since': known.lastModified }),
    },
    binary: true,
    timeoutMs: FETCH_TIMEOUT_MS,
    ...options,
  });
  if (status === 304) return { status: 'unchanged' };
  if (status === 401) throw new DavError('unauthorized', 'The feed fetcher refuses the user', { url: fetcher.href, method: 'GET', status });
  // Any page answers where there is no fetcher.
  if (status === 200 && contentType !== null && /^text\/calendar\b/iu.test(contentType)) {
    const [, charset] = /;\s*charset\s*=\s*"?([\w.+-]+)/iu.exec(contentType) ?? [];
    return { status: 'read', content: new Blob([bytes ?? new Uint8Array()]), charset, etag: headers.get('ETag') ?? undefined, lastModified: headers.get('Last-Modified') ?? undefined };
  }
  const { error, status: answered } = readReason(text);
  if (!isFailure(error)) throw new FeedError('fetcher', `The feed fetcher answered ${String(status)}`, { status });
  throw new FeedError(error, `The feed fetcher answered ${error}`, { status: typeof answered === 'number' ? answered : undefined });
}

function readReason(text: string): { readonly error?: unknown; readonly status?: unknown } {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null ? value : {};
  } catch {
    return {};
  }
}

/** Many hosts write DTSTAMP anew at each request; it says nothing of the event (RFC 5545 section 3.8.7.2). */
const withoutStamp = (text: string): string => text.replaceAll(/^DTSTAMP[;:].*$/gmu, '');

/** What the items of a published calendar change in the cache of its collection; `undefined` when nothing. */
export function feedChange(collection: URL, items: readonly Pick<ImportItem, 'uid' | 'text'>[], known: ReadonlyMap<string, StoredObject>): StoreChange | undefined {
  const directory = new URL(`${hrefKey(collection)}/`);
  const upserts: StoredObject[] = [];
  const present = new Set<string>();
  for (const { uid, text } of items) {
    const { href } = new URL(`./${encodeURIComponent(uid)}.ics`, directory);
    const key = hrefKey(href);
    present.add(key);
    const before = known.get(key);
    if (before !== undefined && withoutStamp(before.text) === withoutStamp(text)) continue;
    // Views compare tags, not texts: a new text has a tag of its own.
    upserts.push({ url: href, etag: crypto.randomUUID(), text });
  }
  const removals = [...known.keys()].filter((key) => !present.has(key));
  return upserts.length === 0 && removals.length === 0 ? undefined : { upserts, removals };
}

/** What this browser knows of a published calendar, beside its events. */
export interface FeedRecord extends FeedValidators {
  /** The address that the rest is about. */
  readonly source: string;
  /** When its host last gave it, or said that it had not changed. */
  readonly fetchedAt?: number | undefined;
  /** How often its publisher asks to look, in seconds. */
  readonly refreshSeconds?: number | undefined;
  /** When it last could not be read, and why; gone with the next success. */
  readonly failedAt?: number | undefined;
  readonly failure?: FeedFailure | undefined;
  readonly status?: number | undefined;
}

/** The record kept for a calendar, if it is one and about this address. */
export function readFeedRecord(value: unknown, source: URL): FeedRecord {
  const fresh = { source: source.href };
  if (typeof value !== 'object' || value === null) return fresh;
  const record = value as Readonly<Record<string, unknown>>;
  if (record['source'] !== source.href) return fresh;
  const text = (name: string): string | undefined => (typeof record[name] === 'string' ? record[name] : undefined);
  const number = (name: string): number | undefined => (typeof record[name] === 'number' ? record[name] : undefined);
  const failure = text('failure');
  return {
    ...fresh,
    etag: text('etag'),
    lastModified: text('lastModified'),
    fetchedAt: number('fetchedAt'),
    refreshSeconds: number('refreshSeconds'),
    ...(isFailure(failure) ? { failure, failedAt: number('failedAt'), status: number('status') } : {}),
  };
}

const MINUTE_MS = 60_000;
/** R-DATA-62: no host is asked more often, whatever its calendar says. */
export const FEED_FLOOR_MS = 15 * MINUTE_MS;
/** For a calendar that does not say how often to look. */
const PRESET_MS = 60 * MINUTE_MS;
/** A calendar may say "every year": a mistake would then never be corrected here. */
const CEILING_MS = 7 * 24 * 60 * MINUTE_MS;

/** Whether it is time to ask the host again (R-DATA-62). */
export function feedIsDue({ fetchedAt, refreshSeconds, failure, failedAt }: FeedRecord, now: number): boolean {
  const last = failure === undefined ? fetchedAt : failedAt;
  if (last === undefined || last > now) return true;
  const wanted = refreshSeconds === undefined ? PRESET_MS : Math.min(refreshSeconds * 1000, CEILING_MS);
  return now - last >= (failure === undefined ? Math.max(wanted, FEED_FLOOR_MS) : FEED_FLOOR_MS);
}
