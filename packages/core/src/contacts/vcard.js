// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/**
 * The read model of a vCard, version 4.0 (RFC 6350) or 3.0 (RFC 2426): what
 * a contact view displays, derived from the content-line tree (4.1,
 * ADR 0013) without changing it. The editor of M4 works on drafts of its
 * own; nothing here is written back.
 *
 * Every property ends up somewhere (R-DATA-15): interpreted (names,
 * organisation, images, categories, group members), listed as a field with
 * its label, or among the technical properties of {@link TECHNICAL_PROPERTIES},
 * which tell the reader nothing. A property this module does not know is a
 * text field named after the property, so that a contact view displays
 * every field a contact contains.
 */
import { sameName } from '../model/content-line.js';
import { parameterValues } from '../model/edit.js';
import { decodeText, splitValue } from '../model/text.js';
import { decodeUriValue, imageFromUri, imageMediaType, inlineImage, isOmittedYear, OMITTED_YEAR, parseCoordinates, parsePartialDate, } from './values.js';
/**
 * Properties that carry nothing for a reader: versions, identifiers,
 * revision stamps, synchronisation maps, producers' internal flags, and the
 * Apple properties that only qualify another one (its label, its address
 * format, its card type).
 */
export const TECHNICAL_PROPERTIES = new Set([
    'VERSION',
    'PRODID',
    'REV',
    'UID',
    'KIND',
    'MEMBER',
    'CLIENTPIDMAP',
    'CREATED',
    'JSPROP',
    'SORT-STRING',
    'PROFILE',
    'NAME',
    'CLASS',
    'X-ADDRESSBOOKSERVER-KIND',
    'X-ADDRESSBOOKSERVER-MEMBER',
    'X-ABLABEL',
    'X-ABADR',
    'X-ABSHOWAS',
    'X-ABUID',
    'X-EVOLUTION-FILE-AS',
    'X-EVOLUTION-LIST',
    'X-EVOLUTION-LIST-SHOW-ADDRESSES',
    'X-EVOLUTION-WANTS-HTML',
    'X-MOZILLA-HTML',
]);
/** Instant-messaging properties of vCard 3.0 producers, before IMPP (RFC 4770). */
const MESSAGING = new Map([
    ['IMPP', undefined],
    ['X-SIP', 'sip'],
    ['X-AIM', 'aim'],
    ['X-JABBER', 'jabber'],
    ['X-ICQ', 'icq'],
    ['X-MSN', 'msn'],
    ['X-YAHOO', 'yahoo'],
    ['X-SKYPE', 'skype'],
    ['X-SKYPE-USERNAME', 'skype'],
    ['X-GADUGADU', 'gadugadu'],
    ['X-GROUPWISE', 'groupwise'],
    ['X-QQ', 'qq'],
    ['X-MATRIX', 'matrix'],
]);
/** URI-valued properties, with the label they imply. */
const LINKS = new Map([
    ['URL', undefined],
    ['SOURCE', 'source'],
    ['FBURL', 'free-busy'],
    ['CALURI', 'calendar'],
    ['CALADRURI', 'calendar-request'],
    ['ORG-DIRECTORY', 'directory'],
    ['CONTACT-URI', 'contact'],
    ['SOCIALPROFILE', 'social'],
    ['X-SOCIALPROFILE', 'social'],
    ['X-EVOLUTION-BLOG-URL', 'blog'],
    ['X-EVOLUTION-VIDEO-URL', 'video'],
]);
/** People related to the contact, with the relation they imply. */
const RELATED = new Map([
    ['RELATED', undefined],
    ['X-ABRELATEDNAMES', undefined],
    ['X-ASSISTANT', 'assistant'],
    ['X-MANAGER', 'manager'],
    ['X-SPOUSE', 'spouse'],
    ['X-EVOLUTION-ASSISTANT', 'assistant'],
    ['X-EVOLUTION-MANAGER', 'manager'],
    ['X-EVOLUTION-SPOUSE', 'spouse'],
    ['X-KADDRESSBOOK-X-ASSISTANTSNAME', 'assistant'],
    ['X-KADDRESSBOOK-X-MANAGERSNAME', 'manager'],
    ['X-KADDRESSBOOK-X-SPOUSENAME', 'spouse'],
]);
/** Date-valued properties, with the occasion they mark. */
const DATES = new Map([
    ['BDAY', 'birthday'],
    ['ANNIVERSARY', 'anniversary'],
    ['DEATHDATE', 'death'],
    ['X-ABDATE', undefined],
    ['X-ANNIVERSARY', 'anniversary'],
    ['X-EVOLUTION-ANNIVERSARY', 'anniversary'],
    ['X-KADDRESSBOOK-X-ANNIVERSARY', 'anniversary'],
]);
const IGNORED_TYPES = new Set(['pref', 'internet']);
function upper(name) {
    return name.toUpperCase();
}
/** A TEXT value, unescaped; lists and structured values are split before. */
function text(value) {
    return decodeText(value);
}
function list(value) {
    return splitValue(value, ',')
        .map((part) => text(part).trim())
        .filter((part) => part !== '');
}
function components(value) {
    return splitValue(value, ';').map((component) => list(component));
}
function typesOf(property) {
    return parameterValues(property, 'TYPE')
        .flatMap((value) => value.split(','))
        .map((value) => value.trim().toLowerCase())
        .filter((value) => value !== '');
}
/** Whether an item is the preferred one of its kind: `TYPE=pref` (3.0) or `PREF=1` (4.0). */
export function isPreferred(property) {
    return typesOf(property).includes('pref') || parameterValues(property, 'PREF').some((value) => value.trim() === '1');
}
function isBinary(property) {
    return parameterValues(property, 'ENCODING').some((value) => {
        const encoding = value.trim().toLowerCase();
        return encoding === 'b' || encoding === 'base64';
    });
}
/** Apple's standard labels are written `_$!<Mobile>!$_`. */
export function appleStandardLabel(label) {
    return label.startsWith('_$!<') && label.endsWith('>!$_') && label.length > 8 ? label.slice(4, -4) : undefined;
}
/**
 * An item's label (R-DATA-13): Apple's label of its property group, else its
 * TYPE values, with `implied` first when the property implies one.
 */
