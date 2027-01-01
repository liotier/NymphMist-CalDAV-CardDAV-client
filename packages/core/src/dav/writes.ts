// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The write protocol that contacts and events share (3.5, 5.5), whatever an
 * object holds. An edit is written under the entity tag of the version it
 * started from (R-PROTO-31). When someone else wrote meanwhile (412), the
 * newer version is fetched and the edit applied to it (R-UX-2, R-UX-3), or
 * the caller is told why it cannot be, and nothing is written (R-UX-4,
 * R-UX-6). A deletion or a move refused with 412 is made again only if the
 * object is as the user saw it (R-UX-7, R-PROTO-34).
 */

import type { StoredObject } from '../sync/store.js';
import { DavError } from './errors.js';
import { createObject, deleteObject, EXTENSIONS, moveObject, readObject, recreateObject, updateObject, type ObjectType, type ReadOptions, type Written, type WriteOptions } from './objects.js';
import type { DavTransport } from './transport.js';

/** How many times a save follows a version that keeps changing before it gives up. */
export const SAVE_ATTEMPTS = 3;

/** An edit applied to one version of an object. */
export type Applied<Refusal> =
  | { readonly status: 'write'; readonly text: string }
  /** That version already holds everything the edit did. */
  | { readonly status: 'unchanged' }
  /** Nothing can be written without the user: conflicts, for instance. */
  | { readonly status: 'refused'; readonly refusal: Refusal };

export type VersionOutcome<Refusal> =
  | {
      /** Written and read back (R-PROTO-32), or written but not read back: `written.status` is then `stale`. */
      readonly status: 'saved';
      readonly written: Written;
      /** Someone else's changes were merged into the edit (R-UX-3). */
      readonly merged: boolean;
      /** The version that it replaced; none when a former attempt, whose answer was lost, had written it. */
      readonly over?: StoredObject;
    }
  | {
      /** Nothing was written. `theirs` is the version the refusal is about. */
      readonly status: 'refused';
      readonly theirs: StoredObject;
      readonly refusal: Refusal;
    }
  /** Deleted on the server meanwhile: re-create it or discard the edit (R-UX-5). */
  | { readonly status: 'deleted' };

export interface VersionEdit<Refusal> {
  readonly type: ObjectType;
  /** The version the edit started from. */
  readonly base: StoredObject;
  /** The newer version that the user's choices were made on; the base when nobody else wrote. */
  readonly theirs?: StoredObject | undefined;
  /** Applies the edit to a version; `merged` when that version is not the base. */
  readonly apply: (target: StoredObject, merged: boolean) => Applied<Refusal>;
}

/**
 * The user's choices that still hold on a version newer than the one they
 * were made on (R-UX-4). "theirs" gives up the user's own change, whatever
 * the other version becomes. "mine" and "both" were said of a value that the
 * user saw: where another has taken its place, they fall, and the user is
 * asked again, else a value nobody chose against would go (R-UX-6).
 *
 * @param seen the conflicts of the version that the choices were made on
 * @param now those of the newer version
 * @param same whether two conflicts of one operation show the same other value
 */
export function standingChoices<Choice extends string, Conflict extends { readonly operation: number }>(
  choices: ReadonlyMap<number, Choice>,
  seen: readonly Conflict[],
  now: readonly Conflict[],
  same: (a: Conflict, b: Conflict) => boolean,
): ReadonlyMap<number, Choice> {
  const known = new Map(seen.map((conflict) => [conflict.operation, conflict]));
  const fallen = new Set(
    now.flatMap((conflict) => {
      const before = known.get(conflict.operation);
      return before !== undefined && same(before, conflict) ? [] : [conflict.operation];
    }),
  );
  return new Map([...choices].filter(([operation, choice]) => choice === 'theirs' || !fallen.has(operation)));
}

export function isPreconditionFailed(error: unknown): boolean {
  return error instanceof DavError && error.kind === 'precondition-failed';
}

/** The server's current version, or `undefined` when it was deleted. */
export async function currentObject(transport: DavTransport, type: ObjectType, url: string, options: ReadOptions): Promise<StoredObject | undefined> {
  try {
    return await readObject(transport, type, url, options);
  } catch (error) {
    if (error instanceof DavError && error.kind === 'not-found') return undefined;
    throw error;
  }
}

