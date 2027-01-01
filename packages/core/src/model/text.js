// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
// Text values (RFC 5545 section 3.3.11, RFC 6350 section 3.4) and the
// cleaning of user input before it is written (R-DATA-8). Linear scans, no
// regular expressions (R-SEC-22).
/**
 * Unescapes a TEXT value: \\ \; \, and \n or \N. An unknown escape keeps
 * both characters, so that a stray backslash is not lost.
 */
export function decodeText(value) {
    if (!value.includes('\\'))
        return value;
    let out = '';
    for (let i = 0; i < value.length; i++) {
        const c = value.charAt(i);
        if (c !== '\\' || i + 1 === value.length) {
            out += c;
            continue;
        }
        const next = value.charAt(i + 1);
        i++;
        if (next === 'n' || next === 'N')
            out += '\n';
        else if (next === '\\' || next === ';' || next === ',')
            out += next;
        else
            out += `\\${next}`;
    }
    return out;
}
/** Escapes text for a TEXT value; CRLF, CR and LF all become \n. */
export function encodeText(text) {
    let out = '';
    for (let i = 0; i < text.length; i++) {
        const c = text.charAt(i);
        if (c === '\\' || c === ';' || c === ',')
            out += `\\${c}`;
        else if (c === '\r') {
            out += '\\n';
            if (text.charAt(i + 1) === '\n')
                i++;
        }
        else if (c === '\n')
            out += '\\n';
        else
            out += c;
    }
    return out;
}
/**
 * Splits a value on a separator that is not escaped: "," for lists,
 * ";" for structured values (N, ADR). The parts stay escaped.
 */
export function splitValue(value, separator) {
    const parts = [];
    let start = 0;
    for (let i = 0; i < value.length; i++) {
        const c = value.charAt(i);
        if (c === '\\')
            i++;
        else if (c === separator) {
            parts.push(value.slice(start, i));
            start = i + 1;
        }
    }
    parts.push(value.slice(start));
    return parts;
}
function isForbidden(code) {
    // C0 controls except TAB, LF and CR; DEL; the noncharacters U+FFFE and
    // U+FFFF, which XML 1.0 excludes as well.
    return (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) || code === 0x7f || code === 0xfffe || code === 0xffff;
}
/**
 * Removes from user input the characters that neither RFC 5545 and 6350
 * values nor XML 1.0 documents (which carry objects in reports) allow:
 * control characters other than tab and line breaks, U+FFFE, U+FFFF and
 * unpaired surrogates (R-DATA-8). Line breaks are left to {@link encodeText}.
 */
export function sanitiseInput(text) {
    let out = '';
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (code >= 0xd800 && code <= 0xdbff) {
            const low = text.charCodeAt(i + 1);
            if (low >= 0xdc00 && low <= 0xdfff) {
                out += text.slice(i, i + 2);
                i++;
            }
            continue;
        }
        if (code >= 0xdc00 && code <= 0xdfff)
            continue;
        if (!isForbidden(code))
            out += text.charAt(i);
    }
    return out;
}
