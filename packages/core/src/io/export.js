// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/**
 * Files made of what the collections hold (R-DATA-50 to R-DATA-52). The lines
 * of the objects are written as the server holds them; only what surrounds
 * the events of a calendar is made here, since a file holds one calendar
 * where the server keeps one for each object.
 */
import { DAY_SECONDS } from '../calendar/civil.js';
import { zoneDefinition } from '../calendar/definition.js';
import { readTime } from '../calendar/values.js';
import { ZoneNames, zoneName } from '../calendar/zones.js';
import { parseComponent, sameName, serialise } from '../model/content-line.js';
import { component, findComponents, firstProperty, parameterValues, property, withParameter, withValue } from '../model/edit.js';
import { encodeText } from '../model/text.js';
import { pacer } from './pause.js';
/**
 * The invitation to an event (RFC 5546 section 3.2.2), for the organiser to
 * send where no server does (R-DATA-29): the events of the object to which
 * people are invited, without what is not theirs to receive: the reminders
 * of the organiser, and what a server that schedules notes for itself (RFC
 * 6638 section 7). An occurrence from which everybody was removed does not
 * take place for those invited to the others: it is an exception of the
 * series that they receive.
 */
export function exportInvitation(text, options) {
    const calendar = parseComponent(text);
    const nobody = (event) => firstProperty(event, 'ATTENDEE') === undefined;
    const excluded = findComponents(calendar, 'VEVENT').filter(nobody).flatMap((event) => {
        const original = firstProperty(event, 'RECURRENCE-ID');
        return original === undefined ? [] : [property('EXDATE', original.value, { parameters: original.parameters })];
    });
    const invited = calendar.children.flatMap((child) => {
        if (child.kind !== 'component' || !sameName(child.name, 'VEVENT'))
            return [child];
        if (nobody(child))
            return [];
        return [invitation(child, firstProperty(child, 'RECURRENCE-ID') === undefined ? excluded : [])];
    });
    return exportCalendar([serialise({ ...calendar, children: invited })], { ...options, whole: false, method: 'REQUEST' });
}
function invitation(event, excluded) {
    const own = (item) => ['SCHEDULE-AGENT', 'SCHEDULE-STATUS', 'SCHEDULE-FORCE-SEND'].reduce((kept, name) => withParameter(kept, name, undefined), item);
    const children = event.children.flatMap((child) => {
        if (child.kind === 'component')
            return sameName(child.name, 'VALARM') ? [] : [child];
        return sameName(child.name, 'DTSTART') ? [child, ...excluded] : [own(child)];
    });
    return { ...event, children };
}
const tzidOf = (item) => parameterValues(item, 'TZID')[0]?.trim();
function* properties(target) {
    for (const child of target.children) {
        if (child.kind === 'property')
            yield child;
        else
            yield* properties(child);
    }
}
/** The zones that the components name, each with the earliest wall time given in it. */
function usedZones(parts) {
    const used = new Map();
    for (const part of parts) {
        for (const item of properties(part)) {
            const tzid = tzidOf(item);
            if (tzid === undefined || tzid === '')
                continue;
            for (const value of item.value.split(',')) {
                const wall = readTime(value.split('/')[0] ?? '', tzid)?.wall;
                used.set(tzid, Math.min(used.get(tzid) ?? Infinity, wall ?? Infinity));
            }
        }
    }
    return used;
}
function withZoneNamed(target, from, to) {
    return {
        ...target,
        children: target.children.map((child) => {
            if (child.kind === 'component')
                return withZoneNamed(child, from, to);
            return tzidOf(child) === from ? withParameter(child, 'TZID', [to]) : child;
        }),
    };
}
/**
 * One definition for each zone that the file names (RFC 5545 section 3.6.5).
 * Objects written by different clients define the same zone in different
 * words: where they disagree, the platform's definition takes their place,
 * as it does in the views (R-DATA-30); a zone that the platform does not know
 * keeps each of its definitions, under names of their own.
 */
