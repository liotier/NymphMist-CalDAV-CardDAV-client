// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Converts a card of vCard 2.1 (versit Consortium, "vCard: The Electronic
 * Business Card", 1996), which CardDAV does not know, to the version of the
 * address book (R-DATA-11). Outlook and older telephones still write it. Its
 * syntax differs from that of its successors in what this module undoes:
 * quoted-printable, a character set for each value, parameters without a
 * name, base64 that ends at an empty line, and values where nothing but the
 * semicolon is escaped.
 */

import { cleanBase64, imageMediaType, OMITTED_YEAR, parseCoordinates, parsePartialDate, sniffImageType } from '../contacts/values.js';
import { dateValue, nameFromParts } from '../contacts/edit.js';
import { addAll } from '../lists.js';
import type { Component, Property } from '../model/content-line.js';
import { component, property, type NewParameter } from '../model/edit.js';
import { encodeText, sanitiseInput } from '../model/text.js';
import { PROPERTY_LINE } from './blocks.js';

interface Line21 {
  readonly group: string | undefined;
  /** In upper case. */
  readonly name: string;
  readonly types: readonly string[];
  /** CONTENT-ID, URL...; in upper case. */
  readonly valueType: string | undefined;
  readonly binary: boolean;
  /** Decoded; line breaks as LF. */
  readonly value: string;
}

const ENCODINGS: ReadonlySet<string> = new Set(['QUOTED-PRINTABLE', 'BASE64', 'B', '7BIT', '8BIT']);
const VALUE_TYPES: ReadonlySet<string> = new Set(['INLINE', 'URL', 'CONTENT-ID', 'CID']);

/** The bytes that a quoted-printable value writes (RFC 2045 section 6.7). A character that should have been encoded stands for itself, in UTF-8. */
function encodedBytes(value: string): Uint8Array {
  const encoder = new TextEncoder();
  // No character takes more than three bytes for each of its UTF-16 units.
  const bytes = new Uint8Array(3 * value.length);
  let length = 0;
  let next = 0;
  const plain = (end: number): void => {
    if (end > next) length += encoder.encodeInto(value.slice(next, end), bytes.subarray(length)).written;
  };
  for (const { 0: written, index } of value.matchAll(/=[\da-f]{2}/giu)) {
    plain(index);
    bytes[length++] = Number.parseInt(written.slice(1), 16);
    next = index + written.length;
  }
  plain(value.length);
  return bytes.subarray(0, length);
}

/** A quoted-printable value, read in its character set; in UTF-8, else Windows-1252, when it names none that is known. */
function quotedPrintable(value: string, charset: string | undefined): string {
  const data = encodedBytes(value);
  for (const label of [charset, 'utf-8']) {
    if (label === undefined) continue;
    try {
      return new TextDecoder(label, { fatal: true }).decode(data);
    } catch {
      // An unknown character set, or not this one.
    }
  }
  return new TextDecoder('windows-1252').decode(data);
}

function parametersOf(parts: readonly string[]): { types: string[]; encoding: string | undefined; charset: string | undefined; valueType: string | undefined } {
  const types: string[] = [];
  let encoding: string | undefined;
  let charset: string | undefined;
  let valueType: string | undefined;
  for (const part of parts) {
    const equals = part.indexOf('=');
    const name = equals === -1 ? '' : part.slice(0, equals).trim().toUpperCase();
    const value = part.slice(equals + 1).trim().replace(/^"(.*)"$/u, '$1');
    const upper = value.toUpperCase();
    if (name === 'ENCODING' || (name === '' && ENCODINGS.has(upper))) encoding = upper;
    else if (name === 'CHARSET') charset = value;
    else if (name === 'VALUE' || (name === '' && VALUE_TYPES.has(upper))) valueType = upper;
    else if (name === 'TYPE' || name === '') addAll(types, upper.split(',').map((type) => type.trim()).filter((type) => type !== ''));
    // LANGUAGE has no counterpart in 3.0 for most properties.
  }
  return { types, encoding, charset, valueType };
}

const isBase64 = (encoding: string | undefined): boolean => encoding === 'BASE64' || encoding === 'B';

/** Whether a line goes on with the value before it: data until a blank line or another property, text while it is indented. */
function goesOn(line: string, isData: boolean): boolean {
  if (isData) return line.trim() !== '' && !(PROPERTY_LINE.test(line) && line.includes(':'));
  return /^[ \t]/u.test(line);
}

