// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// One calendar fetched from a host that a user named (R-SEC-31). The address
// that a name stands for is checked when the connection is made, by the very
// lookup that makes it, at every redirect: what was checked is what is
// connected to, and a name that changes its mind in between (DNS rebinding)
// gains nothing.

import { lookup as systemLookup, type LookupAddress, type LookupOptions } from 'node:dns';
import { request as httpRequest, type IncomingMessage, type OutgoingHttpHeaders } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { isIP, type LookupFunction } from 'node:net';
import { pipeline, type Readable } from 'node:stream';
import { createGunzip } from 'node:zlib';
import { isPublicAddress } from './addresses.js';
import type { FeedOptions } from './options.js';

/**
 * Why a calendar was not fetched. `address`: not an address to fetch;
 * `scheme`, `port`: one that only the administrator can allow; `private`: a
 * host that is not on the public Internet; `status`: the host answered with
 * another status; the rest as it says.
 */
export type FeedFailure = 'address' | 'scheme' | 'port' | 'private' | 'unreachable' | 'timeout' | 'status' | 'redirects' | 'too-large' | 'not-a-calendar' | 'busy';

export class FeedError extends Error {
  readonly code: FeedFailure;
  /** What the host answered, for `status`. */
  readonly status: number | undefined;

  constructor(code: FeedFailure, message: string, options: ErrorOptions & { readonly status?: number } = {}) {
    super(message, options);
    this.name = 'FeedError';
    this.code = code;
    this.status = options.status;
  }
}

/** What the browser has from the last time, to be told that nothing changed. */
export interface Validators {
  readonly etag?: string | undefined;
  readonly lastModified?: string | undefined;
}

export type Feed = (
  | {
      readonly body: Buffer;
      /** What the host says that the calendar is encoded in, if it does (RFC 5545 section 3.1.4). */
      readonly charset: string | undefined;
    }
  | { readonly body: undefined }
) &
  Validators;

const MAX_REDIRECTS = 5;
const REDIRECTS: ReadonlySet<number> = new Set([301, 302, 303, 307, 308]);
const LONGEST_ADDRESS = 4096;
/** What a calendar begins with, read byte by byte: perhaps a byte order mark first. */
const BEGINNING = /^(?:\u{EF}\u{BB}\u{BF})?\s*BEGIN:VCALENDAR\s/iu;
/** More than any blank space before a calendar that begins at all. */
const ENOUGH_TO_TELL = 1024;

/**
 * The address to fetch, as the user's browser wrote it.
 *
 * @throws FeedError when it is none, or holds credentials: they would be
 *   forwarded to a host that nobody checked, and written in its logs
 */
export function readAddress(text: string): URL {
  const url = text.length <= LONGEST_ADDRESS && URL.canParse(text) ? new URL(text) : undefined;
  if (url === undefined || !/^https?:$/u.test(url.protocol)) throw new FeedError('address', 'Not the address of a calendar');
  if (url.username !== '' || url.password !== '') throw new FeedError('address', 'An address with credentials');
  url.hash = '';
  return url;
}

function redirected(location: string, from: URL): URL {
  try {
    return readAddress(new URL(location, from).href);
  } catch (error) {
    throw new FeedError('redirects', 'A redirect to what cannot be fetched', { cause: error });
  }
}

function checkAddress(url: URL, options: FeedOptions): void {
  if (options.trusted.has(url.origin)) return;
  if (url.protocol !== 'https:' && !options.http) throw new FeedError('scheme', 'Only https is allowed');
  if (url.port !== '') throw new FeedError('port', 'Only the usual port is allowed');
  // A host that is an address goes through no lookup.
  const host = url.hostname.replace(/^\[|\]$/gu, '');
  if (isIP(host) !== 0 && !isPublicAddress(host)) throw new FeedError('private', 'The host is not on the public Internet');
}

type SystemLookup = (name: string, options: LookupOptions & { readonly all: true }, done: (error: Error | null, addresses: LookupAddress[]) => void) => void;

/** The system's lookup, reduced to public addresses. */
export function publicLookup(resolve: SystemLookup = systemLookup): LookupFunction {
  return (name, options, done) => {
    resolve(name, { ...options, all: true }, (error, addresses) => {
      const allowed = error === null ? addresses.filter(({ address }) => isPublicAddress(address)) : [];
      const [first] = allowed;
      if (first === undefined) done(error ?? new FeedError('private', 'The host is not on the public Internet'), '');
      else if (options.all === true) done(null, allowed);
      else done(null, first.address, first.family);
    });
  };
}

