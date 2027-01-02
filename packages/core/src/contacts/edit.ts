// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Editing a contact (M4, 5.5). An editor works on the items of a vCard
 * (R-DATA-13 to R-DATA-15); what it changes is recorded as operations on
 * the items of the base, the version it started from (R-UX-1). Replayed on
 * the base, the operations give the edited card, in which only the lines of
 * the changed items differ (R-DATA-1, R-DATA-3). Replayed on a newer
 * version from the server, they merge the edit into it, or report the
 * conflicts where both changed the same item (R-UX-2). The maintained
 * properties are set apart, at the write (R-DATA-6, R-DATA-9).
 *
 * Properties outside {@link EDITABLE_PROPERTIES}, and items an operation
 * does not name, are never touched.
 */

import { addAll } from '../lists.js';
import { sameName, type Component, type Property } from '../model/content-line.js';
import { component, firstProperty, parameterValues, property as newProperty, withParameter, withValue } from '../model/edit.js';
import { matchItems } from '../model/match.js';
import { decodeText, encodeText, sanitiseInput, splitValue } from '../model/text.js';
import type { WriteStamp } from '../product.js';
import { cleanBase64, decodeUriValue, imageMediaType, isOmittedYear, OMITTED_YEAR, parsePartialDate, sniffImageType } from './values.js';
import { addressesOf, appleLabels, isAddressCopy, isPreferred, labelOf, repeatsOneOf, type Label } from './vcard.js';

/**
 * An item's value as an editor shows it: the components of a structured
 * value (N, ADR, ORG, GENDER), each a list of texts. A list (NICKNAME,
 * CATEGORIES) is one component; any other value is one component of one
 * text. Texts are unescaped; a telephone URI is shown without `tel:`. A
 * photo is one URI: a `data:` URI for an inline photo, whatever its version
 * wrote. A date is as written, but `--04-12` where a parameter says that its
 * year is not one.
 */
export type ItemParts = readonly (readonly string[])[];

export interface ItemValue {
  readonly parts: ItemParts;
  readonly label: Label;
  readonly preferred: boolean;
}

/** An editable item of a contact: one property. */
export interface DraftItem extends ItemValue {
  /** The property, upper-cased: `TEL`, `X-ABDATE`. */
  readonly property: string;
  /** Its position among the base's items of the same property; `undefined` for an item the edit adds. */
  readonly origin: number | undefined;
}

/** What an edit did to one item (R-UX-1). */
export type Operation =
  | { readonly kind: 'add'; readonly property: string; readonly after: ItemValue }
  | {
      readonly kind: 'change';
      readonly property: string;
      readonly ordinal: number;
      readonly before: ItemValue;
      readonly after: ItemValue;
    }
  | { readonly kind: 'remove'; readonly property: string; readonly ordinal: number; readonly before: ItemValue };

/** An operation that the other version contradicts (R-UX-2). */
export interface Conflict {
  /** The operation's index in the list replayed. */
  readonly operation: number;
  readonly property: string;
  /** The item before the edit; `undefined` when the edit added it. */
  readonly base: ItemValue | undefined;
  /** The edit's value; `undefined` when the edit removed the item. */
  readonly mine: ItemValue | undefined;
  /** The other version's value; `undefined` when it removed the item. */
  readonly theirs: ItemValue | undefined;
  /** Whether "keep both" applies: a property that may hold several items. */
  readonly several: boolean;
}

/** How the user settles a conflict (R-UX-4). "both" keeps the other version's item and adds the edit's. */
export type Choice = 'mine' | 'theirs' | 'both';

export interface Replayed {
  readonly card: Component;
  /** Conflicts without a choice; their operations were not applied. */
  readonly conflicts: readonly Conflict[];
  /** Whether the card differs from the version replayed on. */
  readonly changed: boolean;
}

type Shape = 'text' | 'list' | 'structured' | 'verbatim' | 'tel-uri' | 'photo' | 'date';

const TEXT: ReadonlySet<string> = new Set([
  'FN',
  'TITLE',
  'ROLE',
  'NOTE',
  'EMAIL',
  'X-ABRELATEDNAMES',
  'X-PHONETIC-FIRST-NAME',
  'X-PHONETIC-MIDDLE-NAME',
  'X-PHONETIC-LAST-NAME',
  'X-PHONETIC-ORG',
]);
const LISTS: ReadonlySet<string> = new Set(['NICKNAME', 'CATEGORIES']);
const STRUCTURED: ReadonlySet<string> = new Set(['N', 'ADR', 'ORG', 'GENDER']);
const LINKS: ReadonlySet<string> = new Set(['URL', 'IMPP', 'SOCIALPROFILE', 'X-SOCIALPROFILE']);
const DATES: ReadonlySet<string> = new Set(['BDAY', 'ANNIVERSARY', 'X-ABDATE']);
/** The members of a group card, in either model (R-DATA-12): URIs, kept as written. */
const MEMBERS: ReadonlySet<string> = new Set(['MEMBER', 'X-ADDRESSBOOKSERVER-MEMBER']);
/** Components a structured value always has, so that readers find each in its place. */
const COMPONENTS: ReadonlyMap<string, number> = new Map([
  ['N', 5],
  ['ADR', 7],
]);

