// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { decodeUriValue, parseCoordinates, parsePartialDate } from '../../src/index.js';
import { cleanBase64, imageFromUri, inlineImage } from '../../src/contacts/values.js';

describe('partial dates (RFC 6350 section 4.3.4)', () => {
  it.each([
    ['1867-11-07', { year: 1867, month: 11, day: 7 }],
    ['18671107', { year: 1867, month: 11, day: 7 }],
    ['--0203', { year: undefined, month: 2, day: 3 }],
    ['--02-03', { year: undefined, month: 2, day: 3 }],
    ['--02', { year: undefined, month: 2, day: undefined }],
    ['---07', { year: undefined, month: undefined, day: 7 }],
    ['1980-02', { year: 1980, month: 2, day: undefined }],
    ['1980', { year: 1980, month: undefined, day: undefined }],
    ['20090808T1430-0500', { year: 2009, month: 8, day: 8 }],
    ['2026-12-01t10:15:00z', { year: 2026, month: 12, day: 1 }],
  ])('reads %s', (text, date) => {
    expect(parsePartialDate(text)).toEqual(date);
  });

  it.each(['circa 1800', '1980-13-01', '1980-02-32', '19800', '--1', '', 'T1430'])('leaves %j as text', (text) => {
    expect(parsePartialDate(text)).toBeUndefined();
  });
});

describe('coordinates', () => {
  it('reads geo: URIs and vCard 3.0 pairs', () => {
    expect(parseCoordinates('geo:46.772673,-71.282945')).toEqual({ latitude: 46.772673, longitude: -71.282945 });
    expect(parseCoordinates('GEO:1,2,30;u=10')).toEqual({ latitude: 1, longitude: 2 });
    expect(parseCoordinates('37.386013;-122.082932')).toEqual({ latitude: 37.386013, longitude: -122.082932 });
  });

  it('refuses what is not a position on Earth', () => {
    expect(parseCoordinates('geo:91,0')).toBeUndefined();
    expect(parseCoordinates('geo:0,181')).toBeUndefined();
    expect(parseCoordinates('geo:a,b')).toBeUndefined();
    expect(parseCoordinates('somewhere')).toBeUndefined();
    expect(parseCoordinates('geo:,')).toBeUndefined();
  });
});

describe('URI values and images (R-DATA-14, R-SEC-21)', () => {
  it('removes the escapes some producers put in URIs', () => {
    expect(decodeUriValue('https\\://example.com/a\\,b')).toBe('https://example.com/a,b');
    expect(decodeUriValue('plain')).toBe('plain');
    // Google's escape, escaped again by the server (Radicale through vobject).
    expect(decodeUriValue('https\\\\://example.com/blog')).toBe('https://example.com/blog');
    expect(decodeUriValue('java\\\\script:alert(1)')).toBe('javascript:alert(1)');
    expect(decodeUriValue('trailing\\')).toBe('trailing\\');
  });

  it('accepts base64 only, white space aside', () => {
    expect(cleanBase64('iVBO Rw0K\r\nGgo=')).toBe('iVBORw0KGgo=');
    expect(cleanBase64('ab=c')).toBeUndefined();
    expect(cleanBase64('a===')).toBeUndefined();
    expect(cleanBase64('"><img>')).toBeUndefined();
    expect(cleanBase64('==')).toBeUndefined();
  });

  it('displays raster types only, sniffing the type when none is given', () => {
    expect(inlineImage(undefined, '/9j/4AAQ')).toEqual({ kind: 'inline', mediaType: 'image/jpeg', source: 'data:image/jpeg;base64,/9j/4AAQ' });
    expect(inlineImage(undefined, 'AAAA')).toEqual({ kind: 'unsupported' });
    expect(imageFromUri('data:text/html;base64,PGI+')).toEqual({ kind: 'unsupported' });
    expect(imageFromUri('data:image/png,raw')).toEqual({ kind: 'unsupported' });
    expect(imageFromUri('data:;base64,R0lGODlh')).toMatchObject({ kind: 'inline', mediaType: 'image/gif' });
  });

  it('keeps an external image as a reference, never as a source', () => {
    expect(imageFromUri('https://example.org/me.jpg')).toEqual({ kind: 'external', uri: 'https://example.org/me.jpg' });
    expect(imageFromUri('javascript:alert(1)')).toEqual({ kind: 'external', uri: 'javascript:alert(1)' });
  });
});
