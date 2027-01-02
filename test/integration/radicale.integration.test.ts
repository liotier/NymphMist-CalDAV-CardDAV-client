// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M0b acceptance: the Radicale capabilities marked "to verify" in
// docs/development/research/radicale.md, settled against the running server, plus the
// capabilities M1 relies on. Each test states the fact it establishes.

import { readFile } from 'node:fs/promises';
import { describe, expect, inject, it } from 'vitest';
import { dav, elementTexts } from '../servers/dav.js';
import type { Account, DavServer } from '../servers/stack.js';

const NS = 'https://liotier.github.io/NymphMist-CalDAV-CardDAV-client/ns/';
const server = inject('stack').servers.find((s) => s.name === 'radicale');

function alice(of: DavServer): Account {
  const found = of.accounts.find((a) => a.user === 'alice');
  if (found === undefined) throw new Error('No account alice.');
  return found;
}

function components(xml: string): string[] {
  return [...xml.matchAll(/<(?:[A-Za-z][\w.-]*:)?comp\s+name="([^"]+)"/g)].map((match) => String(match[1])).sort();
}

describe.runIf(server !== undefined)('Radicale capabilities', () => {
  if (server === undefined) return;
  const account = alice(server);
  const url = (path: string): string => new URL(path, server.origin).href;

  it('answers OPTIONS without authentication, as CORS preflights require (8.3)', async () => {
    for (const target of [server.upstream, url(server.contextPath), url(account.calendarHome)]) {
      const response = await dav(target, { method: 'OPTIONS' });
      expect(response.status, target).toBe(200);
      const features = (response.headers.get('DAV') ?? '').split(',').map((feature) => feature.trim());
      expect(features, target).toEqual(expect.arrayContaining(['1', '3', 'calendar-access', 'addressbook', 'extended-mkcol']));
    }
  });

  it('allows MOVE but not COPY', async () => {
    const response = await dav(url(server.contextPath), { method: 'OPTIONS' });
    const methods = (response.headers.get('Allow') ?? '').split(',').map((method) => method.trim());
    expect(methods).toEqual(expect.arrayContaining(['MOVE', 'PROPPATCH', 'REPORT', 'MKCALENDAR', 'MKCOL']));
    expect(methods).not.toContain('COPY');
  });

  it('stores a dead property on the principal and returns its text intact (R-PROTO-50)', async () => {
    const value = JSON.stringify({ theme: 'dark', note: `</x> & <y> "double" 'single' é` });
    const escaped = value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const set = await dav(url(account.principal), {
      method: 'PROPPATCH',
      credentials: account,
      body: `<?xml version="1.0" encoding="utf-8"?>
<d:propertyupdate xmlns:d="DAV:" xmlns:n="${NS}"><d:set><d:prop><n:preferences>${escaped}</n:preferences></d:prop></d:set></d:propertyupdate>`,
    });
    expect(set.status).toBe(207);
    expect(await set.text()).toContain('HTTP/1.1 200 OK');

    const read = await dav(url(account.principal), {
      method: 'PROPFIND',
      headers: { Depth: '0' },
      credentials: account,
      body: `<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:n="${NS}"><d:prop><n:preferences/></d:prop></d:propfind>`,
    });
    expect(read.status).toBe(207);
    expect(elementTexts(await read.text(), 'preferences')).toEqual([value]);

    const removed = await dav(url(account.principal), {
      method: 'PROPPATCH',
      credentials: account,
      body: `<?xml version="1.0" encoding="utf-8"?>
<d:propertyupdate xmlns:d="DAV:" xmlns:n="${NS}"><d:remove><d:prop><n:preferences/></d:prop></d:remove></d:propertyupdate>`,
    });
    expect(removed.status).toBe(207);
  });

  it.each([
    ['calendar', 'personal/'],
    ['address book', 'contacts/'],
  ])('advertises sync-collection, a sync token and a ctag on the %s %s (RFC 6578)', async (kind, name) => {
    const home = kind === 'calendar' ? account.calendarHome : account.addressbookHome;
    const response = await dav(url(`${home}${name}`), {
      method: 'PROPFIND',
      headers: { Depth: '0' },
      credentials: account,
      body: `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:cs="http://calendarserver.org/ns/"><d:prop><d:supported-report-set/><d:sync-token/><cs:getctag/></d:prop></d:propfind>`,
    });
    expect(response.status).toBe(207);
    const xml = await response.text();
    expect(xml).toMatch(/<(?:[A-Za-z][\w.-]*:)?sync-collection\s*\/>/);
    expect(elementTexts(xml, 'sync-token')[0]).toMatch(/^http:\/\/radicale\.org\/ns\/sync\//);
    expect(elementTexts(xml, 'getctag')[0]).not.toBe('');
  });

  it('keeps the component set given at creation (R-DATA-21)', async () => {
    const read = async (name: string): Promise<string[]> => {
      const response = await dav(url(`${account.calendarHome}${name}`), {
        method: 'PROPFIND',
        headers: { Depth: '0' },
        credentials: account,
        body: `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:supported-calendar-component-set/></d:prop></d:propfind>`,
      });
      expect(response.status).toBe(207);
      return components(await response.text());
    };
    expect(await read('personal/')).toEqual(['VEVENT', 'VTODO']);
    expect(await read('tasks/')).toEqual(['VTODO']);
  });

  it('does not enforce the component set on PUT: the client must (R-DATA-21)', async () => {
    const href = url(`${account.calendarHome}tasks/probe-event.ics`);
    const event = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//NymphMist//Test fixtures//EN',
      'BEGIN:VEVENT',
      'UID:probe-event@nymphmist.test',
      'DTSTAMP:20261201T090000Z',
      'DTSTART:20261215T090000Z',
      'SUMMARY:Probe',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n');
    const put = await dav(href, {
      method: 'PUT',
      credentials: account,
      headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'If-None-Match': '*' },
      body: event,
    });
    expect(put.status).toBe(201);
    const deleted = await dav(href, { method: 'DELETE', credentials: account });
    expect([200, 204]).toContain(deleted.status);
  });

  it('rewrites a stored vCard yet returns a strong ETag on PUT, contrary to RFC 6352 section 6.3.2.3 (R-PROTO-32)', async () => {
    const href = url(`${account.addressbookHome}contacts/probe-etag.vcf`);
    const sent = (await readFile(new URL('../fixtures/seed/contact-v4.vcf', import.meta.url), 'utf8')).replace('3e7b1c9a', '0000aaaa');
    const put = await dav(href, {
      method: 'PUT',
      credentials: account,
      headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'If-None-Match': '*' },
      body: sent,
    });
    try {
      expect(put.status).toBe(201);
      const etag = put.headers.get('ETag') ?? '';
      expect(etag).toMatch(/^"/u);
      const get = await dav(href, { method: 'GET', credentials: account });
      const stored = await get.text();
      expect(get.headers.get('ETag')).toBe(etag);
      // Properties sorted, parameters reordered: the bytes differ from those sent.
      expect(stored).not.toBe(sent);
      expect(stored).toContain('TEL;TYPE=cell;VALUE=uri:tel:+33-6-00-00-00-01');
      expect(sent).toContain('TEL;VALUE=uri;TYPE=cell:tel:+33-6-00-00-00-01');
    } finally {
      await dav(href, { method: 'DELETE', credentials: account });
    }
  });
});
