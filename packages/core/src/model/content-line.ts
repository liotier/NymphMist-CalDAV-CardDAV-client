// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Lossless content-line model of iCalendar and vCard objects (ADR 0013,
// R-DATA-1 to R-DATA-4): components, and for each property its group, name,
// parameters and value as they appear on the wire, with the physical lines
// they came from. Untouched lines are serialised back byte for byte, line
// endings normalised to CRLF (R-DATA-3).
//
// Grammar: RFC 5545 section 3.1 and RFC 6350 section 3.3 (content lines,
// folding, parameters); RFC 6868 (parameter value encoding). The tokenizer
// scans each character a bounded number of times and uses no regular
// expression (R-SEC-22).
//
// Departures from a strict reader, all on the side of preservation:
// - line breaks may be CRLF, LF or CR;
// - a leading byte-order mark is ignored;
// - parameters without a name (vCard 2.1 and 3.0 "TEL;HOME:...") are read as
//   TYPE values and written back as received;
// - names keep their case; comparisons ignore it.
// Blank lines carry no content line and are dropped.

import { addAll } from '../lists.js';

/** A property parameter. */
export interface Parameter {
  /** Name as received; compare with {@link sameName}. TYPE for nameless parameters. */
  readonly name: string;
  /** Values, unquoted and decoded from RFC 6868. */
  readonly values: readonly string[];
  /** True for a vCard 2.1 or 3.0 parameter written without a name ("TEL;HOME:..."). */
  readonly nameless: boolean;
  /** The parameter as received, between its ";" and the next separator; absent once changed. */
  readonly raw: string | undefined;
}

/** A property: one content line. */
export interface Property {
  readonly kind: 'property';
  /** vCard group ("item1" in "item1.TEL"), if any. */
  readonly group: string | undefined;
  readonly name: string;
  readonly parameters: readonly Parameter[];
  /** The value as on the wire, unfolded, still escaped. */
  readonly value: string;
  /** The physical lines received, without line breaks; absent once the property changed. */
  readonly raw: readonly string[] | undefined;
}

/** A component (VCALENDAR, VEVENT, VCARD...) and its children, in order. */
export interface Component {
  readonly kind: 'component';
  readonly name: string;
  readonly children: readonly (Property | Component)[];
  /** Physical lines of the BEGIN line received; absent for a new component. */
  readonly begin: readonly string[] | undefined;
  /** Physical lines of the END line received; absent for a new component. */
  readonly end: readonly string[] | undefined;
}

export class ContentLineError extends Error {
  /** Physical line number, counted from 1. */
  readonly line: number;

  constructor(message: string, line: number) {
    super(`${message} (line ${String(line)})`);
    this.name = 'ContentLineError';
    this.line = line;
  }
}

/** How deep components may be nested in an object. */
export const MAX_DEPTH = 16;

export interface ParseOptions {
  /** Maximum nesting of components; deeper input is refused. {@link MAX_DEPTH} by default. */
  readonly maxDepth?: number;
}

const CR = 13;
const LF = 10;
const SPACE = 32;
const TAB = 9;
const SEMICOLON = 59;
const COLON = 58;
const COMMA = 44;
const EQUALS = 61;
const DQUOTE = 34;
const BOM = 0xfeff;

/** Case-insensitive comparison of property, parameter and component names. */
export function sameName(a: string, b: string): boolean {
  return a.length === b.length && a.toUpperCase() === b.toUpperCase();
}

// RFC 6868

/** Decodes an RFC 6868 parameter value: ^n is a line break, ^' a double quote, ^^ a caret. */
export function decodeParameterValue(value: string): string {
  if (!value.includes('^')) return value;
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const c = value.charAt(i);
    if (c === '^' && i + 1 < value.length) {
      const next = value.charAt(i + 1);
      if (next === 'n' || next === 'N') {
        out += '\n';
        i++;
        continue;
      }
      if (next === "'") {
        out += '"';
        i++;
        continue;
      }
      if (next === '^') {
        out += '^';
        i++;
        continue;
      }
    }
    out += c;
  }
  return out;
}

/** Encodes a parameter value per RFC 6868. */
export function encodeParameterValue(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const c = value.charAt(i);
    if (c === '^') out += '^^';
    else if (c === '"') out += "^'";
    else if (c === '\r' && value.charAt(i + 1) === '\n') {
      out += '^n';
      i++;
    } else if (c === '\n' || c === '\r') out += '^n';
    else out += c;
  }
  return out;
}

// Physical and logical lines

interface LogicalLine {
  /** Physical lines, without their line breaks. */
  readonly raw: string[];
  /** The unfolded line. */
  text: string;
  /** Number of the first physical line, from 1. */
  readonly line: number;
}

