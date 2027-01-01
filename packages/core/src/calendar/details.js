// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
import { findComponents, findProperties, firstProperty, parameterValues } from '../model/edit.js';
import { decodeText } from '../model/text.js';
import { readAlarm } from './alarms.js';
import { readableAddress } from './people.js';
import { parseRule } from './rule.js';
import { readCategories, readSummary } from './series.js';
import { readTime } from './values.js';
function parameterOf(property, name) {
    const value = parameterValues(property, name)[0]?.trim();
    return value === undefined || value === '' ? undefined : value;
}
function readParticipant(property) {
    return {
        name: parameterOf(property, 'CN'),
        address: readableAddress(property.value),
        participation: parameterOf(property, 'PARTSTAT')?.toUpperCase() ?? 'NEEDS-ACTION',
        role: parameterOf(property, 'ROLE')?.toUpperCase() ?? 'REQ-PARTICIPANT',
        type: parameterOf(property, 'CUTYPE')?.toUpperCase() ?? 'INDIVIDUAL',
        // 1.x: on its way, or there; 3.x and 5.x: refused, or lost.
        unreached: /^[35]\./u.test(parameterOf(property, 'SCHEDULE-STATUS') ?? ''),
    };
}
export function readRecurrence(event) {
    const written = findProperties(event, 'RRULE');
    const extraDates = findProperties(event, 'RDATE').length > 0;
    if (written.length === 0 && !extraDates)
        return undefined;
    const rules = written.flatMap((property) => {
        try {
            return parseRule(property.value);
        }
        catch {
            return [];
        }
    });
    return { rules, extraDates };
}
export function readDetails(event) {
    const start = firstProperty(event, 'DTSTART');
    const organizer = firstProperty(event, 'ORGANIZER');
    const url = firstProperty(event, 'URL')?.value.trim();
    return {
        ...readSummary(event),
        description: decodeText(firstProperty(event, 'DESCRIPTION')?.value ?? '').trim(),
        url: url === undefined || url === '' ? undefined : url,
        categories: readCategories(event),
        classification: firstProperty(event, 'CLASS')?.value.trim().toUpperCase() ?? 'PUBLIC',
        conferences: findProperties(event, 'CONFERENCE').map((property) => ({ uri: property.value.trim(), label: parameterOf(property, 'LABEL') })),
        attachments: findProperties(event, 'ATTACH').map((property) => ({
            uri: parameterOf(property, 'VALUE')?.toUpperCase() === 'BINARY' || property.value.trim().toLowerCase().startsWith('data:') ? undefined : property.value.trim(),
            // No standard parameter names an attachment; these two are widespread (RFC 8607 section 5.1, Apple).
            name: parameterOf(property, 'FILENAME') ?? parameterOf(property, 'X-APPLE-FILENAME'),
        })),
        organizer: organizer === undefined ? undefined : readParticipant(organizer),
        attendees: findProperties(event, 'ATTENDEE').map(readParticipant),
        alarms: findComponents(event, 'VALARM').flatMap((alarm) => readAlarm(alarm) ?? []),
        start: start === undefined ? undefined : readTime(start.value, parameterValues(start, 'TZID')[0]),
    };
}
