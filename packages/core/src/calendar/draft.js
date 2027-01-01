// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
import { findComponents, findProperties, firstProperty, parameterValues } from '../model/edit.js';
import { decodeText } from '../model/text.js';
import { DAY_SECONDS, dateTimeToWall, wallToDateTime } from './civil.js';
import { readDetails } from './details.js';
import { readPattern } from './pattern.js';
import { ownAttendee, readPeople, sameAddress, UNANSWERED } from './people.js';
import { parseRule } from './rule.js';
import { readCategories } from './series.js';
import { readDuration, readTime } from './values.js';
import { UTC } from './zones.js';
/** The fields that hold one value, replaced as a whole. The time is one: a start and an end changed apart would not fit. */
export const SINGLE_FIELDS = [
    'summary',
    'location',
    'description',
    'url',
    'conference',
    'color',
    'classification',
    'transparent',
    'status',
    'participation',
    'time',
    'repeat',
];
/** Whether two values of drafts are the same: texts, numbers, dates, and lists and records of them. */
export function sameValue(a, b) {
    if (Object.is(a, b))
        return true;
    if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null)
        return false;
    if (a instanceof Temporal.PlainDateTime)
        return b instanceof Temporal.PlainDateTime && a.equals(b);
    if (a instanceof Temporal.PlainDate)
        return b instanceof Temporal.PlainDate && a.equals(b);
    if (Array.isArray(a) || Array.isArray(b)) {
        return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => sameValue(item, b[i]));
    }
    const other = new Map(Object.entries(b));
    const entries = Object.entries(a);
    return entries.length === other.size && entries.every(([key, value]) => other.has(key) && sameValue(value, other.get(key)));
}
/** Whether two alarms ring alike, wherever they stand. */
export function sameAlarm(a, b) {
    return a.action === b.action && sameValue(a.trigger, b.trigger);
}
/** An empty event at a given time. */
export function emptyDraft(time) {
    return {
        summary: '',
        location: '',
        description: '',
        url: '',
        conference: '',
        color: '',
        classification: 'PUBLIC',
        transparent: false,
        status: '',
        participation: undefined,
        time,
        repeat: { type: 'none' },
        categories: [],
        people: [],
        alarms: [],
    };
}
function zoneOf(value) {
    if (value.type === 'zoned' && value.tzid !== undefined)
        return { type: 'zoned', tzid: value.tzid };
    return { type: value.type === 'utc' ? 'utc' : 'floating' };
}
/** The TimeValue of one end of a DraftTime. */
export function timeValue(time, end) {
    const wall = dateTimeToWall(time[end]);
    const zone = end === 'start' ? time.startZone : time.endZone;
    if (time.allDay)
        return { type: 'date', wall, tzid: undefined };
    return zone.type === 'zoned' ? { type: 'zoned', wall, tzid: zone.tzid } : { type: zone.type, wall, tzid: undefined };
}
/**
 * The start and end on the wall clock of another zone, to show a user what
 * they mean there; `undefined` for whole days and floating times, which are
 * the same everywhere, and for zones that the platform does not know.
 */
export function wallClockIn(time, timeZone, names) {
    const there = names.find(timeZone);
    const convert = (end) => {
        const value = timeValue(time, end);
        const zone = value.type === 'utc' ? UTC : value.tzid === undefined ? undefined : names.find(value.tzid);
        return zone === undefined || there === undefined ? undefined : wallToDateTime(there.toWall(zone.toInstant(value.wall)));
    };
    const [start, end] = [convert('start'), convert('end')];
    return start === undefined || end === undefined ? undefined : { start, end };
}
/** The start of an event, `undefined` when it has none that can be read. */
export function readStart(event) {
    const start = firstProperty(event, 'DTSTART');
    return start === undefined ? undefined : readTime(start.value, parameterValues(start, 'TZID')[0]);
}
/**
 * The end that an event has without DTEND: after its DURATION, else a day
 * later for a date and at once for a time (RFC 5545 section 3.6.1).
 */
