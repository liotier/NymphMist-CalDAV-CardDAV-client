// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Objects of a DAV server, in memory, with the conditional requests of 3.5:
 * GET, PUT with If-Match or If-None-Match, DELETE with If-Match, MOVE with
 * If-Match and Overwrite (RFC 4918 section 9.9; a moved object keeps its
 * entity tag, as on Radicale), and multiget reports. Each other write gives
 * a new entity tag. Tests change objects behind the client's back with `put`
 * and `remove`, and may hold a request with `before`.
 */

import type { RecordedRequest } from './fake-fetch.js';
import { gone, ms, ok, requestedHrefs } from './routes.js';

export interface ObjectServer {
  /** Texts by path. */
  readonly objects: Map<string, { text: string; etag: string }>;
  /** Stores a text as another client would; returns its entity tag. */
  put(path: string, text: string): string;
  remove(path: string): void;
  /** Runs before each request is answered: another client writing meanwhile, or a failure. */
  before: ((request: RecordedRequest) => Response | undefined) | undefined;
  /** Answers GET with this status instead, once per entry. */
  readonly failGets: number[];
  /** What a proxy makes of the entity tag in the header of a GET. */
  alterTag: ((etag: string) => string) | undefined;
  handle(request: RecordedRequest): Response | undefined;
}

const escaped = (text: string): string => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function objectServer(): ObjectServer {
  let counter = 0;
  const objects = new Map<string, { text: string; etag: string }>();
  const server: ObjectServer = {
    objects,
    put(path, text) {
      counter += 1;
      const etag = `"v${String(counter)}"`;
      objects.set(path, { text, etag });
      return etag;
    },
    remove(path) {
      objects.delete(path);
    },
    before: undefined,
    failGets: [],
    alterTag: undefined,
    handle(request) {
      const path = new URL(request.url).pathname;
      const early = server.before?.(request);
      if (early !== undefined) return early;
      const object = objects.get(path);
      const ifMatch = request.headers.get('If-Match');
      const ifNoneMatch = request.headers.get('If-None-Match');
      switch (request.method) {
        case 'GET': {
          const failure = server.failGets.shift();
          if (failure !== undefined) return new Response('failed', { status: failure });
          if (object === undefined) return new Response('not found', { status: 404 });
          const etag = server.alterTag?.(object.etag) ?? object.etag;
          return new Response(object.text, { status: 200, headers: { ETag: etag, 'Content-Type': 'text/vcard; charset=utf-8' } });
        }
        case 'REPORT': {
          const data = /multiget/u.exec(request.body ?? '') === null ? undefined : (request.body ?? '').includes('addressbook-multiget') ? 'card:address-data' : 'c:calendar-data';
          if (data === undefined) return undefined;
          const answers = requestedHrefs(request).map((href) => {
            const found = objects.get(new URL(href, request.url).pathname);
            return found === undefined ? gone(href) : ok(href, `<d:getetag>${escaped(found.etag)}</d:getetag><${data}>${escaped(found.text)}</${data}>`);
          });
          return ms(answers.join(''));
        }
        case 'PUT': {
          if (ifNoneMatch === '*' && object !== undefined) return new Response(null, { status: 412 });
          if (ifMatch !== null && object?.etag !== ifMatch) return new Response(null, { status: 412 });
          const created = object === undefined;
          server.put(path, request.body ?? '');
          return new Response(null, { status: created ? 201 : 204 });
        }
        case 'DELETE': {
          if (object === undefined) return new Response(null, { status: 404 });
          if (ifMatch !== null && object.etag !== ifMatch) return new Response(null, { status: 412 });
          objects.delete(path);
          return new Response(null, { status: 204 });
        }
        case 'MOVE': {
          if (object === undefined) return new Response(null, { status: 404 });
          if (ifMatch !== null && object.etag !== ifMatch) return new Response(null, { status: 412 });
          const destination = request.headers.get('Destination');
          if (destination === null) return new Response(null, { status: 400 });
          const to = new URL(destination, request.url).pathname;
          const existed = objects.has(to);
          // RFC 4918 section 10.6: no Overwrite header means "T".
          if (existed && request.headers.get('Overwrite') === 'F') return new Response(null, { status: 412 });
          objects.delete(path);
          objects.set(to, object);
          return new Response(null, { status: existed ? 204 : 201 });
        }
        default:
          return undefined;
      }
    },
  };
  return server;
}
