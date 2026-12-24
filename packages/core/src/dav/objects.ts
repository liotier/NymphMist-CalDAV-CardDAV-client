// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Writes of single objects (3.5): creation under a fresh name, update,
 * deletion and move under the stored entity tag, and the read that follows
 * every write, whose text and entity tag are what is stored (R-PROTO-30 to
 * R-PROTO-36).
 */

import { DavError, kindForStatus } from './errors.js';
import type { DavResponse, DavTransport } from './transport.js';
import type { StoredObject } from '../sync/store.js';

export type ObjectType = 'vcard' | 'icalendar';

const CONTENT_TYPES: Readonly<Record<ObjectType, string>> = {
  vcard: 'text/vcard; charset=utf-8',
  icalendar: 'text/calendar; charset=utf-8',
};
/** The extension of a resource name (R-PROTO-30). */
export const EXTENSIONS: Readonly<Record<ObjectType, string>> = { vcard: '.vcf', icalendar: '.ics' };
const encoder = new TextEncoder();

/** How an object is read. */
export interface ReadOptions {
  readonly signal?: AbortSignal;
  /** The `Accept` header: the vCard version asked for (R-DATA-10, `vcardAccept`). */
  readonly accept?: string | undefined;
}

export interface WriteOptions extends ReadOptions {
  /** The collection's `max-resource-size`, checked before sending (R-PROTO-35). */
  readonly maxResourceSize?: number | undefined;
}

export interface CreateOptions extends WriteOptions {
  /** Draws a resource name, without extension; `crypto.randomUUID()` by default (R-PROTO-30). */
  readonly name?: () => string;
}

/**
 * What a write left: the object as read back (R-PROTO-32), or, when that
 * read failed, its URL only, to be marked stale until the next
 * synchronisation fetches it.
 */
export type Written = { readonly status: 'stored'; readonly object: StoredObject } | { readonly status: 'stale'; readonly url: string; readonly cause: DavError };

/** The URL of what a write left. */
export function writtenUrl(written: Written): string {
  return written.status === 'stored' ? written.object.url : written.url;
}

function failure(response: DavResponse): DavError {
  return new DavError(kindForStatus(response.status), `${response.method} answered ${String(response.status)}`, {
    url: response.url.href,
    method: response.method,
    status: response.status,
    contentType: response.contentType,
  });
}

function checkSize(text: string, options: WriteOptions, url: URL): void {
  const size = encoder.encode(text).length;
  if (options.maxResourceSize !== undefined && size > options.maxResourceSize) {
    throw new DavError('too-large', `The object (${String(size)} bytes) exceeds the collection's limit of ${String(options.maxResourceSize)} bytes`, {
      url: url.href,
      method: 'PUT',
    });
  }
}

