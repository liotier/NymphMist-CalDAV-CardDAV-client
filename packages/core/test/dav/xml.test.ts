// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import {
  childElements,
  childNamed,
  hasDoctype,
  NS,
  parseXml,
  serialiseXml,
  textOf,
  xml,
  XmlError,
  type XmlElementSpec,
  type XmlParser,
} from '../../src/index.js';
import { nodeXmlParser } from '../support/node-xml.js';

const D = (name: string) => ({ ns: NS.DAV, name });
const C = (name: string) => ({ ns: NS.CALDAV, name });
const char = (code: number) => String.fromCodePoint(code);

/** Builds `<d:sync-collection><d:sync-token>value</d:sync-token></d:sync-collection>` and reads the value back. */
function roundTrip(value: string): string {
  const body = serialiseXml(xml(D('sync-collection'), [xml(D('sync-token'), [value]), xml(D('prop'), [xml(D('getetag'))])]));
  const root = parseXml(nodeXmlParser, body);
  const token = childNamed(root, D('sync-token'));
  expect(token).toBeDefined();
  expect(childElements(root)).toHaveLength(2);
  return token === undefined ? '' : textOf(token);
}

describe('XML building (R-PROTO-2)', () => {
  it('declares each namespace once, on the root, with conventional prefixes', () => {
    const body = serialiseXml(
      xml(D('propfind'), [
        xml(D('prop'), [
          xml(D('resourcetype')),
          xml(C('calendar-home-set')),
          xml({ ns: NS.CALENDARSERVER, name: 'getctag' }),
          xml({ ns: 'https://example.org/ns/', name: 'custom' }),
        ]),
      ]),
    );
    expect(body).toBe(
      '<?xml version="1.0" encoding="utf-8"?>\n' +
        '<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/" xmlns:x1="https://example.org/ns/">' +
        '<d:prop><d:resourcetype/><c:calendar-home-set/><cs:getctag/><x1:custom/></d:prop></d:propfind>',
    );
  });

  it('writes attributes escaped', () => {
    const body = serialiseXml(xml(C('comp-filter'), [], { name: 'V"<&>\'\t\nX' }));
    expect(body).toContain('<c:comp-filter xmlns:c="urn:ietf:params:xml:ns:caldav" name="V&quot;&lt;&amp;&gt;\'&#9;&#10;X"/>');
    const root = parseXml(nodeXmlParser, body);
    expect(root.localName).toBe('comp-filter');
  });

  it.each([
    ['markup', '</d:sync-token><d:prop><d:displayname/></d:prop><d:sync-token>'],
    ['entities', '&amp; &lt; &#x26; &unknown;'],
    ['CDATA terminator', ']]> <![CDATA[ x ]]>'],
    ['quotes', `"'" '"'`],
    ['line breaks', 'a\r\nb\rc\nd'],
    ['a processing instruction', '<?xml version="1.0"?>'],
    ['a comment', '<!-- -->'],
    ['non-ASCII', `${char(0xe9)}${char(0x20ac)}${char(0x1f600)}`],
  ])('keeps a value with %s intact', (_label, value) => {
    expect(roundTrip(value)).toBe(value);
  });

  it('keeps random values intact', () => {
    const alphabet = ['<', '>', '&', '"', "'", ']', '[', '!', '-', '?', '/', ';', '#', 'x', ' ', '\t', '\n', '\r', char(0xe9), char(0x1f600)];
    let seed = 7;
    const next = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed;
    };
    for (let round = 0; round < 500; round += 1) {
      const length = next() % 40;
      let value = '';
      for (let i = 0; i < length; i += 1) {
        value += alphabet[next() % alphabet.length] ?? '';
      }
      expect(roundTrip(value)).toBe(value);
    }
  });

  it.each([
    ['NUL', char(0)],
    ['a C0 control', char(0x1b)],
    ['U+FFFE', char(0xfffe)],
    ['U+FFFF', char(0xffff)],
    ['a lone high surrogate', String.fromCharCode(0xd800)],
    ['a lone low surrogate', String.fromCharCode(0xdc00)],
  ])('refuses a value containing %s rather than send malformed XML', (_label, bad) => {
    expect(() => serialiseXml(xml(D('href'), [`a${bad}b`]))).toThrow(XmlError);
    expect(() => serialiseXml(xml(D('href'), [], { a: `a${bad}b` }))).toThrow(XmlError);
  });

  it('refuses invalid names and elements without a namespace', () => {
    expect(() => serialiseXml(xml({ ns: NS.DAV, name: 'a b' }))).toThrow(XmlError);
    expect(() => serialiseXml(xml({ ns: NS.DAV, name: 'x"/><y' }))).toThrow(XmlError);
    expect(() => serialiseXml(xml({ ns: '', name: 'prop' }))).toThrow(XmlError);
    expect(() => serialiseXml(xml(D('prop'), [], { 'a b': 'v' }))).toThrow(XmlError);
  });

  it('serialises a deep specification without exhausting the stack', () => {
    let spec: XmlElementSpec = xml(D('leaf'), ['x']);
    for (let i = 0; i < 100_000; i += 1) {
      spec = xml(D('n'), [spec]);
    }
    const body = serialiseXml(spec);
    expect(body.length).toBeGreaterThan(1_000_000);
    expect(body.endsWith('</d:n>')).toBe(true);
  });
});

