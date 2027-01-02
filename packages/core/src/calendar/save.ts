// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Saving events: the write protocol of `dav/writes.ts`, with the event's
 * operations replayed on whatever version the server holds (R-UX-2).
 *
 * A change of an occurrence and those that follow writes two objects, which
 * no server does at once (R-DATA-25). The second half is written first, and
 * taken back only when it is certain that the first half was not and will
 * not be shortened: a failure in between can leave occurrences twice, never
 * lose them, and saving again completes the split.
 */

import { DavError } from '../dav/errors.js';
import { deleteObject, EXTENSIONS, recreateObject, updateObject, type Written, type WriteOptions } from '../dav/objects.js';
import type { DavTransport } from '../dav/transport.js';
import {
  createVersion,
  currentObject,
  deleteVersion,
  isPreconditionFailed,
  keepsChanging,
  moveVersion,
  onVersion,
  recreateVersion,
  sameText,
  SAVE_ATTEMPTS,
  saveVersion,
  standingChoices,
  type DeleteOptions,
  type MoveOptions,
  type MoveOutcome,
  type VersionEdit,
} from '../dav/writes.js';
import { parseComponent, serialise } from '../model/content-line.js';
import type { StoredObject } from '../sync/store.js';
import { sameAlarm, sameValue, type EventDraft, type EventOperation } from './draft.js';
import {
  deleteEvent,
  endsBefore,
  isForeign,
  newEvent,
  replayEvent,
  type EventChoice,
  type EventConflict,
  type EventTarget,
  type EventWrite,
  type NewEventOptions,
} from './edit.js';

/** An edit of an event on its way to the server (R-UX-1). */
export interface EventEdit {
  /** The version the edit started from. */
  readonly base: StoredObject;
  readonly target: EventTarget;
  readonly operations: readonly EventOperation[];
  /**
   * The UID, and the resource name, of the second half when the scope splits
   * the series: a UUID drawn once for the edit, so that saving again after a
   * failure finds what the first attempt wrote.
   */
  readonly splitUid: string;
  /** The user's choices on conflicts so far, by operation index (R-UX-4). */
  readonly choices?: ReadonlyMap<number, EventChoice>;
  /** The newer version that the choices were made on. */
  readonly theirs?: StoredObject;
  /** How many occurrences changed on their own the user agreed to lose with the new repetition; none otherwise. */
  readonly mayDrop?: number;
}

/** Why nothing was written; `theirs` is the version that the answer is about. */
export type EventRefusal =
  /** The user must choose, for the first time or again (R-UX-4). */
  | { readonly status: 'conflict'; readonly conflicts: readonly EventConflict[] }
  /** The occurrence, or the event in the object, is not there any more (R-UX-5). */
  | { readonly status: 'gone' }
  /** So many occurrences changed on their own do not fit the new repetition: the user must agree (R-DATA-25). */
  | { readonly status: 'drops'; readonly count: number }
  /** The object holds something else than events by now (R-DATA-22, R-DATA-23). */
  | { readonly status: 'foreign' };

/** How a save ended. Failures that left everything as it was are thrown as `DavError`. */
export type EventSaveOutcome =
  | {
      /** Written and read back (R-PROTO-32), or written but not read back: `written.status` is then `stale`. */
      readonly status: 'saved';
      readonly written: Written;
      /** The second half of a series that was split. */
      readonly created: Written | undefined;
      /** Someone else's changes were merged into the edit (R-UX-3). */
      readonly merged: boolean;
    }
  | (EventRefusal & { readonly theirs: StoredObject })
  /** Deleted on the server meanwhile: re-create it or discard the edit (R-UX-5). */
  | { readonly status: 'deleted' }
  /**
   * The second half was written, but it is not known whether the first was
   * shortened: occurrences may be there twice. Saving again completes it.
   */
  | { readonly status: 'partial'; readonly created: Written; readonly cause: DavError };

type AppliedEdit =
  | { readonly status: 'write'; readonly text: string; readonly created: string | undefined }
  | { readonly status: 'unchanged' }
  | { readonly status: 'refused'; readonly refusal: EventRefusal };