/** The properties an editor offers; every other one is kept as received. */
export const EDITABLE_PROPERTIES: ReadonlySet<string> = new Set([...TEXT, ...LISTS, ...STRUCTURED, ...LINKS, ...DATES, ...MEMBERS, 'TEL', 'RELATED', 'PHOTO']);

/** Properties that hold one item at most: a second one is a conflict, not an addition. */
export const SINGLE_PROPERTIES: ReadonlySet<string> = new Set([
  'FN',
  'N',
  'BDAY',
  'ANNIVERSARY',
  'GENDER',
  'X-PHONETIC-FIRST-NAME',
  'X-PHONETIC-MIDDLE-NAME',
  'X-PHONETIC-LAST-NAME',
  'X-PHONETIC-ORG',
  'PHOTO',
]);

/** Apple's properties that only qualify the other properties of their group. */
const QUALIFIERS: ReadonlySet<string> = new Set(['X-ABLABEL', 'X-ABADR']);

function upper(name: string): string {
  return name.toUpperCase();
}

function valueType(property: Property): string | undefined {
  return parameterValues(property, 'VALUE')[0]?.trim().toLowerCase();
}

function isEncoded(property: Property): boolean {
  return parameterValues(property, 'ENCODING').length > 0;
}

function hasTelScheme(value: string): boolean {
  return value.trimStart().slice(0, 4).toLowerCase() === 'tel:';
}

function shapeOf(property: Property): Shape | undefined {
  const name = upper(property.name);
  if (name === 'PHOTO') return 'photo';
  if (isEncoded(property)) return undefined;
  if (TEXT.has(name)) return 'text';
  if (LISTS.has(name)) return 'list';
  if (STRUCTURED.has(name)) return 'structured';
  if (LINKS.has(name) || MEMBERS.has(name)) return 'verbatim';
  if (DATES.has(name)) return 'date';
  if (name === 'TEL') return valueType(property) === 'uri' || hasTelScheme(property.value) ? 'tel-uri' : 'text';
  if (name === 'RELATED') return valueType(property) === 'text' ? 'text' : 'verbatim';
  return undefined;
}

/** The shape of an item the edit adds: telephone numbers and related people as text. */
function newShape(name: string): Shape {
  if (name === 'TEL' || name === 'RELATED') return 'text';
  if (name === 'PHOTO') return 'photo';
  if (DATES.has(name)) return 'date';
  return TEXT.has(name) ? 'text' : LISTS.has(name) ? 'list' : STRUCTURED.has(name) ? 'structured' : 'verbatim';
}

/**
 * A photo as one URI (R-DATA-14): inline data in vCard 3.0
 * (`ENCODING=b`) becomes a `data:` URI of its declared or recognised media
 * type; a URI, inline (`data:`, vCard 4.0) or not, is kept as written.
 */
function photoUri(property: Property): string {
  if (!isEncoded(property)) return decodeUriValue(property.value).trim();
  const data = cleanBase64(property.value) ?? property.value.replace(/\s/gu, '');
  const declared = [...parameterValues(property, 'TYPE'), ...parameterValues(property, 'MEDIATYPE')]
    .map((value) => imageMediaType(value))
    .find((value) => value !== undefined);
  return `data:${declared ?? sniffImageType(data) ?? 'application/octet-stream'};base64,${data}`;
}

/**
 * A photo property for a card of `version`, written afresh (R-DATA-14): a
 * URI in vCard 4.0, the `data:` URI included, unescaped as RFC 6350's ABNF
 * has URI values (its erratum 3845 would escape the comma, which a reader
 * of the ABNF would not read); in vCard 3.0, inline data with `ENCODING=b`
 * and the image type, as RFC 2426 section 3.1.4 writes it, or another URI
 * with `VALUE=uri`. Nothing of the photo it replaces is kept: its type, or
 * Apple's crop rectangle, described another image.
 */
function photoProperty(uri: string, version: 3 | 4, group: string | undefined): Property {
  const value = oneLine(uri);
  const options = group === undefined ? {} : { group };
  if (version === 4) return newProperty('PHOTO', value, options);
  const inline = /^data:image\/([a-z0-9.+-]+);base64,(.*)$/isu.exec(value);
  if (inline?.[1] !== undefined && inline[2] !== undefined) {
    return newProperty('PHOTO', inline[2], {
      ...options,
      parameters: [
        { name: 'ENCODING', values: ['b'] },
        { name: 'TYPE', values: [inline[1].toUpperCase()] },
      ],
    });
  }
  return newProperty('PHOTO', value, { ...options, parameters: [{ name: 'VALUE', values: ['uri'] }] });
}