describe('XML reading (R-PROTO-3, R-SEC-23)', () => {
  const refuse: XmlParser = () => {
    throw new Error('the parser must not see this text');
  };

  it.each([
    ['at the start', '<!DOCTYPE d:multistatus [<!ENTITY a "aaaa">]><d:multistatus xmlns:d="DAV:"/>'],
    ['after the XML declaration', '<?xml version="1.0"?>\n<!DOCTYPE x SYSTEM "file:///etc/passwd"><x/>'],
    ['after a byte order mark and comments', `${char(0xfeff)}<?xml version="1.0"?><!-- a --><!-- b -->\n <!DOCTYPE x><x/>`],
    ['in lower case', '<!doctype x><x/>'],
  ])('refuses a document type declaration %s before parsing', (_label, text) => {
    expect(hasDoctype(text)).toBe(true);
    expect(() => parseXml(refuse, text)).toThrow(XmlError);
  });

  it('refuses entity expansion bombs before the parser sees them', () => {
    const entities = Array.from({ length: 10 }, (_, i) => `<!ENTITY l${String(i + 1)} "${`&l${String(i)};`.repeat(10)}">`).join('');
    const bomb = `<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY l0 "lol">${entities}]><lolz>&l10;</lolz>`;
    expect(() => parseXml(refuse, bomb)).toThrow(/document type declaration/u);
  });

  it('accepts markup that only looks like a declaration inside the document', () => {
    const outlook = 'X-ALT-DESC;FMTTYPE=text/html:<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 3.2//EN">';
    const text = `<d:multistatus xmlns:d="DAV:"><d:response><d:href>/a</d:href><d:propstat><d:prop><c:calendar-data xmlns:c="urn:ietf:params:xml:ns:caldav"><![CDATA[${outlook}]]></c:calendar-data></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response><!-- <!DOCTYPE x> --></d:multistatus>`;
    expect(hasDoctype(text)).toBe(false);
    const root = parseXml(nodeXmlParser, text);
    expect(root.localName).toBe('multistatus');
    expect(textOf(root)).toContain(outlook);
  });

  it('does not loop on an unterminated prolog', () => {
    expect(hasDoctype('<?xml version="1.0"')).toBe(false);
    expect(hasDoctype('<!-- never closed')).toBe(false);
    expect(hasDoctype('')).toBe(false);
  });

  it.each([
    ['malformed XML', '<d:multistatus xmlns:d="DAV:"><d:response></d:multistatus>'],
    ['an undeclared prefix', '<d:multistatus/>'],
    ['HTML', '<html><body><p>Server error<br></body></html>'],
    ['an empty body', ''],
    ['two roots', '<a/><b/>'],
  ])('reports %s as an XmlError', (_label, text) => {
    expect(() => parseXml(nodeXmlParser, text)).toThrow(XmlError);
  });
});
