// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import {
  basicAuthorization,
  childElements,
  childNamed,
  DavError,
  DavTransport,
  isSecureOrigin,
  NS,
  parseXml,
  type DavErrorKind,
  type TransportOptions,
} from '../../src/index.js';
import { fakeFetch, multistatus, redirectedResponse, untilAborted, type Handler } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';

const D = (name: string) => ({ ns: NS.DAV, name });
const BASE = 'https://dav.example.org/dav/';

function transport(handler: Handler, options: Partial<TransportOptions> = {}) {
  const fake = fakeFetch(handler);
  const dav = new DavTransport({
    base: BASE,
    credentials: { username: 'alice', password: 'secret' },
    fetch: fake.fetch,
    xml: nodeXmlParser,
    ...options,
  });
  return { dav, requests: fake.requests };
}

async function failure(promise: Promise<unknown>): Promise<DavError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DavError) {
      return error;
    }
    throw error;
  }
  throw new Error('expected a DavError');
}

async function kindOf(promise: Promise<unknown>): Promise<DavErrorKind> {
  return (await failure(promise)).kind;
}

describe('requests (R-PROTO-1, R-PROTO-6, R-PROTO-7)', () => {
  it('sends Basic credentials pre-emptively, and no header beyond the standard ones', async () => {
    const { dav, requests } = transport(() => multistatus(''));
    await dav.propfind('', '0', [D('current-user-principal')]);
    const [request] = requests;
    expect(request?.url).toBe(BASE);
    expect(request?.method).toBe('PROPFIND');
    expect(request?.headers.get('Authorization')).toBe(`Basic ${btoa('alice:secret')}`);
    expect(request?.headers.get('Depth')).toBe('0');
    expect(request?.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
    expect([...(request?.headers.keys() ?? [])].sort()).toEqual(['authorization', 'content-type', 'depth']);
    expect(request?.init.cache).toBe('no-store');
    expect(request?.init.credentials).toBe('same-origin');
  });

  it('encodes credentials as UTF-8 (RFC 7617)', () => {
    const header = basicAuthorization({ username: `${String.fromCodePoint(0xe9)}lise`, password: 'mot de passe' });
    const decoded = new TextDecoder().decode(Uint8Array.from(atob(header.slice('Basic '.length)), (c) => c.charCodeAt(0)));
    expect(decoded).toBe(`${String.fromCodePoint(0xe9)}lise:mot de passe`);
  });

  it('refuses a user name containing a colon', () => {
    expect(() => basicAuthorization({ username: 'a:b', password: 'x' })).toThrow(DavError);
  });

  it('builds a PROPFIND body naming each property in its namespace', async () => {
    const { dav, requests } = transport(() => multistatus(''));
    await dav.propfind('alice/', '1', [D('resourcetype'), { ns: NS.CARDDAV, name: 'addressbook-home-set' }]);
    const root = parseXml(nodeXmlParser, requests[0]?.body ?? '');
    expect(root.localName).toBe('propfind');
    const prop = childNamed(root, D('prop'));
    expect(prop === undefined ? [] : childElements(prop).map((e) => [e.namespaceURI, e.localName])).toEqual([
      [NS.DAV, 'resourcetype'],
      [NS.CARDDAV, 'addressbook-home-set'],
    ]);
    expect(requests[0]?.url).toBe('https://dav.example.org/dav/alice/');
  });

  it('sends no Authorization header without credentials', async () => {
    const fake = fakeFetch(() => new Response('', { status: 401 }));
    const dav = new DavTransport({ base: BASE, fetch: fake.fetch, xml: nodeXmlParser });
    expect((await dav.request({ method: 'OPTIONS', url: '' })).status).toBe(401);
    expect(fake.requests[0]?.headers.has('Authorization')).toBe(false);
  });

  it('adds a trailing slash to the base', () => {
    const { dav } = transport(() => multistatus(''), { base: 'https://dav.example.org/dav' });
    expect(dav.base.href).toBe(BASE);
  });
});

describe('where credentials may go (R-PROTO-6, R-SEC-12)', () => {
  it.each([
    ['https://dav.example.org/', true],
    ['http://localhost:5232/', true],
    ['http://app.localhost/', true],
    ['http://127.0.0.1:8080/', true],
    ['http://127.1/', true],
    ['http://[::1]:8080/', true],
    ['http://dav.example.org/', false],
    ['http://192.168.1.10/', false],
    ['http://localhost.example.org/', false],
    ['http://[::2]/', false],
    ['ftp://dav.example.org/', false],
  ])('%s is %s', (url, secure) => {
    expect(isSecureOrigin(new URL(url))).toBe(secure);
  });

  it('refuses a plain HTTP base outside loopback', () => {
    expect(() => transport(() => multistatus(''), { base: 'http://dav.example.org/dav/' })).toThrow(DavError);
  });

  it('refuses a base carrying credentials', () => {
    expect(() => transport(() => multistatus(''), { base: 'https://alice:secret@dav.example.org/dav/' })).toThrow(DavError);
  });

  it.each([
    ['another host', 'https://evil.example.org/dav/'],
    ['another scheme', 'http://dav.example.org/dav/'],
    ['another port', 'https://dav.example.org:8443/dav/'],
    ['a protocol-relative URL', '//evil.example.org/dav/'],
  ])('never sends a request to %s', async (_label, url) => {
    const { dav, requests } = transport(() => multistatus(''));
    expect(await kindOf(dav.request({ method: 'PROPFIND', url }))).toBe('refused');
    expect(requests).toHaveLength(0);
  });

  it('refuses a Destination on another origin, and sends one on the DAV origin as an absolute path (RFC 4918 8.3, R-PROTO-34)', async () => {
    const { dav, requests } = transport(() => new Response(null, { status: 201 }));
    const move = dav.request({ method: 'MOVE', url: 'a.vcf', headers: { Destination: 'https://evil.example.org/a.vcf' } });
    expect(await kindOf(move)).toBe('refused');
    expect(requests).toHaveLength(0);
    await dav.request({ method: 'MOVE', url: 'alice/a.vcf', headers: { Destination: '/dav/alice/b/a.vcf', Overwrite: 'F' } });
    expect(requests[0]?.headers.get('Destination')).toBe('/dav/alice/b/a.vcf');
    expect(requests[0]?.headers.get('Overwrite')).toBe('F');
  });
});

describe('timeouts, cancellation and size limits (R-SEC-20)', () => {
  it('times out a request the server never answers', async () => {
    const { dav } = transport((_request, signal) => untilAborted(signal), { timeoutMs: 20 });
    expect(await kindOf(dav.request({ method: 'PROPFIND', url: '' }))).toBe('timeout');
  });

  it('times out a body that never ends', async () => {
    const { dav } = transport(
      () => new Response(new ReadableStream({ start: (controller) => { controller.enqueue(new TextEncoder().encode('<d:multistatus')); } }), { status: 207 }),
      { timeoutMs: 30 },
    );
    expect(await kindOf(dav.request({ method: 'PROPFIND', url: '', timeoutMs: 30 }))).toBe('timeout');
  });

  it('reports a cancellation by the caller as such', async () => {
    const { dav } = transport((_request, signal) => untilAborted(signal));
    const controller = new AbortController();
    const pending = dav.request({ method: 'PROPFIND', url: '', signal: controller.signal });
    controller.abort();
    expect(await kindOf(pending)).toBe('aborted');
  });

  it('refuses a response whose declared length exceeds the limit', async () => {
    const { dav } = transport(() => new Response('x'.repeat(10), { status: 207, headers: { 'Content-Length': '2000' } }), {
      maxResponseBytes: 1000,
    });
    const error = await failure(dav.request({ method: 'PROPFIND', url: '' }));
    expect(error.kind).toBe('too-large');
    expect(error.status).toBe(207);
  });

  it('stops reading a body once it exceeds the limit', async () => {
    let pulled = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull: (controller) => {
        pulled += 1;
        controller.enqueue(new Uint8Array(512));
      },
    });
    const { dav } = transport(() => new Response(endless, { status: 207 }), { maxResponseBytes: 4096 });
    expect(await kindOf(dav.request({ method: 'PROPFIND', url: '' }))).toBe('too-large');
    expect(pulled).toBeLessThan(20);
  });
});