/** A date for the form (R-DATA-17). */
function dateText(property: Property): string {
  if (valueType(property) === 'text') return decodeText(property.value);
  const written = decodeUriValue(property.value);
  const { year, month, day } = parsePartialDate(written) ?? {};
  if (year === undefined || month === undefined || day === undefined) return written;
  return isOmittedYear(year, parameterValues(property, OMITTED_YEAR.parameter)) ? `-${dateValue('3.0', year, month, day).slice(4)}` : written;
}

/**
 * A date in its property (R-DATA-17): without its year, which vCard 3.0
 * cannot leave out, the way Apple writes it; and what is no date as text,
 * which vCard 4.0 wants declared (RFC 6350 section 6.2.5).
 */
function withDate(target: Property, typed: string, version: 3 | 4): Property {
  const text = oneLine(typed);
  const date = parsePartialDate(text);
  const { year, month, day } = date ?? {};
  let property = target;
  const set = (name: string, value: string | undefined): void => {
    if (value !== undefined || parameterValues(property, name).length > 0) property = withParameter(property, name, value === undefined ? undefined : [value]);
  };
  const omitted = version === 3 && year === undefined && month !== undefined && day !== undefined;
  set(OMITTED_YEAR.parameter, omitted ? String(OMITTED_YEAR.year) : undefined);
  const declared = valueType(target);
  if (date === undefined && (version === 4 || declared === 'text')) {
    set('VALUE', 'text');
    return withValue(property, encodeText(text));
  }
  if (declared === 'text' || (declared === 'date-time' && !/t/iu.test(text))) set('VALUE', undefined);
  return withValue(property, omitted ? dateValue('3.0', OMITTED_YEAR.year, month, day) : text);
}

function decode(shape: Exclude<Shape, 'date'>, value: string): ItemParts {
  switch (shape) {
    case 'text':
      return [[decodeText(value)]];
    case 'list':
      return [splitValue(value, ',').map(decodeText)];
    case 'structured':
      return splitValue(value, ';').map((part) => splitValue(part, ',').map(decodeText));
    case 'verbatim':
      return [[decodeUriValue(value)]];
    case 'tel-uri': {
      const uri = decodeUriValue(value).trim();
      return [[hasTelScheme(uri) ? uri.slice(4) : uri]];
    }
    case 'photo':
      return [[decodeUriValue(value).trim()]];
  }
}

/** One line of user input: no control characters (R-DATA-8), no line breaks. */
function oneLine(text: string): string {
  return sanitiseInput(text).replaceAll('\r', ' ').replaceAll('\n', ' ').trim();
}

function only(parts: ItemParts): string {
  return parts[0]?.[0] ?? '';
}

function encode(shape: Exclude<Shape, 'date'>, name: string, parts: ItemParts): string {
  const text = (value: string) => encodeText(sanitiseInput(value));
  switch (shape) {
    case 'text':
      return text(only(parts));
    case 'list':
      return (parts[0] ?? []).map(text).join(',');
    case 'structured': {
      const minimum = COMPONENTS.get(name) ?? 1;
      const components = parts.map((part) => part.map(text).join(','));
      while (components.length < minimum) components.push('');
      // GENDER and ORG drop their empty trailing components.
      while (components.length > minimum && components.at(-1) === '') components.pop();
      return components.join(';');
    }
    case 'verbatim':
    case 'photo':
      return oneLine(only(parts));
    case 'tel-uri': {
      const typed = oneLine(only(parts));
      const bare = hasTelScheme(typed) ? typed.slice(4) : typed;
      return `tel:${bare.split(/\s+/u).filter((part) => part !== '').join('-')}`;
    }
  }
}

function sameParts(a: ItemParts, b: ItemParts): boolean {
  return a.length === b.length && a.every((part, i) => {
    const other = b[i];
    return other !== undefined && part.length === other.length && part.every((value, j) => value === other[j]);
  });
}

function sameLabel(a: Label, b: Label): boolean {
  const types = (label: Label) => [...new Set(label.types.map((type) => type.toLowerCase()))].sort().join(',');
  return a.custom === b.custom && types(a) === types(b);
}

/** Whether two values are the same item: same parts, label and preference. */
export function sameItem(a: ItemValue, b: ItemValue): boolean {
  return a.preferred === b.preferred && sameParts(a.parts, b.parts) && sameLabel(a.label, b.label);
}

function isEmpty(value: ItemValue): boolean {
  return value.parts.every((part) => part.every((text) => text.trim() === ''));
}