function joinZones(objects, now) {
    const names = new ZoneNames();
    const byName = new Map();
    for (const object of objects) {
        for (const [tzid, earliest] of usedZones(object.parts)) {
            const definition = object.zones.get(tzid);
            const zone = byName.get(tzid) ?? { earliest: Infinity, users: [] };
            zone.earliest = Math.min(zone.earliest, earliest);
            zone.users.push({ object, text: definition === undefined ? undefined : serialise(definition) });
            byName.set(tzid, zone);
        }
    }
    const definitions = [];
    const taken = new Set(byName.keys());
    for (const [tzid, { earliest, users }] of byName) {
        const texts = new Set(users.map(({ text }) => text));
        const id = texts.size === 1 && !texts.has(undefined) ? undefined : names.find(tzid)?.id;
        if (id !== undefined && Number.isFinite(earliest)) {
            // A day earlier covers every zone.
            definitions.push(zoneDefinition(tzid, id, earliest - DAY_SECONDS, Math.floor(now.getTime() / 1000)));
            continue;
        }
        taken.delete(tzid);
        let number = 1;
        for (const text of texts) {
            if (text === undefined)
                continue;
            let name = tzid;
            while (taken.has(name))
                name = `${tzid} (${String(++number)})`;
            taken.add(name);
            const definition = parseComponent(text);
            if (name === tzid) {
                definitions.push(definition);
                continue;
            }
            definitions.push({ ...definition, children: definition.children.map((child) => (child.kind === 'property' && sameName(child.name, 'TZID') ? withValue(child, encodeText(name)) : child)) });
            for (const user of users)
                if (user.text === text)
                    user.object.parts = user.object.parts.map((part) => withZoneNamed(part, tzid, name));
        }
    }
    return definitions;
}
/** Joins calendar objects into one file (R-DATA-51). */
export async function exportCalendar(texts, options) {
    const step = pacer(options.signal);
    const objects = [];
    let left = 0;
    for (const text of texts) {
        await step();
        try {
            const calendar = parseComponent(text);
            const parts = calendar.children.filter((child) => child.kind === 'component' && (options.whole ? !sameName(child.name, 'VTIMEZONE') : sameName(child.name, 'VEVENT')));
            if (parts.length === 0)
                throw new RangeError('Nothing to export');
            objects.push({ parts, zones: new Map(findComponents(calendar, 'VTIMEZONE').map((zone) => [zoneName(zone), zone])) });
        }
        catch {
            left++;
        }
    }
    const zones = joinZones(objects, options.now);
    const calendar = component('VCALENDAR', [
        property('VERSION', '2.0'),
        property('PRODID', encodeText(options.product)),
        ...(options.method === undefined ? [] : [property('METHOD', options.method)]),
        ...(options.name === undefined ? [] : [property('NAME', encodeText(options.name)), property('X-WR-CALNAME', encodeText(options.name))]),
        ...zones,
        ...objects.flatMap(({ parts }) => parts),
    ]);
    return { text: serialise(calendar), items: objects.length, left };
}
/**
 * Joins contacts into one file, each as the server holds it (R-DATA-51), but
 * for the ends of the lines: a report gives objects within XML, whose parser
 * makes LF of CRLF (XML 1.0 section 2.11), while a file must have CRLF
 * (RFC 6350 section 3.2).
 */
export function exportContacts(texts) {
    const cards = [];
    let left = 0;
    for (const text of texts) {
        const card = text.trim();
        if (/^BEGIN:VCARD\r?\n/iu.test(card) && /\nEND:VCARD$/iu.test(card))
            cards.push(`${card.replace(/\r\n|\r|\n/gu, '\r\n')}\r\n`);
        else
            left++;
    }
    return { text: cards.join(''), items: cards.length, left };
}
/** A name for a file, from that of a calendar, an event or a contact: without what some system refuses in one. */
export function fileNameOf(title, extension, fallback) {
    const words = title
        .normalize('NFC')
        .split(/[\p{Cc}\p{Cf}\s/\\:*?"<>|]+/u)
        .filter((word) => word !== '');
    const characters = Array.from(words.join(' ')).slice(0, 80);
    // Points and spaces at either end are hidden on some systems, refused on others.
    const kept = (character) => character !== '.' && character !== ' ';
    const name = characters.slice(Math.max(0, characters.findIndex(kept)), characters.findLastIndex(kept) + 1).join('');
    return `${name === '' ? fallback : name}${extension}`;
}