/** Reads one object: its text and entity tag (R-PROTO-32). A missing ETag reads as an empty one, which the next synchronisation replaces. */
export async function fetchObject(transport: DavTransport, url: string | URL, options: ReadOptions = {}): Promise<StoredObject> {
  const response = await transport.request({
    method: 'GET',
    url,
    ...(options.accept === undefined ? {} : { headers: { Accept: options.accept } }),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
  if (response.status !== 200) throw failure(response);
  return { url: response.requestUrl.href, etag: response.headers.get('ETag') ?? '', text: response.text };
}

async function readBack(transport: DavTransport, url: URL, options: WriteOptions): Promise<Written> {
  try {
    return { status: 'stored', object: await fetchObject(transport, url, options) };
  } catch (error) {
    if (error instanceof DavError && error.kind !== 'aborted') return { status: 'stale', url: url.href, cause: error };
    throw error;
  }
}

/**
 * Writes a new object in a collection (R-PROTO-30): `PUT` to a fresh name
 * with `If-None-Match: *`, a new name when that one exists (412). Returns its
 * URL; the caller reads it back (R-PROTO-32).
 */
export async function putNew(transport: DavTransport, collection: string | URL, type: ObjectType, text: string, options: CreateOptions = {}): Promise<URL> {
  const base = transport.resolve(collection);
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  const name = options.name ?? (() => crypto.randomUUID());
  for (let attempt = 0; attempt < 3; attempt++) {
    const url = new URL(`${encodeURIComponent(name())}${EXTENSIONS[type]}`, base);
    checkSize(text, options, url);
    const response = await transport.request({
      method: 'PUT',
      url,
      body: text,
      contentType: CONTENT_TYPES[type],
      headers: { 'If-None-Match': '*' },
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    });
    if (response.status === 412) continue;
    if (response.status !== 201 && response.status !== 204 && response.status !== 200) throw failure(response);
    return url;
  }
  throw new DavError('precondition-failed', 'Three fresh names were all taken', { url: base.href, method: 'PUT', status: 412 });
}

/** Creates an object in a collection (`putNew`), then reads it back. */
export async function createObject(
  transport: DavTransport,
  collection: string | URL,
  type: ObjectType,
  text: string,
  options: CreateOptions = {},
): Promise<Written> {
  return readBack(transport, await putNew(transport, collection, type, text, options), options);
}

/**
 * Writes an object over the version known (R-PROTO-31): `PUT` with `If-Match`
 * on its entity tag. Returns its URL; the caller reads it back (R-PROTO-32).
 */
export async function putOver(transport: DavTransport, object: StoredObject, type: ObjectType, text: string, options: WriteOptions = {}): Promise<URL> {
  const url = transport.resolve(object.url);
  checkSize(text, options, url);
  if (object.etag === '') {
    throw new DavError('precondition-failed', 'The stored object has no entity tag: it must be read again first', { url: url.href, method: 'PUT' });
  }
  const response = await transport.request({
    method: 'PUT',
    url,
    body: text,
    contentType: CONTENT_TYPES[type],
    headers: { 'If-Match': object.etag },
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
  if (response.status !== 200 && response.status !== 201 && response.status !== 204) throw failure(response);
  return url;
}

/**
 * Updates an object (`putOver`), then reads it back. A 412 throws
 * `precondition-failed`: someone else changed or deleted the object, and the
 * conflict flow starts (5.5).
 */
export async function updateObject(transport: DavTransport, object: StoredObject, type: ObjectType, text: string, options: WriteOptions = {}): Promise<Written> {
  return readBack(transport, await putOver(transport, object, type, text, options), options);
}

/**
 * Re-creates an object that someone else deleted while it was edited
 * (R-UX-5): `PUT` to its former URL with `If-None-Match: *`.
 */
export async function recreateObject(transport: DavTransport, url: string | URL, type: ObjectType, text: string, options: WriteOptions = {}): Promise<Written> {
  const target = transport.resolve(url);
  checkSize(text, options, target);
  const response = await transport.request({
    method: 'PUT',
    url: target,
    body: text,
    contentType: CONTENT_TYPES[type],
    headers: { 'If-None-Match': '*' },
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
  if (response.status !== 201 && response.status !== 204 && response.status !== 200) throw failure(response);
  return readBack(transport, target, options);
}

/**
 * Deletes an object (R-PROTO-33): `DELETE` with `If-Match`. A 412 throws
 * `precondition-failed`; an object already gone (404) counts as deleted.
 * `scheduleReply: false` asks a scheduling server not to send the organiser
 * the refusal that deleting an invitation stands for (RFC 6638 section 8.1).
 */
export async function deleteObject(
  transport: DavTransport,
  object: StoredObject,
  options: { readonly signal?: AbortSignal; readonly scheduleReply?: boolean } = {},
): Promise<void> {
  const url = transport.resolve(object.url);
  if (object.etag === '') {
    throw new DavError('precondition-failed', 'The stored object has no entity tag: it must be read again first', { url: url.href, method: 'DELETE' });
  }
  const response = await transport.request({
    method: 'DELETE',
    url,
    headers: { 'If-Match': object.etag, ...(options.scheduleReply === false ? { 'Schedule-Reply': 'F' } : {}) },
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
  if (response.status === 404 || response.status === 410) return;
  if (response.status !== 200 && response.status !== 204) throw failure(response);
}

/**
 * Moves an object to `destination`, another member URL on the DAV origin
 * (R-PROTO-34): `MOVE` with `Overwrite: F` and `If-Match` on the stored
 * entity tag, then the read back of the destination.
 *
 * @throws DavError with the status of a refusal: 412 when the object changed
 *   or the destination is taken, which only the caller can tell apart; 405,
 *   501 or 502 when the server does not move objects there
 */
export async function moveObject(transport: DavTransport, object: StoredObject, destination: string | URL, options: WriteOptions = {}): Promise<Written> {
  const url = transport.resolve(object.url);
  const target = transport.resolve(destination);
  if (object.etag === '') {
    throw new DavError('precondition-failed', 'The stored object has no entity tag: it must be read again first', { url: url.href, method: 'MOVE' });
  }
  const response = await transport.request({
    method: 'MOVE',
    url,
    headers: { Destination: target.href, Overwrite: 'F', 'If-Match': object.etag },
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
  if (response.status !== 201 && response.status !== 204) throw failure(response);
  return readBack(transport, target, options);
}