export function impliedEnd(event, start, zones) {
    const written = firstProperty(event, 'DURATION');
    const duration = (written === undefined ? undefined : readDuration(written.value)) ?? { days: 0, seconds: 0 };
    if (start.type === 'date') {
        const days = Math.max(1, duration.days + Math.ceil(duration.seconds / DAY_SECONDS));
        return { ...start, wall: start.wall + days * DAY_SECONDS };
    }
    const zone = zones.of(start) ?? UTC;
    const wall = zone.toWall(zone.toInstant(start.wall + duration.days * DAY_SECONDS) + duration.seconds);
    return { ...start, wall: Math.max(wall, start.wall) };
}
/** When an event takes place, `undefined` when it has no start. */
export function readDraftTime(event, zones) {
    const start = readStart(event);
    if (start === undefined)
        return undefined;
    const allDay = start.type === 'date';
    const written = firstProperty(event, 'DTEND');
    let end = written === undefined ? undefined : readTime(written.value, parameterValues(written, 'TZID')[0]);
    // An end of the other type, or before the start, says nothing.
    if (end !== undefined && ((end.type === 'date') !== allDay || (allDay && end.wall <= start.wall)))
        end = undefined;
    if (end !== undefined && !allDay && (zones.of(end) ?? UTC).toInstant(end.wall) < (zones.of(start) ?? UTC).toInstant(start.wall))
        end = undefined;
    end ??= impliedEnd(event, start, zones);
    return { allDay, start: wallToDateTime(start.wall), end: wallToDateTime(end.wall), startZone: zoneOf(start), endZone: zoneOf(end) };
}
const REPEAT_PROPERTIES = ['RRULE', 'EXRULE', 'RDATE'];
/** How a master repeats. */
export function readRepeat(event, zones) {
    const written = REPEAT_PROPERTIES.flatMap((name) => findProperties(event, name).map((property) => ({ name, value: property.value.trim() })));
    const [first] = written;
    if (first === undefined)
        return { type: 'none' };
    const start = readStart(event);
    if (written.length === 1 && first.name === 'RRULE' && start !== undefined) {
        try {
            const pattern = readPattern(parseRule(first.value), start, zones.of(start));
            if (pattern !== undefined)
                return { type: 'pattern', pattern };
        }
        catch {
            // A rule that cannot be read is kept like a custom one.
        }
    }
    return { type: 'custom', text: written.map(({ name, value }) => `${name}:${value}`).join('\n') };
}
/** The editable fields of an event, `undefined` when it has no start. */
export function readDraft(event, zones, me) {
    const time = readDraftTime(event, zones);
    if (time === undefined)
        return undefined;
    const text = (name) => decodeText(firstProperty(event, name)?.value ?? '');
    const uri = (name) => firstProperty(event, name)?.value.trim() ?? '';
    const own = findProperties(event, 'ATTENDEE')[ownAttendee(event, me)];
    return {
        summary: text('SUMMARY'),
        location: text('LOCATION'),
        description: text('DESCRIPTION'),
        url: uri('URL'),
        conference: uri('CONFERENCE'),
        color: uri('COLOR'),
        classification: uri('CLASS').toUpperCase() || 'PUBLIC',
        transparent: uri('TRANSP').toUpperCase() === 'TRANSPARENT',
        status: uri('STATUS').toUpperCase(),
        participation: own === undefined ? undefined : (parameterValues(own, 'PARTSTAT')[0]?.trim().toUpperCase() ?? 'NEEDS-ACTION'),
        time,
        repeat: readRepeat(event, zones),
        categories: readCategories(event),
        people: readPeople(event, me),
        alarms: readAlarms(event),
    };
}
/** The alarms that can be read, each with its position among all of them. */
function readAlarms(event) {
    return findComponents(event, 'VALARM').flatMap((alarm, origin) => {
        const [read] = readDetails({ ...event, children: [alarm] }).alarms;
        return read === undefined ? [] : [{ origin, action: read.action, trigger: read.trigger }];
    });
}
/**
 * The operations that turn one draft into another (R-UX-1); fields left as
 * they were give none.
 *
 * @throws RangeError if an alarm's origin names none of the base's, or one twice
 */