function get(url: URL, headers: OutgoingHttpHeaders, options: FeedOptions, signal: AbortSignal): Promise<IncomingMessage> {
  const request = url.protocol === 'https:' ? httpsRequest : httpRequest;
  const restricted = options.trusted.has(url.origin) ? {} : { lookup: publicLookup() };
  return new Promise((resolve, reject) => {
    request(url, { method: 'GET', agent: false, headers, signal, ...restricted }).once('response', resolve).once('error', reject).end();
  });
}

/** The content, decompressed, within the limit, once it is known to be a calendar. */
async function contentOf(response: IncomingMessage, maxBytes: number): Promise<Buffer> {
  const encoding = response.headers['content-encoding']?.trim().toLowerCase() ?? '';
  if (!['', 'identity', 'gzip', 'x-gzip'].includes(encoding)) throw new FeedError('not-a-calendar', `An encoding that was not asked for: ${encoding}`);
  const plain: Readable = encoding.endsWith('gzip') ? pipeline(response, createGunzip(), () => undefined) : response;
  const chunks: Buffer[] = [];
  let bytes = 0;
  let checked = false;
  for await (const chunk of plain as AsyncIterable<Buffer>) {
    chunks.push(chunk);
    bytes += chunk.length;
    if (bytes > maxBytes) throw new FeedError('too-large', `More than ${String(maxBytes)} bytes`);
    if (!checked && bytes >= ENOUGH_TO_TELL) {
      checkBeginning(Buffer.concat(chunks));
      checked = true;
    }
  }
  const content = Buffer.concat(chunks);
  if (!checked) checkBeginning(content);
  return content;
}

function checkBeginning(content: Buffer): void {
  if (!BEGINNING.test(content.subarray(0, ENOUGH_TO_TELL).toString('latin1'))) throw new FeedError('not-a-calendar', 'The content is no calendar');
}

const CHARSET = /;\s*charset\s*=\s*"?([\w.+-]{1,40})"?\s*(?:;|$)/iu;

const PASSED_ON = /^[\x20-\x7e]{1,1024}$/u;
const passedOn = (value: string | undefined): string | undefined => (value !== undefined && PASSED_ON.test(value) ? value : undefined);

/**
 * Fetches a calendar, or learns that it has not changed.
 *
 * @throws FeedError saying why it could not
 */
export async function fetchFeed(address: URL, known: Validators, options: FeedOptions, stop?: AbortSignal): Promise<Feed> {
  const timeout = AbortSignal.timeout(options.timeoutMs);
  const signal = stop === undefined ? timeout : AbortSignal.any([timeout, stop]);
  const [etag, lastModified] = [passedOn(known.etag), passedOn(known.lastModified)];
  const headers = {
    Accept: 'text/calendar, */*;q=0.1',
    'Accept-Encoding': 'gzip',
    'User-Agent': 'NymphMist-feed-fetcher (https://github.com/liotier/NymphMist-CalDAV-CardDAV-client)',
    ...(etag === undefined ? {} : { 'If-None-Match': etag }),
    ...(lastModified === undefined ? {} : { 'If-Modified-Since': lastModified }),
  };
  let response: IncomingMessage | undefined;
  try {
    let url = address;
    for (let redirects = 0; ; redirects += 1) {
      checkAddress(url, options);
      response = await get(url, headers, options, signal);
      const status = response.statusCode ?? 0;
      const { location } = response.headers;
      if (REDIRECTS.has(status) && location !== undefined) {
        if (redirects === MAX_REDIRECTS) throw new FeedError('redirects', 'Too many redirects');
        response.destroy();
        url = redirected(location, url);
        continue;
      }
      const validators = { etag: passedOn(response.headers.etag), lastModified: passedOn(response.headers['last-modified']) };
      if (status === 304 && (etag !== undefined || lastModified !== undefined)) return { body: undefined, ...validators };
      if (status !== 200) throw new FeedError('status', `The host answered ${String(status)}`, { status });
      const [, charset] = CHARSET.exec(response.headers['content-type'] ?? '') ?? [];
      return { body: await contentOf(response, options.maxBytes), charset, ...validators };
    }
  } catch (error) {
    if (error instanceof FeedError) throw error;
    if (timeout.aborted) throw new FeedError('timeout', `Nothing within ${String(options.timeoutMs)} ms`, { cause: error });
    throw new FeedError('unreachable', error instanceof Error ? error.message : String(error), { cause: error });
  } finally {
    response?.destroy();
  }
}
