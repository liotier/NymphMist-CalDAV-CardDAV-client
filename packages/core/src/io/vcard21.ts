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

import { cleanBase64, imageMediaType, parseCoordinates, parsePartialDate, sniffImageType } from '../contacts/values.js';
import { dateValue, nameFromParts } from '../contacts/edit.js';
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

/** The bytes of a quoted-printable value (RFC 2045 section 6.7), read in its character set; UTF-8, else Windows-1252, when it names none that is known. */
function quotedPrintable(value: string, charset: string | undefined): string {
  const bytes: number[] = [];
  for (let i = 0; i < value.length; i++) {
    const hex = value.charAt(i) === '=' ? value.slice(i + 1, i + 3) : '';
    if (/^[\da-f]{2}$/iu.test(hex)) {
      bytes.push(Number.parseInt(hex, 16));
      i += 2;
    } else {
      // A character that should have been encoded stands for itself.
      const point = value.codePointAt(i) ?? 0;
      bytes.push(...new TextEncoder().encode(String.fromCodePoint(point)));
      if (point > 0xffff) i++;
    }
  }
  const data = new Uint8Array(bytes);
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
    else if (name === 'TYPE' || name === '') types.push(...upper.split(',').map((type) => type.trim()).filter((type) => type !== ''));
    // LANGUAGE has no counterpart in 3.0 for most properties.
  }
  return { types, encoding, charset, valueType };
}

