// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// How the fields of a contact are written and linked (5.2): labels, dates,
// addresses, and the links of its actions. Every link built from contact
// data goes through the core's safeLinkUrl (R-SEC-3).

import { safeLinkUrl, type Address, type Label, type PartialDate } from '@nymphmist/core';
import type { MessageKey } from './i18n/en.js';
import type { Messages } from './i18n/messages.js';
import type { ComposeMailDetail } from './links.js';

/**
 * Where map links lead (R-SEC-3: a `geo:` value and an address become a
 * map link built by the application): URL templates in which `{query}`,
 * `{latitude}` and `{longitude}` are replaced by URL-encoded values. A
 * template left undefined offers no map link.
 */
export interface MapLinks {
  readonly address: string | undefined;
  readonly coordinates: string | undefined;
}

/** OpenStreetMap, the default of the reference deployment (7.6). */
export const OPENSTREETMAP: MapLinks = Object.freeze({
  address: 'https://www.openstreetmap.org/search?query={query}',
  coordinates: 'https://www.openstreetmap.org/?mlat={latitude}&mlon={longitude}#map=17/{latitude}/{longitude}',
});

const WEB_SCHEMES: ReadonlySet<string> = new Set(['https:', 'http:']);

/** A map link from a template, or `undefined` if the result is not an http or https URL. */
export function mapLink(template: string | undefined, values: Readonly<Record<string, string>>): string | undefined {
  if (template === undefined) return undefined;
  let url = template;
  for (const [name, value] of Object.entries(values)) {
    url = url.split(`{${name}}`).join(encodeURIComponent(value));
  }
  return safeLinkUrl(url, WEB_SCHEMES);
}

function isDialable(code: number): boolean {
  // Digits, + * # and the visual separators of RFC 3966 section 5.1.1.
  return (code >= 48 && code <= 57) || code === 43 || code === 42 || code === 35 || code === 45 || code === 46 || code === 40 || code === 41;
}

/** A `tel:` link for a number as written, or the `tel:` URI of vCard 4.0 itself. */
export function telephoneLink(value: string): string | undefined {
  const text = value.trim();
  // A tel: URI (vCard 4.0), parameters such as ;ext= included, without the spaces a person may have typed.
  if (text.slice(0, 4).toLowerCase() === 'tel:') return safeLinkUrl(`tel:${text.slice(4).split(/\s/u).join('').replaceAll('#', '%23')}`);
  let number = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    // As it is, "#" would start a fragment, which is not dialled (RFC 3986 section 3.5).
    if (isDialable(code)) number += code === 35 ? '%23' : text.charAt(i);
    else if (code !== 32 && code !== 9 && code !== 160) return undefined;
  }
  return number === '' ? undefined : safeLinkUrl(`tel:${number}`);
}

/** The number to show: a vCard 4.0 `tel:` URI without its scheme. */
export function telephoneText(value: string): string {
  const text = value.trim();
  return text.slice(0, 4).toLowerCase() === 'tel:' ? text.slice(4) : text;
}

/**
 * A `mailto:` link for something shaped like an address: one `@` between
 * two non-empty parts, without white space, markup characters, quotes, or
 * the `?` and `#` that would add headers or a fragment. Anything else is
 * shown as text (R-SEC-3). What has a meaning in such a link is encoded,
 * "%" above all: programs decode it (RFC 6068 section 2).
 */
export function mailLink(address: string): string | undefined {
  const text = address.trim();
  const at = text.indexOf('@');
  if (at <= 0 || at !== text.lastIndexOf('@') || at === text.length - 1) return undefined;
  for (const character of ['?', '#', '<', '>', '"', '(', ')', '[', ']', '\\', ',', ';', ':']) {
    if (text.includes(character)) return undefined;
  }
  if (/\s/u.test(text)) return undefined;
  const local = text.slice(0, at).replace(/[%/&=]/gu, (character) => encodeURIComponent(character));
  return safeLinkUrl(`mailto:${local}${text.slice(at).replaceAll('%', '%25')}`);
}

/** The `mailto:` URI of a message to several people, with what it proposes (RFC 6068); `undefined` when none of them has an address of e-mail. */
export function messageLink({ addresses, subject, body }: ComposeMailDetail): string | undefined {
  const to = addresses.flatMap((address) => mailLink(address)?.slice('mailto:'.length) ?? []);
  if (to.length === 0) return undefined;
  const fields = Object.entries({ subject, body }).flatMap(([name, value]) => (value === undefined || value === '' ? [] : [`${name}=${encodeURIComponent(value.replaceAll(/\r?\n/gu, '\r\n'))}`]));
  return `mailto:${to.join(',')}${fields.length === 0 ? '' : `?${fields.join('&')}`}`;
}