export function eventOperations(base, edited) {
    const operations = [];
    for (const field of SINGLE_FIELDS) {
        const [before, after] = [base[field], edited[field]];
        // The compiler does not follow the field through the union.
        if (!sameValue(before, after))
            operations.push({ kind: 'set', field, before, after });
    }
    const wanted = [...new Set(edited.categories.map((category) => category.trim()))].filter((category) => category !== '');
    for (const value of base.categories)
        if (!wanted.includes(value))
            operations.push({ kind: 'category', field: 'categories', value, present: false });
    for (const value of wanted)
        if (!base.categories.includes(value))
            operations.push({ kind: 'category', field: 'categories', value, present: true });
    for (const before of base.people)
        if (!edited.people.some(({ address }) => sameAddress(address, before.address)))
            operations.push({ kind: 'person', field: 'people', before, after: undefined });
    for (const after of edited.people) {
        const before = base.people.find(({ address }) => sameAddress(address, after.address));
        if (before === undefined || before.role !== after.role || before.answer !== after.answer)
            operations.push({ kind: 'person', field: 'people', before, after });
    }
    const named = new Set();
    for (const alarm of edited.alarms) {
        if (alarm.origin === undefined) {
            operations.push({ kind: 'alarm', field: 'alarms', ordinal: undefined, before: undefined, after: alarm });
            continue;
        }
        const before = base.alarms.find(({ origin }) => origin === alarm.origin);
        if (before === undefined || named.has(alarm.origin))
            throw new RangeError(`The edit names alarm ${String(alarm.origin)}, which the event has not, or twice`);
        named.add(alarm.origin);
        if (!sameAlarm(before, alarm))
            operations.push({ kind: 'alarm', field: 'alarms', ordinal: alarm.origin, before, after: alarm });
    }
    for (const before of base.alarms) {
        if (before.origin !== undefined && !named.has(before.origin))
            operations.push({ kind: 'alarm', field: 'alarms', ordinal: before.origin, before, after: undefined });
    }
    return operations;
}
// ----- Answers and times (R-DATA-29) -----
/** Whether the later of two repetitions gives no date that the earlier did not: it only ends sooner. */
function endsSooner(before, after) {
    if (before.type === 'none' || after.type === 'none')
        return after.type === 'none';
    if (before.type === 'custom' || after.type === 'custom')
        return false;
    const [one, other] = [before.pattern, after.pattern];
    if (!sameValue({ ...one, end: undefined }, { ...other, end: undefined }))
        return false;
    if (one.end.type === 'never')
        return true;
    if (one.end.type === 'count' && other.end.type === 'count')
        return other.end.count <= one.end.count;
    return one.end.type === 'until' && other.end.type === 'until' && Temporal.PlainDate.compare(other.end.day, one.end.day) <= 0;
}
/** Whether an edit gives an event other times, or more of them: what people answered was for those of `base`. */
export function isRescheduled(base, edited) {
    return !sameValue(base.time, edited.time) || (!sameValue(base.repeat, edited.repeat) && !endsSooner(base.repeat, edited.repeat));
}
/**
 * An edited draft that asks people again once it is rescheduled, as a server
 * that schedules does (RFC 6638 section 3.2.8): the answers of `base` fall,
 * and come back should the edit return to its times. An answer that the user
 * notes afterwards stays.
 *
 * @param previous the edited draft before its last change
 */
export function askedAgain(base, previous, edited) {
    const rescheduled = isRescheduled(base, edited);
    if (rescheduled === isRescheduled(base, previous))
        return edited;
    const people = edited.people.map((person) => {
        const given = base.people.find(({ address }) => sameAddress(address, person.address))?.answer;
        if (given === undefined || given === UNANSWERED || person.answer !== (rescheduled ? given : UNANSWERED))
            return person;
        return { ...person, answer: rescheduled ? UNANSWERED : given };
    });
    return { ...edited, people };
}