/** A value with the lines that continue it, from the one at `from` to the one before `end`. */
function continued(value: string, lines: readonly string[], from: number, encoding: string | undefined): { value: string; end: number } {
  const parts: string[] = [];
  let end = from;
  if (encoding === 'QUOTED-PRINTABLE') {
    // "=" at the end of a line continues it on the next, which is not indented.
    let last = value;
    for (; last.endsWith('=') && end < lines.length; last = lines[end++] ?? '') parts.push(last.slice(0, -1));
    return { value: [...parts, last].join(''), end };
  }
  const isData = isBase64(encoding);
  for (; end < lines.length && goesOn(lines[end] ?? '', isData); end++) {
    const line = lines[end] ?? '';
    // The white space of the fold is that of the value (versit 2.1.3).
    parts.push(isData ? line.trim() : line);
  }
  return { value: [value, ...parts].join(''), end };
}

/** The lines of a card, without its BEGIN and END, and without the card that an AGENT holds. */
export function readLines21(lines: readonly string[]): Line21[] {
  const read: Line21[] = [];
  const inside = lines.slice(1, -1);
  let depth = 0;
  let next = 0;
  while (next < inside.length) {
    const line = inside[next++] ?? '';
    if (/^BEGIN:VCARD$/iu.test(line)) depth++;
    else if (/^END:VCARD$/iu.test(line)) depth--;
    const colon = line.indexOf(':');
    if (depth > 0 || colon === -1 || !PROPERTY_LINE.test(line)) continue;
    const [head = '', ...parts] = line.slice(0, colon).split(';');
    const dot = head.indexOf('.');
    const { types, encoding, charset, valueType } = parametersOf(parts);
    const { value, end } = continued(line.slice(colon + 1), inside, next, encoding);
    next = end;
    read.push({
      group: dot === -1 ? undefined : head.slice(0, dot),
      name: head.slice(dot + 1).toUpperCase(),
      types,
      valueType,
      binary: isBase64(encoding),
      value: sanitiseInput(encoding === 'QUOTED-PRINTABLE' ? quotedPrintable(value.replace(/=$/u, ''), charset) : value)
        .replaceAll('\r\n', '\n')
        .replaceAll('\r', '\n'),
    });
  }
  return read;
}

/** Splits a structured value at the semicolons that no backslash precedes, and undoes that escape. */
function split21(value: string): string[] {
  const parts = [''];
  for (let i = 0; i < value.length; i++) {
    const c = value.charAt(i);
    const next = value.charAt(i + 1);
    // Only the semicolon is escaped in 2.1; some producers also escape the comma, as in 3.0.
    if (c === '\\' && (next === ';' || next === ',')) {
      parts.push((parts.pop() ?? '') + next);
      i++;
    } else if (c === ';') parts.push('');
    else parts.push((parts.pop() ?? '') + c);
  }
  return parts;
}

const plain = (value: string): string => split21(value).join(';');

/** A URI, in which no white space is allowed: quoted-printable may hide a line break in one, which would cut the line written. */
const uri = (value: string): string => plain(value).replaceAll(/\s+/gu, '');

/** The types that vCard 4.0 knows (RFC 6350 sections 5.6 and 6.4.1); the others are of the age of modems. */
const TYPES_4: ReadonlySet<string> = new Set(['HOME', 'WORK', 'TEXT', 'VOICE', 'FAX', 'CELL', 'VIDEO', 'PAGER', 'TEXTPHONE']);
/** How many parts the structured values have at least. */
const STRUCTURED = { N: 5, ADR: 7, ORG: 1 } as const;
/** Properties about the card, not the person: written afresh. */
const DROPPED: ReadonlySet<string> = new Set(['VERSION', 'PRODID', 'REV', 'AGENT', 'MAILER', 'BEGIN', 'END']);
/** What Android writes under a name of its own, the kind first and the value next. */
const ANDROID = 'X-ANDROID-CUSTOM';

export interface Converted {
  /** Without PRODID and REV; UID as in the file, if it is there. */
  readonly card: Component;
  /** What to call the contact, when the card has no FN: empty if nothing in it can serve. */
  readonly name: string;
}

/** Where an address is, or the one that a label is written for. */
const placeOf = ({ types }: Line21): string => ['HOME', 'WORK'].filter((type) => types.includes(type)).join();

const AS_TEXT: readonly NewParameter[] = [{ name: 'VALUE', values: ['text'] }];

