// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The write protocol that contacts and events share (3.5, 5.5), whatever an
 * object holds. An edit is written under the entity tag of the version it
 * started from (R-PROTO-31). When someone else wrote meanwhile (412), the
 * newer version is fetched and the edit applied to it (R-UX-2, R-UX-3), or
 * the caller is told why it cannot be, and nothing is written (R-UX-4,
 * R-UX-6). A deletion refused with 412 is not retried (R-UX-7); nor is a
 * move (R-PROTO-34).
 */

import type { StoredObject } from '../sync/store.js';
import { DavError } from './errors.js';
import { createObject, deleteObject, EXTENSIONS, fetchObject, moveObject, recreateObject, updateObject, type ObjectType, type ReadOptions, type Written, type WriteOptions } from './objects.js';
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
export async function currentObject(transport: DavTransport, url: string, options: ReadOptions): Promise<StoredObject | undefined> {
  try {
    return await fetchObject(transport, url, options);
  } catch (error) {
    if (error instanceof DavError && error.kind === 'not-found') return undefined;
    throw error;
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
    const merged = target.etag !== edit.base.etag || target.text !== edit.base.text;
    const applied = edit.apply(target, merged);
    if (applied.status === 'refused') return { status: 'refused', theirs: target, refusal: applied.refusal };
    if (applied.status === 'unchanged') return { status: 'saved', written: { status: 'stored', object: target }, merged };
    try {
      return { status: 'saved', written: await updateObject(transport, target, edit.type, applied.text, options), merged };
    } catch (error) {
      if (!isPreconditionFailed(error) || target.etag === '') throw error;
    }
    const newer = await currentObject(transport, target.url, options);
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
  const newer = await currentObject(transport, edit.base.url, options);
  if (newer === undefined) {
    throw new DavError('precondition-failed', 'The address is taken, yet nothing can be read there', { url: edit.base.url, method: 'PUT', status: 412 });
  }
  return saveVersion(transport, { ...edit, theirs: newer }, options);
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
export async function deleteVersion(transport: DavTransport, object: StoredObject, options: DeleteOptions = {}): Promise<DeleteOutcome> {
  try {
    await deleteObject(transport, object, options);
    return { status: 'deleted' };
  } catch (error) {
    if (!isPreconditionFailed(error) || object.etag === '') throw error;
  }
  const newer = await currentObject(transport, object.url, options);
  return newer === undefined ? { status: 'deleted' } : { status: 'changed', current: newer };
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

/** The last segment of a member URL, as sent (still percent-encoded). */
function memberName(url: URL): string {
  return url.pathname.slice(url.pathname.lastIndexOf('/') + 1);
}

/**
 * Moves the version of an object the user saw to another collection of the
 * same account (R-PROTO-34): `MOVE` under its own name, or a fresh one when
 * that name is taken in the target. A 412 is told apart by reading the
 * object again: changed or deleted meanwhile, nothing is moved; unchanged,
 * the name was taken. A server that does not move objects gets a copy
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
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const written = await moveObject(transport, object, new URL(name, target), options);
      return { status: 'moved', written, copied: false };
    } catch (error) {
      if (!(error instanceof DavError)) throw error;
      if (error.status !== undefined && MOVE_FALLBACK_STATUSES.has(error.status)) return copyThenDelete(transport, type, object, target, options);
      if (error.kind === 'not-found') return { status: 'gone' };
      if (!isPreconditionFailed(error) || object.etag === '') throw error;
    }
    const newer = await currentObject(transport, object.url, options);
    if (newer === undefined) return { status: 'gone' };
    // A server that sends no ETag with GET: the text tells.
    if (newer.etag === '' ? newer.text !== object.text : newer.etag !== object.etag) return { status: 'changed', current: newer };
    name = `${encodeURIComponent(fresh())}${EXTENSIONS[type]}`;
  }
  throw new DavError('precondition-failed', 'Three names were all taken in the target', { url: target.href, method: 'MOVE', status: 412 });
}

async function copyThenDelete(transport: DavTransport, type: ObjectType, object: StoredObject, target: URL, options: MoveOptions): Promise<MoveOutcome> {
  const written = await createObject(transport, target, type, object.text, {
    accept: options.accept,
    maxResourceSize: options.maxResourceSize,
    ...(options.signal === undefined ? {} : { signal: options.signal }),
    ...(options.name === undefined ? {} : { name: options.name }),
  });
  try {
    await deleteObject(transport, object, options.signal === undefined ? {} : { signal: options.signal });
    return { status: 'moved', written, copied: true };
  } catch (error) {
    if (!(error instanceof DavError) || error.kind === 'aborted') throw error;
    return { status: 'copied', written, cause: error };
  }
}