export function labelOf(property, labels, implied) {
    const apple = property.group === undefined ? undefined : labels.get(property.group.toLowerCase());
    if (apple !== undefined) {
        const standard = appleStandardLabel(apple);
        return standard === undefined ? { types: [], custom: apple } : { types: [standard.toLowerCase()], custom: undefined };
    }
    let types = typesOf(property).filter((type) => !IGNORED_TYPES.has(type));
    if (types.length > 1)
        types = types.filter((type) => type !== 'voice');
    if (implied !== undefined && !types.includes(implied))
        types = [implied, ...types];
    return { types, custom: undefined };
}
function field(property, kind, label, value, extra = {}) {
    return {
        property: upper(property.name),
        kind,
        label,
        preferred: isPreferred(property),
        text: value,
        address: extra.address,
        date: extra.date,
        coordinates: extra.coordinates,
        formatted: extra.formatted,
    };
}
function nameOf(value) {
    const [family = [], given = [], additional = [], prefixes = [], suffixes = []] = components(value);
    return { family, given, additional, prefixes, suffixes };
}
function addressOf(value) {
    const [poBox = [], extended = [], street = [], locality = [], region = [], postalCode = [], country = []] = components(value);
    return { poBox, extended, street, locality, region, postalCode, country };
}
/**
 * Whether a property repeats an address of the card (R-DATA-13): Samsung's
 * contacts application writes each one twice, the second time under a name of
 * its own, followed by the whole address on one line. A server that does not
 * know this name takes the value for text, and escapes its semicolons
 * and its line breaks (Radicale, through vobject): what Samsung wrote is that
 * text, decoded.
 */
