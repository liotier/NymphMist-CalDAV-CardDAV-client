// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/**
 * The user's preferences as text, setting by setting, which is how the
 * server keeps them (R-PROTO-50): each setting is a dead property of its
 * own, so that two browsers that change different settings do not undo each
 * other's changes, and that a version of the application leaves alone the
 * settings it does not know. A setting at its default has no text.
 *
 * The names and the texts are documented in `docs/ns/index.md`: other
 * programs may read them, and later versions must.
 */
import { readPerson, writePerson } from '../calendar/people.js';
import { DEFAULT_CALENDAR_PREFERENCES, readCalendarPreferences } from '../calendar/preferences.js';
import { DEFAULT_CONTACT_PREFERENCES, readContactPreferences } from '../contacts/names.js';
import { hrefKey } from '../dav/href.js';
/** The local preference that holds the application preferences. */
export const APPLICATION_PREFERENCES = 'application-preferences';
export const DEFAULT_APPLICATION_PREFERENCES = Object.freeze({ language: undefined, refreshMinutes: 2, reminders: 'page', address: undefined });
const MOST_MINUTES = 24 * 60;
function languageTag(value) {
    if (typeof value !== 'string')
        return undefined;
    try {
        return new Intl.Locale(value).toString();
    }
    catch {
        return undefined;
    }
}
/** Reads stored preferences, falling back to the default for anything missing or impossible. */
export function readApplicationPreferences(value) {
    if (typeof value !== 'object' || value === null)
        return DEFAULT_APPLICATION_PREFERENCES;
    const { language, refreshMinutes, reminders, address } = value;
    const person = typeof address === 'string' ? readPerson(address) : undefined;
    return {
        language: languageTag(language),
        refreshMinutes: typeof refreshMinutes === 'number' && Number.isInteger(refreshMinutes) && refreshMinutes >= 0 && refreshMinutes <= MOST_MINUTES
            ? refreshMinutes
            : DEFAULT_APPLICATION_PREFERENCES.refreshMinutes,
        reminders: reminders === 'system' || reminders === 'none' ? reminders : DEFAULT_APPLICATION_PREFERENCES.reminders,
        address: person && writePerson(person),
    };
}
export const DEFAULT_PREFERENCES = Object.freeze({
    calendar: DEFAULT_CALENDAR_PREFERENCES,
    contacts: DEFAULT_CONTACT_PREFERENCES,
    application: DEFAULT_APPLICATION_PREFERENCES,
    shown: undefined,
});
/** An empty list, which is a choice, as opposed to no choice. No reference to a collection reads so: they end with a slash. */
const NONE = 'none';
const WHOLE = /^\d{1,4}$/u;
function whole(text) {
    return text !== undefined && WHOLE.test(text) ? Number(text) : undefined;
}
/** The text that a percent-encoded one stands for; empty when it is not one. */
function decoded(text) {
    try {
        return decodeURIComponent(text);
    }
    catch {
        return '';
    }
}
/** The settings, by the name of their property. The hours of a day are one setting, since the first must come before the last. */
const SETTINGS = {
    'calendar-view': { text: ({ calendar }) => calendar.view, values: (text) => ({ calendar: { view: text } }) },
    'calendar-weeks': { text: ({ calendar }) => String(calendar.weeks), values: (text) => ({ calendar: { weeks: whole(text) } }) },
    'time-zone': { text: ({ calendar }) => calendar.timeZone, values: (text) => ({ calendar: { timeZone: text } }) },
    'first-day': { text: ({ calendar }) => calendar.firstDay?.toString(), values: (text) => ({ calendar: { firstDay: whole(text) } }) },
    weekend: {
        text: ({ calendar: { weekend } }) => (weekend?.length === 0 ? NONE : weekend?.join(' ')),
        values: (text) => ({ calendar: { weekend: text === NONE ? [] : text.split(' ').map(whole) } }),
    },
    'business-hours': {
        text: ({ calendar }) => `${String(calendar.businessFrom)}-${String(calendar.businessTo)}`,
        values: (text) => {
            const [from, to, ...more] = text.split('-');
            return more.length > 0 ? {} : { calendar: { businessFrom: whole(from), businessTo: whole(to) } };
        },
    },
    'background-calendars': {
        text: ({ calendar: { background } }, principal) => (background.length === 0 ? undefined : references(background, principal)),
        values: (text, principal) => ({ calendar: { background: resolvedAll(text, principal) } }),
    },
    birthdays: { text: ({ calendar }) => String(calendar.birthdays), values: (text) => ({ calendar: { birthdays: text === 'true' } }) },
    clock: { text: ({ calendar }) => calendar.hourCycle, values: (text) => ({ calendar: { hourCycle: text } }) },
    'contact-name-order': { text: ({ contacts }) => contacts.nameOrder, values: (text) => ({ contacts: { nameOrder: text } }) },
    'contact-sort-by': { text: ({ contacts }) => contacts.sortBy, values: (text) => ({ contacts: { sortBy: text } }) },
    'contacts-by-company': {
        text: ({ contacts }) => String(contacts.groupByCompany),
        values: (text) => ({ contacts: { groupByCompany: text === 'true' } }),
    },
    'distinct-contacts': {
        text: ({ contacts: { distinct } }) => (distinct.length === 0 ? undefined : distinct.map((pair) => pair.map(encodeURIComponent).join(',')).join(' ')),
        values: (text) => ({ contacts: { distinct: text.split(' ').map((pair) => pair.split(',').map(decoded)) } }),
    },
    language: { text: ({ application }) => application.language, values: (text) => ({ application: { language: text } }) },
    'refresh-interval': {
        text: ({ application }) => String(application.refreshMinutes),
        values: (text) => ({ application: { refreshMinutes: whole(text) } }),
    },
    reminders: { text: ({ application }) => application.reminders, values: (text) => ({ application: { reminders: text } }) },
    'own-address': { text: ({ application }) => application.address, values: (text) => ({ application: { address: text } }) },
    'shown-collections': {
        text: ({ shown }, principal) => (shown === undefined ? undefined : shown.size === 0 ? NONE : references([...shown], principal)),
        values: (text, principal) => ({ shown: new Set(text === NONE ? [] : resolvedAll(text, principal)) }),
    },
};
export const SETTING_NAMES = Object.keys(SETTINGS);
const setting = (name) => SETTINGS[name];
/** The directory that a principal's URL names, against which references to collections are written. */
function directory(principal) {
    return new URL(`${hrefKey(principal)}/`);
}
/**
 * A collection as a reference relative to the principal (RFC 3986 section
 * 4.2): `work/` beside it, `../../calendars/alice/work/` elsewhere on the
 * server. The choice then holds whatever the address and the path under
 * which a proxy presents the server.
 */
