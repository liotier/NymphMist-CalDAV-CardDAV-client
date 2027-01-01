// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/** Media types displayed from inline data. SVG is absent on purpose: it is a document, not a picture. */
export const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
function isDigit(code) {
    return code >= 48 && code <= 57;
}
function digits(text, start, count) {
    if (start + count > text.length)
        return undefined;
    let value = 0;
    for (let i = start; i < start + count; i++) {
        const code = text.charCodeAt(i);
        if (!isDigit(code))
            return undefined;
        value = value * 10 + code - 48;
    }
    return value;
}
/**
 * vCard 3.0 has whole dates only. Apple writes this year for one that is
 * not known, and says so in the parameter, which others read too.
 */
export const OMITTED_YEAR = { parameter: 'X-APPLE-OMIT-YEAR', year: 1604 };
/**
 * Whether the year of a date stands for none (R-DATA-17): the one that the
 * parameter names, and Apple's own without it, since CardBook writes the date
 * again and loses the parameter; nobody in an address book was born then.
 */
export function isOmittedYear(year, declared) {
    return year === OMITTED_YEAR.year || declared.some((value) => Number(value) === year);
}
/**
 * Reads a date, date-time or partial date in the basic or extended ISO 8601
 * forms vCard uses: `1867-11-07`, `18671107`, `--0203`, `--02-03`, `---07`,
 * `1980-02`, `1980`, `20090808T1430-0500` (the time is ignored). Returns
 * `undefined` for anything else, which is then displayed as written.
 */
export function parsePartialDate(raw) {
    let text = raw.trim();
    const upper = text.indexOf('T');
    const lower = text.indexOf('t');
    const time = upper === -1 ? lower : lower === -1 ? upper : Math.min(upper, lower);
    if (time !== -1)
        text = text.slice(0, time);
    let year;
    let month;
    let day;
    if (text.startsWith('---')) {
        if (text.length !== 5)
            return undefined;
        day = digits(text, 3, 2);
        if (day === undefined)
            return undefined;
    }
    else if (text.startsWith('--')) {
        month = digits(text, 2, 2);
        if (text.length === 4) {
            // --MM
        }
        else if (text.length === 6) {
            day = digits(text, 4, 2);
        }
        else if (text.length === 7 && text.charAt(4) === '-') {
            day = digits(text, 5, 2);
        }
        else {
            return undefined;
        }
        if (month === undefined || (text.length > 4 && day === undefined))
            return undefined;
    }
    else {
        year = digits(text, 0, 4);
        if (year === undefined)
            return undefined;
        if (text.length === 4) {
            // YYYY
        }
        else if (text.length === 7 && text.charAt(4) === '-') {
            month = digits(text, 5, 2);
            if (month === undefined)
                return undefined;
        }
        else if (text.length === 8) {
            month = digits(text, 4, 2);
            day = digits(text, 6, 2);
            if (month === undefined || day === undefined)
                return undefined;
        }
        else if (text.length === 10 && text.charAt(4) === '-' && text.charAt(7) === '-') {
            month = digits(text, 5, 2);
            day = digits(text, 8, 2);
            if (month === undefined || day === undefined)
                return undefined;
        }
        else {
            return undefined;
        }
    }
    if (month !== undefined && (month < 1 || month > 12))
        return undefined;
    if (day !== undefined && (day < 1 || day > 31))
        return undefined;
    return { year, month, day };
}
function coordinate(text, limit) {
    const trimmed = text.trim();
    if (trimmed === '')
        return undefined;
    const value = Number(trimmed);
    return Number.isFinite(value) && Math.abs(value) <= limit ? value : undefined;
}
/** Reads `geo:46.77,-71.28` (vCard 4.0, RFC 5870) or `46.77;-71.28` (vCard 3.0). */
export function parseCoordinates(raw) {
    const text = raw.trim();
    let latitude;
    let longitude;
    if (text.slice(0, 4).toLowerCase() === 'geo:') {
        const end = text.indexOf(';');
        const parts = (end === -1 ? text.slice(4) : text.slice(4, end)).split(',');
        [latitude, longitude] = parts;
    }
    else {
        [latitude, longitude] = text.split(';');
    }
    if (latitude === undefined || longitude === undefined)
        return undefined;
    const lat = coordinate(latitude, 90);
    const lon = coordinate(longitude, 180);
    return lat === undefined || lon === undefined ? undefined : { latitude: lat, longitude: lon };
}
/**
 * Undoes the backslash escapes that some producers apply to URI values
 * (`https\://example.com` from Google, `\,` in data URIs), which RFC 6350
 * does not define for URIs. They are undone until none is left: a
 * backslash has no place in a URI (RFC 3986 section 2), and a server may
 * have escaped the backslash again (Radicale, through vobject, stores
 * Google's `https\://` as `https\\://`). The result is still checked by
 * the scheme allowlist before it becomes a link (R-SEC-3).
 */
