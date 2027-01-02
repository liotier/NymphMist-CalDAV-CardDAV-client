// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The content-line tokenizer and serialiser (ADR 0013): grammar, tolerated
// deviations, errors, text values, input cleaning (R-DATA-8), and hostile
// input handled in linear time without exhausting the stack (R-SEC-20,
// R-SEC-22).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ContentLineError,
  component,
  decodeText,
  encodeText,
  fold,
  parseComponent,
  parseComponents,
  property,
  sanitiseInput,
  serialise,
  splitValue,
  type Component,
  type Property,
} from '../../src/index.js';

const props = (c: Component): Property[] => c.children.filter((child): child is Property => child.kind === 'property');

describe('content lines', () => {
  it('splits group, name, parameters and value', () => {
    const card = parseComponent('BEGIN:VCARD\r\nitem1.TEL;type=CELL;X-A="q;:,",b:+33:1\r\nEND:VCARD\r\n');
    expect(props(card)[0]).toMatchObject({
      group: 'item1',
      name: 'TEL',
      value: '+33:1',
      parameters: [
        { name: 'type', values: ['CELL'], nameless: false, raw: 'type=CELL' },
        { name: 'X-A', values: ['q;:,', 'b'], nameless: false, raw: 'X-A="q;:,",b' },
      ],
    });
  });

  it('reads nameless vCard 2.1 and 3.0 parameters as TYPE and writes them back as received', () => {
    const text = 'BEGIN:VCARD\r\nTEL;HOME;VOICE:+33 1\r\nEND:VCARD\r\n';
    const tel = props(parseComponent(text))[0];
    expect(tel?.parameters).toEqual([
      { name: 'TYPE', values: ['HOME'], nameless: true, raw: 'HOME' },
      { name: 'TYPE', values: ['VOICE'], nameless: true, raw: 'VOICE' },
    ]);
    expect(serialise(parseComponents(text))).toBe(text);
  });

  it('unfolds lines continued by a space or a tab, and keeps the physical lines', () => {
    const text = 'BEGIN:X\r\nDESCRIPTION:ab\r\n c\r\n\td\r\nEND:X\r\n';
    const description = props(parseComponent(text))[0];
    expect(description?.value).toBe('abcd');
    expect(description?.raw).toEqual(['DESCRIPTION:ab', ' c', '\td']);
  });

  it('accepts LF and CR line breaks and a byte-order mark, and drops blank lines', () => {
    const expected = 'BEGIN:X\r\nA:1\r\nB:2\r\nEND:X\r\n';
    expect(serialise(parseComponents('\uFEFFBEGIN:X\nA:1\r\n\r\nB:2\rEND:X'))).toBe(expected);
  });

  it('keeps the case of names, including BEGIN and END lines', () => {
    const text = 'BEGIN:vcard\r\nversion:3.0\r\nfn:x\r\nend:VCARD\r\n';
    const card = parseComponent(text);
    expect(card.name).toBe('vcard');
    expect(serialise(card)).toBe(text);
  });

  it('parses several top-level components and refuses them where one is expected', () => {
    const text = 'BEGIN:VCARD\r\nFN:a\r\nEND:VCARD\r\nBEGIN:VCARD\r\nFN:b\r\nEND:VCARD\r\n';
    expect(parseComponents(text)).toHaveLength(2);
    expect(() => parseComponent(text)).toThrow(ContentLineError);
    expect(() => parseComponent('')).toThrow(ContentLineError);
  });

  it.each([
    ['a line without colon', 'BEGIN:X\r\nNOCOLON\r\nEND:X', 2],
    ['an END that closes another component', 'BEGIN:X\r\nBEGIN:Y\r\nEND:X', 3],
    ['an END without BEGIN', 'END:X', 1],
    ['a property outside components', 'A:1\r\nBEGIN:X\r\nEND:X', 1],
    ['a component never closed', 'BEGIN:X\r\nBEGIN:Y\r\nEND:Y', 1],
    ['an unterminated quoted value', 'BEGIN:X\r\nA;P="abc:1\r\nEND:X', 2],
    ['a continuation with nothing to continue', ' A:1\r\nBEGIN:X\r\nEND:X', 1],
    ['an empty name', 'BEGIN:X\r\n;P=1:v\r\nEND:X', 2],
    ['an empty group', 'BEGIN:X\r\n.TEL:1\r\nEND:X', 2],
    ['a malformed parameter', 'BEGIN:X\r\nA;P="q"r:v\r\nEND:X', 2],
    ['a BEGIN without name', 'BEGIN:\r\nEND:', 1],
  ])('refuses %s, naming the line', (_, text, line) => {
    expect(() => parseComponents(text)).toThrow(ContentLineError);
    try {
      parseComponents(text);
    } catch (error) {
      expect((error as ContentLineError).line).toBe(line);
    }
  });
});