/** The lines of a card, without its BEGIN and END, and without the card that an AGENT holds. */
export function readLines21(lines: readonly string[]): Line21[] {
  const read: Line21[] = [];
  let depth = 0;
  for (let i = 1; i < lines.length - 1; i++) {
    const line = lines[i] ?? '';
    if (/^BEGIN:VCARD$/iu.test(line)) depth++;
    else if (/^END:VCARD$/iu.test(line)) depth--;
    if (depth > 0 || !PROPERTY_LINE.test(line)) continue;
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const [head = '', ...parts] = line.slice(0, colon).split(';');
    const dot = head.indexOf('.');
    const { types, encoding, charset, valueType } = parametersOf(parts);
    const next = (): string | undefined => (i + 1 < lines.length - 1 ? lines[i + 1] : undefined);
    let value = line.slice(colon + 1);
    const binary = encoding === 'BASE64' || encoding === 'B';
    if (encoding === 'QUOTED-PRINTABLE') {
      // "=" at the end of a line continues it on the next, which is not indented.
      while (value.endsWith('=') && next() !== undefined) {
        value = value.slice(0, -1) + (next() ?? '');
        i++;
      }
      value = quotedPrintable(value.replace(/=$/u, ''), charset);
    } else if (binary) {
      for (let more = next(); more !== undefined && more.trim() !== '' && !(PROPERTY_LINE.test(more) && more.includes(':')); more = next()) {
        value += more.trim();
        i++;
      }
    } else {
      // The white space of the fold is that of the value (versit 2.1.3).
      for (let more = next(); more !== undefined && /^[ \t]/u.test(more); more = next()) {
        value += more;
        i++;
      }
    }
    read.push({
      group: dot === -1 ? undefined : head.slice(0, dot),
      name: head.slice(dot + 1).toUpperCase(),
      types,
      valueType,
      binary,
      value: sanitiseInput(value).replaceAll('\r\n', '\n').replaceAll('\r', '\n'),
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
const TEXTS: ReadonlySet<string> = new Set(['FN', 'TITLE', 'ROLE', 'NOTE', 'EMAIL', 'TEL', 'TZ']);
const STRUCTURED: ReadonlyMap<string, number> = new Map([
  ['N', 5],
  ['ADR', 7],
  ['ORG', 1],
]);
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

export function convert21(lines: readonly string[], version: '3.0' | '4.0'): Converted {
  const v4 = version === '4.0';
  const read = readLines21(lines);
  const children: Property[] = [property('VERSION', version)];
  /** The labels of addresses, which vCard 4.0 keeps in a parameter of ADR. */
  const labels = v4 ? read.filter((line) => line.name === 'LABEL') : [];

  const parameters = (line: Line21): NewParameter[] => {
    const types = line.types.filter((type) => type !== 'PREF' && (!v4 || TYPES_4.has(type) || type.startsWith('X-')));
    const preferred = line.types.includes('PREF');
    const values = preferred && !v4 ? [...types, 'PREF'] : types;
    return [...(values.length === 0 ? [] : [{ name: 'TYPE', values }]), ...(preferred && v4 ? [{ name: 'PREF', values: ['1'] }] : [])];
  };
  const add = (line: Line21, name: string, value: string, more: readonly NewParameter[] = parameters(line)): void => {
    children.push(property(name, value, { ...(line.group === undefined ? {} : { group: line.group }), parameters: more }));
  };

  for (const line of read) {
    const { name, value } = line;
    if (DROPPED.has(name) || value.trim() === '') continue;
    const components = STRUCTURED.get(name);
    if (components !== undefined) {
      const parts = split21(value).map((part) => encodeText(part.trim()));
      while (parts.length < components) parts.push('');
      while (parts.length > components && parts.at(-1) === '') parts.pop();
      if (parts.every((part) => part === '')) continue;
      const at = name === 'ADR' ? labels.findIndex((label) => ['HOME', 'WORK'].every((type) => label.types.includes(type) === line.types.includes(type))) : -1;
      const label = at === -1 ? undefined : labels.splice(at, 1)[0];
      add(line, name, parts.join(';'), [...parameters(line), ...(label === undefined ? [] : [{ name: 'LABEL', values: [plain(label.value)] }])]);
    } else if (TEXTS.has(name)) {
      add(line, name, encodeText(plain(value).trim()), name === 'TZ' ? [] : undefined);
    } else if (name === 'CATEGORIES' || name === 'NICKNAME') {
      const list = value.split(name === 'NICKNAME' ? /,/u : /[,;]/u).map((item) => encodeText(plain(item).trim()));
      add(line, name, list.filter((item) => item !== '').join(','), []);
    } else if (name === 'LABEL') {
      if (!v4) add(line, name, encodeText(plain(value)));
    } else if (name === 'BDAY') {
      const { year, month, day } = parsePartialDate(value) ?? {};
      if (year !== undefined && month !== undefined && day !== undefined) add(line, name, dateValue(version, year, month, day), []);
      else if (month !== undefined && day !== undefined) {
        // 3.0 has whole dates only: Apple's way, which others read (R-DATA-15).
        if (v4) add(line, name, `--${dateValue(version, 0, month, day).slice(4)}`, []);
        else add(line, name, dateValue(version, 1604, month, day), [{ name: 'X-APPLE-OMIT-YEAR', values: ['1604'] }]);
      } else if (v4) add(line, name, encodeText(value.trim()), [{ name: 'VALUE', values: ['text'] }]);
      else add(line, 'X-BDAY', encodeText(value.trim()), []);
    } else if (name === 'GEO') {
      const [one, other] = value.split(/[;,]/u);
      const place = parseCoordinates(`${one ?? ''};${other ?? ''}`) ?? parseCoordinates(`${other ?? ''};${one ?? ''}`);
      if (place !== undefined) {
        const [latitude, longitude] = [String(place.latitude), String(place.longitude)];
        add(line, name, v4 ? `geo:${latitude},${longitude}` : `${latitude};${longitude}`, []);
      }
    } else if (name === 'URL') {
      add(line, name, uri(value));
    } else if (name === 'PHOTO' || name === 'LOGO' || name === 'SOUND' || name === 'KEY') {
      addBinary(line, v4, children);
    } else if (name === 'UID') {
      const uid = plain(value).trim();
      const urn = v4 && /^urn:/iu.test(uid);
      add(line, name, urn ? uri(uid) : encodeText(uid), v4 && !urn ? [{ name: 'VALUE', values: ['text'] }] : []);
    } else if (name === ANDROID) {
      const [kind = '', first = '', type = ''] = value.split(';');
      const text = first.trim();
      const date = parsePartialDate(text);
      if (kind.endsWith('/nickname') && text !== '') {
        children.push(property('NICKNAME', encodeText(text)));
      } else if (kind.endsWith('/contact_event') && type === '1' && date?.year !== undefined && date.month !== undefined && date.day !== undefined) {
        children.push(property(v4 ? 'ANNIVERSARY' : 'X-ANNIVERSARY', dateValue(version, date.year, date.month, date.day)));
      } else {
        add(line, name, value.replaceAll('\n', '\\n'), []);
      }
    } else {
      // An extension: its value is left as it is, on one line; a name that is none is made one.
      add(line, name.startsWith('X-') || !v4 ? name : `X-${name}`, value.replaceAll('\n', '\\n'));
    }
  }
  for (const label of labels) {
    children.push(property('ADR', ';;;;;;', { parameters: [...parameters(label), { name: 'LABEL', values: [plain(label.value)] }] }));
  }
  return { card: component('VCARD', children), name: nameIn(read) };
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