const plain = (text: string): string => text.replaceAll('\r\n', '\n').trimEnd();

/** Whether two texts of an object say the same: an XML parser takes the carriage returns away (XML 1.0 section 2.11), a GET keeps them. */
export function sameText(a: string, b: string): boolean {
  return a === b || plain(a) === plain(b);
}

export type VersionAnswer<Result> =
  | { readonly status: 'done'; readonly result: Result }
  /** Someone else changed it meanwhile: nothing was done; the user sees this version and confirms again (R-UX-7). */
  | { readonly status: 'changed'; readonly current: StoredObject }
  | { readonly status: 'gone' };

/**
 * Runs `request` under the entity tag of the version of an object the user
 * saw, and of no other (R-UX-7). When it is refused although the object says
 * the same, the tag was not the server's own: a proxy had altered it on its
 * way (3.8), and the request is made again under the one the server tells.
 */
export async function onVersion<Result>(
  transport: DavTransport,
  type: ObjectType,
  object: StoredObject,
  request: (version: StoredObject) => Promise<Result>,
  options: ReadOptions = {},
): Promise<VersionAnswer<Result>> {
  let version = object;
  for (let attempt = 1; ; attempt++) {
    let refusal: unknown;
    try {
      return { status: 'done', result: await request(version) };
    } catch (error) {
      if (!isPreconditionFailed(error) || object.etag === '') throw error;
      refusal = error;
    }
    const current = await currentObject(transport, type, object.url, options);
    if (current === undefined) return { status: 'gone' };
    if (!sameText(current.text, object.text)) return { status: 'changed', current };
    if (attempt === SAVE_ATTEMPTS || current.etag === version.etag) throw refusal;
    version = current;
  }
}

/** The failure of a save that followed too many versions. */
export function keepsChanging(url: string): DavError {
  return new DavError('precondition-failed', `The object changed ${String(SAVE_ATTEMPTS)} times while it was being saved`, { url, method: 'PUT', status: 412 });
}

/**
 * Writes an edit: on its base, or on the newer version its choices were made
 * on, following later versions up to {@link SAVE_ATTEMPTS} times.
 *
 * @throws DavError when the server refuses, cannot be reached, or the
 *   version keeps changing
 */
export async function saveVersion<Refusal>(transport: DavTransport, edit: VersionEdit<Refusal>, options: WriteOptions = {}): Promise<VersionOutcome<Refusal>> {
  let target = edit.theirs ?? edit.base;
  for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt++) {
    const merged = !sameText(target.text, edit.base.text);
    const applied = edit.apply(target, merged);
    if (applied.status === 'refused') return { status: 'refused', theirs: target, refusal: applied.refusal };
    // Without a choice of the user's, it most likely holds the edit because a former attempt wrote it, whose answer was lost.
    if (applied.status === 'unchanged') return { status: 'saved', written: { status: 'stored', object: target }, merged: merged && edit.theirs !== undefined };
    try {
      return { status: 'saved', written: await updateObject(transport, target, edit.type, applied.text, options), merged, over: target };
    } catch (error) {
      if (!isPreconditionFailed(error) || target.etag === '') throw error;
    }
    const newer = await currentObject(transport, edit.type, target.url, options);
    if (newer === undefined) return { status: 'deleted' };
    target = newer;
  }
  throw keepsChanging(edit.base.url);
}

/**
 * Writes the edit of an object deleted meanwhile at its former address
 * (R-UX-5). Someone may have re-created it in between: the save then
 * continues as a merge into that version.
 */
export async function recreateVersion<Refusal>(transport: DavTransport, edit: VersionEdit<Refusal>, options: WriteOptions = {}): Promise<VersionOutcome<Refusal>> {
  const applied = edit.apply(edit.base, false);
  if (applied.status === 'refused') return { status: 'refused', theirs: edit.base, refusal: applied.refusal };
  const text = applied.status === 'write' ? applied.text : edit.base.text;
  try {
    return { status: 'saved', written: await recreateObject(transport, edit.base.url, edit.type, text, options), merged: false };
  } catch (error) {
    if (!isPreconditionFailed(error)) throw error;
  }
  const newer = await currentObject(transport, edit.type, edit.base.url, options);
  if (newer === undefined) {
    throw new DavError('precondition-failed', 'The address is taken, yet nothing can be read there', { url: edit.base.url, method: 'PUT', status: 412 });
  }
  return saveVersion(transport, { ...edit, theirs: newer }, options);
}