interface Located {
  readonly index: number;
  readonly property: Property;
  readonly shape: Shape;
  readonly value: ItemValue;
}

/** The editable items of a card, by property, in order. */
function locate(card: Component): Map<string, Located[]> {
  const labels = appleLabels(card);
  const items = new Map<string, Located[]>();
  card.children.forEach((child, index) => {
    if (child.kind !== 'property') return;
    const shape = shapeOf(child);
    if (shape === undefined) return;
    const name = upper(child.name);
    // A photo's TYPE is its image type, not a label.
    const value: ItemValue =
      shape === 'photo'
        ? { parts: [[photoUri(child)]], label: { types: [], custom: undefined }, preferred: false }
        : { parts: shape === 'date' ? [[dateText(child)]] : decode(shape, child.value), label: labelOf(child, labels, undefined), preferred: isPreferred(child) };
    let list = items.get(name);
    if (list === undefined) {
      list = [];
      items.set(name, list);
    }
    list.push({ index, property: child, shape, value });
  });
  return items;
}

/** An editable item with the property that holds it. */
export interface EditableItem {
  /** The property, upper-cased. */
  readonly property: string;
  /** Its position among the items of the same property. */
  readonly origin: number;
  readonly value: ItemValue;
  readonly source: Property;
}

/** The editable items of a card, in the card's order. */
export function editableItems(card: Component): EditableItem[] {
  return [...locate(card)]
    .flatMap(([property, list]) => list.map((located, origin) => ({ index: located.index, item: { property, origin, value: located.value, source: located.property } })))
    .sort((a, b) => a.index - b.index)
    .map(({ item }) => item);
}

/** The editable items of a card, in the card's order, each with its origin. */
export function draftItems(card: Component): DraftItem[] {
  return editableItems(card).map(({ property, origin, value }) => ({ ...value, property, origin }));
}

/** The property that holds a related person's name: RELATED in vCard 4.0, Apple's X-ABRELATEDNAMES in 3.0 (R-DATA-13). */
export function relatedProperty(version: '3.0' | '4.0'): string {
  return version === '4.0' ? 'RELATED' : 'X-ABRELATEDNAMES';
}

/**
 * An item in the form of a card of `version` that it is to join, or to be
 * created in (R-DATA-10, R-DATA-13): a related person takes that version's
 * property, and an anniversary becomes Apple's labelled X-ABDATE in 3.0,
 * which has no ANNIVERSARY. Other items are kept; dates are read from their
 * fields when the contact is written.
 */
export function forVersion(item: DraftItem, version: '3.0' | '4.0'): DraftItem {
  let { property, label } = item;
  if (property === 'RELATED' || property === 'X-ABRELATEDNAMES') property = relatedProperty(version);
  if (property === 'ANNIVERSARY' && version === '3.0') {
    property = 'X-ABDATE';
    label = { types: ['anniversary'], custom: undefined };
  }
  return property === item.property && label === item.label ? item : { ...item, property, label };
}

function valueOf(item: ItemValue): ItemValue {
  return { parts: item.parts, label: item.label, preferred: item.preferred };
}

/**
 * The operations that turn the base's items into the edited ones (R-UX-1):
 * an edited item with an origin changes the base's item at that origin, an
 * item without one is added, and a base item that no edited item names is
 * removed. Items left as they were give no operation.
 *
 * @throws RangeError if an origin names no base item, or names one twice
 */
export function editOperations(base: readonly DraftItem[], edited: readonly DraftItem[]): Operation[] {
  const key = (property: string, origin: number) => `${upper(property)}\n${String(origin)}`;
  const originals = new Map<string, DraftItem>();
  for (const item of base) {
    if (item.origin !== undefined) originals.set(key(item.property, item.origin), item);
  }
  const named = new Set<string>();
  const operations: Operation[] = [];
  for (const item of edited) {
    const property = upper(item.property);
    if (item.origin === undefined) {
      if (!isEmpty(item)) operations.push({ kind: 'add', property, after: valueOf(item) });
      continue;
    }
    const k = key(property, item.origin);
    const before = originals.get(k);
    if (before === undefined || named.has(k)) {
      throw new RangeError(`The edit names ${property} ${String(item.origin)}, which the base has not, or twice`);
    }
    named.add(k);
    if (!sameItem(before, item)) {
      operations.push({ kind: 'change', property, ordinal: item.origin, before: valueOf(before), after: valueOf(item) });
    }
  }
  for (const item of base) {
    if (item.origin !== undefined && !named.has(key(item.property, item.origin))) {
      operations.push({ kind: 'remove', property: upper(item.property), ordinal: item.origin, before: valueOf(item) });
    }
  }
  return operations;
}

function versionOf(card: Component): 3 | 4 {
  return firstProperty(card, 'VERSION')?.value.trim() === '4.0' ? 4 : 3;
}