describe('error classification (7.4)', () => {
  it('reports a CORS refusal when a no-cors probe reaches the server', async () => {
    const { dav, requests } = transport((request) => {
      if (request.init.mode === 'no-cors') {
        return new Response(null, { status: 200 });
      }
      throw new TypeError('Failed to fetch');
    });
    expect(await kindOf(dav.request({ method: 'PROPFIND', url: '' }))).toBe('cors');
    expect(requests[1]?.init.mode).toBe('no-cors');
    expect(requests[1]?.init.credentials).toBe('omit');
    expect(requests[1]?.headers.has('Authorization')).toBe(false);
  });

  it('reports an unreachable server when the probe fails too', async () => {
    const { dav } = transport(() => {
      throw new TypeError('Failed to fetch');
    });
    expect(await kindOf(dav.request({ method: 'PROPFIND', url: '' }))).toBe('network');
  });

  it('does not probe when diagnosis is off', async () => {
    const { dav, requests } = transport(
      () => {
        throw new TypeError('Failed to fetch');
      },
      { diagnoseCors: false },
    );
    expect(await kindOf(dav.request({ method: 'PROPFIND', url: '' }))).toBe('network');
    expect(requests).toHaveLength(1);
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not-found'],
    [405, 'not-supported'],
    [409, 'conflict'],
    [412, 'precondition-failed'],
    [500, 'server-error'],
    [502, 'server-error'],
    [200, 'unexpected-status'],
    [302, 'unexpected-status'],
  ] as const)('classifies a multistatus request answered %i as %s', async (status, kind) => {
    const { dav } = transport(() => new Response('<html/>', { status, headers: { 'Content-Type': 'text/html' } }));
    const error = await failure(dav.propfind('', '0', [D('resourcetype')]));
    expect(error.kind).toBe(kind);
    expect(error.status).toBe(status);
    expect(error.contentType).toBe('text/html');
    expect(error.url).toBe(BASE);
  });

  it.each([
    ['HTML', '<html><body>Welcome</body></html>'],
    ['malformed XML', '<d:multistatus xmlns:d="DAV:"><d:response>'],
    ['another root element', '<d:error xmlns:d="DAV:"/>'],
    ['a document type declaration', '<!DOCTYPE d:multistatus><d:multistatus xmlns:d="DAV:"/>'],
    ['an empty body', ''],
  ])('reports a 207 carrying %s as an unexpected response', async (_label, body) => {
    const { dav } = transport(() => new Response(body, { status: 207 }));
    expect(await kindOf(dav.propfind('', '0', [D('resourcetype')]))).toBe('unexpected-response');
  });
});

