// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
import { DavError } from './errors.js';
import { createObject, deleteObject, EXTENSIONS, moveObject, readObject, recreateObject, updateObject } from './objects.js';
/** How many times a save follows a version that keeps changing before it gives up. */
export const SAVE_ATTEMPTS = 3;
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
export function standingChoices(choices, seen, now, same) {
    const known = new Map(seen.map((conflict) => [conflict.operation, conflict]));
    const fallen = new Set(now.flatMap((conflict) => {
        const before = known.get(conflict.operation);
        return before !== undefined && same(before, conflict) ? [] : [conflict.operation];
    }));
    return new Map([...choices].filter(([operation, choice]) => choice === 'theirs' || !fallen.has(operation)));
}
export function isPreconditionFailed(error) {
    return error instanceof DavError && error.kind === 'precondition-failed';
}
/** The server's current version, or `undefined` when it was deleted. */
export async function currentObject(transport, type, url, options) {
    try {
        return await readObject(transport, type, url, options);
    }
    catch (error) {
        if (error instanceof DavError && error.kind === 'not-found')
            return undefined;
        throw error;
    }
}
const plain = (text) => text.replaceAll('\r\n', '\n').trimEnd();
/** Whether two texts of an object say the same: an XML parser takes the carriage returns away (XML 1.0 section 2.11), a GET keeps them. */
export function sameText(a, b) {
    return a === b || plain(a) === plain(b);
}
/**
 * Runs `request` under the entity tag of the version of an object the user
 * saw, and of no other (R-UX-7). When it is refused although the object says
 * the same, the tag was not the server's own: a proxy had altered it on its
 * way (3.8), and the request is made again under the one the server tells.
 */
export async function onVersion(transport, type, object, request, options = {}) {
    let version = object;
    for (let attempt = 1;; attempt++) {
        let refusal;
        try {
            return { status: 'done', result: await request(version) };
        }
        catch (error) {
            if (!isPreconditionFailed(error) || object.etag === '')
                throw error;
            refusal = error;
        }
        const current = await currentObject(transport, type, object.url, options);
        if (current === undefined)
            return { status: 'gone' };
        if (!sameText(current.text, object.text))
            return { status: 'changed', current };
        if (attempt === SAVE_ATTEMPTS || current.etag === version.etag)
            throw refusal;
        version = current;
    }
}
/** The failure of a save that followed too many versions. */
export function keepsChanging(url) {
    return new DavError('precondition-failed', `The object changed ${String(SAVE_ATTEMPTS)} times while it was being saved`, { url, method: 'PUT', status: 412 });
}
/**
 * Writes an edit: on its base, or on the newer version its choices were made
 * on, following later versions up to {@link SAVE_ATTEMPTS} times.
 *
 * @throws DavError when the server refuses, cannot be reached, or the
 *   version keeps changing
 */
export async function saveVersion(transport, edit, options = {}) {
    let target = edit.theirs ?? edit.base;
    for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt++) {
        const merged = !sameText(target.text, edit.base.text);
        const applied = edit.apply(target, merged);
        if (applied.status === 'refused')
            return { status: 'refused', theirs: target, refusal: applied.refusal };
        // Without a choice of the user's, it most likely holds the edit because a former attempt wrote it, whose answer was lost.
        if (applied.status === 'unchanged')
            return { status: 'saved', written: { status: 'stored', object: target }, merged: merged && edit.theirs !== undefined };
        try {
            return { status: 'saved', written: await updateObject(transport, target, edit.type, applied.text, options), merged };
        }
        catch (error) {
            if (!isPreconditionFailed(error) || target.etag === '')
                throw error;
        }
        const newer = await currentObject(transport, edit.type, target.url, options);
        if (newer === undefined)
            return { status: 'deleted' };
        target = newer;
    }
    throw keepsChanging(edit.base.url);
}
/**
 * Writes the edit of an object deleted meanwhile at its former address
 * (R-UX-5). Someone may have re-created it in between: the save then
 * continues as a merge into that version.
 */