function logicalLines(text: string): LogicalLine[] {
  const lines: LogicalLine[] = [];
  let start = text.charCodeAt(0) === BOM ? 1 : 0;
  let number = 0;
  while (start < text.length) {
    let end = start;
    while (end < text.length) {
      const c = text.charCodeAt(end);
      if (c === CR || c === LF) break;
      end++;
    }
    number++;
    const physical = text.slice(start, end);
    const first = physical.charCodeAt(0);
    if (physical.length === 0) {
      // A blank line: no content.
    } else if (first === SPACE || first === TAB) {
      const previous = lines.at(-1);
      if (previous === undefined) throw new ContentLineError('Continuation line without a line to continue', number);
      previous.raw.push(physical);
      previous.text += physical.slice(1);
    } else {
      lines.push({ raw: [physical], text: physical, line: number });
    }
    // CRLF, LF or CR.
    if (text.charCodeAt(end) === CR && text.charCodeAt(end + 1) === LF) end += 2;
    else end += 1;
    start = end;
  }
  return lines;
}

// One content line

interface ParsedLine {
  readonly group: string | undefined;
  readonly name: string;
  readonly parameters: Parameter[];
  readonly value: string;
}

const endsName = (c: number): boolean => c === SEMICOLON || c === COLON;
const endsParameterName = (c: number): boolean => c === EQUALS || c === SEMICOLON || c === COLON || c === COMMA || c === DQUOTE;
const endsParameterValue = (c: number): boolean => c === COMMA || c === SEMICOLON || c === COLON;

/** Reads one unfolded line from its start to its end. */
class LineReader {
  readonly #text: string;
  readonly #line: number;
  #at = 0;

  constructor({ text, line }: LogicalLine) {
    this.#text = text;
    this.#line = line;
  }