function repeatsAddress(property, card) {
    if (!sameName(property.name, 'X-SAMSUNGADR'))
        return false;
    const parts = (value) => components(value)
        .slice(0, 7)
        .map((part) => part.join(' ').replace(/[\s,]+/gu, ' ').trim())
        .join(';');
    const addresses = new Set(card.children.flatMap((child) => (child.kind === 'property' && sameName(child.name, 'ADR') ? [parts(child.value)] : [])));
    return addresses.has(parts(property.value)) || addresses.has(parts(decodeText(property.value)));
}
function imageOf(property) {
    if (isBinary(property)) {
        const declared = [...parameterValues(property, 'TYPE'), ...parameterValues(property, 'MEDIATYPE')]
            .map((value) => imageMediaType(value))
            .find((value) => value !== undefined);
        return inlineImage(declared, property.value);
    }
    return imageFromUri(property.value);
}
function dateOf(property, value) {
    const isText = parameterValues(property, 'VALUE').some((v) => v.trim().toLowerCase() === 'text');
    const date = isText ? undefined : parsePartialDate(value);
    if (date?.year === undefined)
        return date;
    return isOmittedYear(date.year, parameterValues(property, OMITTED_YEAR.parameter)) ? { ...date, year: undefined } : date;
}
function kindOf(card) {
    for (const child of card.children) {
        if (child.kind !== 'property')
            continue;
        const name = upper(child.name);
        const value = text(child.value).trim().toLowerCase();
        if (name === 'KIND' && (value === 'group' || value === 'org' || value === 'location' || value === 'individual'))
            return value;
        if (name === 'X-ADDRESSBOOKSERVER-KIND' && value === 'group')
            return 'group';
        if (name === 'X-ABSHOWAS' && value === 'company')
            return 'org';
    }
    return 'individual';
}
/** Apple's labels (`itemN.X-ABLabel`), by lower-cased property group (R-DATA-13). */
export function appleLabels(card) {
    const labels = new Map();
    for (const child of card.children) {
        if (child.kind === 'property' && child.group !== undefined && sameName(child.name, 'X-ABLABEL')) {
            labels.set(child.group.toLowerCase(), text(child.value));
        }
    }
    return labels;
}
/** Reads a VCARD component. Throws a TypeError if the component is not a VCARD. */
export function readContact(card) {
    if (!sameName(card.name, 'VCARD')) {
        throw new TypeError(`Expected a VCARD, found ${card.name}`);
    }
    const labels = appleLabels(card);
    let version;
    let uid;
    let formattedName;
    let name;
    let organization;
    let gender;
    const phonetic = {};
    const nicknames = [];
    const titles = [];
    const roles = [];
    const photos = [];
    const logos = [];
    const categories = [];
    const members = [];
    const fields = [];
    const kind = kindOf(card);
    for (const child of card.children) {
        if (child.kind !== 'property')
            continue;
        const property = child;
        const key = upper(property.name);
        const none = { types: [], custom: undefined };
        switch (key) {
            case 'VERSION':
                version ??= property.value.trim();
                continue;
            case 'UID':
                uid ??= decodeUriValue(property.value).trim();
                continue;
            case 'KIND': {
                const value = text(property.value).trim().toLowerCase();
                if (!['individual', 'group', 'org', 'location'].includes(value))
                    fields.push(field(property, 'text', none, text(property.value)));
                continue;
            }
            case 'MEMBER':
            case 'X-ADDRESSBOOKSERVER-MEMBER':
                members.push(decodeUriValue(property.value).trim());
                continue;
            case 'FN':
                if (formattedName === undefined)
                    formattedName = text(property.value).trim();
                else
                    fields.push(field(property, 'text', labelOf(property, labels, undefined), text(property.value)));
                continue;
            case 'N':
                if (name === undefined)
                    name = nameOf(property.value);
                else
                    fields.push(field(property, 'text', none, components(property.value).flat().join(' ')));
                continue;
            case 'NICKNAME':
                nicknames.push(...list(property.value));
                continue;
            case 'ORG': {
                const [first = [], ...units] = components(property.value);
                const org = { name: first.join(', '), units: units.map((unit) => unit.join(', ')).filter((unit) => unit !== '') };
                if (organization === undefined)
                    organization = org;
                else
                    fields.push(field(property, 'text', labelOf(property, labels, undefined), [org.name, ...org.units].join(', ')));
                continue;
            }
            case 'TITLE':
                titles.push(text(property.value));
                continue;
            case 'ROLE':
                roles.push(text(property.value));
                continue;
            case 'GENDER': {
                const [sex = '', identity = ''] = splitValue(property.value, ';').map((part) => text(part).trim());
                gender ??= { sex: sex === '' ? undefined : sex.toUpperCase(), identity: identity === '' ? undefined : identity };
                continue;
            }
            case 'X-PHONETIC-FIRST-NAME':
                phonetic.given ??= text(property.value);
                continue;
            case 'X-PHONETIC-MIDDLE-NAME':
                phonetic.middle ??= text(property.value);
                continue;
            case 'X-PHONETIC-LAST-NAME':
                phonetic.family ??= text(property.value);
                continue;
            case 'X-PHONETIC-ORG':
                phonetic.organization ??= text(property.value);
                continue;
            case 'PHOTO':
                photos.push(imageOf(property));
                continue;
            case 'LOGO':
                logos.push(imageOf(property));
                continue;
            case 'CATEGORIES':
                for (const category of list(property.value)) {
                    if (!categories.includes(category))
                        categories.push(category);
                }
                continue;
            case 'TEL':
                fields.push(field(property, 'phone', labelOf(property, labels, undefined), decodeUriValue(text(property.value)).trim()));
                continue;
            case 'EMAIL':
                fields.push(field(property, 'email', labelOf(property, labels, undefined), text(property.value).trim()));
                continue;
            case 'ADR': {
                const formatted = parameterValues(property, 'LABEL')[0];
                const address = addressOf(property.value);
                const lines = [address.street, address.extended, address.poBox, address.postalCode, address.locality, address.region, address.country];
                fields.push(field(property, 'address', labelOf(property, labels, undefined), lines.flat().join(', '), {
                    address,
                    ...(formatted === undefined ? {} : { formatted }),
                }));
                continue;
            }
            case 'GEO': {
                const coordinates = parseCoordinates(decodeUriValue(property.value));
                fields.push(field(property, coordinates === undefined ? 'text' : 'geo', labelOf(property, labels, undefined), decodeUriValue(property.value).trim(), {
                    ...(coordinates === undefined ? {} : { coordinates }),
                }));
                continue;
            }
            case 'NOTE':
                fields.push(field(property, 'note', labelOf(property, labels, undefined), text(property.value)));
                continue;
            case 'LABEL':
                fields.push(field(property, 'text', labelOf(property, labels, undefined), text(property.value)));
                continue;
            case 'KEY':
                fields.push(isBinary(property) || property.value.trim().toLowerCase().startsWith('data:')
                    ? field(property, 'binary', labelOf(property, labels, 'key'), '')
                    : field(property, 'url', labelOf(property, labels, 'key'), decodeUriValue(property.value).trim()));
                continue;
            default:
                break;
        }
        if (TECHNICAL_PROPERTIES.has(key) || repeatsAddress(property, card))
            continue;
        if (MESSAGING.has(key)) {
            fields.push(field(property, 'messaging', labelOf(property, labels, MESSAGING.get(key)), decodeUriValue(text(property.value)).trim()));
        }
        else if (LINKS.has(key)) {
            fields.push(field(property, 'url', labelOf(property, labels, LINKS.get(key)), decodeUriValue(property.value).trim()));
        }
        else if (RELATED.has(key)) {
            fields.push(field(property, 'related', labelOf(property, labels, RELATED.get(key)), text(property.value).trim()));
        }
        else if (DATES.has(key)) {
            const value = text(property.value).trim();
            const date = dateOf(property, value);
            fields.push(field(property, 'date', labelOf(property, labels, DATES.get(key)), value, date === undefined ? {} : { date }));
        }
        else if (isBinary(property) || property.value.trim().toLowerCase().startsWith('data:')) {
            fields.push(field(property, 'binary', labelOf(property, labels, undefined), ''));
        }
        else {
            fields.push(field(property, 'text', labelOf(property, labels, undefined), text(property.value)));
        }
    }
    const hasPhonetic = Object.keys(phonetic).length > 0;
    return {
        version,
        kind,
        uid,
        formattedName: formattedName === '' ? undefined : formattedName,
        name,
        phonetic: hasPhonetic
            ? { given: phonetic.given, middle: phonetic.middle, family: phonetic.family, organization: phonetic.organization }
            : undefined,
        nicknames,
        organization: organization?.name === '' && organization.units.length === 0 ? undefined : organization,
        titles,
        roles,
        gender,
        photos,
        logos,
        categories,
        members,
        fields,
    };
}
/**
 * The key by which group members are matched to contacts (R-DATA-12):
 * `urn:uuid:` prefixes removed and letters lower-cased, since Apple writes
 * upper-case UUIDs as UIDs and as members, and vCard 4.0 writes them as URNs.
 */
export function memberKey(uri) {
    const trimmed = uri.trim();
    const bare = trimmed.slice(0, 9).toLowerCase() === 'urn:uuid:' ? trimmed.slice(9) : trimmed;
    return bare.toLowerCase();
}
