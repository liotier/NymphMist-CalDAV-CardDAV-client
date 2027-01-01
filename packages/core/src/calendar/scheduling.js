// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
import { findProperties, firstProperty, parameterValues } from '../model/edit.js';
import { ownAttendee, readableAddress, readUser, roleOf, sameAddress } from './people.js';
/**
 * Whether the server advertises `calendar-auto-schedule` in the `DAV` header
 * of an `OPTIONS` response (RFC 6638 section 2); `undefined` when it cannot
 * be told, for instance because the header is hidden from another origin.
 */
export async function autoSchedules(transport, url, options = {}) {
    const response = await transport.request({ method: 'OPTIONS', url, ...options });
    const header = response.status < 300 ? response.headers.get('DAV') : null;
    return header?.split(',').some((token) => token.trim().toLowerCase() === 'calendar-auto-schedule');
}
/** Whether the server handles this person: unless SCHEDULE-AGENT leaves it to the client, or to nobody (RFC 6638 section 7.1). */
function byServer(property) {
    const agent = parameterValues(property, 'SCHEDULE-AGENT')[0]?.trim().toUpperCase();
    return agent === undefined || agent === 'SERVER';
}
/** Whom a scheduling server would tell about a change of `event`; `undefined` when nobody. */
export function notifiedOf(event, me) {
    const organizer = firstProperty(event, 'ORGANIZER');
    if (organizer === undefined)
        return undefined;
    const role = roleOf(event, me);
    const own = ownAttendee(event, me);
    const concerned = role === 'organizer' ? findProperties(event, 'ATTENDEE').filter((_, index) => index !== own) : role === 'attendee' ? [organizer] : [];
    const people = concerned.filter(byServer).map(readUser);
    return people.length === 0 || role === 'other' ? undefined : { as: role, people };
}
/**
 * Those told when a draft is saved: those of the event, to whom a removal is
 * told as well, and those whom the draft invites.
 */
export function notifiedWith(notified, before, after) {
    if (notified?.as === 'attendee')
        return notified;
    const invited = after.filter(({ address }) => !before.some((person) => sameAddress(person.address, address)));
    const people = [...(notified?.people ?? []), ...invited.map(({ name, address }) => ({ name: name || readableAddress(address), address }))];
    return people.length === 0 ? undefined : { as: 'organizer', people };
}
