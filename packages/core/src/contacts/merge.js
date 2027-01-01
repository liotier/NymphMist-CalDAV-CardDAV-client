// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/**
 * Two cards of one person made into one (R-DATA-74): the card kept takes
 * what the other has besides. Where only one of two values can stay, or be
 * the first, the user is asked, and the card kept is proposed; what cannot be
 * taken over at all is named. Nothing of the other card goes without being in
 * the result, in a question or in that list, but for what says of a card
 * which card it is.
 *
 * Between cards of one version, a property is taken as it was written, with
 * its parameters. Between versions, the properties that an editor knows are
 * written in the form of the card kept.
 */
import {} from '../model/content-line.js';
import { firstProperty, parameterValues, withParameter } from '../model/edit.js';
import { dateValue, editableItems, forVersion, nameFromParts, replay } from './edit.js';
import { samePhone } from './phone.js';
import { parsePartialDate } from './values.js';
/** What says of a card which card it is, or how it was written: the card kept has its own. */
const OF_THE_CARD = new Set(['VERSION', 'PRODID', 'UID', 'REV', 'KIND', 'SOURCE', 'CLIENTPIDMAP', 'CREATED', 'X-ADDRESSBOOKSERVER-KIND', 'X-ABSHOWAS', 'X-ABUID']);
/** The name, and what is made from it. */
const NAME = new Set([
    'FN',
    'N',
    'X-PHONETIC-FIRST-NAME',
    'X-PHONETIC-MIDDLE-NAME',
    'X-PHONETIC-LAST-NAME',
    'SORT-STRING',
    'X-EVOLUTION-FILE-AS',
]);
/** A card has one of each. */
const ONE = new Set(['BDAY', 'ANNIVERSARY', 'GENDER', 'PHOTO', 'X-PHONETIC-ORG']);
/** A card may have several, of which programs show the first. */
const FIRST_SHOWN = new Set(['ORG', 'TITLE', 'ROLE']);
const DATES = new Set(['BDAY', 'ANNIVERSARY', 'X-ABDATE']);
/** Several values in one property. */
const LISTS = new Set(['NICKNAME', 'CATEGORIES']);
/** The properties that no editor offers and of which a card may have several (RFC 6350, 6715, 8605, 9554; RFC 2426 for `LABEL`). */
const SEVERAL = new Set([
    'TZ',
    'GEO',
    'LANG',
    'LABEL',
    'LOGO',
    'SOUND',
    'KEY',
    'FBURL',
    'CALADRURI',
    'CALURI',
    'EXPERTISE',
    'HOBBY',
    'INTEREST',
    'ORG-DIRECTORY',
    'CONTACT-URI',
    'SOCIALPROFILE',
    'PRONOUNS',
    'GRAMGENDER',
    'XML',
    // What an editor knows, where it is encoded in a way that no editor offers.
    'TEL',
    'EMAIL',
    'ADR',
    'URL',
    'IMPP',
    'RELATED',
    'NOTE',
    'ORG',
    'TITLE',
    'ROLE',
    'NICKNAME',
    'CATEGORIES',
]);
/** Apple's lines that only say something of the others of their group (R-DATA-13). */
const OF_A_GROUP = new Set(['X-ABLABEL', 'X-ABADR']);
const NO_LABEL = { types: [], custom: undefined };
const NO_NAME = [[''], [''], [''], [''], ['']];
const upper = (text) => text.toUpperCase();
/** A text without what nobody would call a difference: case and white space. */
function plain(text) {
    return text.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
}
function textOf(value) {
    return value.parts[0]?.[0] ?? '';
}
function plainParts(value) {
    const parts = value.parts.map((part) => part.map(plain).filter((text) => text !== '').join(','));
    while (parts.at(-1) === '')
        parts.pop();
    return parts;
}
function isEmpty(value) {
    return plainParts(value).length === 0;
}
function address(text) {
    try {
        return new URL(text.trim()).href.toLowerCase();
    }
    catch {
        return plain(text);
    }
}
/** A date in the form of a card of `version`, as an editor gives it (R-DATA-17); what is more than a day, or less, as written. */
function dateIn(version, text) {
    const { year, month, day } = parsePartialDate(text) ?? {};
    if (month === undefined || day === undefined || /t/iu.test(text))
        return text;
    return year === undefined ? `${version === '4.0' ? '--' : '-'}${dateValue(version, 0, month, day).slice(4)}` : dateValue(version, year, month, day);
}
function compareDates(kept, other) {
    const [a, b] = [parsePartialDate(kept), parsePartialDate(other)];
    if (a === undefined || b === undefined)
        return plain(kept) === plain(other) ? 'same' : 'different';
    const fields = ['year', 'month', 'day'];
    if (fields.some((field) => a[field] !== undefined && b[field] !== undefined && a[field] !== b[field]))
        return 'different';
    const [mine, theirs] = [a, b].map((date) => fields.filter((field) => date[field] !== undefined).length);
    const both = fields.filter((field) => a[field] !== undefined && b[field] !== undefined).length;
    if (both === theirs)
        return mine === theirs ? 'same' : 'kept-says-more';
    return both === mine ? 'other-says-more' : 'different';
}
function compare(property, kept, other) {
    const same = (yes) => (yes ? 'same' : 'different');
    switch (property) {
        case 'TEL':
            return same(samePhone(textOf(kept), textOf(other)) || plain(textOf(kept)) === plain(textOf(other)));
        case 'URL':
        case 'IMPP':
        case 'SOCIALPROFILE':
        case 'X-SOCIALPROFILE':
            return same(address(textOf(kept)) === address(textOf(other)));
        case 'PHOTO':
            return same(textOf(kept) === textOf(other));
        case 'BDAY':
        case 'ANNIVERSARY':
            return compareDates(textOf(kept), textOf(other));
        case 'X-ABDATE': {
            // Two dates of one label say more or less of the same day; under two labels they are two days.
            const labels = [kept, other].map(({ label }) => plain(label.custom ?? label.types.join(' ')));
            return labels[0] === labels[1] ? compareDates(textOf(kept), textOf(other)) : 'different';
        }
        case 'ADR':
            return same(plainParts(kept).filter(Boolean).join(' ') === plainParts(other).filter(Boolean).join(' '));
        case 'ORG': {
            const [a, b] = [plainParts(kept), plainParts(other)];
            if (b.every((part, at) => part === a[at]))
                return a.length === b.length ? 'same' : 'kept-says-more';
            return a.every((part, at) => part === b[at]) ? 'other-says-more' : 'different';
        }
        default:
            return same(plainParts(kept).join(';') === plainParts(other).join(';'));
    }
}
function unlabelled({ label }) {
    return label.custom === undefined && label.types.every((type) => type === 'voice');
}
function versionOf(card) {
    return firstProperty(card, 'VERSION')?.value.trim() === '4.0' ? '4.0' : '3.0';
}
function properties(card) {
    return card.children.filter((child) => child.kind === 'property');
}
/** A property that is not preferred: it joins a card that prefers another. */
function notPreferred(property) {
    let result = parameterValues(property, 'PREF').length > 0 ? withParameter(property, 'PREF', undefined) : property;
    const types = parameterValues(property, 'TYPE').flatMap((value) => value.split(','));
    const others = types.filter((type) => type.trim().toLowerCase() !== 'pref');
    if (others.length < types.length)
        result = withParameter(result, 'TYPE', others.length > 0 ? others : undefined);
    return result;
}
/** The properties of the other card that join the card kept, in the names that it has free. */
class Guests {
    #kept;
    #groups = new Map();
    #alternatives = new Map();
    #taken = [];
    #nextGroup;
    #nextAlternative;
    constructor(kept) {
        this.#kept = kept;
        const highest = (numbers) => Math.max(0, ...numbers.map((number) => (number !== undefined && /^\d{1,9}$/u.test(number) ? Number(number) : 0)));
        const lines = properties(kept);
        this.#nextGroup = highest(lines.map(({ group }) => /^item(\d+)$/iu.exec(group ?? '')?.[1])) + 1;
        this.#nextAlternative = highest(lines.flatMap((line) => [...parameterValues(line, 'ALTID')])) + 1;
    }
    get taken() {
        return this.#taken;
    }
    take(property, preferred) {
        let guest = preferred ? property : notPreferred(property);
        if (property.group !== undefined) {
            const group = property.group.toLowerCase();
            const name = this.#groups.get(group) ?? `item${String(this.#nextGroup++)}`;
            this.#groups.set(group, name);
            guest = { ...guest, group: name, raw: undefined };
        }
        // Two versions of one thing, such as a name in two scripts, share a number (RFC 6350 section 5.4), which the card kept may use for others.
        const [alternative] = parameterValues(property, 'ALTID');
        if (alternative !== undefined) {
            const key = `${upper(property.name)}\n${alternative}`;
            const number = this.#alternatives.get(key) ?? String(this.#nextAlternative++);
            this.#alternatives.set(key, number);
            guest = withParameter(guest, 'ALTID', [number]);
        }
        // It refers to a list of programs that stays with the other card (section 7.1).
        if (parameterValues(property, 'PID').length > 0)
            guest = withParameter(guest, 'PID', undefined);
        this.#taken.push(guest);
    }
    /** The labels of the groups that were taken, from the other card. */
    bringLabels(other) {
        for (const line of properties(other)) {
            const group = line.group === undefined ? undefined : this.#groups.get(line.group.toLowerCase());
            if (group !== undefined && OF_A_GROUP.has(upper(line.name)))
                this.#taken.push({ ...line, group, raw: undefined });
        }
    }
    join(card) {
        return this.#taken.length === 0 ? card : { ...this.#kept, children: [...card.children, ...this.#taken] };
    }
}
/** What stands for a name where there is none: nothing, or an address or a number of the contact. */
function isNameless(items) {
    const parts = items.find(({ property }) => property === 'N');
    if (parts !== undefined && !isEmpty(parts.value))
        return false;
    const shown = items.find(({ property }) => property === 'FN');
    if (shown === undefined || isEmpty(shown.value))
        return true;
    const name = textOf(shown.value);
    return items.some(({ property, value }) => (property === 'EMAIL' && plain(textOf(value)) === plain(name)) || (property === 'TEL' && samePhone(textOf(value), name)));
}
/**
 * The card kept with what the other one has besides (R-DATA-74). Merging
 * what was merged already changes nothing.
 *
 * @param kept a vCard 3.0 or 4.0 of a person or a company, as `other`; not a group
 */