export async function recreateVersion(transport, edit, options = {}) {
    const applied = edit.apply(edit.base, false);
    if (applied.status === 'refused')
        return { status: 'refused', theirs: edit.base, refusal: applied.refusal };
    const text = applied.status === 'write' ? applied.text : edit.base.text;
    try {
        return { status: 'saved', written: await recreateObject(transport, edit.base.url, edit.type, text, options), merged: false };
    }
    catch (error) {
        if (!isPreconditionFailed(error))
            throw error;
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
export async function createVersion(transport, type, collection, id, text, options = {}) {
    const parent = transport.resolve(collection);
    if (!parent.pathname.endsWith('/'))
        parent.pathname += '/';
    const url = new URL(`${encodeURIComponent(id)}${EXTENSIONS[type]}`, parent);
    try {
        return await recreateObject(transport, url, type, text, options);
    }
    catch (error) {
        if (!isPreconditionFailed(error))
            throw error;
    }
    const former = await currentObject(transport, type, url.href, options);
    return former === undefined ? recreateObject(transport, url, type, text, options) : updateObject(transport, former, type, text, options);
}
/** Deletes the version of an object the user saw, and no other (R-PROTO-33, R-UX-7). */
export async function deleteVersion(transport, type, object, options = {}) {
    const answer = await onVersion(transport, type, object, (version) => deleteObject(transport, version, options), options);
    return answer.status === 'changed' ? answer : { status: 'deleted' };
}
/**
 * The statuses with which a server says that it does not move objects, or
 * not there: 405 and 501 (the method), 502 (RFC 4918 section 9.9.4: the
 * destination is "on another sub-section of the same server namespace"),
 * and 400, from a server older than RFC 4918 that takes no absolute path as
 * `Destination`. The move is then made by a copy and a deletion.
 */
export const MOVE_FALLBACK_STATUSES = new Set([400, 405, 501, 502]);
/** The last segment of a member URL, as sent (still percent-encoded). */
function memberName(url) {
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
export async function moveVersion(transport, type, object, collection, options = {}) {
    const source = transport.resolve(object.url);
    const target = transport.resolve(collection);
    if (!target.pathname.endsWith('/'))
        target.pathname += '/';
    if (source.pathname.startsWith(target.pathname) && !source.pathname.slice(target.pathname.length).includes('/')) {
        throw new DavError('conflict', 'The object is already in this collection', { url: target.href, method: 'MOVE' });
    }
    const fresh = options.name ?? (() => crypto.randomUUID());
    let name = memberName(source);
    let version = object;
    for (let names = 1; names <= 3;) {
        try {
            const written = await moveObject(transport, type, version, new URL(name, target), options);
            return { status: 'moved', written, copied: false };
        }
        catch (error) {
            if (!(error instanceof DavError))
                throw error;
            if (error.status !== undefined && MOVE_FALLBACK_STATUSES.has(error.status))
                return copyThenDelete(transport, type, version, target, options);
            if (error.kind === 'not-found')
                return { status: 'gone' };
            if (!isPreconditionFailed(error) || object.etag === '')
                throw error;
        }
        const current = await currentObject(transport, type, object.url, options);
        if (current === undefined)
            return { status: 'gone' };
        if (!sameText(current.text, object.text))
            return { status: 'changed', current };
        if (version === object && current.etag !== version.etag) {
            version = current;
            continue;
        }
        name = `${encodeURIComponent(fresh())}${EXTENSIONS[type]}`;
        names++;
    }
    throw new DavError('precondition-failed', 'Three names were all taken in the target', { url: target.href, method: 'MOVE', status: 412 });
}
async function copyThenDelete(transport, type, object, target, options) {
    const written = await createObject(transport, target, type, object.text, {
        vcard: options.vcard,
        maxResourceSize: options.maxResourceSize,
        ...(options.signal === undefined ? {} : { signal: options.signal }),
        ...(options.name === undefined ? {} : { name: options.name }),
    });
    try {
        const { status } = await deleteVersion(transport, type, object, { vcard: options.vcard, ...(options.signal === undefined ? {} : { signal: options.signal }) });
        if (status === 'deleted')
            return { status: 'moved', written, copied: true };
        return { status: 'copied', written, cause: new DavError('precondition-failed', 'The object changed while it was copied', { url: object.url, method: 'DELETE', status: 412 }) };
    }
    catch (error) {
        if (!(error instanceof DavError) || error.kind === 'aborted')
            throw error;
        return { status: 'copied', written, cause: error };
    }
}
