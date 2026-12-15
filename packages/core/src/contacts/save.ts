// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Saving an edited contact (3.5, 5.5): the edit is written under the entity
 * tag of the version it started from (R-PROTO-31). When someone else wrote
 * meanwhile (412), the newer version is fetched and the edit replayed on it
 * (R-UX-2): without conflict, the merge is written at once (R-UX-3); with
 * conflicts, nothing is written until the user has chosen (R-UX-4, R-UX-6);
 * when the contact was deleted meanwhile, the user may re-create it
 * (R-UX-5). A deletion refused with 412 is not retried (R-UX-7).
 */

import { DavError } from '../dav/errors.js';
import { createObject, deleteObject, fetchObject, recreateObject, updateObject, type ReadOptions, type Written } from '../dav/objects.js';
import type { DavTransport } from '../dav/transport.js';
import { parseComponent, serialise } from '../model/content-line.js';
import type { StoredObject } from '../sync/store.js';
import { editContact, newContact, replay, stamp, type Choice, type Conflict, type DraftItem, type Operation, type WriteStamp } from './edit.js';

/** An edit on its way to the server (R-UX-1). */
export interface ContactEdit {
  /** The version the edit started from. */
  readonly base: StoredObject;
  readonly operations: readonly Operation[];
  /** The user's choices on conflicts so far, by operation index (R-UX-4). */
  readonly choices?: ReadonlyMap<number, Choice>;
  /**
   * The newer version that the choices were made on; the base when
   * nobody else wrote.
   */
  readonly theirs?: StoredObject;
}

/** How a save ended. Failures of the server or the network are thrown as `DavError`. */
export type SaveOutcome =
  | {
      /** Written and read back (R-PROTO-32), or written but not read back: `written.status` is then `stale`. */
      readonly status: 'saved';
      readonly written: Written;
      /** Someone else's changes were merged into the edit (R-UX-3). */
      readonly merged: boolean;
    }
  | {
      /** Nothing was written: the user must choose (R-UX-4). `theirs` is the version the conflicts are about. */
      readonly status: 'conflict';
      readonly theirs: StoredObject;
      readonly conflicts: readonly Conflict[];
    }
  | {
      /** Deleted on the server meanwhile: re-create it or discard the edit (R-UX-5). */
      readonly status: 'deleted';
    };

export interface SaveOptions extends ReadOptions {
  readonly maxResourceSize?: number | undefined;
}

/** How many times a save follows a version that keeps changing before it gives up. */
export const SAVE_ATTEMPTS = 3;

function isPreconditionFailed(error: unknown): boolean {
  return error instanceof DavError && error.kind === 'precondition-failed';
}

/** The server's current version, or `undefined` when it was deleted. */
async function current(transport: DavTransport, url: string, options: ReadOptions): Promise<StoredObject | undefined> {
  try {
    return await fetchObject(transport, url, options);
  } catch (error) {
    if (error instanceof DavError && error.kind === 'not-found') return undefined;
    throw error;
  }
}

/**
 * Writes `edit`: on its base, or on the newer version its choices were made
 * on, following later versions up to {@link SAVE_ATTEMPTS} times.
 *
 * @throws DavError when the server refuses, cannot be reached, or the
 *   version keeps changing
 */
export async function saveContact(transport: DavTransport, edit: ContactEdit, write: WriteStamp, options: SaveOptions = {}): Promise<SaveOutcome> {
  const base = parseComponent(edit.base.text);
  let target = edit.theirs ?? edit.base;
  for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt++) {
    const merged = target.etag !== edit.base.etag || target.text !== edit.base.text;
    const replayed = merged ? replay(base, parseComponent(target.text), edit.operations, edit.choices) : { card: base, conflicts: [], changed: true };
    if (replayed.conflicts.length > 0) {
      return { status: 'conflict', theirs: target, conflicts: replayed.conflicts };
    }
    // The other version already holds everything the edit did.
    if (merged && !replayed.changed) {
      return { status: 'saved', written: { status: 'stored', object: target }, merged };
    }
    const card = merged ? stamp(replayed.card, write) : editContact(base, edit.operations, write);
    try {
      const written = await updateObject(transport, target, 'vcard', serialise(card), options);
      return { status: 'saved', written, merged };
    } catch (error) {
      if (!isPreconditionFailed(error) || target.etag === '') throw error;
    }
    const newer = await current(transport, target.url, options);
    if (newer === undefined) return { status: 'deleted' };
    target = newer;
  }
  throw new DavError('precondition-failed', `The contact changed ${String(SAVE_ATTEMPTS)} times while it was being saved`, {
    url: edit.base.url,
    method: 'PUT',
    status: 412,
  });
}

/**
 * Writes the edit of a contact deleted meanwhile at its former address
 * (R-UX-5). Someone may have re-created it in between: the save then
 * continues as a merge into that version.
 */
export async function recreateContact(transport: DavTransport, edit: ContactEdit, write: WriteStamp, options: SaveOptions = {}): Promise<SaveOutcome> {
  const text = serialise(editContact(parseComponent(edit.base.text), edit.operations, write));
  try {
    return { status: 'saved', written: await recreateObject(transport, edit.base.url, 'vcard', text, options), merged: false };
  } catch (error) {
    if (!isPreconditionFailed(error)) throw error;
  }
  const newer = await current(transport, edit.base.url, options);
  if (newer === undefined) {
    throw new DavError('precondition-failed', 'The address is taken, yet nothing can be read there', { url: edit.base.url, method: 'PUT', status: 412 });
  }
  return saveContact(transport, { ...edit, theirs: newer }, write, options);
}

export interface CreateContactOptions extends SaveOptions {
  readonly version: '3.0' | '4.0';
  /** A UUID for the new contact (R-DATA-5); `crypto.randomUUID()` by default. */
  readonly uid?: string;
  /** Draws a resource name; `crypto.randomUUID()` by default (R-PROTO-30). */
  readonly name?: () => string;
}

/** Creates a contact in `collection` from the editor's items (R-PROTO-30, R-DATA-10). */
export async function createContact(
  transport: DavTransport,
  collection: string | URL,
  items: readonly DraftItem[],
  write: WriteStamp,
  options: CreateContactOptions,
): Promise<Written> {
  const card = newContact(items, { ...write, version: options.version, uid: options.uid ?? crypto.randomUUID() });
  return createObject(transport, collection, 'vcard', serialise(card), {
    accept: options.accept,
    maxResourceSize: options.maxResourceSize,
    ...(options.signal === undefined ? {} : { signal: options.signal }),
    ...(options.name === undefined ? {} : { name: options.name }),
  });
}

/** How a deletion ended. */
export type DeleteOutcome =
  | { readonly status: 'deleted' }
  /** Someone else changed it meanwhile: nothing was deleted; the user sees this version and confirms again (R-UX-7). */
  | { readonly status: 'changed'; readonly current: StoredObject };

/** Deletes the version of a contact the user saw, and no other (R-PROTO-33, R-UX-7). */
export async function deleteContact(transport: DavTransport, object: StoredObject, options: ReadOptions = {}): Promise<DeleteOutcome> {
  try {
    await deleteObject(transport, object, options);
    return { status: 'deleted' };
  } catch (error) {
    if (!isPreconditionFailed(error) || object.etag === '') throw error;
  }
  const newer = await current(transport, object.url, options);
  return newer === undefined ? { status: 'deleted' } : { status: 'changed', current: newer };
}
