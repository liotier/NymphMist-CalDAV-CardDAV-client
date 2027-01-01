// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
import { findComponents, findProperties, firstProperty, parameterValues } from '../model/edit.js';
import { decodeText, splitValue } from '../model/text.js';
import { readShownAlarms } from './alarms.js';
import { DAY_SECONDS, dayOfWall } from './civil.js';
import { expandRule } from './expand.js';
import { readAnswers } from './people.js';
import { parseRule } from './rule.js';
import { readDuration, readPeriod, readTime } from './values.js';
import { ObjectZones, UTC } from './zones.js';
function timeOf(property) {
    return property === undefined ? undefined : readTime(property.value, parameterValues(property, 'TZID')[0]);
}
/** The span between two times, or `undefined` when the second precedes the first or cannot be compared. */
function spanBetween(start, end, zones) {
    if (start.type === 'date' || end.type === 'date') {
        // A date and a time in one event: the days they touch (RFC 5545 wants the same type).
        if (start.type !== 'date')
            return { days: Math.max(0, dayOfWall(end.wall) - dayOfWall(start.wall)), seconds: 0 };
        return { days: Math.ceil((end.wall - start.wall) / DAY_SECONDS), seconds: 0 };
    }
    const startZone = zones.of(start) ?? UTC;
    // Without a zone of its own, the end is in that of the start.
    const endZone = zones.of(end) ?? startZone;
    return { days: 0, seconds: endZone.toInstant(end.wall) - startZone.toInstant(start.wall) };
}
/**
 * How long an event lasts. DTEND gives an exact duration and DURATION a
 * nominal one, the same for every occurrence (RFC 5545 section 3.8.5.3).
 * Without either, a date lasts a day and a time no time at all (section
 * 3.6.1); so does an event that would end before it starts.
 */
