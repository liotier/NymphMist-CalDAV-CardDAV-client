// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/**
 * A calendar whose owner shares when they are busy, and nothing more
 * (R-DATA-71). Each of its busy times is an object of the cache, as if the
 * server had given it as an event; what the last question to the server
 * gave is kept beside them.
 */
import { hrefKey } from '../dav/href.js';
import { busyEvents } from './free-busy.js';
/** What the busy times told now change in the cache of their collection; `undefined` when nothing. */
export function busyChange(collection, periods, known) {
    const directory = new URL(`${hrefKey(collection)}/`);
    const upserts = [];
    const present = new Set();
    for (const { uid, text } of busyEvents(periods)) {
        const { href } = new URL(`./${uid}.ics`, directory);
        const key = hrefKey(href);
        present.add(key);
        // The name says all that there is to know of a busy time.
        if (!known.has(key))
            upserts.push({ url: href, etag: uid, text });
    }
    const removals = [...known.keys()].filter((key) => !present.has(key));
    return upserts.length === 0 && removals.length === 0 ? undefined : { upserts, removals };
}
/** The status as the cache keeps it. */
export function readBusyTimesStatus(value) {
    if (typeof value !== 'object' || value === null)
        return undefined;
    const { fetchedAt, failure } = value;
    return {
        fetchedAt: fetchedAt instanceof Date && !Number.isNaN(fetchedAt.getTime()) ? fetchedAt : undefined,
        failure: failure === 'refused' || failure === 'failed' ? failure : undefined,
    };
}