describe('serialisation of new and edited lines', () => {
  it('writes new components and properties, folded at 75 octets', () => {
    const long = 'x'.repeat(100);
    const text = serialise(component('VCALENDAR', [property('X-LONG', long), component('VEVENT', [property('SUMMARY', 'a', { parameters: [{ name: 'LANGUAGE', values: ['fr'] }] })])]));
    expect(text).toBe(`BEGIN:VCALENDAR\r\nX-LONG:${'x'.repeat(68)}\r\n ${'x'.repeat(32)}\r\nBEGIN:VEVENT\r\nSUMMARY;LANGUAGE=fr:a\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`);
  });

  it('never splits a character when folding, counting UTF-8 octets', () => {
    const line = `S:${'é'.repeat(40)}${'😀'.repeat(20)}`;
    const folded = fold(line);
    expect(folded.join('').replaceAll(' ', '')).toBe(line.replaceAll(' ', ''));
    for (const physical of folded) {
      expect(new TextEncoder().encode(physical).length).toBeLessThanOrEqual(75);
      expect(physical.isWellFormed()).toBe(true);
    }
  });

  it('serialises nothing as nothing', () => {
    expect(serialise([])).toBe('');
  });
});

describe('a property made by code', () => {
  it('is refused when a line break would cut its line', () => {
    expect(serialise(component('VCARD', [property('NOTE', encodeText('one\ntwo'))]))).toContain('NOTE:one\\ntwo');
    for (const value of ['one\ntwo', 'one\rtwo']) expect(() => serialise(component('VCARD', [property('URL', value)]))).toThrow(RangeError);
  });
});

describe('text values', () => {
  it('decodes and encodes escapes', () => {
    expect(decodeText('a\\,b\\;c\\\\d\\ne\\Nf')).toBe('a,b;c\\d\ne\nf');
    expect(encodeText('a,b;c\\d\r\ne\nf\rg')).toBe('a\\,b\\;c\\\\d\\ne\\nf\\ng');
    expect(decodeText(encodeText('x, y; z\\ \n'))).toBe('x, y; z\\ \n');
  });

  it('keeps an unknown escape and a trailing backslash as they are', () => {
    expect(decodeText('https\\://example.com\\')).toBe('https\\://example.com\\');
  });

  it('splits lists and structured values on unescaped separators only', () => {
    expect(splitValue(';;11 rue\\; bis;Paris;;75005;France', ';')).toEqual(['', '', '11 rue\\; bis', 'Paris', '', '75005', 'France']);
    expect(splitValue('a\\,b,c', ',')).toEqual(['a\\,b', 'c']);
  });

  it('removes from input the characters that iCalendar, vCard and XML 1.0 refuse (R-DATA-8)', () => {
    const input = `a\u0000b\u0007c\td\ne\r\u000bf\u001fg\u007fh\uFFFEi\uFFFFj\ud800k\udc00l😀m`;
    expect(sanitiseInput(input)).toBe('abc\td\ne\rfghijkl😀m');
  });
});

