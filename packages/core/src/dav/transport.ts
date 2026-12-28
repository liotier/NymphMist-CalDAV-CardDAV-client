// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The transport (R-PROTO-1): every request to a DAV server goes through it,
 * with an injected `fetch`, a timeout, cancellation and a size limit on the
 * response (R-SEC-20). Credentials go pre-emptively to the DAV origin and
 * nowhere else (R-PROTO-6, R-SEC-12); no custom header is sent (R-PROTO-7).
 *
 * The transport returns every HTTP status to its caller: what a status means
 * depends on the operation (a 404 during discovery moves to the next
 * candidate; a 403 on a sync token means "forgotten"). Network failures,
 * timeouts, cancellations and oversized responses throw a `DavError`.
 */

import { DavError, kindForStatus } from './errors.js';
import { readMultiStatus, type MultiStatus } from './multistatus.js';
import { propfindBody } from './requests.js';
import { parseXml, serialiseXml, XmlError, type XmlElementSpec, type XmlName, type XmlNodeLike, type XmlParser } from './xml.js';

export interface Credentials {
  readonly username: string;
  readonly password: string;
}

export interface TransportOptions {
  /** The DAV base. Requests may target its origin only. */
  readonly base: string | URL;
  readonly credentials?: Credentials;
  /** The `fetch` to use: the platform's, or a test double. */
  readonly fetch: typeof fetch;
  /** Parses response bodies as XML (R-PROTO-3). */
  readonly xml: XmlParser;
  /** Default timeout of a request, body included, in milliseconds. */
  readonly timeoutMs?: number;
  /** Largest response body accepted, in bytes. */
  readonly maxResponseBytes?: number;
  /**
   * After a network failure, probe the URL with a `no-cors` request to tell a
   * CORS refusal from an unreachable server (7.4). Default true.
   */
  readonly diagnoseCors?: boolean;
}

/** Standard request headers an operation may set. */
export interface RequestHeaders {
  /** The media type asked for, such as a vCard version (R-DATA-10). */
  readonly Accept?: string;
  readonly 'If-Match'?: string;
  readonly 'If-None-Match'?: string;
  readonly Destination?: string;
  readonly Overwrite?: 'T' | 'F';
  readonly Prefer?: string;
  readonly 'Schedule-Reply'?: 'T' | 'F';
  /** The published calendar that the feed fetcher is asked for (8.4). */
  readonly 'Feed-URL'?: string;
  readonly 'If-Modified-Since'?: string;
}

export interface DavRequest {
  readonly method: string;
  /** Absolute, or relative to the DAV base. */
  readonly url: string | URL;
  readonly depth?: '0' | '1' | 'infinity';
  readonly body?: string;
  readonly contentType?: string;
  readonly headers?: RequestHeaders;
  /** Keep the body as `bytes` too, for a content whose encoding is to be found out. */
  readonly binary?: boolean;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
}

export interface DavResponse {
  readonly method: string;
  /** The URL requested. */
  readonly requestUrl: URL;
  /** The URL that answered, after redirects. */
  readonly url: URL;
  readonly redirected: boolean;
  readonly status: number;
  readonly headers: Headers;
  readonly contentType: string | null;
  readonly text: string;
  /** The body as it came, when the request asked for it (`binary`). */
  readonly bytes?: Uint8Array<ArrayBuffer>;
}

/** 30 seconds: a multiget of 100 objects on a slow server stays well within it. */
export const DEFAULT_TIMEOUT_MS = 30_000;
/** 50 MB, the default import limit of R-DATA-46. */
export const DEFAULT_MAX_RESPONSE_BYTES = 50 * 1000 * 1000;

export class DavTransport {
  /** The DAV base, with a trailing slash. */
  readonly base: URL;
  readonly #options: TransportOptions;
  readonly #authorization: string | undefined;

  constructor(options: TransportOptions) {
    const base = new URL(options.base);
    if (!base.pathname.endsWith('/')) {
      base.pathname += '/';
    }
    base.hash = '';
    base.search = '';
    if (!isSecureOrigin(base)) {
      throw new DavError('refused', 'The DAV base must use HTTPS (plain HTTP is allowed on loopback only)', {
        url: base.href,
      });
    }
    if (base.username !== '' || base.password !== '') {
      throw new DavError('refused', 'The DAV base must not carry credentials', { url: base.origin });
    }
    this.base = base;
    this.#options = options;
    this.#authorization = options.credentials === undefined ? undefined : basicAuthorization(options.credentials);
  }

  /** Resolves a URL against the DAV base and checks that it stays on its origin. */
  resolve(url: string | URL): URL {
    const resolved = new URL(url, this.base);
    resolved.hash = '';
    if (resolved.origin !== this.base.origin) {
      throw new DavError('refused', 'Requests may only target the DAV origin', { url: resolved.href });
    }
    return resolved;
  }