/** A card of version 2.1 while it is written in another one. */
class Conversion {
  readonly #version: '3.0' | '4.0';
  readonly #v4: boolean;
  readonly #children: Property[];
  /** The labels of addresses, which vCard 4.0 keeps in a parameter of ADR: each serves once. */
  readonly #labels: ReadonlyMap<string, Line21[]>;

  constructor(version: '3.0' | '4.0', read: readonly Line21[]) {
    this.#version = version;
    this.#v4 = version === '4.0';
    this.#children = [property('VERSION', version)];
    const labels = this.#v4 ? read.filter((line) => line.name === 'LABEL') : [];
    // The last first: the next one of a place is taken from the end.
    this.#labels = Map.groupBy(labels.toReversed(), placeOf);
    for (const line of read) if (!DROPPED.has(line.name) && line.value.trim() !== '') this.#convert(line);
    const left = new Set([...this.#labels.values()].flat());
    for (const label of labels) {
      if (left.has(label)) this.#children.push(property('ADR', ';;;;;;', { parameters: [...this.#parameters(label), { name: 'LABEL', values: [plain(label.value)] }] }));
    }
  }

  get children(): readonly Property[] {
    return this.#children;
  }

  #parameters(line: Line21): NewParameter[] {
    const v4 = this.#v4;
    const types = line.types.filter((type) => type !== 'PREF' && (!v4 || TYPES_4.has(type) || type.startsWith('X-')));
    const preferred = line.types.includes('PREF');
    const values = preferred && !v4 ? [...types, 'PREF'] : types;
    return [...(values.length === 0 ? [] : [{ name: 'TYPE', values }]), ...(preferred && v4 ? [{ name: 'PREF', values: ['1'] }] : [])];
  }

  #add(line: Line21, name: string, value: string, more: readonly NewParameter[] = this.#parameters(line)): void {
    this.#children.push(property(name, value, { ...(line.group === undefined ? {} : { group: line.group }), parameters: more }));
  }

  #convert(line: Line21): void {
    const { name, value } = line;
    switch (name) {
      case 'N':
      case 'ADR':
      case 'ORG':
        this.#convertStructured(line, STRUCTURED[name]);
        break;
      case 'FN':
      case 'TITLE':
      case 'ROLE':
      case 'NOTE':
      case 'EMAIL':
      case 'TEL':
        this.#add(line, name, encodeText(plain(value).trim()));
        break;
      case 'TZ':
        this.#add(line, name, encodeText(plain(value).trim()), []);
        break;
      case 'CATEGORIES':
        this.#convertList(line, /[,;]/u);
        break;
      case 'NICKNAME':
        this.#convertList(line, /,/u);
        break;
      case 'LABEL':
        if (!this.#v4) this.#add(line, name, encodeText(plain(value)));
        break;
      case 'BDAY':
        this.#convertBirthday(line);
        break;
      case 'GEO':
        this.#convertPlace(line);
        break;
      case 'URL':
        this.#add(line, name, uri(value));
        break;
      case 'PHOTO':
      case 'LOGO':
      case 'SOUND':
      case 'KEY':
        addBinary(line, this.#v4, this.#children);
        break;
      case 'UID':
        this.#convertUid(line);
        break;
      case ANDROID:
        this.#convertAndroid(line);
        break;
      default:
        // An extension: its value is left as it is, on one line; a name that is none is made one.
        this.#add(line, name.startsWith('X-') || !this.#v4 ? name : `X-${name}`, value.replaceAll('\n', '\\n'));
    }
  }

  #convertStructured(line: Line21, components: number): void {
    const parts = split21(line.value).map((part) => encodeText(part.trim()));
    while (parts.length < components) parts.push('');
    while (parts.length > components && parts.at(-1) === '') parts.pop();
    if (parts.every((part) => part === '')) return;
    const label = line.name === 'ADR' ? this.#labels.get(placeOf(line))?.pop() : undefined;
    this.#add(line, line.name, parts.join(';'), [...this.#parameters(line), ...(label === undefined ? [] : [{ name: 'LABEL', values: [plain(label.value)] }])]);
  }