/** Whether two conflicts of one operation show the same value of the other version. */
function sameTheirs(a: EventConflict, b: EventConflict): boolean {
  if (a.field === 'alarms' && b.field === 'alarms' && a.theirs !== undefined && b.theirs !== undefined) return sameAlarm(a.theirs, b.theirs);
  return sameValue(a.theirs, b.theirs);
}

/** The user's choices, as far as they hold on `target` (R-UX-4). */
function choicesOn({ base, theirs, choices, ...edit }: EventEdit, target: StoredObject, write: EventWrite): ReadonlyMap<number, EventChoice> {
  if (choices === undefined || choices.size === 0) return new Map();
  if (theirs?.text === target.text) return choices;
  const from = parseComponent(base.text);
  const conflicts = (version: StoredObject | undefined): readonly EventConflict[] => {
    const replayed = version === undefined ? undefined : replayEvent(from, parseComponent(version.text), edit, write);
    return replayed?.status === 'replayed' ? replayed.conflicts : [];
  };
  return standingChoices(choices, conflicts(theirs), conflicts(target), sameTheirs);
}

function applyEdit(edit: EventEdit, target: StoredObject, write: EventWrite): AppliedEdit {
  const base = parseComponent(edit.base.text);
  const calendar = target.text === edit.base.text ? base : parseComponent(target.text);
  if (isForeign(calendar)) return { status: 'refused', refusal: { status: 'foreign' } };
  const replayed = replayEvent(base, calendar, edit, write, choicesOn(edit, target, write));
  if (replayed.status === 'gone') return { status: 'refused', refusal: { status: 'gone' } };
  if (replayed.conflicts.length > 0) return { status: 'refused', refusal: { status: 'conflict', conflicts: replayed.conflicts } };
  if (replayed.dropped > (edit.mayDrop ?? 0)) return { status: 'refused', refusal: { status: 'drops', count: replayed.dropped } };
  if (!replayed.changed) return { status: 'unchanged' };
  return { status: 'write', text: serialise(replayed.calendar), created: replayed.created === undefined ? undefined : serialise(replayed.created) };
}

function versionEdit(edit: EventEdit, write: EventWrite): VersionEdit<EventRefusal> {
  return { type: 'icalendar', base: edit.base, theirs: edit.theirs, apply: (target) => applyEdit(edit, target, write) };
}

/**
 * Writes `edit`: on its base, or on the newer version its choices were made
 * on, following later versions a few times (`saveVersion`).
 *
 * @throws DavError when the server refuses, cannot be reached, or the
 *   version keeps changing
 * @throws RangeError when the edit makes no event
 */
export async function saveEvent(transport: DavTransport, edit: EventEdit, write: EventWrite, options: WriteOptions = {}): Promise<EventSaveOutcome> {
  if (edit.target.scope === 'following') return new SplitSave(transport, edit, write, options, false).run();
  const outcome = await saveVersion(transport, versionEdit(edit, write), options);
  if (outcome.status === 'refused') return { ...outcome.refusal, theirs: outcome.theirs };
  return outcome.status === 'saved' ? { ...outcome, created: undefined } : outcome;
}

/** Writes the edit of an object deleted meanwhile at its former address (R-UX-5), or merges it into the version found there. */
export async function recreateEvent(transport: DavTransport, edit: EventEdit, write: EventWrite, options: WriteOptions = {}): Promise<EventSaveOutcome> {
  if (edit.target.scope === 'following') return new SplitSave(transport, edit, write, options, true).run();
  const outcome = await recreateVersion(transport, versionEdit(edit, write), options);
  if (outcome.status === 'refused') return { ...outcome.refusal, theirs: outcome.theirs };
  return outcome.status === 'saved' ? { ...outcome, created: undefined } : outcome;
}

/** Whether a failed write certainly changed nothing: the server said no. Any other failure may have come after the write. */
function wasRefused(error: DavError): boolean {
  return error.status !== undefined && error.status >= 400 && error.status < 500;
}

