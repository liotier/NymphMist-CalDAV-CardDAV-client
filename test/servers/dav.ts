// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Minimal WebDAV helpers for seeding and for tests of the server matrix.
// Test code only: the client's transport and XML handling come in M1
// (R-PROTO-1, R-PROTO-2). Values interpolated into XML are escaped.

export interface Credentials {
  readonly user: string;
  readonly password: string;
}

export function basicAuthorization(credentials: Credentials): string {
  return `Basic ${Buffer.from(`${credentials.user}:${credentials.password}`, 'utf8').toString('base64')}`;
}

export interface DavInit {
  readonly method: string;
  readonly credentials?: Credentials;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string;
  readonly redirect?: RequestRedirect;
}

export async function dav(url: string, init: DavInit): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.credentials !== undefined) headers.set('Authorization', basicAuthorization(init.credentials));
  if (init.body !== undefined && !headers.has('Content-Type')) headers.set('Content-Type', 'application/xml; charset=utf-8');
  return fetch(url, {
    method: init.method,
    headers,
    redirect: init.redirect ?? 'manual',
    signal: AbortSignal.timeout(15_000),
    ...(init.body === undefined ? {} : { body: init.body }),
  });
}

const XML_ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const XML_ENTITIES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => XML_ESCAPES[character] ?? character);
}

function unescapeXml(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|apos);/g, (entity, name: string) => XML_ENTITIES[name] ?? entity);
}

/** Text of every element with this local name, whatever its prefix. */
export function elementTexts(xml: string, localName: string): string[] {
  const pattern = new RegExp(`<(?:[A-Za-z][\\w.-]*:)?${localName}(?:\\s[^>]*)?>([^<]*)</(?:[A-Za-z][\\w.-]*:)?${localName}>`, 'g');
  return [...xml.matchAll(pattern)].map((match) => unescapeXml(match[1] ?? ''));
}

/** Every href in a multistatus body, decoded from XML. */
export function hrefs(xml: string): string[] {
  return elementTexts(xml, 'href');
}

export const PROPFIND_HOMES = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="urn:ietf:params:xml:ns:carddav">
  <d:prop><d:current-user-principal/><c:calendar-home-set/><a:addressbook-home-set/></d:prop>
</d:propfind>`;
