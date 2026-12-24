// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Saving an edited contact: the write protocol of `dav/writes.ts`, with the
 * contact's operations replayed on whatever version the server holds
 * (R-UX-2).
 */

import { createObject, type ReadOptions, type Written, type WriteOptions } from '../dav/objects.js';
import type { DavTransport } from '../dav/transport.js';
import {
  deleteVersion,
  keepsChanging,
  moveVersion,
  recreateVersion,
  SAVE_ATTEMPTS,
  saveVersion,
  standingChoices,
  type DeleteOutcome,
  type MoveOptions,
  type MoveOutcome,
  type VersionEdit,
  type VersionOutcome,
} from '../dav/writes.js';
import { parseComponent, serialise, type Component } from '../model/content-line.js';
import type { WriteStamp } from '../product.js';
import type { StoredObject } from '../sync/store.js';
import {
  draftItems,
  editContact,
  editOperations,
  newContact,
  replay,
  sameItem,
  stamp,
  type Choice,
  type Conflict,
  type DraftItem,
  type Operation,
} from './edit.js';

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

export type SaveOptions = WriteOptions;

/** The user's choices, as far as they hold on `target` (R-UX-4). */
function choicesOn({ base, operations, choices, theirs }: ContactEdit, target: StoredObject): ReadonlyMap<number, Choice> {
  if (choices === undefined || choices.size === 0) return new Map();
  if (theirs?.text === target.text) return choices;
  const from = parseComponent(base.text);
  const conflicts = (version: StoredObject | undefined): readonly Conflict[] => (version === undefined ? [] : replay(from, parseComponent(version.text), operations).conflicts);
  return standingChoices(choices, conflicts(theirs), conflicts(target), (a, b) => (a.theirs === undefined || b.theirs === undefined ? a.theirs === b.theirs : sameItem(a.theirs, b.theirs)));
}

function versionEdit(edit: ContactEdit, write: WriteStamp): VersionEdit<readonly Conflict[]> {
  const base = parseComponent(edit.base.text);
  return {
    type: 'vcard',
    base: edit.base,
    theirs: edit.theirs,
    apply(target, merged) {
      if (!merged) return { status: 'write', text: serialise(editContact(base, edit.operations, write)) };
      const { card, conflicts, changed } = replay(base, parseComponent(target.text), edit.operations, choicesOn(edit, target));
      if (conflicts.length > 0) return { status: 'refused', refusal: conflicts };
      return changed ? { status: 'write', text: serialise(stamp(card, write)) } : { status: 'unchanged' };
    },
  };
}

function outcomeOf(outcome: VersionOutcome<readonly Conflict[]>): SaveOutcome {
  return outcome.status === 'refused' ? { status: 'conflict', theirs: outcome.theirs, conflicts: outcome.refusal } : outcome;
}

/**
 * Writes `edit`: on its base, or on the newer version its choices were made
 * on, following later versions a few times (`saveVersion`).
 *
 * @throws DavError when the server refuses, cannot be reached, or the
 *   version keeps changing
 */
export async function saveContact(transport: DavTransport, edit: ContactEdit, write: WriteStamp, options: SaveOptions = {}): Promise<SaveOutcome> {
  return outcomeOf(await saveVersion(transport, versionEdit(edit, write), options));
}

/** Writes the edit of a contact deleted meanwhile at its former address (R-UX-5), or merges it into the version found there. */
export async function recreateContact(transport: DavTransport, edit: ContactEdit, write: WriteStamp, options: SaveOptions = {}): Promise<SaveOutcome> {
  return outcomeOf(await recreateVersion(transport, versionEdit(edit, write), options));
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

/** Deletes the version of a contact the user saw, and no other (R-PROTO-33, R-UX-7). */
export function deleteContact(transport: DavTransport, object: StoredObject, options: ReadOptions = {}): Promise<DeleteOutcome> {
  return deleteVersion(transport, object, options);
}

/** Moves the version of a contact the user saw to another address book of the same account (R-PROTO-34). */
export function moveContact(transport: DavTransport, object: StoredObject, collection: string | URL, options: MoveOptions = {}): Promise<MoveOutcome> {
  return moveVersion(transport, 'vcard', object, collection, options);
}

/** How a change of items ended. */
export type ChangeOutcome =
  | { readonly status: 'saved'; readonly written: Written }
  /** The newest version already is as wanted: nothing was written. */
  | { readonly status: 'unchanged'; readonly object: StoredObject }
  /** Deleted on the server meanwhile. */
  | { readonly status: 'gone' };

/**
 * Applies a change that the program decides, not the user field by field
 * (group membership, R-DATA-12), to the newest version of an object: the
 * change is computed from that version's items, saved under its entity
 * tag, and computed again from a version that someone else wrote meanwhile,
 * so that it never overwrites theirs and needs no choice (R-UX-6). `change`
 * returns `undefined` when the items already are as wanted.
 *
 * @throws DavError when the server refuses, or the version keeps changing
 */
export async function saveChange(
  transport: DavTransport,
  object: StoredObject,
  change: (items: readonly DraftItem[], card: Component) => readonly DraftItem[] | undefined,
  write: WriteStamp,
  options: SaveOptions = {},
): Promise<ChangeOutcome> {
  let target = object;
  for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt++) {
    const card = parseComponent(target.text);
    const items = draftItems(card);
    const next = change(items, card);
    const operations = next === undefined ? [] : editOperations(items, next);
    if (operations.length === 0) return { status: 'unchanged', object: target };
    const outcome = await saveContact(transport, { base: target, operations }, write, options);
    if (outcome.status === 'saved') return { status: 'saved', written: outcome.written };
    if (outcome.status === 'deleted') return { status: 'gone' };
    target = outcome.theirs;
  }
  throw keepsChanging(object.url);
}
