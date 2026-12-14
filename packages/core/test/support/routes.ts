// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/** A scripted DAV server: handlers keyed by method and path. */

import { fakeFetch, type FakeFetch, type RecordedRequest } from './fake-fetch.js';

export type Route = (request: RecordedRequest, signal: AbortSignal | undefined) => Response | Promise<Response>;

export function routes(table: Readonly<Record<string, Route>>): FakeFetch {
  return fakeFetch((request, signal) => {
    const key = `${request.method} ${new URL(request.url).pathname}`;
    const route = table[key];
    return route === undefined ? new Response(`no route for ${key}`, { status: 404 }) : route(request, signal);
  });
}

/** A 207 response around the given `<d:response>` elements. */
export function ms(inner: string, syncToken?: string): Response {
  const token = syncToken === undefined ? '' : `<d:sync-token>${syncToken}</d:sync-token>`;
  return new Response(
    `<?xml version="1.0" encoding="utf-8"?><d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:card="urn:ietf:params:xml:ns:carddav" xmlns:cs="http://calendarserver.org/ns/" xmlns:i="http://apple.com/ns/ical/">${inner}${token}</d:multistatus>`,
    { status: 207, headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
}

/** A `<d:response>` with one successful propstat. */
export function ok(href: string, props: string): string {
  return `<d:response><d:href>${href}</d:href><d:propstat><d:prop>${props}</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`;
}

/** A `<d:response>` carrying only a status. */
export function gone(href: string, status = 404): string {
  return `<d:response><d:href>${href}</d:href><d:status>HTTP/1.1 ${String(status)} X</d:status></d:response>`;
}

/** The hrefs a multiget body asks for. */
export function requestedHrefs(request: RecordedRequest): string[] {
  return [...(request.body ?? '').matchAll(/<d:href>([^<]*)<\/d:href>/gu)].map((match) => match[1] ?? '');
}