describe('hostile input (R-SEC-20, R-SEC-22)', () => {
  const quickly = (work: () => unknown): number => {
    const start = performance.now();
    try {
      work();
    } catch {
      // Refusal is an acceptable outcome; only the time matters here.
    }
    return performance.now() - start;
  };

  it('parses a 4 MB line in linear time', () => {
    const text = `BEGIN:X\r\nSUMMARY:${'a'.repeat(4_000_000)}\r\nEND:X\r\n`;
    expect(quickly(() => serialise(parseComponents(text)))).toBeLessThan(2_000);
  });

  it('parses 200,000 parameters in linear time', () => {
    const text = `BEGIN:X\r\nA${';P="v"'.repeat(200_000)}:v\r\nEND:X\r\n`;
    expect(quickly(() => parseComponents(text))).toBeLessThan(2_000);
  });

  it('refuses an unterminated quote at the start of 4 MB quickly', () => {
    const text = `BEGIN:X\r\nA;P="${'a;'.repeat(2_000_000)}\r\nEND:X\r\n`;
    expect(() => parseComponents(text)).toThrow(ContentLineError);
    expect(quickly(() => parseComponents(text))).toBeLessThan(2_000);
  });

  it('refuses 100,000 nested components at the depth limit, without exhausting the stack', () => {
    const text = 'BEGIN:X\r\n'.repeat(100_000) + 'END:X\r\n'.repeat(100_000);
    expect(() => parseComponents(text)).toThrow(/nested deeper than 16/);
  });

  it('serialises a deep tree built by code without recursion', () => {
    let tree = component('X');
    for (let i = 0; i < 100_000; i++) tree = component('X', [tree]);
    expect(serialise(tree).length).toBe(100_001 * 'BEGIN:X\r\nEND:X\r\n'.length);
  });

  it('either parses or refuses random input, and reaches a fixed point', () => {
    // Deterministic pseudo-random strings over the characters that matter.
    const alphabet = ['BEGIN:X', 'END:X', 'A', 'b', ';', ':', ',', '=', '"', '^', '\\', '.', ' ', '\t', '\r\n', '\n', '\r', 'é', '😀'];
    let seed = 42;
    const next = (): number => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed;
    };
    let parsed = 0;
    for (let round = 0; round < 3_000; round++) {
      let text = 'BEGIN:X\r\n';
      const length = next() % 40;
      for (let i = 0; i < length; i++) text += alphabet[next() % alphabet.length] ?? '';
      text += '\r\nEND:X\r\n';
      let once: string;
      try {
        once = serialise(parseComponents(text));
      } catch (error) {
        expect(error).toBeInstanceOf(ContentLineError);
        continue;
      }
      parsed++;
      expect(serialise(parseComponents(once))).toBe(once);
    }
    expect(parsed).toBeGreaterThan(100);
  });

  it('leaves invalid UTF-8 to the decoder: refused when strict, replaced otherwise', () => {
    const bytes = readFileSync(new URL('../../../../test/fixtures/hostile/invalid-utf8.ics', import.meta.url));
    expect(() => new TextDecoder('utf-8', { fatal: true }).decode(bytes)).toThrow(TypeError);
    const text = new TextDecoder().decode(bytes);
    const summary = parseComponent(text).children.flatMap((c) => (c.kind === 'component' ? props(c) : [])).find((p) => p.name === 'SUMMARY');
    expect(summary?.value).toBe('caf\uFFFD( cr\uFFFDme');
    expect(serialise(parseComponents(text))).toBe(text);
  });

  it('keeps markup and dangerous URLs as inert text', () => {
    const text = new TextDecoder().decode(readFileSync(new URL('../../../../test/fixtures/hostile/script-in-summary.ics', import.meta.url)));
    const event = parseComponent(text).children.find((c): c is Component => c.kind === 'component');
    expect(event && props(event).find((p) => p.name === 'SUMMARY')?.value).toBe('<script>alert(document.cookie)</script><img src=x onerror=alert(1)>');
    expect(event && props(event).find((p) => p.name === 'URL')?.value).toBe('javascript:alert(1)');
  });
});
