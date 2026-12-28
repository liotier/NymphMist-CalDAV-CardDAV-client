// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The feed fetcher (specification 8.4, R-SEC-31, ADR 0020): GET / with the
// address of a published calendar in the header Feed-URL gives the calendar.
// It decides neither who may ask nor how it is reached: the web server in
// front of it does. It keeps nothing but the counts of the current minute.

import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { FeedError, type FeedFailure, fetchFeed, readAddress } from './fetch-feed.js';
import type { FeedOptions } from './options.js';

/** The header that names the calendar. Its address often holds a secret, and the target of a request is written in access logs (RFC 9110 section 17.9). */
export const FEED_URL_HEADER = 'Feed-URL';

const STATUS: Readonly<Record<FeedFailure, number>> = {
  address: 400,
  scheme: 403,
  port: 403,
  private: 403,
  unreachable: 502,
  status: 502,
  redirects: 502,
  'too-large': 502,
  'not-a-calendar': 502,
  timeout: 504,
  busy: 503,
};

const MINUTE = 60_000;

/** Counts what each host was asked in the current minute. */
class HostLimit {
  readonly #counts = new Map<string, number>();
  readonly #most: number;
  #minute = 0;

  constructor(most: number) {
    this.#most = most;
  }

  /** Counts one more request to a host; false when it had its share. */
  take(host: string, now: number): boolean {
    const minute = Math.floor(now / MINUTE);
    if (minute !== this.#minute) {
      this.#minute = minute;
      this.#counts.clear();
    }
    const count = this.#counts.get(host) ?? 0;
    if (count >= this.#most) return false;
    this.#counts.set(host, count + 1);
    return true;
  }
}

const one = (value: string | string[] | undefined): string | undefined => (typeof value === 'string' ? value : undefined);

/** Never the address: it may be a secret. */
export type Log = (event: { readonly host: string; readonly outcome: string; readonly bytes: number; readonly ms: number; readonly detail?: string }) => void;

export function createFeedService(options: FeedOptions, log: Log = () => undefined): Server {
  const limit = new HostLimit(options.perMinute);
  let running = 0;

  const answer = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET' }).end();
      return;
    }
    if (request.url === '/health') {
      response.writeHead(204).end();
      return;
    }
    if (request.url !== '/') {
      response.writeHead(404).end();
      return;
    }
    const started = Date.now();
    const stop = new AbortController();
    response.once('close', () => {
      stop.abort();
    });
    let host = '-';
    let bytes = 0;
    let outcome = 'ok';
    let detail: string | undefined;
    running += 1;
    try {
      const address = readAddress(one(request.headers['feed-url']) ?? '');
      host = address.host;
      if (running > options.concurrency || !limit.take(host, started)) throw new FeedError('busy', 'Too many requests');
      const feed = await fetchFeed(address, { etag: request.headers['if-none-match'], lastModified: request.headers['if-modified-since'] }, options, stop.signal);
      if (feed.etag !== undefined) response.setHeader('ETag', feed.etag);
      if (feed.lastModified !== undefined) response.setHeader('Last-Modified', feed.lastModified);
      if (feed.body === undefined) {
        outcome = 'unchanged';
        response.writeHead(304).end();
      } else {
        bytes = feed.body.length;
        response.writeHead(200, { 'Content-Type': `text/calendar${feed.charset === undefined ? '' : `; charset=${feed.charset}`}`, 'Content-Length': bytes }).end(feed.body);
      }
    } catch (error) {
      const failure = error instanceof FeedError ? error : new FeedError('unreachable', String(error));
      outcome = failure.code;
      detail = failure.message;
      if (failure.code === 'busy') response.setHeader('Retry-After', '60');
      const body = JSON.stringify({ error: failure.code, ...(failure.status === undefined ? {} : { status: failure.status }) });
      response.writeHead(STATUS[failure.code], { 'Content-Type': 'application/json' }).end(body);
    } finally {
      running -= 1;
      log({ host, outcome, bytes, ms: Date.now() - started, ...(detail === undefined ? {} : { detail }) });
    }
  };

  return createServer((request, response) => {
    void answer(request, response);
  });
}
