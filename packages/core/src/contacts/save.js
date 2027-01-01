// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
import { createVersion, deleteVersion, keepsChanging, moveVersion, recreateVersion, SAVE_ATTEMPTS, saveVersion, standingChoices, } from '../dav/writes.js';
import { parseComponent, serialise } from '../model/content-line.js';
import { draftItems, editContact, editOperations, newContact, replay, sameItem, stamp, } from './edit.js';
/** The user's choices, as far as they hold on `target` (R-UX-4). */
function choicesOn({ base, operations, choices, theirs }, target) {
    if (choices === undefined || choices.size === 0)
        return new Map();
    if (theirs?.text === target.text)
        return choices;
    const from = parseComponent(base.text);
    const conflicts = (version) => (version === undefined ? [] : replay(from, parseComponent(version.text), operations).conflicts);
    return standingChoices(choices, conflicts(theirs), conflicts(target), (a, b) => (a.theirs === undefined || b.theirs === undefined ? a.theirs === b.theirs : sameItem(a.theirs, b.theirs)));
}
function versionEdit(edit, write) {
    const base = parseComponent(edit.base.text);
    return {
        type: 'vcard',
        base: edit.base,
        theirs: edit.theirs,
        apply(target, merged) {
            if (!merged)
                return { status: 'write', text: serialise(editContact(base, edit.operations, write)) };
            const { card, conflicts, changed } = replay(base, parseComponent(target.text), edit.operations, choicesOn(edit, target));
            if (conflicts.length > 0)
                return { status: 'refused', refusal: conflicts };
            return changed ? { status: 'write', text: serialise(stamp(card, write)) } : { status: 'unchanged' };
        },
    };
}
function outcomeOf(outcome) {
    return outcome.status === 'refused' ? { status: 'conflict', theirs: outcome.theirs, conflicts: outcome.refusal } : outcome;
}
/**
 * Writes `edit`: on its base, or on the newer version its choices were made
 * on, following later versions a few times (`saveVersion`).
 *
 * @throws DavError when the server refuses, cannot be reached, or the
 *   version keeps changing
 */
export async function saveContact(transport, edit, write, options = {}) {
    return outcomeOf(await saveVersion(transport, versionEdit(edit, write), options));
}
/** Writes the edit of a contact deleted meanwhile at its former address (R-UX-5), or merges it into the version found there. */
export async function recreateContact(transport, edit, write, options = {}) {
    return outcomeOf(await recreateVersion(transport, versionEdit(edit, write), options));
}
/** Creates a contact in `collection` from the editor's items (R-PROTO-30, R-DATA-10). */
export async function createContact(transport, collection, items, write, { version, id = crypto.randomUUID(), ...options }) {
    return createVersion(transport, 'vcard', collection, id, serialise(newContact(items, { ...write, version, uid: id })), options);
}
/** Deletes the version of a contact the user saw, and no other (R-PROTO-33, R-UX-7). */
export function deleteContact(transport, object, options = {}) {
    return deleteVersion(transport, 'vcard', object, options);
}
/** Moves the version of a contact the user saw to another address book of the same account (R-PROTO-34). */
export function moveContact(transport, object, collection, options = {}) {
    return moveVersion(transport, 'vcard', object, collection, options);
}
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
export async function saveChange(transport, object, change, write, options = {}) {
    let target = object;
    for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt++) {
        const card = parseComponent(target.text);
        const items = draftItems(card);
        const next = change(items, card);
        const operations = next === undefined ? [] : editOperations(items, next);
        if (operations.length === 0)
            return { status: 'unchanged', object: target };
        const outcome = await saveContact(transport, { base: target, operations }, write, options);
        if (outcome.status === 'saved')
            return { status: 'saved', written: outcome.written };
        if (outcome.status === 'deleted')
            return { status: 'gone' };
        target = outcome.theirs;
    }
    throw keepsChanging(object.url);
}
