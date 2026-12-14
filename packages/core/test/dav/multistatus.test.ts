// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { NS, parseStatusLine, parseXml, readMultiStatus, textOf, XmlError } from '../../src/index.js';
import { nodeXmlParser } from '../support/node-xml.js';

const D = (name: string) => ({ ns: NS.DAV, name });
const read = (text: string, url = 'https://dav.example.org/dav/alice/') => readMultiStatus(parseXml(nodeXmlParser, text), url);

describe('multistatus (R-PROTO-3, R-PROTO-4)', () => {
  it('matches elements by namespace, whatever the prefix', () => {
    const variants = [
      '<D:multistatus xmlns:D="DAV:"><D:response><D:href>/dav/alice/</D:href><D:propstat><D:prop><D:displayname>Alice</D:displayname></D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response></D:multistatus>',
      '<multistatus xmlns="DAV:"><response><href>/dav/alice/</href><propstat><prop><displayname>Alice</displayname></prop><status>HTTP/1.1 200 OK</status></propstat></response></multistatus>',
      '<ns0:multistatus xmlns:ns0="DAV:"><ns0:response><ns0:href>/dav/alice/</ns0:href><ns0:propstat><ns0:prop><ns0:displayname>Alice</ns0:displayname></ns0:prop><ns0:status>HTTP/1.1 200 OK</ns0:status></ns0:propstat></ns0:response></ns0:multistatus>',
    ];
    for (const text of variants) {
      const [response] = read(text).responses;
      expect(response?.text(D('displayname'))).toBe('Alice');
      expect(response?.url.href).toBe('https://dav.example.org/dav/alice/');
    }
  });

  it('ignores elements of other namespaces that share a local name', () => {
    const text = `<d:multistatus xmlns:d="DAV:" xmlns:x="urn:decoy">
      <x:response><d:href>/decoy/</d:href></x:response>
      <d:response>
        <x:href>/decoy/</x:href>
        <d:href>/dav/alice/</d:href>
        <d:propstat>
          <d:prop><x:displayname>Decoy</x:displayname><d:displayname>Alice</d:displayname></d:prop>
          <d:status>HTTP/1.1 200 OK</d:status>
        </d:propstat>
      </d:response>
    </d:multistatus>`;
    const { responses } = read(text);
    expect(responses).toHaveLength(1);
    expect(responses[0]?.href).toBe('/dav/alice/');
    expect(responses[0]?.text(D('displayname'))).toBe('Alice');
    expect(responses[0]?.text({ ns: 'urn:decoy', name: 'displayname' })).toBe('Decoy');
  });

  it('keeps the status of each propstat', () => {
    const text = `<d:multistatus xmlns:d="DAV:" xmlns:cs="http://calendarserver.org/ns/">
      <d:response>
        <d:href>/dav/alice/calendar/</d:href>
        <d:propstat><d:prop><d:sync-token>http://radicale.org/ns/sync/1</d:sync-token></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat>
        <d:propstat><d:prop><cs:getctag/><d:displayname/></d:prop><d:status>HTTP/1.1 404 Not Found</d:status></d:propstat>
        <d:propstat><d:prop><d:quota-used-bytes/></d:prop><d:status>HTTP/1.1 403 Forbidden</d:status></d:propstat>
      </d:response>
    </d:multistatus>`;
    const [response] = read(text).responses;
    expect(response?.text(D('sync-token'))).toBe('http://radicale.org/ns/sync/1');
    expect(response?.propStatus(D('sync-token'))).toBe(200);
    expect(response?.prop({ ns: NS.CALENDARSERVER, name: 'getctag' })).toBeUndefined();
    expect(response?.propStatus({ ns: NS.CALENDARSERVER, name: 'getctag' })).toBe(404);
    expect(response?.text(D('displayname'))).toBeUndefined();
    expect(response?.propStatus(D('quota-used-bytes'))).toBe(403);
    expect(response?.propStatus(D('getetag'))).toBeUndefined();
    expect(response?.status).toBeUndefined();
  });

  it('reads members reported removed, several hrefs per response and the sync token', () => {
    const text = `<d:multistatus xmlns:d="DAV:">
      <d:response><d:href>/dav/alice/contacts/gone.vcf</d:href><d:status>HTTP/1.1 404 Not Found</d:status></d:response>
      <d:response><d:href>/dav/alice/contacts/a.vcf</d:href><d:href>b.vcf</d:href><d:status>HTTP/1.1 424 Failed Dependency</d:status></d:response>
      <d:response>
        <d:href>https://dav.example.org/dav/alice/contacts/c.vcf</d:href>
        <d:propstat><d:prop><d:getetag>"c-1"</d:getetag></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat>
      </d:response>
      <d:sync-token> http://example.org/sync/42 </d:sync-token>
    </d:multistatus>`;
    const status = read(text, 'https://dav.example.org/dav/alice/contacts/');
    expect(status.responses.map((response) => [response.url.pathname, response.status])).toEqual([
      ['/dav/alice/contacts/gone.vcf', 404],
      ['/dav/alice/contacts/a.vcf', 424],
      ['/dav/alice/contacts/b.vcf', 424],
      ['/dav/alice/contacts/c.vcf', undefined],
    ]);
    expect(status.responses[3]?.text(D('getetag'))).toBe('"c-1"');
    expect(status.syncToken).toBe('http://example.org/sync/42');
  });

  it('resolves hrefs inside properties', () => {
    const text = `<d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
      <d:response><d:href>/dav/alice/</d:href>
        <d:propstat><d:prop>
          <d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal>
          <c:calendar-home-set><d:href>/dav/calendars/alice/</d:href><d:href>https://dav.example.org/shared/</d:href><d:href> </d:href></c:calendar-home-set>
          <c:calendar-user-address-set/>
        </d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat>
      </d:response>
    </d:multistatus>`;
    const [response] = read(text).responses;
    expect(response?.hrefs(D('current-user-principal')).map(String)).toEqual(['https://dav.example.org/dav/alice/']);
    expect(response?.hrefs({ ns: NS.CALDAV, name: 'calendar-home-set' }).map(String)).toEqual([
      'https://dav.example.org/dav/calendars/alice/',
      'https://dav.example.org/shared/',
    ]);
    expect(response?.hrefs({ ns: NS.CALDAV, name: 'calendar-user-address-set' })).toEqual([]);
    expect(response?.hrefs(D('absent'))).toEqual([]);
  });

  it('keeps the error element of a failed precondition', () => {
    const text = `<d:multistatus xmlns:d="DAV:"><d:response><d:href>/x</d:href><d:status>HTTP/1.1 403 Forbidden</d:status><d:error><d:valid-sync-token/></d:error></d:response></d:multistatus>`;
    const [response] = read(text).responses;
    expect(response?.error?.childNodes.item(0)?.localName).toBe('valid-sync-token');
  });

  it('refuses a document that is not a multistatus', () => {
    expect(() => read('<d:error xmlns:d="DAV:"><d:valid-sync-token/></d:error>')).toThrow(XmlError);
    expect(() => read('<multistatus xmlns="urn:not-dav"/>')).toThrow(XmlError);
  });

  it('keeps property values as text, without interpreting markup in them', () => {
    const text = `<d:multistatus xmlns:d="DAV:"><d:response><d:href>/x</d:href><d:propstat><d:prop><d:displayname>&lt;script&gt;alert(1)&lt;/script&gt;</d:displayname></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response></d:multistatus>`;
    const [response] = read(text).responses;
    expect(response?.text(D('displayname'))).toBe('<script>alert(1)</script>');
    const displayname = response?.prop(D('displayname'));
    expect(displayname === undefined ? '' : textOf(displayname)).toBe('<script>alert(1)</script>');
  });

  it.each([
    ['HTTP/1.1 200 OK', 200],
    ['  HTTP/1.1   207   Multi-Status ', 207],
    ['HTTP/2 404', 404],
    ['HTTP/1.1 OK', 0],
    ['HTTP/1.1 2000 Wrong', 0],
    ['200', 0],
    ['', 0],
  ])('reads the status line %j as %i', (line, status) => {
    expect(parseStatusLine(line)).toBe(status);
  });
});
