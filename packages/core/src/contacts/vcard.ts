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

import { addAll } from '../lists.js';
import { sameName, type Component, type Property } from '../model/content-line.js';
import { parameterValues } from '../model/edit.js';
import { decodeText, splitValue } from '../model/text.js';
import {
  decodeUriValue,
  imageFromUri,
  imageMediaType,
  inlineImage,
  isOmittedYear,
  OMITTED_YEAR,
  parseCoordinates,
  parsePartialDate,
  type ContactImage,
  type Coordinates,
  type PartialDate,
} from './values.js';

export type ContactKind = 'individual' | 'group' | 'org' | 'location';

export interface StructuredName {
  readonly family: readonly string[];
  readonly given: readonly string[];
  readonly additional: readonly string[];
  readonly prefixes: readonly string[];
  readonly suffixes: readonly string[];
}

export interface PhoneticName {
  readonly given: string | undefined;
  readonly middle: string | undefined;
  readonly family: string | undefined;
  readonly organization: string | undefined;
}

export interface Organization {
  readonly name: string;
  readonly units: readonly string[];
}

export interface Gender {
  /** M, F, O, N or U (RFC 6350 section 6.2.7), upper-cased; `undefined` when absent. */
  readonly sex: string | undefined;
  readonly identity: string | undefined;
}

/**
 * How an item is labelled: its TYPE values, or Apple's label of the same
 * property group (R-DATA-13). Apple's standard labels, written
 * `_$!<Mobile>!$_`, become the type `mobile`; any other label is custom.
 */
export interface Label {
  /** Lower-cased, without `pref` and the types that carry no meaning for a reader (`internet`, `voice` beside another type). */
  readonly types: readonly string[];
  readonly custom: string | undefined;
}

export interface Address {
  readonly poBox: readonly string[];
  readonly extended: readonly string[];
  readonly street: readonly string[];
  readonly locality: readonly string[];
  readonly region: readonly string[];
  readonly postalCode: readonly string[];
  readonly country: readonly string[];
}

export type FieldKind = 'phone' | 'email' | 'address' | 'url' | 'messaging' | 'related' | 'date' | 'geo' | 'note' | 'text' | 'binary';

/** One displayed item of a contact. */
export interface ContactField {
  /** The property name, upper-cased: `TEL`, `X-ABRELATEDNAMES`. */
  readonly property: string;
  readonly kind: FieldKind;
  readonly label: Label;
  readonly preferred: boolean;
  /** The value as text, unescaped; for a URI, as written. Empty for binary data. */
  readonly text: string;
  readonly address: Address | undefined;
  readonly date: PartialDate | undefined;
  readonly coordinates: Coordinates | undefined;
  /** An ADR's LABEL parameter (vCard 4.0): the address as the producer formatted it. */
  readonly formatted: string | undefined;
}

export interface Contact {
  readonly version: string | undefined;
  readonly kind: ContactKind;
  readonly uid: string | undefined;
  readonly formattedName: string | undefined;
  readonly name: StructuredName | undefined;
  readonly phonetic: PhoneticName | undefined;
  readonly nicknames: readonly string[];
  readonly organization: Organization | undefined;
  readonly titles: readonly string[];
  readonly roles: readonly string[];
  readonly gender: Gender | undefined;
  readonly photos: readonly ContactImage[];
  readonly logos: readonly ContactImage[];
  readonly categories: readonly string[];
  /** Members of a group, as written (`urn:uuid:...` in practice), from MEMBER or Apple's dialect (R-DATA-12). */
  readonly members: readonly string[];
  /** Everything else, in the order received. */
  readonly fields: readonly ContactField[];
}

/**
 * Properties that carry nothing for a reader: versions, identifiers,
 * revision stamps, synchronisation maps, producers' internal flags, and the
 * Apple properties that only qualify another one (its label, its address
 * format, its card type).
 */