  /** Sends a request and returns the response, whatever its status. */
  async request(request: DavRequest): Promise<DavResponse> {
    const url = this.resolve(request.url);
    const headers = new Headers();
    if (this.#authorization !== undefined) {
      headers.set('Authorization', this.#authorization);
    }
    if (request.depth !== undefined) {
      headers.set('Depth', request.depth);
    }
    if (request.body !== undefined) {
      headers.set('Content-Type', request.contentType ?? 'application/xml; charset=utf-8');
    }
    for (const [name, value] of Object.entries(request.headers ?? {})) {
      if (typeof value === 'string') {
        headers.set(name, value);
      }
    }
    const destination = request.headers?.Destination;
    if (destination !== undefined) {
      // Checked like the request URL, then sent as an absolute path, which
      // RFC 4918 section 8.3 allows: a server behind a proxy may compare the
      // host of a full URL with an address of its own, and refuse it (R-PROTO-34).
      const target = this.resolve(destination);
      headers.set('Destination', `${target.pathname}${target.search}`);
    }

    const timeout = AbortSignal.timeout(request.timeoutMs ?? this.#options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const signal = request.signal === undefined ? timeout : AbortSignal.any([request.signal, timeout]);
    const detail = { url: url.href, method: request.method };

    let response: Response;
    try {
      response = await this.#options.fetch(url, {
        method: request.method,
        headers,
        body: request.body ?? null,
        signal,
        // Cookies of the DAV origin are sent (an authenticating proxy may use
        // them); credentials never go elsewhere. A cross-origin request in
        // this mode cannot raise the browser's authentication dialog
        // (https://fetch.spec.whatwg.org/#http-network-or-cache-fetch, 401).
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'follow',
        referrerPolicy: 'no-referrer',
      });
    } catch (error) {
      throw await this.#failure(error, request.signal, timeout, url, detail);
    }

    // Browsers follow a redirect to another origin, without the credentials
    // (https://fetch.spec.whatwg.org/#http-redirect-fetch): what answers there
    // is not the server that was asked, and is not used (R-SEC-12).
    const answered = URL.parse(response.url) ?? url;
    if (answered.origin !== url.origin) {
      await response.body?.cancel();
      throw new DavError('moved', 'The server redirected the request to another origin', { ...detail, url: answered.href, status: response.status });
    }

    const contentType = response.headers.get('Content-Type');
    let text: string;
    const raw: Uint8Array<ArrayBuffer>[] = [];
    try {
      text = await readBody(response, this.#options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES, contentType, signal, request.binary === true ? raw : undefined);
    } catch (error) {
      if (error instanceof DavError) {
        throw new DavError(error.kind, error.message, { ...detail, status: response.status, contentType });
      }
      throw await this.#failure(error, request.signal, timeout, undefined, detail);
    }

    return {
      method: request.method,
      requestUrl: url,
      url: answered,
      redirected: response.redirected,
      status: response.status,
      headers: response.headers,
      contentType,
      text,
      ...(request.binary === true ? { bytes: joined(raw) } : {}),
    };
  }

  /**
   * `PROPFIND` for the given properties. Returns the multistatus, or throws a
   * `DavError` classified from the status if the server did not answer 207.
   */
  async propfind(
    url: string | URL,
    depth: '0' | '1',
    properties: readonly XmlName[],
    options: { readonly signal?: AbortSignal } = {},
  ): Promise<MultiStatus> {
    const response = await this.request({
      method: 'PROPFIND',
      url,
      depth,
      body: serialiseXml(propfindBody(properties)),
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    });
    return this.multiStatus(response);
  }

  /** `REPORT` with an XML body. Returns the response, whatever its status. */
  report(
    url: string | URL,
    depth: '0' | '1',
    body: XmlElementSpec,
    options: { readonly signal?: AbortSignal } = {},
  ): Promise<DavResponse> {
    return this.request({
      method: 'REPORT',
      url,
      depth,
      body: serialiseXml(body),
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    });
  }

  /**
   * Reads a 207 response as a multistatus. Any other status throws a
   * `DavError` of the matching kind; a body that is not a multistatus throws
   * `unexpected-response` (7.4).
   */
  multiStatus(response: DavResponse): MultiStatus {
    return this.readXml(response, 207, (root) => readMultiStatus(root, response.url));
  }

  /** Reads an XML answer from its root; any other status than `expected`, or a body that is no such document, throws a `DavError`. */
  readXml<T>(response: DavResponse, expected: number, read: (root: XmlNodeLike) => T): T {
    const { url, method, status, contentType, text } = response;
    const detail = { url: url.href, method, status, contentType };
    if (status !== expected) throw new DavError(kindForStatus(status), `${method} answered ${String(status)}`, detail);
    try {
      return read(parseXml(this.#options.xml, text));
    } catch (error) {
      if (error instanceof XmlError) throw new DavError('unexpected-response', error.message, { ...detail, cause: error });
      throw error;
    }
  }

  async #failure(
    error: unknown,
    callerSignal: AbortSignal | undefined,
    timeout: AbortSignal,
    probeUrl: URL | undefined,
    detail: { url: string; method: string },
  ): Promise<DavError> {
    if (callerSignal?.aborted === true) {
      return new DavError('aborted', 'The request was cancelled', { ...detail, cause: error });
    }
    if (timeout.aborted) {
      return new DavError('timeout', 'The server did not answer in time', { ...detail, cause: error });
    }
    if (probeUrl !== undefined && error instanceof TypeError && this.#options.diagnoseCors !== false) {
      if (await this.#reachableWithoutCors(probeUrl)) {
        return new DavError('cors', 'The server refuses requests from this application (CORS)', {
          ...detail,
          cause: error,
        });
      }
    }
    return new DavError('network', 'The server could not be reached', { ...detail, cause: error });
  }

  /**
   * A `no-cors` GET resolves with an opaque response when the server is
   * reachable with a valid certificate; a CORS refusal is then the only
   * remaining cause of the failure (7.4). No credentials are sent.
   */
  async #reachableWithoutCors(url: URL): Promise<boolean> {
    try {
      await this.#options.fetch(url, {
        method: 'GET',
        mode: 'no-cors',
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(this.#options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Whether an origin may receive credentials: HTTPS, or plain HTTP to a
 * loopback host, which browsers also treat as potentially trustworthy
 * (https://w3c.github.io/webappsec-secure-contexts/#is-origin-trustworthy).
 */
export function isSecureOrigin(url: URL): boolean {
  if (url.protocol === 'https:') {
    return true;
  }
  if (url.protocol !== 'http:') {
    return false;
  }
  const host = url.hostname;
  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '[::1]' ||
    /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/u.test(host)
  );
}

/**
 * `Basic` credentials, UTF-8 encoded (RFC 7617 section 2.1). A user name
 * cannot contain a colon (RFC 7617 section 2).
 */
export function basicAuthorization(credentials: Credentials): string {
  if (credentials.username.includes(':')) {
    throw new DavError('refused', 'A user name cannot contain ":" (RFC 7617)');
  }
  const bytes = new TextEncoder().encode(`${credentials.username}:${credentials.password}`);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

/**
 * Reads a body as text, refusing it once it exceeds `limit` bytes (R-SEC-20).
 * The signal is watched here as well as by `fetch`, so that a timeout also
 * ends a body that stalls, whatever the injected `fetch` does with it. The
 * pieces are left in `raw` too when it is given.
 */
async function readBody(response: Response, limit: number, contentType: string | null, signal: AbortSignal, raw?: Uint8Array<ArrayBuffer>[]): Promise<string> {
  const declared = Number(response.headers.get('Content-Length') ?? Number.NaN);
  if (declared > limit) {
    await response.body?.cancel();
    throw new DavError('too-large', `The response exceeds ${String(limit)} bytes`);
  }
  if (response.body === null) {
    return '';
  }
  const decoder = textDecoder(contentType);
  const reader = response.body.getReader();
  let onAbort: (() => void) | undefined;
  const aborted = new Promise<never>((_resolve, reject) => {
    onAbort = () => {
      reject(signal.reason instanceof Error ? signal.reason : new Error('aborted'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
  const parts: string[] = [];
  let total = 0;
  try {
    signal.throwIfAborted();
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), aborted]);
      if (done) {
        break;
      }
      total += value.byteLength;
      if (total > limit) {
        throw new DavError('too-large', `The response exceeds ${String(limit)} bytes`);
      }
      raw?.push(value);
      parts.push(decoder.decode(value, { stream: true }));
    }
  } catch (error) {
    reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    if (onAbort !== undefined) {
      signal.removeEventListener('abort', onAbort);
    }
  }
  parts.push(decoder.decode());
  return parts.join('');
}

function joined(parts: readonly Uint8Array<ArrayBuffer>[]): Uint8Array<ArrayBuffer> {
  const whole = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}

/** A decoder for the charset of a `Content-Type`, UTF-8 when absent or unknown. */
function textDecoder(contentType: string | null): TextDecoder {
  const charset = contentType
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.toLowerCase().startsWith('charset='))
    ?.slice('charset='.length)
    .replaceAll('"', '');
  if (charset !== undefined && charset !== '') {
    try {
      return new TextDecoder(charset);
    } catch {
      // An unknown label: fall back to UTF-8.
    }
  }
  return new TextDecoder('utf-8');
}
