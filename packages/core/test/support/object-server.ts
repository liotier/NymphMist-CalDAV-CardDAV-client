// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Objects of a DAV server, in memory, with the conditional requests of 3.5:
 * GET, PUT with If-Match or If-None-Match, DELETE with If-Match. Each write
 * gives a new entity tag. Tests change objects behind the client's back
 * with `put` and `remove`, and may hold a request with `before`.
 */

import type { RecordedRequest } from './fake-fetch.js';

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
  handle(request: RecordedRequest): Response | undefined;
}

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
          return new Response(object.text, { status: 200, headers: { ETag: object.etag, 'Content-Type': 'text/vcard; charset=utf-8' } });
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
        default:
          return undefined;
      }
    },
  };
  return server;
}
