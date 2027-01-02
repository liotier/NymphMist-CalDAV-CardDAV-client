// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The user's preferences as text, setting by setting, which is how the
 * server keeps them (R-PROTO-50): each setting is a dead property of its
 * own, so that two browsers that change different settings do not undo each
 * other's changes, and that a version of the application leaves alone the
 * settings it does not know. A setting at its default has no text.
 *
 * The names and the texts are documented in `docs/development/ns/index.md`: other
 * programs may read them, and later versions must.
 */

import { readPerson, writePerson } from '../calendar/people.js';
import { type CalendarPreferences, DEFAULT_CALENDAR_PREFERENCES, readCalendarPreferences } from '../calendar/preferences.js';
import { type ContactPreferences, DEFAULT_CONTACT_PREFERENCES, readContactPreferences } from '../contacts/names.js';
import { hrefKey } from '../dav/href.js';

/** The user's choices for the application as a whole. */
export interface ApplicationPreferences {
  /** The language of the interface, a BCP 47 tag (R-UX-23); `undefined` for that of the browser. It may be one that this version does not offer. */
  readonly language: string | undefined;
  /** Minutes between two refreshes (R-PROTO-20); 0 to refresh only when asked. */
  readonly refreshMinutes: number;
  /** Where the reminders of events are shown: in the page, by the system's notifications too, or nowhere. */
  readonly reminders: 'page' | 'system' | 'none';
  /**
   * The user's own e-mail address, or their name and address as mail programs
   * write them (`readPerson`): whom invitations name as their organiser where
   * the server does not know it (R-DATA-29).
   */
  readonly address: string | undefined;
  /** One key does what a button does (R-UX-16); whoever dictates to the computer turns that off. */
  readonly shortcuts: boolean;
}

/** The local preference that holds the application preferences. */
export const APPLICATION_PREFERENCES = 'application-preferences';

export const DEFAULT_APPLICATION_PREFERENCES: ApplicationPreferences = Object.freeze({ language: undefined, refreshMinutes: 2, reminders: 'page', address: undefined, shortcuts: true });

const MOST_MINUTES = 24 * 60;

function languageTag(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  try {
    return new Intl.Locale(value).toString();
  } catch {
    return undefined;
  }
}

/** Reads stored preferences, falling back to the default for anything missing or impossible. */
export function readApplicationPreferences(value: unknown): ApplicationPreferences {
  if (typeof value !== 'object' || value === null) return DEFAULT_APPLICATION_PREFERENCES;
  const { language, refreshMinutes, reminders, address, shortcuts } = value as Record<string, unknown>;
  const person = typeof address === 'string' ? readPerson(address) : undefined;
  return {
    language: languageTag(language),
    refreshMinutes:
      typeof refreshMinutes === 'number' && Number.isInteger(refreshMinutes) && refreshMinutes >= 0 && refreshMinutes <= MOST_MINUTES
        ? refreshMinutes
        : DEFAULT_APPLICATION_PREFERENCES.refreshMinutes,
    reminders: reminders === 'system' || reminders === 'none' ? reminders : DEFAULT_APPLICATION_PREFERENCES.reminders,
    address: person && writePerson(person),
    shortcuts: shortcuts !== false,
  };
}

/** Everything the user chose that follows them from one browser to another. */
export interface Preferences {
  readonly calendar: CalendarPreferences;
  readonly contacts: ContactPreferences;
  readonly application: ApplicationPreferences;
  /** The `hrefKey` of the collections shown (7.3); `undefined` until the first choice. */
  readonly shown: ReadonlySet<string> | undefined;
}

export const DEFAULT_PREFERENCES: Preferences = Object.freeze({
  calendar: DEFAULT_CALENDAR_PREFERENCES,
  contacts: DEFAULT_CONTACT_PREFERENCES,
  application: DEFAULT_APPLICATION_PREFERENCES,
  shown: undefined,
});

/** An empty list, which is a choice, as opposed to no choice. No reference to a collection reads so: they end with a slash. */
const NONE = 'none';

const WHOLE = /^\d{1,4}$/u;

function whole(text: string | undefined): number | undefined {
  return text !== undefined && WHOLE.test(text) ? Number(text) : undefined;
}

/** The text that a percent-encoded one stands for; empty when it is not one. */
function decoded(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return '';
  }
}

/** What a text may set: values not yet checked, which the readers of each group check. */
interface Values {
  readonly calendar?: Readonly<Partial<Record<keyof CalendarPreferences, unknown>>>;
  readonly contacts?: Readonly<Partial<Record<keyof ContactPreferences, unknown>>>;
  readonly application?: Readonly<Partial<Record<keyof ApplicationPreferences, unknown>>>;
  readonly shown?: ReadonlySet<string>;
}

interface Setting {
  readonly text: (preferences: Preferences, principal: URL) => string | undefined;
  readonly values: (text: string, principal: URL) => Values;
}

