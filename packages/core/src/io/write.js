// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
// Writes the items of an import one by one (R-DATA-45). A refusal concerns
// the item refused, and the next one is tried; what would refuse them all
// ends the import, and the report says how far it went.
import { asDavError } from '../dav/errors.js';
import { putNew, putOver } from '../dav/objects.js';
/** What the next item would meet as well: the server cannot be reached, or takes nothing more. */
const ENDING_KINDS = new Set(['unauthorized', 'aborted', 'network', 'cors', 'timeout', 'refused']);
/** Too many requests, unavailable, and no space left (RFC 4918 section 11.5). */
const ENDING_STATUSES = new Set([429, 503, 507]);
export async function writeImport(transport, collection, type, steps, options) {
    const { total, onProgress, signal } = options;
    let created = 0;
    let updated = 0;
    const failures = [];
    let ended;
    for (const { index, text, over } of steps) {
        if (signal?.aborted === true) {
            ended = 'aborted';
            break;
        }
        try {
            if (over === undefined) {
                await putNew(transport, collection, type, text, options);
                created++;
            }
            else {
                await putOver(transport, over, type, text, options);
                updated++;
            }
        }
        catch (error) {
            const { kind, status } = asDavError(error);
            // A request cut short may have reached the server: the item is counted as not tried, and the synchronisation tells.
            if (kind !== 'aborted')
                failures.push({ index, kind, status });
            if (ENDING_KINDS.has(kind) || (status !== undefined && ENDING_STATUSES.has(status))) {
                ended = kind;
                break;
            }
        }
        onProgress?.({ done: created + updated + failures.length, total });
    }
    return { created, updated, failures, left: total - created - updated - failures.length, ended };
}