/** Apple's form of a standard label: `_$!<Spouse>!$_`. */
function appleStandard(type: string): string {
  return `_$!<${type.charAt(0).toUpperCase()}${type.slice(1)}>!$_`;
}

function typeValues(property: Property): string[] {
  return parameterValues(property, 'TYPE')
    .flatMap((value) => value.split(','))
    .map((value) => value.trim())
    .filter((value) => value !== '');
}

/** The changes of one replay, applied together to the card's children. */
class Plan {
  readonly #card: Component;
  readonly #version: 3 | 4;
  readonly #replacements = new Map<number, Property[]>();
  readonly #removals = new Set<number>();
  /** New items, inserted after the child of that index (-1: at the end). */
  readonly #additions = new Map<number, Property[]>();
  /** New value of a group's Apple label, or `null` to remove it. */
  readonly #labels = new Map<string, string | null>();
  readonly #labelled: ReadonlySet<string>;
  #nextGroup: number;
  #changes = 0;
  /** An address is changed or removed. */
  #addressTouched = false;

  constructor(card: Component) {
    this.#card = card;
    this.#version = versionOf(card);
    const labelled = new Set<string>();
    let highest = 0;
    for (const child of card.children) {
      if (child.kind !== 'property' || child.group === undefined) continue;
      if (sameName(child.name, 'X-ABLABEL')) labelled.add(child.group.toLowerCase());
      const number = /^item(\d{1,9})$/iu.exec(child.group)?.[1];
      if (number !== undefined) highest = Math.max(highest, Number(number));
    }
    this.#labelled = labelled;
    this.#nextGroup = highest + 1;
  }

  get changed(): boolean {
    return this.#changes > 0;
  }