/** The lines of an address, in the order most of Europe writes them; country-aware formats come with M4 (5.2). */
export function addressLines(address: Address): string[] {
  const join = (parts: readonly string[]): string => parts.join(', ');
  const town = [join(address.postalCode), join(address.locality)].filter((part) => part !== '').join(' ');
  return [...address.street.flatMap((street) => street.split('\n')), join(address.extended), join(address.poBox), town, join(address.region), join(address.country)]
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

/** The address as one line, to search a map with. */
export function addressQuery(address: Address): string {
  return [address.street, address.extended, address.postalCode, address.locality, address.region, address.country]
    .flat()
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(', ');
}

/** A date of which parts may be missing, written for the locale, in the calendar of the vCard: some locales, the Persian one among them, have another by default. */
export function formatPartialDate(date: PartialDate, locale: string): string {
  const { year, month, day } = date;
  if (month === undefined) {
    if (year !== undefined) return new Intl.NumberFormat(locale, { useGrouping: false }).format(year);
    return day === undefined ? '' : new Intl.NumberFormat(locale).format(day);
  }
  // A leap year, so that 29 February without a year can be written.
  const instant = Date.UTC(year ?? 2000, month - 1, day ?? 1);
  const options: Intl.DateTimeFormatOptions = { calendar: 'gregory', timeZone: 'UTC', month: 'long' };
  if (year !== undefined) options.year = 'numeric';
  if (day !== undefined) options.day = 'numeric';
  return new Intl.DateTimeFormat(locale, options).format(instant);
}

const LABELS: Readonly<Record<string, MessageKey>> = {
  home: 'label.home',
  work: 'label.work',
  cell: 'label.mobile',
  mobile: 'label.mobile',
  iphone: 'label.iphone',
  main: 'label.main',
  fax: 'label.fax',
  homefax: 'label.home-fax',
  workfax: 'label.work-fax',
  otherfax: 'label.other-fax',
  pager: 'label.pager',
  voice: 'label.voice',
  text: 'label.text',
  textphone: 'label.textphone',
  video: 'label.video',
  car: 'label.car',
  other: 'label.other',
  homepage: 'label.homepage',
  blog: 'label.blog',
  social: 'label.social',
  key: 'label.key',
  source: 'label.source',
  'free-busy': 'label.free-busy',
  calendar: 'label.calendar',
  'calendar-request': 'label.calendar-request',
  directory: 'label.directory',
  contact: 'label.contact',
  school: 'label.school',
  spouse: 'label.spouse',
  partner: 'label.partner',
  child: 'label.child',
  parent: 'label.parent',
  father: 'label.father',
  mother: 'label.mother',
  sibling: 'label.sibling',
  brother: 'label.brother',
  sister: 'label.sister',
  kin: 'label.kin',
  friend: 'label.friend',
  acquaintance: 'label.acquaintance',
  colleague: 'label.colleague',
  'co-worker': 'label.colleague',
  neighbor: 'label.neighbour',
  assistant: 'label.assistant',
  manager: 'label.manager',
  emergency: 'label.emergency',
  agent: 'label.agent',
  birthday: 'label.birthday',
  anniversary: 'label.anniversary',
  death: 'label.death',
};

/**
 * A label as words: the custom label as written, or the types, translated
 * where known and as written otherwise, in a list.
 */
export function labelText(label: Label, t: Messages): string {
  if (label.custom !== undefined) return label.custom;
  const words = label.types.map((type) => {
    const key = LABELS[type];
    return key === undefined ? type : t.format(key);
  });
  return new Intl.ListFormat(t.locale, { style: 'narrow', type: 'unit' }).format(words);
}

const PROPERTIES: Readonly<Record<string, MessageKey>> = {
  TEL: 'property.tel',
  EMAIL: 'property.email',
  ADR: 'property.adr',
  URL: 'property.url',
  IMPP: 'property.impp',
  NOTE: 'property.note',
  FN: 'property.fn',
  N: 'property.n',
  PHOTO: 'editor.section.photo',
  GENDER: 'contact-view.gender',
  TITLE: 'editor.job-title',
  ROLE: 'editor.role',
  ORG: 'property.org',
  LABEL: 'property.label',
  LANG: 'property.lang',
  TZ: 'property.tz',
  GEO: 'property.geo',
  KIND: 'property.kind',
  BIRTHPLACE: 'property.birthplace',
  DEATHPLACE: 'property.deathplace',
  EXPERTISE: 'property.expertise',
  HOBBY: 'property.hobby',
  INTEREST: 'property.interest',
  MAILER: 'property.mailer',
  SOUND: 'property.sound',
  KEY: 'property.key',
  'X-MAIDENNAME': 'property.maiden-name',
  'X-ABDATE': 'property.date',
  'X-ABRELATEDNAMES': 'property.related',
  RELATED: 'property.related',
  BDAY: 'label.birthday',
  ANNIVERSARY: 'label.anniversary',
  DEATHDATE: 'label.death',
};

/** The caption of a field that has no label: what its property is, or its name as written. */
export function propertyCaption(property: string, t: Messages): string {
  const key = PROPERTIES[property];
  return key === undefined ? property : t.format(key);
}

/** The caption of a property as the heading of what is said of it. */
export function propertyHeading(property: string, t: Messages): string {
  const [first = '', ...rest] = propertyCaption(property, t);
  return first.toLocaleUpperCase(t.locale) + rest.join('');
}

const SEXES: Readonly<Record<string, MessageKey>> = {
  M: 'contact-view.gender.M',
  F: 'contact-view.gender.F',
  O: 'contact-view.gender.O',
  N: 'contact-view.gender.N',
  U: 'contact-view.gender.U',
};

/** A gender in words (RFC 6350, 6.2.7): its code, translated where known, then what the person says of it. */
export function genderText({ sex, identity }: { readonly sex?: string | undefined; readonly identity?: string | undefined }, t: Messages): string {
  const key = sex === undefined ? undefined : SEXES[sex];
  return [key === undefined ? sex : t.format(key), identity].filter((word) => word !== undefined && word !== '').join(', ');
}

/** A language tag as the name of the language, if the browser knows it. */
export function languageName(tag: string, locale: string): string {
  try {
    return new Intl.DisplayNames(locale, { type: 'language' }).of(tag.trim()) ?? tag;
  } catch {
    return tag;
  }
}