/**
 * Creates an object under a name drawn once for it, its UID too (R-PROTO-30).
 * Created again after a failure that left no answer, it finds at that
 * address what the first attempt wrote, and writes over it, not beside it.
 */
export async function createVersion(transport: DavTransport, type: ObjectType, collection: string | URL, id: string, text: string, options: WriteOptions = {}): Promise<Written> {
  const parent = transport.resolve(collection);
  if (!parent.pathname.endsWith('/')) parent.pathname += '/';
  const url = new URL(`${encodeURIComponent(id)}${EXTENSIONS[type]}`, parent);
  try {
    return await recreateObject(transport, url, type, text, options);
  } catch (error) {
    if (!isPreconditionFailed(error)) throw error;
  }
  const former = await currentObject(transport, type, url.href, options);
  return former === undefined ? recreateObject(transport, url, type, text, options) : updateObject(transport, former, type, text, options);
}

/** How a deletion ended. */
export type DeleteOutcome =
  | { readonly status: 'deleted' }
  /** Someone else changed it meanwhile: nothing was deleted; the user sees this version and confirms again (R-UX-7). */
  | { readonly status: 'changed'; readonly current: StoredObject };

export interface DeleteOptions extends ReadOptions {
  /** `false` asks a scheduling server not to tell the organiser (RFC 6638 section 8.1, R-PROTO-38). */
  readonly scheduleReply?: boolean;
}

/** Deletes the version of an object the user saw, and no other (R-PROTO-33, R-UX-7). */
export async function deleteVersion(transport: DavTransport, type: ObjectType, object: StoredObject, options: DeleteOptions = {}): Promise<DeleteOutcome> {
  const answer = await onVersion(transport, type, object, (version) => deleteObject(transport, version, options), options);
  return answer.status === 'changed' ? answer : { status: 'deleted' };
}

/** How a move ended (R-PROTO-34). Failures that left both collections unchanged are thrown as `DavError`. */
export type MoveOutcome =
  /** In the target only; `copied` when the server does not move objects and it was copied, then deleted. */
  | { readonly status: 'moved'; readonly written: Written; readonly copied: boolean }
  /** Copied to the target, but the source could not be deleted: both collections hold it (a partial failure). */
  | { readonly status: 'copied'; readonly written: Written; readonly cause: DavError }
  /** Someone else changed it meanwhile: nothing was moved; the user sees this version and confirms again (R-UX-7). */
  | { readonly status: 'changed'; readonly current: StoredObject }
  /** Someone else deleted it meanwhile: there is nothing to move. */
  | { readonly status: 'gone' };

/**
 * The statuses with which a server says that it does not move objects, or
 * not there: 405 and 501 (the method), 502 (RFC 4918 section 9.9.4: the
 * destination is "on another sub-section of the same server namespace"),
 * and 400, from a server older than RFC 4918 that takes no absolute path as
 * `Destination`. The move is then made by a copy and a deletion.
 */
export const MOVE_FALLBACK_STATUSES: ReadonlySet<number> = new Set([400, 405, 501, 502]);

export interface MoveOptions extends WriteOptions {
  /** Draws a resource name when the object's own is taken in the target; `crypto.randomUUID()` by default. */
  readonly name?: () => string;
}

/** An object as its server had it: read from XML, its lines have lost their carriage returns ([XML 1.0 section 2.11](https://www.w3.org/TR/xml/#sec-line-ends)). */
export function withLineEnds(text: string): string {
  return text.replace(/\r\n|\r|\n/gu, '\r\n');
}

/** The last segment of a member URL, as sent (still percent-encoded). */
function memberName(url: URL): string {
  return url.pathname.slice(url.pathname.lastIndexOf('/') + 1);
}

