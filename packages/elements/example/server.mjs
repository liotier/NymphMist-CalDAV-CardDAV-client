// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What the server of a mail client does for the page beside this file: it
// serves the page, says who the user is, and passes the requests for /dav/
// on with the user's password, which the page never sees. An example, not a
// server to deploy: it has one user, and whoever reaches it is that user.

import { readFile } from 'node:fs/promises';
import { createServer, request as plain } from 'node:http';
import { request as secure } from 'node:https';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** @type {Readonly<Record<string, string>>} */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };

const HEADERS = {
  'Content-Security-Policy': [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "connect-src 'self'",
    "img-src 'self' data: blob:",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "require-trusted-types-for 'script'",
    'trusted-types lit-html nymphmist-xml',
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

/** On what the DAV server sends, which is data and never a page of this origin: no script of it runs, whatever it is. */
const DATA = { ...HEADERS, 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; sandbox" };

/** What a CalDAV or CardDAV request says; the rest is between the browser and this server. */
const PASSED_ON = ['accept', 'content-length', 'content-type', 'depth', 'destination', 'if-match', 'if-none-match', 'overwrite', 'prefer', 'schedule-reply'];

/**
 * What its answer says; the rest is between this server and the DAV server.
 * Its cookies would become those of this site, its security headers would
 * take the place of ours, and with WWW-Authenticate the browser would ask for
 * a password that is none of its business.
 */
const PASSED_BACK = ['allow', 'cache-control', 'content-encoding', 'content-length', 'content-type', 'dav', 'etag', 'last-modified', 'location', 'preference-applied', 'retry-after'];

/**
 * @template T
 * @param {Readonly<Record<string, T | undefined>>} headers
 * @param {readonly string[]} names
 * @returns {Record<string, T>}
 */
const only = (headers, names) => Object.fromEntries(names.flatMap((name) => (headers[name] === undefined ? [] : [[name, headers[name]]])));

/**
 * @param {object} options
 * @param {string} options.pages the folder of the built page
 * @param {URL} options.dav the origin of the DAV server, which answers under /dav/
 * @param {{ readonly name: string, readonly password: string }} options.user
 */
export function mailServer({ pages, dav, user }) {
  const authorization = `Basic ${Buffer.from(`${user.name}:${user.password}`).toString('base64')}`;
  const folder = resolve(pages);
  return createServer((incoming, outgoing) => {
    const target = URL.parse(incoming.url ?? '/', 'http://localhost');
    // Anything may be sent here, and must not stop the server.
    if (target === null) {
      outgoing.writeHead(400, HEADERS).end();
      return;
    }
    const { pathname, search } = target;
    // Another site must not act as the user: neither from its own pages
    // (https://www.w3.org/TR/fetch-metadata/), nor under a name that it
    // makes point here.
    const local = /^(?:localhost|127\.0\.0\.1):\d+$/u.test(incoming.headers.host ?? '');
    const personal = pathname === '/user' || pathname.startsWith('/dav/');
    if (!local || (personal && incoming.headers['sec-fetch-site'] !== 'same-origin')) {
      outgoing.writeHead(403, HEADERS).end();
      return;
    }
    if (pathname === '/user') {
      outgoing.writeHead(200, { ...HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ name: user.name }));
      return;
    }
    if (pathname.startsWith('/dav/')) {
      const send = dav.protocol === 'https:' ? secure : plain;
      const outward = send(new URL(`${pathname}${search}`, dav), { method: incoming.method, headers: { ...only(incoming.headers, PASSED_ON), authorization } }, (answer) => {
        outgoing.writeHead(answer.statusCode ?? 502, { ...only(answer.headers, PASSED_BACK), ...DATA });
        answer.pipe(outgoing);
      });
      outward.on('error', () => {
        if (!outgoing.headersSent) outgoing.writeHead(502, DATA);
        outgoing.end();
      });
      incoming.pipe(outward);
      return;
    }
    // Nothing but the folder of the page, whatever the address is made of.
    const file = resolve(folder, pathname === '/' ? 'index.html' : `.${pathname}`);
    if (!file.startsWith(`${folder}${sep}`)) {
      outgoing.writeHead(404, HEADERS).end();
      return;
    }
    readFile(file).then(
      (body) => outgoing.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body),
      () => outgoing.writeHead(404, HEADERS).end(),
    );
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { NM_DAV = 'http://localhost:8080', NM_USER, NM_PASSWORD, NM_PORT = '8090' } = process.env;
  if (NM_USER === undefined || NM_PASSWORD === undefined) {
    console.error('Give NM_USER and NM_PASSWORD, an account of the server at NM_DAV.');
    process.exit(1);
  }
  mailServer({ pages: fileURLToPath(new URL('dist', import.meta.url)), dav: new URL(NM_DAV), user: { name: NM_USER, password: NM_PASSWORD } }).listen(Number(NM_PORT), '127.0.0.1', () => {
    console.log(`http://localhost:${NM_PORT}/`);
  });
}