  change(item: Located, after: ItemValue): void {
    this.#addressTouched ||= sameName(item.property.name, 'ADR');
    if (item.shape === 'photo') {
      this.#replacements.set(item.index, [photoProperty(only(after.parts), this.#version, item.property.group)]);
      this.#changes++;
      return;
    }
    let property = item.property;
    if (!sameParts(item.value.parts, after.parts)) {
      property = item.shape === 'date' ? withDate(property, only(after.parts), this.#version) : withValue(property, encode(item.shape, upper(property.name), after.parts));
    }
    let lines: Property[] = [];
    if (!sameLabel(item.value.label, after.label)) {
      ({ property, lines } = this.#label(property, after));
    } else if (item.value.preferred !== after.preferred) {
      property = this.#prefer(property, after.preferred);
    }
    this.#replacements.set(item.index, [property, ...lines]);
    this.#changes++;
  }

  remove(item: Located): void {
    this.#addressTouched ||= sameName(item.property.name, 'ADR');
    this.#removals.add(item.index);
    this.#changes++;
  }

  add(name: string, after: ItemValue): void {
    const shape = newShape(name);
    let property = shape === 'date' ? withDate(newProperty(name, ''), only(after.parts), this.#version) : newProperty(name, encode(shape, name, after.parts));
    if (name === 'RELATED' && this.#version === 4) property = withParameter(property, 'VALUE', ['text']);
    const labelled = shape === 'photo' ? { property: photoProperty(only(after.parts), this.#version, undefined), lines: [] } : this.#label(property, after);
    let anchor = -1;
    this.#card.children.forEach((child, index) => {
      if (child.kind === 'property' && sameName(child.name, name)) anchor = index;
    });
    // After the last item of the same property, and the lines of its group.
    const last = this.#card.children[anchor];
    if (last?.kind === 'property' && last.group !== undefined) {
      const group = last.group.toLowerCase();
      for (let i = anchor + 1; i < this.#card.children.length; i++) {
        const next = this.#card.children[i];
        if (next?.kind !== 'property' || next.group?.toLowerCase() !== group) break;
        anchor = i;
      }
    }
    const list = this.#additions.get(anchor) ?? [];
    addAll(list, [labelled.property, ...labelled.lines]);
    this.#additions.set(anchor, list);
    this.#changes++;
  }

  /** Writes a label: Apple's label line for a custom label or an Apple property, TYPE otherwise (R-DATA-13). */
  #label(target: Property, after: ItemValue): { property: Property; lines: Property[] } {
    const name = upper(target.name);
    const apple = name.startsWith('X-AB');
    const first = after.label.types[0];
    const text = after.label.custom ?? (apple && first !== undefined ? appleStandard(first) : undefined);
    let property = target;
    const lines: Property[] = [];
    let types: string[] = [];
    const group = property.group?.toLowerCase();
    if (text !== undefined) {
      const encoded = encodeText(oneLine(text));
      if (group !== undefined && this.#labelled.has(group)) {
        this.#labels.set(group, encoded);
      } else {
        const named = property.group ?? `item${String(this.#nextGroup++)}`;
        property = { ...property, group: named, raw: undefined };
        lines.push(newProperty('X-ABLabel', encoded, { group: named }));
      }
    } else {
      types = after.label.types.map((type) => oneLine(type).toLowerCase()).filter((type) => type !== '');
      if (group !== undefined && this.#labelled.has(group)) this.#labels.set(group, null);
    }
    // R-DATA-16: e-mail addresses keep their INTERNET type in vCard 3.0.
    if (name === 'EMAIL' && (this.#version === 3 || typeValues(target).some((t) => t.toLowerCase() === 'internet'))) types.push('internet');
    if (this.#version === 3 && after.preferred) types.push('pref');
    types = [...new Set(types)];
    const current = typeValues(target).map((t) => t.toLowerCase());
    if (current.length !== types.length || current.some((t) => !types.includes(t))) {
      property = withParameter(property, 'TYPE', types.length > 0 ? types : undefined);
    }
    if (this.#version === 4) property = this.#prefer(property, after.preferred);
    return { property, lines };
  }

  /** Marks the item preferred or not: `TYPE=pref` in 3.0, `PREF=1` in 4.0. */
  #prefer(target: Property, preferred: boolean): Property {
    let property = target;
    const types = typeValues(property);
    const others = types.filter((type) => type.toLowerCase() !== 'pref');
    if (this.#version === 3 && preferred && others.length === types.length) {
      property = withParameter(property, 'TYPE', [...types, 'pref']);
    } else if (!preferred && others.length !== types.length) {
      property = withParameter(property, 'TYPE', others.length > 0 ? others : undefined);
    }
    if (this.#version === 4) {
      const pref = parameterValues(property, 'PREF').some((value) => value.trim() === '1');
      if (preferred && !pref) property = withParameter(property, 'PREF', ['1']);
      if (!preferred && parameterValues(property, 'PREF').length > 0) property = withParameter(property, 'PREF', undefined);
    }
    return property;
  }

  build(): Component {
    // Groups whose last item goes: their label and address format go too.
    const kept = new Map<string, number>();
    const count = (child: Property | Component, index: number) => {
      if (child.kind !== 'property' || child.group === undefined || QUALIFIERS.has(upper(child.name)) || this.#removals.has(index)) return;
      const group = child.group.toLowerCase();
      kept.set(group, (kept.get(group) ?? 0) + 1);
    };
    this.#card.children.forEach(count);

    const children: (Property | Component)[] = [];
    this.#card.children.forEach((child, index) => {
      if (!this.#removals.has(index)) addAll(children, this.#replacements.get(index) ?? this.#unedited(child, kept));
      addAll(children, this.#additions.get(index) ?? []);
    });
    addAll(children, this.#additions.get(-1) ?? []);
    return { ...this.#card, children: this.#addressTouched ? withoutOldCopies(children) : children };
  }

  /** What becomes of a line that the edit does not name: a label follows its group. */
  #unedited(child: Property | Component, kept: ReadonlyMap<string, number>): readonly (Property | Component)[] {
    if (child.kind !== 'property' || child.group === undefined || !QUALIFIERS.has(upper(child.name))) return [child];
    const group = child.group.toLowerCase();
    // An orphaned qualifier.
    if ((kept.get(group) ?? 0) === 0 && this.#removalTouches(group)) return [];
    const label = sameName(child.name, 'X-ABLABEL') ? this.#labels.get(group) : undefined;
    if (label === undefined) return [child];
    return label === null ? [] : [withValue(child, label)];
  }

  #removalTouches(group: string): boolean {
    for (const index of this.#removals) {
      const child = this.#card.children[index];
      if (child?.kind === 'property' && child.group?.toLowerCase() === group) return true;
    }
    return false;
  }
}

/** Without the copies of addresses that the card no longer has (R-DATA-15): an address that the user corrects or takes out does not stay behind, unseen. */
function withoutOldCopies(children: Component['children']): Component['children'] {
  const repeats = repeatsOneOf(addressesOf(children));
  return children.filter((child) => child.kind !== 'property' || !isAddressCopy(child) || repeats(child));
}

/** An edit while it is replayed on another version of its card. */
class Replay {
  readonly #before: ReturnType<typeof locate>;
  readonly #items: ReturnType<typeof locate>;
  readonly #pairs = new Map<string, (number | undefined)[]>();
  readonly plan: Plan;
  readonly conflicts: Conflict[] = [];

  constructor(base: Component, target: Component) {
    this.#before = locate(base);
    this.#items = locate(target);
    this.plan = new Plan(target);
  }

  apply(operation: Operation, n: number, choice: Choice | undefined): void {
    // Given up, whatever the other version says by now.
    if (choice === 'theirs') return;
    const property = upper(operation.property);
    const conflict = (theirs: ItemValue | undefined): void => {
      this.conflicts.push({
        operation: n,
        property,
        base: operation.kind === 'add' ? undefined : operation.before,
        mine: operation.kind === 'remove' ? undefined : operation.after,
        theirs,
        several: !SINGLE_PROPERTIES.has(property),
      });
    };
    if (operation.kind === 'add') this.#add(property, operation.after, choice, conflict);
    else if (operation.kind === 'change') this.#change(property, operation, choice, conflict);
    else this.#remove(property, operation, choice, conflict);
  }

  /** The item of the other version that is the one of this ordinal in the base. */
  #paired(property: string, ordinal: number): Located | undefined {
    let list = this.#pairs.get(property);
    if (list === undefined) {
      list = matchItems(this.#before.get(property) ?? [], this.#items.get(property) ?? [], (a, b) => sameItem(a.value, b.value));
      this.#pairs.set(property, list);
    }
    const j = list[ordinal];
    return j === undefined ? undefined : this.#items.get(property)?.[j];
  }

  #add(property: string, after: ItemValue, choice: Choice | undefined, conflict: (theirs: ItemValue) => void): void {
    if (isEmpty(after)) return;
    const existing = this.#items.get(property) ?? [];
    const present = existing[0];
    if (SINGLE_PROPERTIES.has(property) && present !== undefined) {
      if (sameItem(present.value, after)) return;
      if (choice === undefined) conflict(present.value);
      else if (choice === 'mine') this.plan.change(present, after);
      return;
    }
    // The same item added on both sides is added once.
    const had = (this.#before.get(property) ?? []).some((item) => sameItem(item.value, after));
    if (had || !existing.some((item) => sameItem(item.value, after))) this.plan.add(property, after);
  }

  #change(property: string, { ordinal, before, after }: Operation & { kind: 'change' }, choice: Choice | undefined, conflict: (theirs: ItemValue | undefined) => void): void {
    const found = this.#paired(property, ordinal);
    if (found !== undefined && sameItem(found.value, before)) {
      this.plan.change(found, after);
      return;
    }
    // The same change on both sides.
    if (found !== undefined && sameItem(found.value, after)) return;
    if (choice === undefined) conflict(found?.value);
    else if (choice === 'mine' && found !== undefined) this.plan.change(found, after);
    else if (choice === 'mine' || !SINGLE_PROPERTIES.has(property)) this.plan.add(property, after);
  }

  #remove(property: string, { ordinal, before }: Operation & { kind: 'remove' }, choice: Choice | undefined, conflict: (theirs: ItemValue) => void): void {
    const found = this.#paired(property, ordinal);
    if (found === undefined) return; // Removed on both sides.
    if (choice === 'mine' || sameItem(found.value, before)) this.plan.remove(found);
    else if (choice === undefined) conflict(found.value);
  }
}

/**
 * Replays an edit's operations on `target` (R-UX-2): the base itself for a
 * plain edit, or the server's newer version after a failed precondition.
 * An operation applies when the other version left its item as the base had
 * it; it is a no-op when the other version made the same change; otherwise
 * it is a conflict, settled by `choices` (by operation index) or reported.
 */
export function replay(
  base: Component,
  target: Component,
  operations: readonly Operation[],
  choices: ReadonlyMap<number, Choice> = new Map(),
): Replayed {
  const replayed = new Replay(base, target);
  for (const [n, operation] of operations.entries()) replayed.apply(operation, n, choices.get(n));
  const { plan, conflicts } = replayed;
  return { card: plan.changed ? plan.build() : target, conflicts, changed: plan.changed };
}

function revision(now: Date, version: 3 | 4): string {
  const iso = `${now.toISOString().slice(0, 19)}Z`;
  return version === 4 ? iso.replaceAll('-', '').replaceAll(':', '') : iso;
}

/**
 * The card with the properties every write maintains: REV set to the time
 * of the write (R-DATA-9), PRODID replaced where present (R-DATA-6).
 */
export function stamp(card: Component, { now, product }: WriteStamp): Component {
  const rev = revision(now, versionOf(card));
  let revised = false;
  const children: (Property | Component)[] = [];
  for (const child of card.children) {
    if (child.kind === 'property' && sameName(child.name, 'PRODID')) {
      children.push(withValue(child, encodeText(product)));
    } else if (child.kind === 'property' && sameName(child.name, 'REV') && !revised) {
      revised = true;
      children.push(withValue(child, rev));
    } else {
      children.push(child);
    }
  }
  if (!revised) children.push(newProperty('REV', rev));
  return { ...card, children };
}

/** Edits a card: the operations replayed on it, then stamped, or the card itself when nothing changed. */
export function editContact(card: Component, operations: readonly Operation[], write: WriteStamp): Component {
  const { card: edited, changed } = replay(card, card, operations);
  return changed ? stamp(edited, write) : card;
}

export interface NewContactOptions extends WriteStamp {
  readonly version: '3.0' | '4.0';
  /** A UUID from `crypto.randomUUID()` (R-DATA-5). */
  readonly uid: string;
}

/**
 * The UID of a new card (R-DATA-5): the bare UUID in both versions. In vCard
 * 4.0, whose UID is a URI unless said otherwise, `VALUE=text` says so
 * ([RFC 6350 section 6.7.6](https://www.rfc-editor.org/rfc/rfc6350#section-6.7.6)).
 * The `urn:uuid:` form is not used: clients that remove the prefix cannot
 * edit the card on a server that checks the UID (ADR 0017).
 */
export function newUid(version: '3.0' | '4.0', uid: string): Property {
  return newProperty('UID', uid, version === '4.0' ? { parameters: [{ name: 'VALUE', values: ['text'] }] } : {});
}

/**
 * The formatted name a structured name gives (N, RFC 6350 section 6.2.2):
 * prefixes, given names, additional names, family names and suffixes, in
 * that order, separated by spaces. Empty when N names nobody.
 */
export function nameFromParts(n: ItemParts): string {
  const [family = [], given = [], additional = [], prefixes = [], suffixes = []] = n;
  return [...prefixes, ...given, ...additional, ...family, ...suffixes]
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(' ');
}

/**
 * A full date as a value of a vCard of `version`: basic format in 4.0
 * (`19960415`, RFC 6350 section 4.3.1), extended format in 3.0
 * (`1996-04-15`, as RFC 2426 section 3.1.5 writes it and Apple reads it).
 */
export function dateValue(version: '3.0' | '4.0', year: number, month: number, day: number): string {
  const pad = (value: number, size: number) => String(value).padStart(size, '0');
  const parts = [pad(year, 4), pad(month, 2), pad(day, 2)];
  return parts.join(version === '4.0' ? '' : '-');
}

/** The text of a name for FN, when the user left it empty: from N, else the organisation, a nickname or an e-mail address. */
function fallbackName(items: readonly ItemValue[], names: readonly string[]): string {
  const find = (name: string) => items[names.indexOf(name)];
  const n = find('N')?.parts;
  if (n !== undefined) {
    const name = nameFromParts(n);
    if (name !== '') return name;
  }
  for (const property of ['ORG', 'NICKNAME', 'EMAIL']) {
    const text = find(property)?.parts.flat().map((part) => part.trim()).find((part) => part !== '');
    if (text !== undefined) return text;
  }
  return '';
}

/**
 * The items with a formatted name (R-DATA-16): FN is required in both
 * versions, so an empty or missing one is made from the name, the
 * organisation, a nickname or an e-mail address. Items are otherwise
 * returned as given.
 */
export function withFormattedName(items: readonly DraftItem[]): DraftItem[] {
  const names = items.map((item) => upper(item.property));
  const values = items.map(valueOf);
  const index = names.indexOf('FN');
  const current = index === -1 ? undefined : items[index];
  if (current !== undefined && !isEmpty(current)) return [...items];
  const parts = [[fallbackName(values, names)]];
  if (current === undefined) {
    return [{ property: 'FN', parts, label: { types: [], custom: undefined }, preferred: false, origin: undefined }, ...items];
  }
  return items.map((item, position) => (position === index ? { ...item, parts } : item));
}

/**
 * A new contact (R-DATA-5, R-DATA-10): VERSION, PRODID and UID, the items,
 * FN (required in both versions) and, in vCard 3.0, N (required there),
 * then REV.
 */
export function newContact(items: readonly DraftItem[], options: NewContactOptions): Component {
  const v4 = options.version === '4.0';
  let card = component('VCARD', [
    newProperty('VERSION', options.version),
    newProperty('PRODID', encodeText(options.product)),
    newUid(options.version, options.uid),
  ]);
  const names = items.map((item) => upper(item.property));
  const values = items.map(valueOf);
  const operations: Operation[] = items.map((item) => ({ kind: 'add', property: upper(item.property), after: valueOf(item) }));
  const fn = values[names.indexOf('FN')];
  if (fn === undefined || isEmpty(fn)) {
    operations.unshift({ kind: 'add', property: 'FN', after: { parts: [[fallbackName(values, names)]], label: { types: [], custom: undefined }, preferred: false } });
  }
  card = replay(card, card, operations).card;
  if (!v4 && firstProperty(card, 'N') === undefined) {
    card = { ...card, children: [...card.children, newProperty('N', ';;;;')] };
  }
  // FN may be empty only when nothing names the contact; it must be present.
  if (firstProperty(card, 'FN') === undefined) card = { ...card, children: [...card.children, newProperty('FN', '')] };
  return stamp(card, options);
}