  read(): ParsedLine {
    const qualified = this.#upTo(endsName);
    if (this.#at === this.#text.length) throw this.#error('Content line without ":"');
    const dot = qualified.indexOf('.');
    const group = dot === -1 ? undefined : qualified.slice(0, dot);
    const name = dot === -1 ? qualified : qualified.slice(dot + 1);
    if (name.length === 0 || group?.length === 0) throw this.#error('Content line without a name');
    const parameters: Parameter[] = [];
    while (this.#is(SEMICOLON)) {
      this.#at++;
      parameters.push(this.#parameter());
      if (!this.#is(SEMICOLON) && !this.#is(COLON)) throw this.#error('Malformed parameter');
    }
    return { group, name, parameters, value: this.#text.slice(this.#at + 1) };
  }

  #parameter(): Parameter {
    const start = this.#at;
    const name = this.#upTo(endsParameterName);
    if (!this.#is(EQUALS)) {
      if (name.length === 0) throw this.#error('Empty parameter');
      return { name: 'TYPE', values: [name], nameless: true, raw: name };
    }
    const values: string[] = [];
    do {
      this.#at++;
      values.push(this.#parameterValue());
    } while (this.#is(COMMA));
    if (name.length === 0) throw this.#error('Parameter without a name');
    return { name, values, nameless: false, raw: this.#text.slice(start, this.#at) };
  }

  #parameterValue(): string {
    // A double quote inside an unquoted value is invalid but taken
    // literally: the line is kept as received anyway.
    if (!this.#is(DQUOTE)) return decodeParameterValue(this.#upTo(endsParameterValue));
    const start = this.#at + 1;
    const close = this.#text.indexOf('"', start);
    if (close === -1) throw this.#error('Unterminated quoted parameter value');
    this.#at = close + 1;
    return decodeParameterValue(this.#text.slice(start, close));
  }

  #is(code: number): boolean {
    return this.#text.charCodeAt(this.#at) === code;
  }

  /** What precedes the first character that ends it, or the rest of the line. */
  #upTo(ends: (code: number) => boolean): string {
    const start = this.#at;
    while (this.#at < this.#text.length && !ends(this.#text.charCodeAt(this.#at))) this.#at++;
    return this.#text.slice(start, this.#at);
  }

  #error(message: string): ContentLineError {
    return new ContentLineError(message, this.#line);
  }
}

// Objects

interface Frame {
  readonly name: string;
  readonly children: (Property | Component)[];
  readonly begin: readonly string[];
  readonly line: number;
}

/** Puts lines into the components that hold them. */
class Nesting {
  readonly #maxDepth: number;
  readonly #roots: Component[] = [];
  /** The components not closed yet, the outermost first. */
  readonly #open: Frame[] = [];

  constructor(maxDepth: number) {
    this.#maxDepth = maxDepth;
  }

  add(parsed: ParsedLine, { raw, line }: LogicalLine): void {
    if (parsed.group === undefined && sameName(parsed.name, 'BEGIN')) {
      if (this.#open.length >= this.#maxDepth) throw new ContentLineError(`Components nested deeper than ${String(this.#maxDepth)}`, line);
      if (parsed.value.length === 0) throw new ContentLineError('BEGIN without a component name', line);
      this.#open.push({ name: parsed.value, children: [], begin: raw, line });
      return;
    }
    if (parsed.group === undefined && sameName(parsed.name, 'END')) {
      this.#close(parsed.value, raw, line);
      return;
    }
    const top = this.#open.at(-1);
    if (top === undefined) throw new ContentLineError('Property outside any component', line);
    top.children.push({ kind: 'property', ...parsed, raw });
  }

  #close(name: string, end: readonly string[], line: number): void {
    const top = this.#open.pop();
    if (top === undefined) throw new ContentLineError('END without BEGIN', line);
    if (!sameName(name, top.name)) throw new ContentLineError(`END:${name} closes BEGIN:${top.name}`, line);
    const siblings = this.#open.at(-1)?.children ?? this.#roots;
    siblings.push({ kind: 'component', name: top.name, children: top.children, begin: top.begin, end });
  }

  finish(): Component[] {
    const unclosed = this.#open.at(-1);
    if (unclosed !== undefined) throw new ContentLineError(`BEGIN:${unclosed.name} is never closed`, unclosed.line);
    return this.#roots;
  }
}

/**
 * Parses iCalendar or vCard text into its top-level components (several in
 * a .vcf file or a feed). Throws {@link ContentLineError} on input that is
 * not a sequence of well-nested components.
 */
export function parseComponents(text: string, options: ParseOptions = {}): Component[] {
  const nesting = new Nesting(options.maxDepth ?? MAX_DEPTH);
  for (const logical of logicalLines(text)) nesting.add(new LineReader(logical).read(), logical);
  return nesting.finish();
}

/** Parses an object resource: exactly one top-level component. */
export function parseComponent(text: string, options: ParseOptions = {}): Component {
  const roots = parseComponents(text, options);
  const [root] = roots;
  if (root === undefined || roots.length !== 1) {
    throw new ContentLineError(`Expected one top-level component, found ${String(roots.length)}`, 1);
  }
  return root;
}

// Serialisation

const MAX_LINE_OCTETS = 75;

function utf8Length(codePoint: number): number {
  if (codePoint < 0x80) return 1;
  if (codePoint < 0x800) return 2;
  if (codePoint < 0x10000) return 3;
  return 4;
}

/** Folds a content line at 75 octets without splitting a character (RFC 5545 section 3.1). */
export function fold(line: string): string[] {
  const lines: string[] = [];
  let current = '';
  let octets = 0;
  for (const character of line) {
    const size = utf8Length(character.codePointAt(0) ?? 0);
    if (octets + size > MAX_LINE_OCTETS) {
      lines.push(current);
      current = ' ';
      octets = 1;
    }
    current += character;
    octets += size;
  }
  lines.push(current);
  return lines;
}

function needsQuotes(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c === COMMA || c === SEMICOLON || c === COLON) return true;
  }
  return false;
}

function renderParameter(parameter: Parameter): string {
  if (parameter.raw !== undefined) return parameter.raw;
  const values = parameter.values.map((value) => {
    const encoded = encodeParameterValue(value);
    return needsQuotes(encoded) ? `"${encoded}"` : encoded;
  });
  if (parameter.nameless) return values.join(',');
  return `${parameter.name}=${values.join(',')}`;
}

/** The unfolded text of a property's content line. */
export function renderProperty(property: Property): string {
  const name = property.group === undefined ? property.name : `${property.group}.${property.name}`;
  const parameters = property.parameters.map((parameter) => `;${renderParameter(parameter)}`).join('');
  return `${name}${parameters}:${property.value}`;
}

/**
 * The physical lines of a property. A line break in a value would cut the
 * line, and make another property, or an object that nobody can read, of
 * what follows: whoever made such a property made a mistake.
 */
function linesOf(property: Property): readonly string[] {
  if (property.raw !== undefined) return property.raw;
  const line = renderProperty(property);
  if (/[\r\n]/u.test(line)) throw new RangeError(`${property.name} holds a line break that is not encoded`);
  return fold(line);
}

function emit(lines: string[], component: Component): void {
  // Iterative, so that nesting depth never touches the call stack.
  const stack: { component: Component; next: number }[] = [{ component, next: 0 }];
  addAll(lines, component.begin ?? [`BEGIN:${component.name}`]);
  for (;;) {
    const frame = stack.at(-1);
    if (frame === undefined) return;
    const child = frame.component.children[frame.next];
    if (child === undefined) {
      addAll(lines, frame.component.end ?? [`END:${frame.component.name}`]);
      stack.pop();
      continue;
    }
    frame.next++;
    if (child.kind === 'property') {
      addAll(lines, linesOf(child));
    } else {
      addAll(lines, child.begin ?? [`BEGIN:${child.name}`]);
      stack.push({ component: child, next: 0 });
    }
  }
}

/**
 * Serialises components: untouched lines as received, changed or new ones
 * folded anew; every line ends with CRLF.
 */
export function serialise(components: Component | readonly Component[]): string {
  const lines: string[] = [];
  const list: readonly Component[] = 'kind' in components ? [components] : components;
  for (const component of list) emit(lines, component);
  return lines.length === 0 ? '' : `${lines.join('\r\n')}\r\n`;
}