/** The settings, by the name of their property. The hours of a day are one setting, since the first must come before the last. */
const SETTINGS = {
  'calendar-view': { text: ({ calendar }) => calendar.view, values: (text) => ({ calendar: { view: text } }) },
  'calendar-view-narrow': { text: ({ calendar }) => calendar.narrowView, values: (text) => ({ calendar: { narrowView: text } }) },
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
  'new-event-calendar': {
    text: ({ calendar: { newEventCalendar } }, principal) => (newEventCalendar === undefined ? undefined : reference(newEventCalendar, principal)),
    values: (text, principal) => ({ calendar: { newEventCalendar: resolved(text, principal)[0] } }),
  },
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
  'keyboard-shortcuts': { text: ({ application }) => String(application.shortcuts), values: (text) => ({ application: { shortcuts: text !== 'false' } }) },
  'own-address': { text: ({ application }) => application.address, values: (text) => ({ application: { address: text } }) },
  'shown-collections': {
    text: ({ shown }, principal) => (shown === undefined ? undefined : shown.size === 0 ? NONE : references([...shown], principal)),
    values: (text, principal) => ({ shown: new Set(text === NONE ? [] : resolvedAll(text, principal)) }),
  },
} as const satisfies Readonly<Record<string, Setting>>;

export type SettingName = keyof typeof SETTINGS;

export const SETTING_NAMES = Object.keys(SETTINGS) as readonly SettingName[];

const setting = (name: SettingName): Setting => SETTINGS[name];

/** The texts of the settings that are not at their default. */
export type PreferenceTexts = Readonly<Partial<Record<SettingName, string>>>;

/** The directory that a principal's URL names, against which references to collections are written. */
function directory(principal: URL): URL {
  return new URL(`${hrefKey(principal)}/`);
}

/**
 * A collection as a reference relative to the principal (RFC 3986 section
 * 4.2): `work/` beside it, `../../calendars/alice/work/` elsewhere on the
 * server. The choice then holds whatever the address and the path under
 * which a proxy presents the server.
 */
function reference(key: string, principal: URL): string {
  const base = directory(principal);
  const target = new URL(key);
  if (target.origin !== base.origin || target.search !== '') return key;
  const from = base.pathname.split('/').slice(0, -1);
  const to = target.pathname === '/' ? [''] : target.pathname.split('/');
  let common = 0;
  while (common < from.length && common < to.length && from[common] === to[common]) common += 1;
  const relative = [...from.slice(common).map(() => '..'), ...to.slice(common)];
  // Without "./", a first segment with a colon would read as a scheme.
  return `${relative.length === 0 || (relative[0] ?? '').includes(':') ? './' : ''}${relative.map((segment) => `${segment}/`).join('')}`;
}

function resolved(text: string, principal: URL): string[] {
  try {
    return text === '' ? [] : [hrefKey(new URL(text, directory(principal)))];
  } catch {
    return [];
  }
}

function references(keys: readonly string[], principal: URL): string {
  return keys.map((key) => reference(key, principal)).sort().join(' ');
}

function resolvedAll(text: string, principal: URL): string[] {
  return text.split(' ').flatMap((part) => resolved(part, principal));
}

/** The preferences as text, for the principal of the account. */
export function preferenceTexts(preferences: Preferences, principal: URL): PreferenceTexts {
  const texts: Partial<Record<SettingName, string>> = {};
  for (const name of SETTING_NAMES) {
    const text = setting(name).text(preferences, principal);
    if (text !== undefined && text !== setting(name).text(DEFAULT_PREFERENCES, principal)) texts[name] = text;
  }
  return texts;
}

/** Reads the preferences back; a setting whose text is not understood has its default. */
export function readPreferenceTexts(texts: PreferenceTexts, principal: URL): Preferences {
  let values: Required<Omit<Values, 'shown'>> & Pick<Values, 'shown'> = { calendar: {}, contacts: {}, application: {} };
  for (const name of SETTING_NAMES) {
    const text = texts[name];
    if (text === undefined) continue;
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
export function readKeptTexts(value: unknown): PreferenceTexts | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const record = value as Record<string, unknown>;
  return Object.fromEntries(SETTING_NAMES.flatMap((name) => (typeof record[name] === 'string' ? [[name, record[name]]] : [])));
}

/** The settings whose text differs, with their new text; `undefined` for one back at its default. */
export function changedTexts(from: PreferenceTexts, to: PreferenceTexts): ReadonlyMap<SettingName, string | undefined> {
  return new Map(SETTING_NAMES.filter((name) => from[name] !== to[name]).map((name) => [name, to[name]]));
}

/**
 * What holds when a user signs in, setting by setting: a setting changed on
 * this browser since the server was last known to agree, because the server
 * could not be reached, keeps its value here; any other has the server's.
 * When the server never agreed with this browser, whose preferences date
 * from before they were kept there, the server's come first.
 */
export function settleTexts(here: PreferenceTexts, agreed: PreferenceTexts | undefined, server: PreferenceTexts): PreferenceTexts {
  const texts: Partial<Record<SettingName, string>> = {};
  for (const name of SETTING_NAMES) {
    const text = agreed === undefined ? (server[name] ?? here[name]) : here[name] === agreed[name] ? server[name] : here[name];
    if (text !== undefined) texts[name] = text;
  }
  return texts;
}