function reference(key, principal) {
    const base = directory(principal);
    const target = new URL(key);
    if (target.origin !== base.origin || target.search !== '')
        return key;
    const from = base.pathname.split('/').slice(0, -1);
    const to = target.pathname === '/' ? [''] : target.pathname.split('/');
    let common = 0;
    while (common < from.length && common < to.length && from[common] === to[common])
        common += 1;
    const relative = [...from.slice(common).map(() => '..'), ...to.slice(common)];
    // Without "./", a first segment with a colon would read as a scheme.
    return `${relative.length === 0 || (relative[0] ?? '').includes(':') ? './' : ''}${relative.map((segment) => `${segment}/`).join('')}`;
}
function resolved(text, principal) {
    try {
        return text === '' ? [] : [hrefKey(new URL(text, directory(principal)))];
    }
    catch {
        return [];
    }
}
function references(keys, principal) {
    return keys.map((key) => reference(key, principal)).sort().join(' ');
}
function resolvedAll(text, principal) {
    return text.split(' ').flatMap((part) => resolved(part, principal));
}
/** The preferences as text, for the principal of the account. */
export function preferenceTexts(preferences, principal) {
    const texts = {};
    for (const name of SETTING_NAMES) {
        const text = setting(name).text(preferences, principal);
        if (text !== undefined && text !== setting(name).text(DEFAULT_PREFERENCES, principal))
            texts[name] = text;
    }
    return texts;
}
/** Reads the preferences back; a setting whose text is not understood has its default. */
export function readPreferenceTexts(texts, principal) {
    let values = { calendar: {}, contacts: {}, application: {} };
    for (const name of SETTING_NAMES) {
        const text = texts[name];
        if (text === undefined)
            continue;
        const { calendar, contacts, application, shown } = setting(name).values(text, principal);
        values = {
            calendar: { ...values.calendar, ...calendar },
            contacts: { ...values.contacts, ...contacts },
            application: { ...values.application, ...application },
            ...(shown === undefined ? (values.shown === undefined ? {} : { shown: values.shown }) : { shown }),
        };
    }
    return {
        calendar: readCalendarPreferences(values.calendar),
        contacts: readContactPreferences(values.contacts),
        application: readApplicationPreferences(values.application),
        shown: values.shown,
    };
}
/** The texts kept in the cache, whatever is there. */
export function readKeptTexts(value) {
    if (typeof value !== 'object' || value === null)
        return undefined;
    const record = value;
    return Object.fromEntries(SETTING_NAMES.flatMap((name) => (typeof record[name] === 'string' ? [[name, record[name]]] : [])));
}
/** The settings whose text differs, with their new text; `undefined` for one back at its default. */
export function changedTexts(from, to) {
    return new Map(SETTING_NAMES.filter((name) => from[name] !== to[name]).map((name) => [name, to[name]]));
}
/**
 * What holds when a user signs in, setting by setting: a setting changed on
 * this browser since the server was last known to agree, because the server
 * could not be reached, keeps its value here; any other has the server's.
 * When the server never agreed with this browser, whose preferences date
 * from before they were kept there, the server's come first.
 */
export function settleTexts(here, agreed, server) {
    const texts = {};
    for (const name of SETTING_NAMES) {
        const text = agreed === undefined ? (server[name] ?? here[name]) : here[name] === agreed[name] ? server[name] : here[name];
        if (text !== undefined)
            texts[name] = text;
    }
    return texts;
}