export function mergeCards(kept, other, choices = new Map()) {
    const version = versionOf(kept);
    const alike = version === versionOf(other);
    const mine = editableItems(kept);
    const offeredItems = editableItems(other);
    const theirs = offeredItems.flatMap((item) => {
        if (isEmpty(item.value))
            return [];
        if (alike)
            return [item];
        const parts = DATES.has(item.property) ? [[dateIn(version, textOf(item.value))]] : item.value.parts;
        const { property, ...value } = forVersion({ ...item.value, parts, property: item.property, origin: undefined }, version);
        return [{ ...item, property, value }];
    });
    const guests = new Guests(kept);
    const operations = [];
    const removed = new Set();
    const questions = [];
    const lost = new Set();
    const of = (items, property) => items.filter((item) => item.property === property);
    const change = (item, after) => {
        operations.push({ kind: 'change', property: item.property, ordinal: item.origin, before: item.value, after });
    };
    const remove = (item) => {
        operations.push({ kind: 'remove', property: item.property, ordinal: item.origin, before: item.value });
    };
    const add = (item, preferred = item.value.preferred && !of(mine, item.property).some(({ value }) => value.preferred)) => {
        if (alike)
            guests.take(item.source, preferred);
        else
            operations.push({ kind: 'add', property: item.property, after: { ...item.value, preferred } });
    };
    /** The item of the card kept gives way to the other's. */
    const replace = (item, by) => {
        if (alike) {
            remove(item);
            add(by, item.value.preferred);
        }
        else {
            change(item, { ...by.value, preferred: item.value.preferred });
        }
    };
    const ask = (question) => {
        questions.push(question);
        const choice = choices.get(question.property) ?? 'kept';
        return choice === 'both' && !question.several ? 'kept' : choice;
    };
    // The name, with all that belongs to it.
    const takeName = () => {
        const parts = of(theirs, 'N')[0]?.value.parts;
        for (const property of NAME) {
            const [held] = of(mine, property);
            const [guest] = of(theirs, property);
            // Every card has a name as shown, and one of version 3.0 its parts.
            const made = property === 'FN' ? [[nameFromParts(parts ?? NO_NAME)]] : property === 'N' && held !== undefined ? NO_NAME : undefined;
            const value = guest?.value ?? (made && { parts: made, label: NO_LABEL, preferred: false });
            if (alike && guest !== undefined) {
                if (held !== undefined)
                    remove(held);
                guests.take(guest.source, true);
            }
            else if (held !== undefined) {
                if (value === undefined)
                    remove(held);
                else
                    change(held, value);
            }
            else if (value !== undefined) {
                operations.push({ kind: 'add', property, after: value });
            }
        }
        const edited = new Set([...mine, ...offeredItems].map(({ source }) => source));
        const made = (card) => properties(card).filter((line) => NAME.has(upper(line.name)) && !edited.has(line));
        for (const line of made(kept))
            removed.add(line);
        for (const line of made(other))
            guests.take(line, true);
    };
    const fillName = () => {
        for (const item of theirs) {
            if (!NAME.has(item.property))
                continue;
            const [held] = of(mine, item.property);
            if (held === undefined)
                add(item);
            else if (isEmpty(held.value))
                replace(held, item);
        }
    };
    if (!isNameless(theirs)) {
        if (isNameless(mine)) {
            takeName();
        }
        else {
            const shown = [mine, theirs].map((items) => of(items, 'FN')[0]?.value).filter((value) => value !== undefined);
            const parts = [mine, theirs].map((items) => of(items, 'N')[0]?.value).filter((value) => value !== undefined && !isEmpty(value));
            const differ = (values, property) => {
                const [a, b] = values;
                return a !== undefined && b !== undefined && compare(property, a, b) === 'different' ? [a, b] : undefined;
            };
            const [byName, byParts] = [differ(shown, 'FN'), differ(parts, 'N')];
            const compared = byName ?? byParts;
            if (compared === undefined)
                fillName();
            else if (ask({ property: 'N', compared: byName === undefined ? 'N' : 'FN', kept: compared[0], other: compared[1], several: false }) === 'other')
                takeName();
        }
    }
    // Everything else that an editor knows, property by property.
    for (const property of new Set(theirs.map((item) => item.property))) {
        if (NAME.has(property))
            continue;
        const held = of(mine, property).filter(({ value }) => !isEmpty(value));
        const offered = of(theirs, property);
        const [first] = held;
        const [guest] = offered;
        if (guest === undefined)
            continue;
        // A second photo, or birthday: a card has one.
        if (ONE.has(property) && offered.some(({ value }) => compare(property, guest.value, value) === 'different'))
            lost.add(property);
        if (first === undefined) {
            const empty = of(mine, property)[0];
            for (const [at, item] of offered.entries()) {
                if (at === 0 && empty !== undefined)
                    replace(empty, item);
                else if (at === 0 || !ONE.has(property))
                    add(item);
            }
        }
        else if (LISTS.has(property)) {
            const known = new Set(held.flatMap(({ value }) => value.parts.flat().map(plain)));
            const more = offered.flatMap(({ value }) => value.parts.flat()).filter((text) => plain(text) !== '' && !known.has(plain(text)) && known.add(plain(text)));
            if (more.length > 0)
                change(first, { ...first.value, parts: [[...(first.value.parts[0] ?? []), ...more]] });
        }
        else if (property === 'NOTE') {
            let note = textOf(first.value);
            const others = held.slice(1).map(({ value }) => plain(textOf(value)));
            for (const { value } of offered) {
                const text = textOf(value);
                if ([plain(note), ...others].some((known) => known.includes(plain(text))))
                    continue;
                note = plain(text).includes(plain(note)) ? text : `${note.trimEnd()}\n\n${text}`;
            }
            if (note !== textOf(first.value))
                change(first, { ...first.value, parts: [[note]] });
        }
        else if (ONE.has(property)) {
            const comparison = compare(property, first.value, guest.value);
            if (comparison === 'other-says-more')
                replace(first, guest);
            else if (comparison === 'different' && ask({ property, compared: property, kept: first.value, other: guest.value, several: false }) === 'other')
                replace(first, guest);
        }
        else if (FIRST_SHOWN.has(property)) {
            const fresh = [];
            for (const item of offered) {
                const comparisons = held.map(({ value }) => compare(property, value, item.value));
                const lesser = held[comparisons.indexOf('other-says-more')];
                if (comparisons.some((comparison) => comparison === 'same' || comparison === 'kept-says-more'))
                    continue;
                if (lesser === undefined)
                    fresh.push(item);
                else
                    replace(lesser, item);
            }
            const [newcomer] = fresh;
            if (newcomer === undefined)
                continue;
            const choice = ask({ property, compared: property, kept: first.value, other: newcomer.value, several: true });
            if (choice === 'other')
                for (const item of held)
                    if (!offered.some(({ value }) => compare(property, item.value, value) !== 'different'))
                        remove(item);
            if (choice !== 'kept')
                for (const item of fresh)
                    add(item);
        }
        else {
            const matched = new Set();
            for (const item of offered) {
                const twin = held.find(({ value }) => compare(property, value, item.value) !== 'different');
                if (twin === undefined) {
                    add(item);
                }
                else if (!matched.has(twin)) {
                    matched.add(twin);
                    if (compare(property, twin.value, item.value) === 'other-says-more')
                        replace(twin, item);
                    else if (unlabelled(twin.value) && !unlabelled(item.value))
                        change(twin, { ...twin.value, label: item.value.label });
                }
            }
        }
    }
    // What no editor knows (R-DATA-1).
    const known = new Set(offeredItems.map(({ source }) => source));
    const own = properties(kept);
    for (const line of properties(other)) {
        const name = upper(line.name);
        if (known.has(line) || line.value.trim() === '' || OF_THE_CARD.has(name) || NAME.has(name) || OF_A_GROUP.has(name))
            continue;
        const namesakes = own.filter((candidate) => upper(candidate.name) === name);
        if (namesakes.some(({ value }) => value === line.value))
            continue;
        const encoded = parameterValues(line, 'ENCODING').length > 0;
        if ((!alike && encoded) || (namesakes.length > 0 && !SEVERAL.has(name)))
            lost.add(name);
        else
            guests.take(line, true);
    }
    for (const child of other.children)
        if (child.kind === 'component')
            lost.add(upper(child.name));
    guests.bringLabels(other);
    const replayed = replay(kept, kept, operations);
    const children = removed.size === 0 ? replayed.card.children : replayed.card.children.filter((child) => child.kind !== 'property' || !removed.has(child));
    const changed = replayed.changed || guests.taken.length > 0 || children.length !== replayed.card.children.length;
    return { card: changed ? guests.join({ ...replayed.card, children }) : kept, changed, questions, lost: [...lost] };
}
/** How much a card holds: of two, the one that holds more is kept (R-DATA-74). */
export function weightOf(card) {
    return properties(card).filter(({ name, value }) => !OF_THE_CARD.has(upper(name)) && !OF_A_GROUP.has(upper(name)) && value.replace(/[;,\s]/gu, '') !== '').length;
}