describe('responses', () => {
  it('resolves hrefs against the URL that answered, after a redirect', async () => {
    const body = '<d:multistatus xmlns:d="DAV:"><d:response><d:href>principal/</d:href><d:status>HTTP/1.1 200 OK</d:status></d:response></d:multistatus>';
    const { dav } = transport(() => redirectedResponse(body, { status: 207 }, 'https://dav.example.org/dav/alice/'));
    const status = await dav.propfind('/.well-known/carddav', '0', [D('current-user-principal')]);
    expect(status.responses[0]?.url.href).toBe('https://dav.example.org/dav/alice/principal/');
  });

  it('decodes the body in the charset the server declares', async () => {
    const latin1 = Uint8Array.from([0x63, 0x61, 0x66, 0xe9]);
    const { dav } = transport(() => new Response(latin1, { status: 200, headers: { 'Content-Type': 'text/plain; charset="ISO-8859-1"' } }));
    expect((await dav.request({ method: 'GET', url: 'x' })).text).toBe(`caf${String.fromCodePoint(0xe9)}`);
  });

  it('falls back to UTF-8 for an unknown charset', async () => {
    const { dav } = transport(() => new Response('café', { status: 200, headers: { 'Content-Type': 'text/plain; charset=x-unknown' } }));
    expect((await dav.request({ method: 'GET', url: 'x' })).text).toBe(`caf${String.fromCodePoint(0xe9)}`);
  });

  it('returns every status to the caller of a plain request', async () => {
    const { dav } = transport(() => new Response('<d:error xmlns:d="DAV:"><d:valid-sync-token/></d:error>', { status: 403 }));
    const response = await dav.report('alice/contacts/', '1', { ns: NS.DAV, name: 'sync-collection' });
    expect(response.status).toBe(403);
    expect(response.text).toContain('valid-sync-token');
  });
});
