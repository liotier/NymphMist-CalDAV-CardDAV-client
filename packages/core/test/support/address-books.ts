// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// A server with the address books of one account, which takes writes.

import { basicAuthorization } from '../../src/index.js';
import type { RecordedRequest } from './fake-fetch.js';
import { objectServer } from './object-server.js';
import { ms, ok, requestedHrefs, routes, type Route } from './routes.js';

export const BASE = 'https://dav.example.org/dav/';
export const ORIGIN = 'https://dav.example.org';
export const PASSWORD = 'correct horse battery staple';
export const WRITES = new Set(['PUT', 'DELETE', 'MOVE']);

export const card = (uid: string, name: string, version = '4.0') =>
  [`BEGIN:VCARD`, `VERSION:${version}`, 'PRODID:-//Another client//EN', `UID:${uid}`, `FN:${name}`, 'NOTE:Analyst', 'END:VCARD', ''].join('\r\n');

/** Alice's address books: "contacts", writable and offering vCard 4.0; "shared", read-only; "work", writable, empty, in vCard 3.0. */
export function addressBooks() {
  const server = objectServer();
  server.put('/dav/alice/contacts/ada.vcf', card('ada', 'Ada Lovelace'));
  server.put('/dav/alice/contacts/old.vcf', card('old', 'Old Card', '2.1'));
  server.put('/dav/alice/shared/bob.vcf', card('bob', 'Bob'));
  const state = { password: PASSWORD, refusePut: undefined as number | undefined };
  const inBook = (path: string) => [...server.objects].filter(([key]) => key.startsWith(path) && key !== path);
  const ctag = (path: string) => `<cs:getctag>${inBook(path).map(([, o]) => o.etag).join('|')}</cs:getctag>`;
  const homes = ok(
    '/dav/alice/',
    '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal><card:addressbook-home-set><d:href>/dav/alice/</d:href></card:addressbook-home-set>',
  );
  const v4 = '<card:supported-address-data><card:address-data-type content-type="text/vcard" version="3.0"/><card:address-data-type content-type="text/vcard" version="4.0"/></card:supported-address-data>';
  const readOnly = '<d:current-user-privilege-set><d:privilege><d:read/></d:privilege></d:current-user-privilege-set>';
  const listing = () =>
    ok('/dav/alice/', '<d:resourcetype><d:collection/></d:resourcetype>') +
    ok('/dav/alice/contacts/', `<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><d:displayname>Contacts</d:displayname>${v4}${ctag('/dav/alice/contacts/')}`) +
    ok('/dav/alice/shared/', `<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><d:displayname>Shared</d:displayname>${readOnly}${ctag('/dav/alice/shared/')}`) +
    ok('/dav/alice/work/', `<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><d:displayname>Work</d:displayname>${ctag('/dav/alice/work/')}`);
  const members = (path: string) => () =>
    ms(ok(path, '<d:resourcetype><d:collection/></d:resourcetype>') + inBook(path).map(([key, o]) => ok(key, `<d:getetag>${o.etag}</d:getetag>`)).join(''));
  const multiget: Route = (request) =>
    ms(
      requestedHrefs(request)
        .map((href) => {
          const object = server.objects.get(href);
          return object === undefined ? '' : ok(href, `<d:getetag>${object.etag}</d:getetag><card:address-data>${object.text}</card:address-data>`);
        })
        .join(''),
    );
  const scripted = routes({
    'PROPFIND /dav/': () => ms(ok('/dav/', '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal>')),
    'PROPFIND /dav/alice/': (request) => ms(request.headers.get('Depth') === '0' ? homes : listing()),
    'PROPFIND /dav/alice/contacts/': members('/dav/alice/contacts/'),
    'PROPFIND /dav/alice/shared/': members('/dav/alice/shared/'),
    'PROPFIND /dav/alice/work/': members('/dav/alice/work/'),
    'REPORT /dav/alice/contacts/': multiget,
    'REPORT /dav/alice/shared/': multiget,
    'REPORT /dav/alice/work/': multiget,
  });
  const requests: RecordedRequest[] = [];
  const fetch: typeof globalThis.fetch = async (input, init = {}) => {
    const request: RecordedRequest = {
      url: input instanceof Request ? input.url : String(input),
      method: init.method ?? 'GET',
      headers: new Headers(init.headers),
      body: typeof init.body === 'string' ? init.body : undefined,
      init,
    };
    requests.push(request);
    if (request.headers.get('Authorization') !== basicAuthorization({ username: 'alice', password: state.password })) {
      return new Response('', { status: 401 });
    }
    if (request.method === 'PUT' && state.refusePut !== undefined) return new Response(null, { status: state.refusePut });
    if (request.method === 'GET' || WRITES.has(request.method)) return server.handle(request) ?? new Response(null, { status: 405 });
    return scripted.fetch(input, init);
  };
  return { server, state, fetch, requests };
}