export function decodeUriValue(value) {
    let current = value;
    for (let pass = 0; pass < 4 && current.includes('\\'); pass++)
        current = unescapeOnce(current);
    return current;
}
/** A value without one level of its backslash escapes. */
function unescapeOnce(value) {
    let out = '';
    for (let i = 0; i < value.length; i++) {
        const c = value.charAt(i);
        if (c === '\\' && i + 1 < value.length) {
            out += value.charAt(i + 1);
            i++;
        }
        else {
            out += c;
        }
    }
    return out;
}
function isBase64Character(code) {
    return ((code >= 65 && code <= 90) || // A-Z
        (code >= 97 && code <= 122) || // a-z
        isDigit(code) ||
        code === 43 || // +
        code === 47 // /
    );
}
/** The base64 text without white space, or `undefined` if it is not base64. */
export function cleanBase64(text) {
    let out = '';
    let padding = 0;
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (code === 32 || code === 9 || code === 10 || code === 13)
            continue;
        if (code === 61) {
            padding++;
            if (padding > 2)
                return undefined;
        }
        else if (padding > 0 || !isBase64Character(code)) {
            return undefined;
        }
        out += text.charAt(i);
    }
    return out.length - padding > 0 ? out : undefined;
}
/** The media type of a TYPE or MEDIATYPE value: `JPEG`, `jpg`, `image/png`. */
export function imageMediaType(value) {
    const lower = value.trim().toLowerCase();
    const subtype = lower.startsWith('image/') ? lower.slice(6) : lower;
    if (subtype === 'jpeg' || subtype === 'jpg' || subtype === 'pjpeg')
        return 'image/jpeg';
    if (subtype === 'png' || subtype === 'gif' || subtype === 'webp')
        return `image/${subtype}`;
    return undefined;
}
/** Recognises the raster formats displayed, from the first bytes of their base64 text. */
export function sniffImageType(base64) {
    if (base64.startsWith('/9j/'))
        return 'image/jpeg';
    if (base64.startsWith('iVBORw0KGgo'))
        return 'image/png';
    if (base64.startsWith('R0lGOD'))
        return 'image/gif';
    if (base64.startsWith('UklGR'))
        return 'image/webp';
    return undefined;
}
/** An inline image, as a `data:` URL rebuilt from checked parts. */
export function inlineImage(mediaType, base64) {
    const data = cleanBase64(base64);
    if (data === undefined)
        return { kind: 'unsupported' };
    const type = mediaType ?? sniffImageType(data);
    if (type === undefined || !IMAGE_TYPES.has(type))
        return { kind: 'unsupported' };
    return { kind: 'inline', mediaType: type, source: `data:${type};base64,${data}` };
}
/**
 * Reads an image given as a URI: a `data:` URI (vCard 4.0) becomes an
 * inline image; anything else stays an external reference, never fetched.
 */
export function imageFromUri(value) {
    const uri = decodeUriValue(value).trim();
    if (uri.slice(0, 5).toLowerCase() !== 'data:')
        return { kind: 'external', uri };
    const comma = uri.indexOf(',');
    if (comma === -1)
        return { kind: 'unsupported' };
    const header = uri.slice(5, comma).split(';');
    if (!header.slice(1).some((part) => part.trim().toLowerCase() === 'base64'))
        return { kind: 'unsupported' };
    const declared = header[0] === undefined || header[0] === '' ? undefined : imageMediaType(header[0]);
    if (header[0] !== undefined && header[0] !== '' && declared === undefined)
        return { kind: 'unsupported' };
    return inlineImage(declared, uri.slice(comma + 1));
}
