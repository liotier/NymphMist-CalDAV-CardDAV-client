// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Character encodings of imported files (R-DATA-42), and the characters that no object may hold (R-DATA-8).

import { describe, expect, it } from 'vitest';
import { decodeFile, readImportFile } from '../../src/index.js';
import { samplesOf } from '../../src/io/read.js';
import { fixture } from './support.js';

const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);
const SAMPLE = 'FN:Łukasiewicz €';

describe('decodeFile (R-DATA-42)', () => {
  it('reads UTF-8, with or without a byte-order mark', () => {
    expect(decodeFile(utf8(SAMPLE))).toEqual({ text: SAMPLE, encoding: 'utf-8' });
    expect(decodeFile(new Uint8Array([0xef, 0xbb, 0xbf, ...utf8(SAMPLE)]))).toEqual({ text: SAMPLE, encoding: 'utf-8' });
  });

  it('reads UTF-16 that a byte-order mark announces, in both orders', () => {
    const units = Array.from(SAMPLE, (character) => character.charCodeAt(0));
    const little = new Uint8Array([0xff, 0xfe, ...units.flatMap((unit) => [unit & 255, unit >> 8])]);
    const big = new Uint8Array([0xfe, 0xff, ...units.flatMap((unit) => [unit >> 8, unit & 255])]);
    expect(decodeFile(little)).toEqual({ text: SAMPLE, encoding: 'utf-16' });
    expect(decodeFile(big)).toEqual({ text: SAMPLE, encoding: 'utf-16' });
  });

  it('joins the bytes of a character that a fold cut in two', () => {
    const [first = 0, second = 0] = utf8('é');
    for (const fold of [[13, 10, 32], [10, 9], [13, 32]]) {
      expect(decodeFile(new Uint8Array([...utf8('FN:Aim'), first, ...fold, second, ...utf8('\r\nNOTE:x')]))).toEqual({ text: 'FN:Aimé\r\nNOTE:x', encoding: 'utf-8' });
    }
  });

  it('reads anything else as Windows-1252, and says so', () => {
    const { text, encoding } = decodeFile(fixture('import/windows-1252.vcf'));
    expect(encoding).toBe('windows-1252');
    expect(text).toContain('FN:Aimé-Henri Becquerel\r\n');
    expect(text).toContain('NOTE:“Uranium” – 0,05 €\r\n');
  });

  it('believes what is said of the encoding when the file is not UTF-8, and only then', () => {
    // The same bytes, in three encodings that a web server may name (RFC 5545 section 3.1.4).
    const bytes = new Uint8Array([...utf8('SUMMARY:'), 0xa3, 0xf3, 0x64, 0xbc]);
    expect(decodeFile(bytes, 'ISO-8859-2')).toEqual({ text: 'SUMMARY:Łódź', encoding: 'declared' });
    expect(decodeFile(bytes, 'windows-1251').encoding).toBe('declared');
    expect(decodeFile(bytes)).toEqual({ text: 'SUMMARY:£ód¼', encoding: 'windows-1252' });
    // A name that means nothing, and one that is wrong.
    for (const charset of ['x-unknown', 'utf-8']) expect(decodeFile(bytes, charset).encoding).toBe('windows-1252');
    expect(decodeFile(utf8(SAMPLE), 'iso-8859-1')).toEqual({ text: SAMPLE, encoding: 'utf-8' });
  });

  it('removes the characters that no object may hold (R-DATA-8)', () => {
    expect(decodeFile(utf8(`FN:A${String.fromCharCode(0)}B${String.fromCharCode(0x0b)}C${String.fromCharCode(0xfffe)}\tD\r\n`)).text).toBe('FN:ABC\tD\r\n');
  });
});

describe('samples of a guessed encoding (R-DATA-42)', () => {
  const read = (bytes: Uint8Array) => readImportFile(bytes, { now: new Date(0), product: '-//Test//EN', me: [] });

  it('are given for the user to judge, only where there was a guess', () => {
    expect(read(fixture('import/windows-1252.vcf'))).toMatchObject({ encoding: 'windows-1252', samples: ['Becquerel;Aimé-Henri;;;', 'Aimé-Henri Becquerel', '“Uranium” – 0,05 €'] });
    expect(read(fixture('import/outlook-invitation.ics'))).toMatchObject({ encoding: 'utf-8', samples: [] });
  });

  it('show the first character concerned with what is around it, each once, five at most', () => {
    const filler = 'x'.repeat(100);
    expect(samplesOf(`NOTE:${filler}é${filler}`)).toEqual([`...${'x'.repeat(30)}é${'x'.repeat(29)}...`]);
    expect(samplesOf(['FN:é', 'X-NAME:é', ...Array.from({ length: 9 }, (_, index) => `FN:é${String(index)}`)].join('\r\n'))).toEqual(['é', 'é0', 'é1', 'é2', 'é3']);
    expect(samplesOf('X-É:plain')).toEqual([]);
  });
});