/**
 * Moves the version of an object the user saw to another collection of the
 * same account (R-PROTO-34): `MOVE` under its own name, or a fresh one when
 * that name is taken in the target. A 412 is told apart by reading the
 * object again: changed or deleted meanwhile, nothing is moved; the same
 * under another entity tag, that one is used; the same altogether, the name
 * was taken. A server that does not move objects gets a copy
 * (`PUT` with `If-None-Match: *`, the same text and UID) then a deletion
 * under the entity tag; the source is never deleted before the copy
 * succeeded, and a failed deletion is reported, not hidden.
 *
 * @throws DavError when the server refuses, for instance a target that
 *   already holds the UID (409), which leaves both collections unchanged
 */
export async function moveVersion(transport: DavTransport, type: ObjectType, object: StoredObject, collection: string | URL, options: MoveOptions = {}): Promise<MoveOutcome> {
  const source = transport.resolve(object.url);
  const target = transport.resolve(collection);
  if (!target.pathname.endsWith('/')) target.pathname += '/';
  if (source.pathname.startsWith(target.pathname) && !source.pathname.slice(target.pathname.length).includes('/')) {
    throw new DavError('conflict', 'The object is already in this collection', { url: target.href, method: 'MOVE' });
  }
  const fresh = options.name ?? (() => crypto.randomUUID());
  let name = memberName(source);
  let version = object;
  for (let names = 1; names <= 3; ) {
    try {
      const written = await moveObject(transport, type, version, new URL(name, target), options);
      return { status: 'moved', written, copied: false };
    } catch (error) {
      if (!(error instanceof DavError)) throw error;
      if (error.status !== undefined && MOVE_FALLBACK_STATUSES.has(error.status)) return copyThenDelete(transport, type, version, target, options);
      if (error.kind === 'not-found') return { status: 'gone' };
      if (!isPreconditionFailed(error) || object.etag === '') throw error;
    }
    const current = await currentObject(transport, type, object.url, options);
    if (current === undefined) return { status: 'gone' };
    if (!sameText(current.text, object.text)) return { status: 'changed', current };
    if (version === object && current.etag !== version.etag) {
      version = current;
      continue;
    }
    name = `${encodeURIComponent(fresh())}${EXTENSIONS[type]}`;
    names++;
  }
  throw new DavError('precondition-failed', 'Three names were all taken in the target', { url: target.href, method: 'MOVE', status: 412 });
}

/**
 * Moves an object back to the address it had, which must be free still
 * (R-UX-8): by a copy and a deletion where the server does not move objects.
 *
 * @throws DavError 412 when the object changed since, or the address is
 *   taken, which leaves everything as it is
 */
export async function moveBack(transport: DavTransport, type: ObjectType, object: StoredObject, url: string, options: WriteOptions = {}): Promise<Written> {
  try {
    return await moveObject(transport, type, object, url, options);
  } catch (error) {
    if (!(error instanceof DavError) || error.status === undefined || !MOVE_FALLBACK_STATUSES.has(error.status)) throw error;
  }
  const written = await recreateObject(transport, url, type, withLineEnds(object.text), options);
  try {
    await deleteObject(transport, object, options);
  } catch (error) {
    // Never two of them, if it can be helped.
    if (written.status === 'stored') await deleteObject(transport, written.object, options).catch(() => undefined);
    throw error;
  }
  return written;
}

async function copyThenDelete(transport: DavTransport, type: ObjectType, object: StoredObject, target: URL, options: MoveOptions): Promise<MoveOutcome> {
  const written = await createObject(transport, target, type, withLineEnds(object.text), {
    vcard: options.vcard,
    maxResourceSize: options.maxResourceSize,
    ...(options.signal === undefined ? {} : { signal: options.signal }),
    ...(options.name === undefined ? {} : { name: options.name }),
  });
  try {
    const { status } = await deleteVersion(transport, type, object, { vcard: options.vcard, ...(options.signal === undefined ? {} : { signal: options.signal }) });
    if (status === 'deleted') return { status: 'moved', written, copied: true };
    return { status: 'copied', written, cause: new DavError('precondition-failed', 'The object changed while it was copied', { url: object.url, method: 'DELETE', status: 412 }) };
  } catch (error) {
    if (!(error instanceof DavError) || error.kind === 'aborted') throw error;
    return { status: 'copied', written, cause: error };
  }
}