/** Another version came in between: what is there now. */
interface Changed {
  readonly status: 'changed';
  readonly version: StoredObject | undefined;
}

/**
 * The saving of a series that an edit splits in two: the second half is
 * written first, as an object of its own, then the first is shortened.
 */
class SplitSave {
  readonly #transport: DavTransport;
  readonly #edit: EventEdit;
  readonly #write: EventWrite;
  readonly #options: WriteOptions;
  readonly #recreate: boolean;
  readonly #calendar: URL;
  /** The second half, once it is written. */
  #created: Written | undefined;

  constructor(transport: DavTransport, edit: EventEdit, write: EventWrite, options: WriteOptions, recreate: boolean) {
    this.#transport = transport;
    this.#edit = edit;
    this.#write = write;
    this.#options = options;
    this.#recreate = recreate;
    this.#calendar = new URL('.', transport.resolve(edit.base.url));
  }

  async run(): Promise<EventSaveOutcome> {
    const { url } = this.#edit.base;
    // Read again first: it is cheaper than taking back a half made from an old version.
    let version = await currentObject(this.#transport, 'icalendar', url, this.#options);
    if (version === undefined && !this.#recreate) return { status: 'deleted' };
    for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt++) {
      const outcome = await this.#attempt(version);
      if (outcome.status !== 'changed') return outcome;
      version = outcome.version;
    }
    return this.#failWith(keepsChanging(url));
  }

  async #attempt(version: StoredObject | undefined): Promise<EventSaveOutcome | Changed> {
    const { base, theirs, splitUid } = this.#edit;
    const from = version ?? base;
    const merged = !sameText(from.text, base.text);
    const applied = applyEdit(this.#edit, from, this.#write);
    if (applied.status === 'refused') return this.#endWith({ ...applied.refusal, theirs: from });
    if (applied.status === 'unchanged' || applied.created === undefined) {
      return this.#endWith({ status: 'saved', written: { status: 'stored', object: from }, created: undefined, merged: merged && theirs !== undefined });
    }
    if (version?.etag === '') throw new DavError('precondition-failed', 'The server gives no entity tag to write under', { url: base.url, method: 'PUT' });
    const created = await createVersion(this.#transport, 'icalendar', this.#calendar, splitUid, applied.created, this.#options);
    this.#created = created;
    try {
      const written =
        version === undefined
          ? await recreateObject(this.#transport, base.url, 'icalendar', applied.text, this.#options)
          : await updateObject(this.#transport, version, 'icalendar', applied.text, this.#options);
      return { status: 'saved', written, created, merged };
    } catch (error) {
      if (!(error instanceof DavError)) throw error;
      return this.#afterFailure(error, version, created, merged);
    }
  }

  /** What to do once the first half could not be shortened, or may have been. */
  async #afterFailure(error: DavError, version: StoredObject | undefined, created: Written, merged: boolean): Promise<EventSaveOutcome | Changed> {
    const refused = wasRefused(error);
    if (refused && !isPreconditionFailed(error)) return this.#failWith(error);
    let current: StoredObject | undefined;
    try {
      current = await currentObject(this.#transport, 'icalendar', this.#edit.base.url, this.#options);
    } catch {
      // Not known: both halves stay, whatever the first one holds.
      return { status: 'partial', created, cause: error };
    }
    if (!refused) {
      if (current !== undefined && this.#isShortened(current)) return { status: 'saved', written: { status: 'stored', object: current }, created, merged };
      if (current?.etag === version?.etag) {
        // Without an answer, the server may yet carry the write out.
        return error.status === undefined ? { status: 'partial', created, cause: error } : this.#failWith(error);
      }
    }
    if (current === undefined && !this.#recreate) return this.#endWith({ status: 'deleted' });
    return { status: 'changed', version: current };
  }

  #isShortened(current: StoredObject): boolean {
    const { uid, original } = this.#edit.target;
    return original !== undefined && endsBefore(parseComponent(current.text), uid, original, this.#write.names);
  }

  /** Ends without the first half written: the second goes too, or the user is told that it stays. */
  async #endWith(outcome: EventSaveOutcome): Promise<EventSaveOutcome> {
    return (await this.#withdraw()) ?? outcome;
  }

  async #failWith(error: DavError): Promise<EventSaveOutcome> {
    const partial = await this.#withdraw();
    if (partial !== undefined) return partial;
    throw error;
  }

  async #withdraw(): Promise<EventSaveOutcome | undefined> {
    if (this.#created === undefined) return undefined;
    const url = new URL(`${encodeURIComponent(this.#edit.splitUid)}${EXTENSIONS.icalendar}`, this.#calendar);
    try {
      const half = await currentObject(this.#transport, 'icalendar', url.href, this.#options);
      if (half !== undefined) await deleteObject(this.#transport, half, this.#options.signal === undefined ? {} : { signal: this.#options.signal });
      return undefined;
    } catch (error) {
      if (!(error instanceof DavError)) throw error;
      return { status: 'partial', created: this.#created, cause: error };
    }
  }
}

export interface CreateEventOptions extends WriteOptions {
  /** A UUID drawn for the event, its UID and its resource name (R-DATA-5, R-PROTO-30): the same when it is saved again after a failure. */
  readonly id?: string;
  /** The event that this one is a copy of. */
  readonly copyOf?: { readonly object: StoredObject; readonly target: EventTarget } | undefined;
}

/** Creates an event in `collection` from the editor's draft (R-PROTO-30), copied from another or not. */
export async function createEvent(
  transport: DavTransport,
  collection: string | URL,
  draft: EventDraft,
  write: EventWrite,
  { id = crypto.randomUUID(), copyOf, ...options }: CreateEventOptions = {},
): Promise<Written> {
  const source: NewEventOptions['copyOf'] = copyOf === undefined ? undefined : { calendar: parseComponent(copyOf.object.text), target: copyOf.target };
  const event = newEvent(draft, { ...write, uid: id, copyOf: source });
  return createVersion(transport, 'icalendar', collection, id, serialise(event), options);
}

/** How a deletion ended. */
export type EventDeleteOutcome =
  /** The object is gone, or what was to be deleted already was. */
  | { readonly status: 'deleted' }
  /** Some occurrences are left: the object was written. */
  | { readonly status: 'saved'; readonly written: Written }
  /** Someone else changed it meanwhile: nothing was deleted; the user sees this version and confirms again (R-UX-7). */
  | { readonly status: 'changed'; readonly current: StoredObject };

function refuseForeign(object: StoredObject, method: string): void {
  if (isForeign(parseComponent(object.text))) throw new DavError('forbidden', 'The object holds something else than events', { url: object.url, method });
}

/**
 * Deletes an event, or the occurrences that the target names, from the
 * version the user saw and no other (R-PROTO-33, R-DATA-25, R-UX-7).
 */
export async function deleteFromServer(
  transport: DavTransport,
  object: StoredObject,
  target: EventTarget,
  write: EventWrite,
  { scheduleReply, ...options }: WriteOptions & Pick<DeleteOptions, 'scheduleReply'> = {},
): Promise<EventDeleteOutcome> {
  refuseForeign(object, 'DELETE');
  const deletion = deleteEvent(parseComponent(object.text), target, write);
  if (deletion.status === 'gone') return { status: 'deleted' };
  if (deletion.status === 'object') return deleteVersion(transport, 'icalendar', object, scheduleReply === undefined ? options : { ...options, scheduleReply });
  const text = serialise(deletion.calendar);
  const answer = await onVersion(transport, 'icalendar', object, (version) => updateObject(transport, version, 'icalendar', text, options), options);
  if (answer.status === 'done') return { status: 'saved', written: answer.result };
  return answer.status === 'gone' ? { status: 'deleted' } : answer;
}

/** Moves the version of an event the user saw to another calendar of the same account, with all its occurrences (R-PROTO-34). */
export function moveEvent(transport: DavTransport, object: StoredObject, collection: string | URL, options: MoveOptions = {}): Promise<MoveOutcome> {
  refuseForeign(object, 'MOVE');
  return moveVersion(transport, 'icalendar', object, collection, options);
}
