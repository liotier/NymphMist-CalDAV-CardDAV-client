// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
export class ContentLineError extends Error {
    /** Physical line number, counted from 1. */
    line;
    constructor(message, line) {
        super(`${message} (line ${String(line)})`);
        this.name = 'ContentLineError';
        this.line = line;
    }
}
const DEFAULT_MAX_DEPTH = 16;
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
export function sameName(a, b) {
    return a.length === b.length && a.toUpperCase() === b.toUpperCase();
}
// RFC 6868
/** Decodes an RFC 6868 parameter value: ^n is a line break, ^' a double quote, ^^ a caret. */
export function decodeParameterValue(value) {
    if (!value.includes('^'))
        return value;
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
export function encodeParameterValue(value) {
    let out = '';
    for (let i = 0; i < value.length; i++) {
        const c = value.charAt(i);
        if (c === '^')
            out += '^^';
        else if (c === '"')
            out += "^'";
        else if (c === '\r' && value.charAt(i + 1) === '\n') {
            out += '^n';
            i++;
        }
        else if (c === '\n' || c === '\r')
            out += '^n';
        else
            out += c;
    }
    return out;
}
function logicalLines(text) {
    const lines = [];
    let start = text.charCodeAt(0) === BOM ? 1 : 0;
    let number = 0;
    while (start < text.length) {
        let end = start;
        while (end < text.length) {
            const c = text.charCodeAt(end);
            if (c === CR || c === LF)
                break;
            end++;
        }
        number++;
        const physical = text.slice(start, end);
        const first = physical.charCodeAt(0);
        if (physical.length === 0) {
            // A blank line: no content.
        }
        else if (first === SPACE || first === TAB) {
            const previous = lines.at(-1);
            if (previous === undefined)
                throw new ContentLineError('Continuation line without a line to continue', number);
            previous.raw.push(physical);
            previous.text += physical.slice(1);
        }
        else {
            lines.push({ raw: [physical], text: physical, line: number });
        }
        // CRLF, LF or CR.
        if (text.charCodeAt(end) === CR && text.charCodeAt(end + 1) === LF)
            end += 2;
        else
            end += 1;
        start = end;
    }
    return lines;
}
function parseLine(text, line) {
    let i = 0;
    while (i < text.length) {
        const c = text.charCodeAt(i);
        if (c === SEMICOLON || c === COLON)
            break;
        i++;
    }
    if (i === text.length)
        throw new ContentLineError('Content line without ":"', line);
    const qualified = text.slice(0, i);
    const dot = qualified.indexOf('.');
    const group = dot === -1 ? undefined : qualified.slice(0, dot);
    const name = dot === -1 ? qualified : qualified.slice(dot + 1);
    if (name.length === 0 || group?.length === 0)
        throw new ContentLineError('Content line without a name', line);
    const parameters = [];
    while (text.charCodeAt(i) === SEMICOLON) {
        i++;
        const start = i;
        while (i < text.length) {
            const c = text.charCodeAt(i);
            if (c === EQUALS || c === SEMICOLON || c === COLON || c === COMMA || c === DQUOTE)
                break;
            i++;
        }
        const parameterName = text.slice(start, i);
        if (text.charCodeAt(i) === EQUALS) {
            i++;
            const values = [];
            for (;;) {
                if (text.charCodeAt(i) === DQUOTE) {
                    const close = text.indexOf('"', i + 1);
                    if (close === -1)
                        throw new ContentLineError('Unterminated quoted parameter value', line);
                    values.push(decodeParameterValue(text.slice(i + 1, close)));
                    i = close + 1;
                }
                else {
                    // A double quote inside an unquoted value is invalid but taken
                    // literally: the line is kept as received anyway.
                    const valueStart = i;
                    while (i < text.length) {
                        const c = text.charCodeAt(i);
                        if (c === COMMA || c === SEMICOLON || c === COLON)
                            break;
                        i++;
                    }
                    values.push(decodeParameterValue(text.slice(valueStart, i)));
                }
                if (text.charCodeAt(i) !== COMMA)
                    break;
                i++;
            }
            if (parameterName.length === 0)
                throw new ContentLineError('Parameter without a name', line);
            parameters.push({ name: parameterName, values, nameless: false, raw: text.slice(start, i) });
        }
        else {
            if (parameterName.length === 0)
                throw new ContentLineError('Empty parameter', line);
            parameters.push({ name: 'TYPE', values: [parameterName], nameless: true, raw: parameterName });
        }
        const next = text.charCodeAt(i);
        if (next !== SEMICOLON && next !== COLON)
            throw new ContentLineError('Malformed parameter', line);
    }
    if (text.charCodeAt(i) !== COLON)
        throw new ContentLineError('Content line without ":"', line);
    return { group, name, parameters, value: text.slice(i + 1) };
}
/**
 * Parses iCalendar or vCard text into its top-level components (several in
 * a .vcf file or a feed). Throws {@link ContentLineError} on input that is
 * not a sequence of well-nested components.
 */
export function parseComponents(text, options = {}) {
    const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
    const roots = [];
    const stack = [];
    for (const logical of logicalLines(text)) {
        const parsed = parseLine(logical.text, logical.line);
        if (parsed.group === undefined && sameName(parsed.name, 'BEGIN')) {
            if (stack.length >= maxDepth)
                throw new ContentLineError(`Components nested deeper than ${String(maxDepth)}`, logical.line);
            if (parsed.value.length === 0)
                throw new ContentLineError('BEGIN without a component name', logical.line);
            stack.push({ name: parsed.value, children: [], begin: logical.raw, line: logical.line });
            continue;
        }
        const top = stack.at(-1);
        if (parsed.group === undefined && sameName(parsed.name, 'END')) {
            if (top === undefined)
                throw new ContentLineError('END without BEGIN', logical.line);
            if (!sameName(parsed.value, top.name)) {
                throw new ContentLineError(`END:${parsed.value} closes BEGIN:${top.name}`, logical.line);
            }
            stack.pop();
            const component = { kind: 'component', name: top.name, children: top.children, begin: top.begin, end: logical.raw };
            const parent = stack.at(-1);
            if (parent === undefined)
                roots.push(component);
            else
                parent.children.push(component);
            continue;
        }
        if (top === undefined)
            throw new ContentLineError('Property outside any component', logical.line);
        top.children.push({ kind: 'property', ...parsed, raw: logical.raw });
    }
    const unclosed = stack.at(-1);
    if (unclosed !== undefined)
        throw new ContentLineError(`BEGIN:${unclosed.name} is never closed`, unclosed.line);
    return roots;
}
/** Parses an object resource: exactly one top-level component. */
export function parseComponent(text, options = {}) {
    const roots = parseComponents(text, options);
    const [root] = roots;
    if (root === undefined || roots.length !== 1) {
        throw new ContentLineError(`Expected one top-level component, found ${String(roots.length)}`, 1);
    }
    return root;
}
// Serialisation
const MAX_LINE_OCTETS = 75;
function utf8Length(codePoint) {
    if (codePoint < 0x80)
        return 1;
    if (codePoint < 0x800)
        return 2;
    if (codePoint < 0x10000)
        return 3;
    return 4;
}
/** Folds a content line at 75 octets without splitting a character (RFC 5545 section 3.1). */
export function fold(line) {
    const lines = [];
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
function needsQuotes(value) {
    for (let i = 0; i < value.length; i++) {
        const c = value.charCodeAt(i);
        if (c === COMMA || c === SEMICOLON || c === COLON)
            return true;
    }
    return false;
}
function renderParameter(parameter) {
    if (parameter.raw !== undefined)
        return parameter.raw;
    const values = parameter.values.map((value) => {
        const encoded = encodeParameterValue(value);
        return needsQuotes(encoded) ? `"${encoded}"` : encoded;
    });
    if (parameter.nameless)
        return values.join(',');
    return `${parameter.name}=${values.join(',')}`;
}
/** The unfolded text of a property's content line. */
export function renderProperty(property) {
    const name = property.group === undefined ? property.name : `${property.group}.${property.name}`;
    const parameters = property.parameters.map((parameter) => `;${renderParameter(parameter)}`).join('');
    return `${name}${parameters}:${property.value}`;
}
/**
 * The physical lines of a property. A line break in a value would cut the
 * line, and make another property, or an object that nobody can read, of
 * what follows: whoever made such a property made a mistake.
 */
function linesOf(property) {
    if (property.raw !== undefined)
        return property.raw;
    const line = renderProperty(property);
    if (/[\r\n]/u.test(line))
        throw new RangeError(`${property.name} holds a line break that is not encoded`);
    return fold(line);
}
function emit(lines, component) {
    // Iterative, so that nesting depth never touches the call stack.
    const stack = [{ component, next: 0 }];
    lines.push(...(component.begin ?? [`BEGIN:${component.name}`]));
    for (;;) {
        const frame = stack.at(-1);
        if (frame === undefined)
            return;
        const child = frame.component.children[frame.next];
        if (child === undefined) {
            lines.push(...(frame.component.end ?? [`END:${frame.component.name}`]));
            stack.pop();
            continue;
        }
        frame.next++;
        if (child.kind === 'property') {
            lines.push(...linesOf(child));
        }
        else {
            lines.push(...(child.begin ?? [`BEGIN:${child.name}`]));
            stack.push({ component: child, next: 0 });
        }
    }
}
/**
 * Serialises components: untouched lines as received, changed or new ones
 * folded anew; every line ends with CRLF.
 */
export function serialise(components) {
    const lines = [];
    const list = 'kind' in components ? [components] : components;
    for (const component of list)
        emit(lines, component);
    return lines.length === 0 ? '' : `${lines.join('\r\n')}\r\n`;
}
