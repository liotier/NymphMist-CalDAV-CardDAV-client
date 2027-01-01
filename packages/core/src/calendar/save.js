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
import { deleteObject, EXTENSIONS, recreateObject, updateObject } from '../dav/objects.js';
import { createVersion, currentObject, deleteVersion, isPreconditionFailed, keepsChanging, moveVersion, onVersion, recreateVersion, sameText, SAVE_ATTEMPTS, saveVersion, standingChoices, } from '../dav/writes.js';
import { parseComponent, serialise } from '../model/content-line.js';
import { sameAlarm, sameValue } from './draft.js';
import { deleteEvent, endsBefore, isForeign, newEvent, replayEvent, } from './edit.js';
/** Whether two conflicts of one operation show the same value of the other version. */
function sameTheirs(a, b) {
    if (a.field === 'alarms' && b.field === 'alarms' && a.theirs !== undefined && b.theirs !== undefined)
        return sameAlarm(a.theirs, b.theirs);
    return sameValue(a.theirs, b.theirs);
}
/** The user's choices, as far as they hold on `target` (R-UX-4). */
function choicesOn({ base, theirs, choices, ...edit }, target, write) {
    if (choices === undefined || choices.size === 0)
        return new Map();
    if (theirs?.text === target.text)
        return choices;
    const from = parseComponent(base.text);
    const conflicts = (version) => {
        const replayed = version === undefined ? undefined : replayEvent(from, parseComponent(version.text), edit, write);
        return replayed?.status === 'replayed' ? replayed.conflicts : [];
    };
    return standingChoices(choices, conflicts(theirs), conflicts(target), sameTheirs);
}
function applyEdit(edit, target, write) {
    const base = parseComponent(edit.base.text);
    const calendar = target.text === edit.base.text ? base : parseComponent(target.text);
    if (isForeign(calendar))
        return { status: 'refused', refusal: { status: 'foreign' } };
    const replayed = replayEvent(base, calendar, edit, write, choicesOn(edit, target, write));
    if (replayed.status === 'gone')
        return { status: 'refused', refusal: { status: 'gone' } };
    if (replayed.conflicts.length > 0)
        return { status: 'refused', refusal: { status: 'conflict', conflicts: replayed.conflicts } };
    if (replayed.dropped > (edit.mayDrop ?? 0))
        return { status: 'refused', refusal: { status: 'drops', count: replayed.dropped } };
    if (!replayed.changed)
        return { status: 'unchanged' };
    return { status: 'write', text: serialise(replayed.calendar), created: replayed.created === undefined ? undefined : serialise(replayed.created) };
}
function versionEdit(edit, write) {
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
export async function saveEvent(transport, edit, write, options = {}) {
    if (edit.target.scope === 'following')
        return saveSplit(transport, edit, write, options, false);
    const outcome = await saveVersion(transport, versionEdit(edit, write), options);
    if (outcome.status === 'refused')
        return { ...outcome.refusal, theirs: outcome.theirs };
    return outcome.status === 'saved' ? { ...outcome, created: undefined } : outcome;
}
/** Writes the edit of an object deleted meanwhile at its former address (R-UX-5), or merges it into the version found there. */
export async function recreateEvent(transport, edit, write, options = {}) {
    if (edit.target.scope === 'following')
        return saveSplit(transport, edit, write, options, true);
    const outcome = await recreateVersion(transport, versionEdit(edit, write), options);
    if (outcome.status === 'refused')
        return { ...outcome.refusal, theirs: outcome.theirs };
    return outcome.status === 'saved' ? { ...outcome, created: undefined } : outcome;
}
/** Whether a failed write certainly changed nothing: the server said no. Any other failure may have come after the write. */
function wasRefused(error) {
    return error.status !== undefined && error.status >= 400 && error.status < 500;
}
async function saveSplit(transport, edit, write, options, recreate) {
    const { base, target, splitUid } = edit;
    const { original } = target;
    const calendar = new URL('.', transport.resolve(base.url));
    const url = new URL(`${encodeURIComponent(splitUid)}${EXTENSIONS.icalendar}`, calendar);
    let created;
    /** Ends without the first half written: the second goes too, or the user is told that it stays. */
    const withdraw = async () => {
        if (created === undefined)
            return undefined;
        try {
            const half = await currentObject(transport, 'icalendar', url.href, options);
            if (half !== undefined)
                await deleteObject(transport, half, options.signal === undefined ? {} : { signal: options.signal });
            return undefined;
        }
        catch (error) {
            if (!(error instanceof DavError))
                throw error;
            return { status: 'partial', created, cause: error };
        }
    };
    // Read again first: it is cheaper than taking back a half made from an old version.
    let version = await currentObject(transport, 'icalendar', base.url, options);
    if (version === undefined && !recreate)
        return { status: 'deleted' };
    for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt++) {
        const from = version ?? base;
        const merged = !sameText(from.text, base.text);
        const applied = applyEdit(edit, from, write);
        if (applied.status === 'refused')
            return (await withdraw()) ?? { ...applied.refusal, theirs: from };
        if (applied.status === 'unchanged' || applied.created === undefined) {
            return (await withdraw()) ?? { status: 'saved', written: { status: 'stored', object: from }, created: undefined, merged: merged && edit.theirs !== undefined };
        }
        if (version?.etag === '')
            throw new DavError('precondition-failed', 'The server gives no entity tag to write under', { url: base.url, method: 'PUT' });
        created = await createVersion(transport, 'icalendar', calendar, splitUid, applied.created, options);
        try {
            const written = version === undefined
                ? await recreateObject(transport, base.url, 'icalendar', applied.text, options)
                : await updateObject(transport, version, 'icalendar', applied.text, options);
            return { status: 'saved', written, created, merged };
        }
        catch (error) {
            if (!(error instanceof DavError))
                throw error;
            if (wasRefused(error) && !isPreconditionFailed(error)) {
                const partial = await withdraw();
                if (partial !== undefined)
                    return partial;
                throw error;
            }
            let current;
            try {
                current = await currentObject(transport, 'icalendar', base.url, options);
            }
            catch {
                // Not known: both halves stay, whatever the first one holds.
                return { status: 'partial', created, cause: error };
            }
            if (!wasRefused(error)) {
                const done = current !== undefined && original !== undefined && endsBefore(parseComponent(current.text), target.uid, original, write.names);
                if (current !== undefined && done)
                    return { status: 'saved', written: { status: 'stored', object: current }, created, merged };
                if (current?.etag === version?.etag) {
                    // Without an answer, the server may yet carry the write out.
                    if (error.status === undefined)
                        return { status: 'partial', created, cause: error };
                    const partial = await withdraw();
                    if (partial !== undefined)
                        return partial;
                    throw error;
                }
            }
            if (current === undefined && !recreate)
                return (await withdraw()) ?? { status: 'deleted' };
            version = current;
        }
    }
    const partial = await withdraw();
    if (partial !== undefined)
        return partial;
    throw keepsChanging(base.url);
}
/** Creates an event in `collection` from the editor's draft (R-PROTO-30), copied from another or not. */
export async function createEvent(transport, collection, draft, write, { id = crypto.randomUUID(), copyOf, ...options } = {}) {
    const source = copyOf === undefined ? undefined : { calendar: parseComponent(copyOf.object.text), target: copyOf.target };
    const event = newEvent(draft, { ...write, uid: id, copyOf: source });
    return createVersion(transport, 'icalendar', collection, id, serialise(event), options);
}
function refuseForeign(object, method) {
    if (isForeign(parseComponent(object.text)))
        throw new DavError('forbidden', 'The object holds something else than events', { url: object.url, method });
}
/**
 * Deletes an event, or the occurrences that the target names, from the
 * version the user saw and no other (R-PROTO-33, R-DATA-25, R-UX-7).
 */
export async function deleteFromServer(transport, object, target, write, { scheduleReply, ...options } = {}) {
    refuseForeign(object, 'DELETE');
    const deletion = deleteEvent(parseComponent(object.text), target, write);
    if (deletion.status === 'gone')
        return { status: 'deleted' };
    if (deletion.status === 'object')
        return deleteVersion(transport, 'icalendar', object, scheduleReply === undefined ? options : { ...options, scheduleReply });
    const text = serialise(deletion.calendar);
    const answer = await onVersion(transport, 'icalendar', object, (version) => updateObject(transport, version, 'icalendar', text, options), options);
    if (answer.status === 'done')
        return { status: 'saved', written: answer.result };
    return answer.status === 'gone' ? { status: 'deleted' } : answer;
}
/** Moves the version of an event the user saw to another calendar of the same account, with all its occurrences (R-PROTO-34). */
export function moveEvent(transport, object, collection, options = {}) {
    refuseForeign(object, 'MOVE');
    return moveVersion(transport, 'icalendar', object, collection, options);
}