  #convertList(line: Line21, separator: RegExp): void {
    const list = line.value.split(separator).map((item) => encodeText(plain(item).trim()));
    this.#add(line, line.name, list.filter((item) => item !== '').join(','), []);
  }

  #convertBirthday(line: Line21): void {
    const { name, value } = line;
    const { year, month, day } = parsePartialDate(value) ?? {};
    if (month === undefined || day === undefined) {
      if (this.#v4) this.#add(line, name, encodeText(value.trim()), AS_TEXT);
      else this.#add(line, 'X-BDAY', encodeText(value.trim()), []);
    } else if (year !== undefined) {
      this.#add(line, name, dateValue(this.#version, year, month, day), []);
    } else if (this.#v4) {
      this.#add(line, name, `--${dateValue(this.#version, 0, month, day).slice(4)}`, []);
    } else {
      this.#add(line, name, dateValue(this.#version, OMITTED_YEAR.year, month, day), [{ name: OMITTED_YEAR.parameter, values: [String(OMITTED_YEAR.year)] }]);
    }
  }

  #convertPlace(line: Line21): void {
    const [one = '', other = ''] = line.value.split(/[;,]/u);
    const place = parseCoordinates(`${one};${other}`) ?? parseCoordinates(`${other};${one}`);
    if (place === undefined) return;
    const [latitude, longitude] = [String(place.latitude), String(place.longitude)];
    this.#add(line, line.name, this.#v4 ? `geo:${latitude},${longitude}` : `${latitude};${longitude}`, []);
  }

  #convertUid(line: Line21): void {
    const uid = plain(line.value).trim();
    const urn = this.#v4 && /^urn:/iu.test(uid);
    this.#add(line, line.name, urn ? uri(uid) : encodeText(uid), this.#v4 && !urn ? AS_TEXT : []);
  }

  #convertAndroid(line: Line21): void {
    const [kind = '', first = '', type = ''] = line.value.split(';');
    const text = first.trim();
    const date = parsePartialDate(text);
    if (kind.endsWith('/nickname') && text !== '') {
      this.#children.push(property('NICKNAME', encodeText(text)));
    } else if (kind.endsWith('/contact_event') && type === '1' && date?.year !== undefined && date.month !== undefined && date.day !== undefined) {
      this.#children.push(property(this.#v4 ? 'ANNIVERSARY' : 'X-ANNIVERSARY', dateValue(this.#version, date.year, date.month, date.day)));
    } else {
      this.#add(line, line.name, line.value.replaceAll('\n', '\\n'), []);
    }
  }
}

export function convert21(lines: readonly string[], version: '3.0' | '4.0'): Converted {
  const read = readLines21(lines);
  return { card: component('VCARD', new Conversion(version, read).children), name: nameIn(read) };
}

/** Inline data, or the address of a file; what a message carried beside the card is out of reach. */
function addBinary(line: Line21, v4: boolean, children: Property[]): void {
  const { name, binary, types, valueType } = line;
  const group = line.group === undefined ? {} : { group: line.group };
  if (!binary) {
    if (valueType !== 'URL' && valueType !== 'URI') return;
    children.push(property(name, uri(line.value), { ...group, parameters: v4 ? [] : [{ name: 'VALUE', values: ['uri'] }] }));
    return;
  }
  const data = cleanBase64(line.value);
  if (data === undefined) return;
  const image = types.map(imageMediaType).find((type) => type !== undefined) ?? sniffImageType(data);
  const [type] = types;
  if (v4) {
    const other = name === 'SOUND' ? `audio/${(type ?? 'basic').toLowerCase()}` : 'application/octet-stream';
    children.push(property(name, `data:${name === 'PHOTO' || name === 'LOGO' ? (image ?? other) : other};base64,${data}`, group));
    return;
  }
  const declared = image === undefined || name === 'SOUND' || name === 'KEY' ? type : image.slice('image/'.length).toUpperCase();
  children.push(property(name, data, { ...group, parameters: [{ name: 'ENCODING', values: ['b'] }, ...(declared === undefined ? [] : [{ name: 'TYPE', values: [declared] }])] }));
}

/** FN is required in 3.0 and 4.0, and not in 2.1: made as for a contact without one (R-DATA-16). */
function nameIn(read: readonly Line21[]): string {
  const first = (name: string): string | undefined => read.find((line) => line.name === name && line.value.trim() !== '')?.value;
  const n = first('N');
  const fromParts = n === undefined ? '' : nameFromParts(split21(n).map((part) => [part]));
  const candidates = [fromParts, ...['ORG', 'NICKNAME', 'EMAIL', 'TEL'].map((name) => split21(first(name) ?? '')[0]?.trim() ?? '')];
  return candidates.find((candidate) => candidate !== '') ?? '';
}
