// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M1 transport against the server matrix, through the reference proxy:
// namespace-aware reading of real responses (R-PROTO-3, R-PROTO-4), error
// classification (7.4) and hostile values in request bodies (R-PROTO-2).

import { describe, expect, inject, it } from 'vitest';
import {
  DavError,
  DavTransport,
  hrefKey,
  multigetBody,
  NS,
  parseXml,
  readMultiStatus,
  syncCollectionBody,
  type Credentials,
} from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import type { Account, DavServer } from '../servers/stack.js';

const D = (name: string) => ({ ns: NS.DAV, name });
const GETETAG = D('getetag');
const ADDRESS_DATA = { ns: NS.CARDDAV, name: 'address-data' };

function account(server: DavServer, user: string): Account {
  const found = server.accounts.find((a) => a.user === user);
  if (found === undefined) throw new Error(`No account ${user}.`);
  return found;
}

function transportFor(server: DavServer, credentials?: Credentials): DavTransport {
  return new DavTransport({
    base: new URL(server.contextPath, server.origin),
    ...(credentials === undefined ? {} : { credentials }),
    fetch: globalThis.fetch,
    xml: nodeXmlParser,
  });
}

const servers = inject('stack').servers;

it('classifies a refused connection as a network failure (7.4)', async () => {
  const dav = new DavTransport({ base: 'http://127.0.0.1:9/dav/', fetch: globalThis.fetch, xml: nodeXmlParser, timeoutMs: 5000 });
  const error = await dav.propfind('', '0', [D('current-user-principal')]).catch((e: unknown) => e);
  expect((error as DavError).kind).toBe('network');
});

describe.each(servers.map((server) => [server.name, server] as const))('transport against %s', (_name, server) => {
  const alice = account(server, 'alice');
  const contacts = `${alice.addressbookHome}contacts/`;
  const url = (path: string) => new URL(path, server.origin);

  it('finds the principal, matching elements by namespace (R-PROTO-3)', async () => {
    const dav = transportFor(server, { username: alice.user, password: alice.password });
    const status = await dav.propfind('', '0', [D('current-user-principal'), D('resourcetype')]);
    expect(status.responses).toHaveLength(1);
    const principal = status.responses[0]?.hrefs(D('current-user-principal')) ?? [];
    expect(principal.map((href) => hrefKey(href))).toEqual([hrefKey(url(alice.principal))]);
  });

  it('reads home sets from the principal', async () => {
    const dav = transportFor(server, { username: alice.user, password: alice.password });
    const status = await dav.propfind(alice.principal, '0', [
      { ns: NS.CALDAV, name: 'calendar-home-set' },
      { ns: NS.CARDDAV, name: 'addressbook-home-set' },
      D('displayname'),
    ]);
    const [principal] = status.responses;
    expect(principal?.hrefs({ ns: NS.CALDAV, name: 'calendar-home-set' }).map((h) => hrefKey(h))).toEqual([hrefKey(url(alice.calendarHome))]);
    expect(principal?.hrefs({ ns: NS.CARDDAV, name: 'addressbook-home-set' }).map((h) => hrefKey(h))).toEqual([
      hrefKey(url(alice.addressbookHome)),
    ]);
  });

  it('keeps the status of each propstat on a real response (R-PROTO-4)', async () => {
    const dav = transportFor(server, { username: alice.user, password: alice.password });
    const status = await dav.propfind(contacts, '0', [D('displayname'), { ns: 'urn:nymphmist:test', name: 'never-set' }]);
    const [collection] = status.responses;
    expect(collection?.text(D('displayname'))).toBe('Contacts');
    expect(collection?.propStatus({ ns: 'urn:nymphmist:test', name: 'never-set' })).toBe(404);
    expect(collection?.prop({ ns: 'urn:nymphmist:test', name: 'never-set' })).toBeUndefined();
  });

  it('classifies wrong credentials as unauthorized (7.4)', async () => {
    const dav = transportFor(server, { username: alice.user, password: `${alice.password}-wrong` });
    const error = await dav.propfind('', '0', [D('current-user-principal')]).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DavError);
    expect((error as DavError).kind).toBe('unauthorized');
  });

  it('sends a hostile sync token as one value: the server refuses the token, not the XML (R-PROTO-2)', async () => {
    const dav = transportFor(server, { username: alice.user, password: alice.password });
    const token = '</d:sync-token><d:sync-token>&amp; ]]> "\' <!-- x';
    const response = await dav.report(contacts, '1', syncCollectionBody(token, [GETETAG]));
    expect(response.status, response.text).toBe(403);
    const root = parseXml(nodeXmlParser, response.text);
    expect(root.namespaceURI).toBe(NS.DAV);
    expect(root.localName).toBe('error');
    expect(response.text).toContain('valid-sync-token');
  });

  it('sends hostile hrefs as single values: injected markup reaches no other resource (R-PROTO-2)', async () => {
    const dav = transportFor(server, { username: alice.user, password: alice.password });
    const real = `${contacts}contact-v4.vcf`;
    const hostile = [`${contacts}x</d:href><d:href>${real}`, `${contacts}&amp;"'<>.vcf`, `${contacts}]]>.vcf`];
    const response = await dav.report(contacts, '1', multigetBody('addressbook', hostile, [GETETAG, ADDRESS_DATA]));
    expect([207, 400, 404], response.text).toContain(response.status);
    if (response.status === 207) {
      const status = readMultiStatus(parseXml(nodeXmlParser, response.text), response.url);
      const found = status.responses.filter((r) => r.prop(ADDRESS_DATA) !== undefined);
      expect(found).toEqual([]);
    }
    // Control: the same request with the plain href returns the contact.
    const control = dav.multiStatus(await dav.report(contacts, '1', multigetBody('addressbook', [real], [GETETAG, ADDRESS_DATA])));
    expect(control.responses.map((r) => [hrefKey(r.url), r.text(ADDRESS_DATA)?.includes('BEGIN:VCARD')])).toEqual([[hrefKey(url(real)), true]]);
  });
});