export const TECHNICAL_PROPERTIES: ReadonlySet<string> = new Set([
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
const MESSAGING: ReadonlyMap<string, string | undefined> = new Map([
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
const LINKS: ReadonlyMap<string, string | undefined> = new Map([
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
const RELATED: ReadonlyMap<string, string | undefined> = new Map([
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
const DATES: ReadonlyMap<string, string | undefined> = new Map([
  ['BDAY', 'birthday'],
  ['ANNIVERSARY', 'anniversary'],
  ['DEATHDATE', 'death'],
  ['X-ABDATE', undefined],
  ['X-ANNIVERSARY', 'anniversary'],
  ['X-EVOLUTION-ANNIVERSARY', 'anniversary'],
  ['X-KADDRESSBOOK-X-ANNIVERSARY', 'anniversary'],
]);

/** What Android keeps in a card under a name of its own (R-DATA-15): its kind of data, then the value, a number for its type, and the label of type 0. */
const ANDROID = 'X-ANDROID-CUSTOM';
/** The types of its relations, from 1 on (https://developer.android.com/reference/android/provider/ContactsContract.CommonDataKinds.Relation). */
const ANDROID_RELATIONS = ['assistant', 'brother', 'child', 'partner', 'father', 'friend', 'manager', 'mother', 'parent', 'partner', 'referred by', 'kin', 'sister', 'spouse'] as const;
/** The types of its dates, from 1 on (https://developer.android.com/reference/android/provider/ContactsContract.CommonDataKinds.Event). */
const ANDROID_DATES = ['anniversary', 'other', 'birthday'] as const;

const IGNORED_TYPES: ReadonlySet<string> = new Set(['pref', 'internet']);

function upper(name: string): string {
  return name.toUpperCase();
}

/** A TEXT value, unescaped; lists and structured values are split before. */
function text(value: string): string {
  return decodeText(value);
}

function list(value: string): string[] {
  return splitValue(value, ',')
    .map((part) => text(part).trim())
    .filter((part) => part !== '');
}

function components(value: string): string[][] {
  return splitValue(value, ';').map((component) => list(component));
}

function typesOf(property: Property): string[] {
  return parameterValues(property, 'TYPE')
    .flatMap((value) => value.split(','))
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value !== '');
}

/** Whether an item is the preferred one of its kind: `TYPE=pref` (3.0) or `PREF=1` (4.0). */
export function isPreferred(property: Property): boolean {
  return typesOf(property).includes('pref') || parameterValues(property, 'PREF').some((value) => value.trim() === '1');
}

function isBinary(property: Property): boolean {
  return parameterValues(property, 'ENCODING').some((value) => {
    const encoding = value.trim().toLowerCase();
    return encoding === 'b' || encoding === 'base64';
  });
}

/** Apple's standard labels are written `_$!<Mobile>!$_`. */
export function appleStandardLabel(label: string): string | undefined {
  return label.startsWith('_$!<') && label.endsWith('>!$_') && label.length > 8 ? label.slice(4, -4) : undefined;
}

/**
 * An item's label (R-DATA-13): Apple's label of its property group, else its
 * TYPE values, with `implied` first when the property implies one.
 */
export function labelOf(property: Property, labels: ReadonlyMap<string, string>, implied: string | undefined): Label {
  const apple = property.group === undefined ? undefined : labels.get(property.group.toLowerCase());
  if (apple !== undefined) {
    const standard = appleStandardLabel(apple);
    return standard === undefined ? { types: [], custom: apple } : { types: [standard.toLowerCase()], custom: undefined };
  }
  let types = typesOf(property).filter((type) => !IGNORED_TYPES.has(type));
  if (types.length > 1) types = types.filter((type) => type !== 'voice');
  if (implied !== undefined && !types.includes(implied)) types = [implied, ...types];
  return { types, custom: undefined };
}

function field(
  property: Property,
  kind: FieldKind,
  label: Label,
  value: string,
  extra: Partial<Pick<ContactField, 'address' | 'date' | 'coordinates' | 'formatted'>> = {},
): ContactField {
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

interface AndroidData {
  readonly kind: string;
  readonly value: string;
  readonly type: number;
  readonly label: string;
}

/** The parts of Android's property; a server that does not know it has escaped the semicolons between them. */
function androidData(value: string): AndroidData {
  const parts = splitValue(value, ';');
  const [kind = '', first = '', type = '', label = ''] = (parts.length > 1 ? parts : splitValue(decodeText(value), ';')).map((part) => text(part).trim());
  return { kind: kind.slice(kind.lastIndexOf('/') + 1), value: first, type: Number(type), label };
}

/** A related person or a date as Android writes it; none for what is neither. */
function androidField(property: Property, { kind, value, type, label }: AndroidData): ContactField | undefined {
  const named = (types: readonly string[]): Label => {
    const known = types[type - 1];
    return { types: known === undefined ? [] : [known], custom: type === 0 && label !== '' ? label : undefined };
  };
  if (value === '') return undefined;
  if (kind === 'relation') return field(property, 'related', named(ANDROID_RELATIONS), value);
  const date = kind === 'contact_event' ? dateOf(property, value) : undefined;
  return date === undefined ? undefined : field(property, 'date', named(ANDROID_DATES), value, { date });
}

function nameOf(value: string): StructuredName {
  const [family = [], given = [], additional = [], prefixes = [], suffixes = []] = components(value);
  return { family, given, additional, prefixes, suffixes };
}

function addressOf(value: string): Address {
  const [poBox = [], extended = [], street = [], locality = [], region = [], postalCode = [], country = []] = components(value);
  return { poBox, extended, street, locality, region, postalCode, country };
}

/**
 * The copies that Samsung's contacts application writes of the addresses of a
 * card, under a name of its own, each followed by the whole address on one
 * line. They tell a reader nothing that the addresses do not say, or what
 * these said before another application changed them (R-DATA-15).
 */
export const isAddressCopy = (property: Property): boolean => sameName(property.name, 'X-SAMSUNGADR');

/** The addresses among the properties of a card. */
export const addressesOf = (children: Component['children']): readonly Property[] =>
  children.filter((child): child is Property => child.kind === 'property' && sameName(child.name, 'ADR'));

/**
 * Tells whether a copy still says what one of the addresses does. A server
 * that does not know its name takes the value for text, and escapes its
 * semicolons and its line breaks (Radicale, through vobject): what Samsung
 * wrote is that text, decoded.
 */
export function repeatsOneOf(addresses: readonly Property[]): (copy: Property) => boolean {
  const parts = (value: string): string =>
    components(value)
      .slice(0, 7)
      .map((part) => part.join(' ').replace(/[\s,]+/gu, ' ').trim())
      .join(';');
  const known = new Set(addresses.map(({ value }) => parts(value)));
  return ({ value }) => known.has(parts(value)) || known.has(parts(decodeText(value)));
}

function imageOf(property: Property): ContactImage {
  if (isBinary(property)) {
    const declared = [...parameterValues(property, 'TYPE'), ...parameterValues(property, 'MEDIATYPE')]
      .map((value) => imageMediaType(value))
      .find((value) => value !== undefined);
    return inlineImage(declared, property.value);
  }
  return imageFromUri(property.value);
}

function dateOf(property: Property, value: string): PartialDate | undefined {
  const isText = parameterValues(property, 'VALUE').some((v) => v.trim().toLowerCase() === 'text');
  const date = isText ? undefined : parsePartialDate(value);
  if (date?.year === undefined) return date;
  return isOmittedYear(date.year, parameterValues(property, OMITTED_YEAR.parameter)) ? { ...date, year: undefined } : date;
}

function kindOf(card: Component): ContactKind {
  for (const child of card.children) {
    if (child.kind !== 'property') continue;
    const name = upper(child.name);
    const value = text(child.value).trim().toLowerCase();
    if (name === 'KIND' && (value === 'group' || value === 'org' || value === 'location' || value === 'individual')) return value;
    if (name === 'X-ADDRESSBOOKSERVER-KIND' && value === 'group') return 'group';
    if (name === 'X-ABSHOWAS' && value === 'company') return 'org';
  }
  return 'individual';
}

/** Apple's labels (`itemN.X-ABLabel`), by lower-cased property group (R-DATA-13). */
export function appleLabels(card: Component): Map<string, string> {
  const labels = new Map<string, string>();
  for (const child of card.children) {
    if (child.kind === 'property' && child.group !== undefined && sameName(child.name, 'X-ABLABEL')) {
      labels.set(child.group.toLowerCase(), text(child.value));
    }
  }
  return labels;
}

/** A contact while its card is read, line after line. */
interface Gathered {
  /** Apple's labels, by property group. */
  readonly labels: ReadonlyMap<string, string>;
  /** Whether the card has an address, which the copies of Samsung repeat. */
  readonly hasAddress: boolean;
  version?: string;
  uid?: string;
  formattedName?: string;
  name?: StructuredName;
  organization?: Organization;
  gender?: Gender;
  readonly phonetic: { given?: string; middle?: string; family?: string; organization?: string };
  readonly nicknames: string[];
  readonly titles: string[];
  readonly roles: string[];
  readonly photos: ContactImage[];
  readonly logos: ContactImage[];
  readonly categories: Set<string>;
  readonly members: string[];
  readonly fields: ContactField[];
}

type Reader = (into: Gathered, property: Property) => void;

const NO_LABEL: Label = { types: [], custom: undefined };
const KINDS: readonly string[] = ['individual', 'group', 'org', 'location'];

const hasInlineData = (property: Property): boolean => isBinary(property) || property.value.trim().toLowerCase().startsWith('data:');

/** Adds a field under the label of its line, whose property may imply one. */
function addField(into: Gathered, property: Property, kind: FieldKind, value: string, implied?: string, extra?: Parameters<typeof field>[4]): void {
  into.fields.push(field(property, kind, labelOf(property, into.labels, implied), value, extra));
}

const addText: Reader = (into, property) => {
  addField(into, property, 'text', text(property.value));
};

const addMember: Reader = ({ members }, { value }) => {
  members.push(decodeUriValue(value).trim());
};

/**
 * What each property says of a contact. Of those that a contact has once, the
 * first counts, and the next ones are shown as they are.
 */
const READERS: ReadonlyMap<string, Reader> = new Map<string, Reader>([
  ['VERSION', (into, { value }) => void (into.version ??= value.trim())],
  ['UID', (into, { value }) => void (into.uid ??= decodeUriValue(value).trim())],
  [
    'KIND',
    ({ fields }, property) => {
      const value = text(property.value);
      if (!KINDS.includes(value.trim().toLowerCase())) fields.push(field(property, 'text', NO_LABEL, value));
    },
  ],
  ['MEMBER', addMember],
  ['X-ADDRESSBOOKSERVER-MEMBER', addMember],
  [
    'FN',
    (into, property) => {
      if (into.formattedName === undefined) into.formattedName = text(property.value).trim();
      else addText(into, property);
    },
  ],
  [
    'N',
    (into, property) => {
      if (into.name === undefined) into.name = nameOf(property.value);
      else into.fields.push(field(property, 'text', NO_LABEL, components(property.value).flat().join(' ')));
    },
  ],
  [
    'NICKNAME',
    ({ nicknames }, { value }) => {
      addAll(nicknames, list(value));
    },
  ],
  [
    'ORG',
    (into, property) => {
      const [first = [], ...units] = components(property.value);
      const org = { name: first.join(', '), units: units.map((unit) => unit.join(', ')).filter((unit) => unit !== '') };
      if (into.organization === undefined) into.organization = org;
      else addField(into, property, 'text', [org.name, ...org.units].join(', '));
    },
  ],
  ['TITLE', ({ titles }, { value }) => void titles.push(text(value))],
  ['ROLE', ({ roles }, { value }) => void roles.push(text(value))],
  [
    'GENDER',
    (into, { value }) => {
      const [sex = '', identity = ''] = splitValue(value, ';').map((part) => text(part).trim());
      into.gender ??= { sex: sex === '' ? undefined : sex.toUpperCase(), identity: identity === '' ? undefined : identity };
    },
  ],
  ['X-PHONETIC-FIRST-NAME', ({ phonetic }, { value }) => void (phonetic.given ??= text(value))],
  ['X-PHONETIC-MIDDLE-NAME', ({ phonetic }, { value }) => void (phonetic.middle ??= text(value))],
  ['X-PHONETIC-LAST-NAME', ({ phonetic }, { value }) => void (phonetic.family ??= text(value))],
  ['X-PHONETIC-ORG', ({ phonetic }, { value }) => void (phonetic.organization ??= text(value))],
  ['PHOTO', ({ photos }, property) => void photos.push(imageOf(property))],
  ['LOGO', ({ logos }, property) => void logos.push(imageOf(property))],
  [
    'CATEGORIES',
    ({ categories }, { value }) => {
      for (const category of list(value)) categories.add(category);
    },
  ],
  [
    'TEL',
    (into, property) => {
      addField(into, property, 'phone', decodeUriValue(text(property.value)).trim());
    },
  ],
  [
    'EMAIL',
    (into, property) => {
      addField(into, property, 'email', text(property.value).trim());
    },
  ],
  [
    'ADR',
    (into, property) => {
      const formatted = parameterValues(property, 'LABEL')[0];
      const address = addressOf(property.value);
      const lines = [address.street, address.extended, address.poBox, address.postalCode, address.locality, address.region, address.country];
      addField(into, property, 'address', lines.flat().join(', '), undefined, { address, formatted });
    },
  ],
  [
    'GEO',
    (into, property) => {
      const place = decodeUriValue(property.value);
      const coordinates = parseCoordinates(place);
      addField(into, property, coordinates === undefined ? 'text' : 'geo', place.trim(), undefined, { coordinates });
    },
  ],
  [
    'NOTE',
    (into, property) => {
      addField(into, property, 'note', text(property.value));
    },
  ],
  ['LABEL', addText],
  [
    'KEY',
    (into, property) => {
      if (hasInlineData(property)) addField(into, property, 'binary', '', 'key');
      else addField(into, property, 'url', decodeUriValue(property.value).trim(), 'key');
    },
  ],
  [
    ANDROID,
    (into, property) => {
      const data = androidData(property.value);
      if (data.kind === 'nickname' && data.value !== '') into.nicknames.push(data.value);
      else into.fields.push(androidField(property, data) ?? field(property, 'text', labelOf(property, into.labels, undefined), text(property.value)));
    },
  ],
]);

/** The families of properties whose name implies a label, and whatever has no name of ours. */
const readOther: Reader = (into, property) => {
  const key = upper(property.name);
  if (TECHNICAL_PROPERTIES.has(key) || (isAddressCopy(property) && into.hasAddress)) return;
  if (MESSAGING.has(key)) {
    addField(into, property, 'messaging', decodeUriValue(text(property.value)).trim(), MESSAGING.get(key));
  } else if (LINKS.has(key)) {
    addField(into, property, 'url', decodeUriValue(property.value).trim(), LINKS.get(key));
  } else if (RELATED.has(key)) {
    addField(into, property, 'related', text(property.value).trim(), RELATED.get(key));
  } else if (DATES.has(key)) {
    const value = text(property.value).trim();
    addField(into, property, 'date', value, DATES.get(key), { date: dateOf(property, value) });
  } else if (hasInlineData(property)) {
    addField(into, property, 'binary', '');
  } else {
    addText(into, property);
  }
};

/** Reads a VCARD component. Throws a TypeError if the component is not a VCARD. */
export function readContact(card: Component): Contact {
  if (!sameName(card.name, 'VCARD')) {
    throw new TypeError(`Expected a VCARD, found ${card.name}`);
  }
  const hasAddress = addressesOf(card.children).length > 0;
  const into: Gathered = { labels: appleLabels(card), hasAddress, phonetic: {}, nicknames: [], titles: [], roles: [], photos: [], logos: [], categories: new Set(), members: [], fields: [] };
  for (const child of card.children) {
    if (child.kind === 'property') (READERS.get(upper(child.name)) ?? readOther)(into, child);
  }

  const { version, uid, formattedName, name, phonetic, nicknames, organization, titles, roles, gender, photos, logos, categories, members, fields } = into;
  const hasPhonetic = Object.keys(phonetic).length > 0;
  return {
    version,
    kind: kindOf(card),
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
    categories: [...categories],
    members,
    fields,
  };
}

/**
 * The key by which group members are matched to contacts (R-DATA-12):
 * `urn:uuid:` prefixes removed and letters lower-cased, since Apple writes
 * upper-case UUIDs as UIDs and as members, and vCard 4.0 writes them as URNs.
 */
export function memberKey(uri: string): string {
  const trimmed = uri.trim();
  const bare = trimmed.slice(0, 9).toLowerCase() === 'urn:uuid:' ? trimmed.slice(9) : trimmed;
  return bare.toLowerCase();
}