function readSpan(event, start, zones) {
    const end = timeOf(firstProperty(event, 'DTEND'));
    const duration = firstProperty(event, 'DURATION');
    let span;
    if (end !== undefined)
        span = spanBetween(start, end, zones);
    else if (duration !== undefined)
        span = readDuration(duration.value);
    if (start.type === 'date')
        return { days: Math.max(1, (span?.days ?? 0) + Math.ceil((span?.seconds ?? 0) / DAY_SECONDS)), seconds: 0 };
    if (span === undefined || span.days * DAY_SECONDS + span.seconds < 0)
        return { days: 0, seconds: 0 };
    return span;
}
/** A COLOR: a CSS colour name, as the RFC wants, or the hexadecimal form some producers write. */
function readColor(value) {
    const text = value?.trim().toLowerCase() ?? '';
    return /^(?:#[0-9a-f]{6}|[a-z]{3,24})$/u.test(text) ? text : undefined;
}
export function readSummary(event) {
    const text = (name) => decodeText(firstProperty(event, name)?.value ?? '').trim();
    const status = text('STATUS').toLowerCase();
    return {
        summary: text('SUMMARY'),
        location: text('LOCATION'),
        color: readColor(firstProperty(event, 'COLOR')?.value),
        status: status === 'confirmed' || status === 'tentative' || status === 'cancelled' ? status : undefined,
        transparent: text('TRANSP').toUpperCase() === 'TRANSPARENT',
    };
}
/** The categories of an event, once each. */
export function readCategories(event) {
    const names = findProperties(event, 'CATEGORIES').flatMap((property) => splitValue(property.value, ',').map((value) => decodeText(value).trim()));
    return [...new Set(names)].filter((name) => name !== '');
}
function readVersion(event, index, zones, issues) {
    const start = timeOf(firstProperty(event, 'DTSTART'));
    if (start === undefined)
        return undefined;
    const zone = zones.of(start);
    if (zone === undefined && start.type === 'zoned')
        issues.add('unknown-zone');
    const identifier = firstProperty(event, 'RECURRENCE-ID');
    return {
        index,
        summary: readSummary(event),
        categories: readCategories(event),
        start,
        zone,
        span: readSpan(event, start, zones),
        recurrenceId: timeOf(identifier),
        andFuture: identifier !== undefined && parameterValues(identifier, 'RANGE').some((range) => range.toUpperCase() === 'THISANDFUTURE'),
        alarms: readShownAlarms(event),
        answers: readAnswers(event),
    };
}
function readSeries(uid, events, zones) {
    const issues = new Set();
    let master;
    let masterEvent;
    const overrides = [];
    for (const { event, index } of events) {
        const version = readVersion(event, index, zones, issues);
        if (version === undefined)
            continue;
        if (version.recurrenceId !== undefined) {
            overrides.push(version);
        }
        else if (master === undefined) {
            master = version;
            masterEvent = event;
        }
    }
    if (master === undefined && overrides.length === 0)
        return undefined;
    const rules = [];
    const dates = [];
    const excluded = [];
    if (masterEvent !== undefined) {
        for (const property of findProperties(masterEvent, 'RRULE')) {
            try {
                rules.push(parseRule(property.value));
            }
            catch {
                issues.add('rule');
            }
        }
        for (const property of findProperties(masterEvent, 'RDATE')) {
            const tzid = parameterValues(property, 'TZID')[0];
            for (const text of property.value.split(',')) {
                const period = readPeriod(text, tzid);
                const start = period?.start ?? readTime(text, tzid);
                if (start === undefined)
                    continue;
                const span = period?.duration ?? (period?.end === undefined ? undefined : spanBetween(start, period.end, zones));
                dates.push({ start, span });
            }
        }
        for (const property of findProperties(masterEvent, 'EXDATE')) {
            const tzid = parameterValues(property, 'TZID')[0];
            for (const text of property.value.split(',')) {
                const value = readTime(text, tzid);
                if (value !== undefined)
                    excluded.push(value);
            }
        }
    }
    return { uid, master, overrides, rules, dates, excluded, issues, zones };
}
/**
 * The events of a calendar object, by UID: one series in an object resource
 * (RFC 4791 section 4.1), several in a feed. Events without a start that can
 * be read are left out.
 */
export function readEvents(calendar, names) {
    const zones = new ObjectZones(names, calendar);
    const byUid = new Map();
    for (const [index, event] of findComponents(calendar, 'VEVENT').entries()) {
        const uid = firstProperty(event, 'UID')?.value.trim() ?? '';
        const events = byUid.get(uid);
        if (events === undefined)
            byUid.set(uid, [{ event, index }]);
        else
            events.push({ event, index });
    }
    return [...byUid].flatMap(([uid, events]) => readSeries(uid, events, zones) ?? []);
}
/** Whether the series has, or may have, more than one occurrence. */
export function isRecurring(series) {
    return series.rules.length > 0 || series.dates.length > 0 || series.overrides.length > 0;
}
/** The end of a rule as a wall time of the event's zone, included. */
function untilWall({ until }, dated, zone) {
    if (until?.type === 'utc')
        return dated ? until.wall : zone.toWall(until.wall);
    // A date as the end of a series of times: that day is still in it.
    if (until?.type === 'date')
        return until.wall + (dated ? 0 : DAY_SECONDS - 1);
    return until?.wall;
}
/**
 * The recurrence set of a series, asked about the wall times of its own zone
 * (a floating series is its own): what an edit needs, which has no display.
 */
export class RecurrenceSet {
    #series;
    #zone;
    #dated;
    #start;
    constructor(series) {
        const reference = series.master ?? series.overrides[0];
        this.#series = series;
        this.#zone = reference?.zone ?? UTC;
        this.#dated = reference?.start.type === 'date';
        this.#start = series.master?.start.wall;
    }
    /** The start that a RECURRENCE-ID, an EXDATE or an RDATE names. */
    wallOf(value) {
        if (this.#dated)
            return dayOfWall(value.wall) * DAY_SECONDS;
        if (value.type === 'floating')
            return value.wall;
        return this.#zone.toWall((this.#series.zones.of(value) ?? this.#zone).toInstant(value.wall));
    }
    #expand(from, to) {
        const start = this.#start;
        if (start === undefined)
            return { walls: [], incomplete: false };
        const walls = new Set(this.#series.rules.length === 0 && start >= from && start < to ? [start] : []);
        let incomplete = false;
        for (const rule of this.#series.rules) {
            try {
                const found = expandRule(rule, start, { from, to, allDay: this.#dated, until: untilWall(rule, this.#dated, this.#zone) });
                for (const wall of found.walls)
                    walls.add(wall);
                incomplete ||= found.incomplete;
            }
            catch {
                incomplete = true;
            }
        }
        return { walls: [...walls], incomplete };
    }
    /** Whether a rule, or the start of the event, gives an occurrence at `wall`. */
    byRule(wall) {
        return this.#expand(wall, wall + 1).walls.length > 0;
    }
    /** Whether the set holds `wall`, before EXDATE. */
    holds(wall) {
        return this.byRule(wall) || this.#series.dates.some(({ start }) => this.wallOf(start) === wall);
    }
    excludes(wall) {
        return this.#series.excluded.some((value) => (value.type === 'date' && !this.#dated ? dayOfWall(value.wall) === dayOfWall(wall) : this.wallOf(value) === wall));
    }
    /** How many occurrences the rules give before `wall`, `undefined` when there are too many to count. */
    countBefore(wall) {
        const { walls, incomplete } = this.#expand(this.#start ?? wall, wall);
        return incomplete ? undefined : walls.length;
    }
    /** Whether nothing of the set is at or after `wall`. */
    endsBefore(wall) {
        const { overrides, dates } = this.#series;
        const { walls, incomplete } = this.#expand(wall, Number.MAX_SAFE_INTEGER);
        const named = [...dates.map(({ start }) => start), ...overrides.flatMap(({ recurrenceId }) => recurrenceId ?? [])];
        return walls.length === 0 && !incomplete && named.every((value) => this.wallOf(value) < wall);
    }
    /** Whether something is left to show once EXDATE has its way; `true` when it cannot be told. */
    remains() {
        const { overrides, rules, dates } = this.#series;
        if (overrides.some(({ recurrenceId }) => recurrenceId !== undefined && !this.excludes(this.wallOf(recurrenceId))))
            return true;
        if (rules.some((rule) => rule.count === undefined && rule.until === undefined))
            return true;
        const { walls, incomplete } = this.#expand(this.#start ?? 0, Number.MAX_SAFE_INTEGER);
        return incomplete || [...walls, ...dates.map(({ start }) => this.wallOf(start))].some((wall) => !this.excludes(wall));
    }
}
/** The end of an occurrence that starts at `start`, a wall time in `zone`. */
function endOf(start, span, zone) {
    return (span.days === 0 ? zone.toInstant(start) : zone.toInstant(start + span.days * DAY_SECONDS)) + span.seconds;
}
/**
 * The occurrences of a series that overlap a range, in no particular order,
 * and what the user has to be told about them.
 */
export function occurrencesOf(series, range) {
    const { master, overrides } = series;
    const { display } = range;
    const issues = new Set(series.issues);
    const occurrences = [];
    const reference = master ?? overrides[0];
    if (reference === undefined)
        return { occurrences, issues };
    if (overrides.length === 0 && series.dates.length === 0) {
        // Most events are far from the range: wall times and instants differ by less than a day.
        const { start, span } = reference;
        const last = start.wall + (span.days + 2) * DAY_SECONDS + span.seconds;
        if (start.wall - 2 * DAY_SECONDS > range.to || (series.rules.length === 0 && last < range.from))
            return { occurrences, issues };
    }
    const dated = reference.start.type === 'date';
    // The wall time of midnight stands for a date.
    const zoneOf = (version) => (version.start.type === 'date' ? UTC : (version.zone ?? display));
    const zone = zoneOf(reference);
    const days = { from: display.toWall(range.from), to: display.toWall(range.to) };
    const add = (key, version, start, end) => {
        const allDay = version.start.type === 'date';
        const { from, to } = allDay ? days : range;
        // An event without duration is in the range that holds its start.
        if (start < to && (end > from || (end === start && start >= from)))
            occurrences.push({ key, original: dated ? key : zone.toWall(key), version, allDay, start, end });
    };
    /** A time that names an occurrence, in the terms of the master's own starts. */
    const keyOf = (value) => {
        if (dated)
            return dayOfWall(value.wall) * DAY_SECONDS;
        // A floating time in a series with a zone is taken in that zone.
        return (series.zones.of(value) ?? zone).toInstant(value.wall);
    };
    const replaced = new Set();
    const futures = [];
    const excluded = new Set();
    /** Days excluded whole, by an EXDATE that is a date in a series of times, which some producers write. */
    const excludedDays = new Set();
    for (const value of series.excluded) {
        if (value.type === 'date' && !dated)
            excludedDays.add(dayOfWall(value.wall));
        else
            excluded.add(keyOf(value));
    }
    for (const version of overrides) {
        if (version.recurrenceId === undefined)
            continue;
        const key = keyOf(version.recurrenceId);
        if (excluded.has(key))
            continue;
        replaced.add(key);
        const own = zoneOf(version);
        add(key, version, own.toInstant(version.start.wall), endOf(version.start.wall, version.span, own));
        if (version.andFuture)
            futures.push({ key, version, shift: own.toWall(own.toInstant(version.start.wall)) - own.toWall(key) });
    }
    if (master === undefined)
        return { occurrences, issues };
    futures.sort((a, b) => a.key - b.key);
    const emit = (wall, span) => {
        const start = zone.toInstant(wall);
        if (replaced.has(start) || excluded.has(start) || excludedDays.has(dayOfWall(wall)))
            return;
        replaced.add(start);
        const future = futures.findLast((item) => item.key < start);
        if (future === undefined) {
            add(start, master, start, endOf(wall, span, zone));
        }
        else {
            const own = zoneOf(future.version);
            const moved = own.toWall(start) + future.shift;
            add(start, future.version, own.toInstant(moved), endOf(moved, future.version.span, own));
        }
    };
    const extent = (span) => span.days * DAY_SECONDS + span.seconds;
    // Clocks differ by less than a day between zones and seasons, taken twice.
    const margin = 2 * DAY_SECONDS + Math.max(extent(master.span), 0, ...futures.map(({ version, shift }) => Math.abs(shift) + extent(version.span)));
    const bounds = { from: zone.toWall(range.from) - margin, to: zone.toWall(range.to) + margin, allDay: dated };
    if (series.rules.length === 0)
        emit(master.start.wall, master.span);
    for (const rule of series.rules) {
        try {
            const { walls, incomplete } = expandRule(rule, master.start.wall, { ...bounds, until: untilWall(rule, dated, zone) });
            if (incomplete)
                issues.add('incomplete');
            for (const wall of walls)
                emit(wall, master.span);
        }
        catch {
            issues.add('rule');
            emit(master.start.wall, master.span);
        }
    }
    for (const { start, span } of series.dates)
        emit(dated ? dayOfWall(start.wall) * DAY_SECONDS : zone.toWall(keyOf(start)), span ?? master.span);
    return { occurrences, issues };
}
