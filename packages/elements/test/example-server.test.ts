// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The server of the example (packages/elements/example), which is there to be
// copied: what it lets through between the page and the DAV server, and what
// it serves. The page itself is tested in test/e2e/embedding.e2e.test.ts.

import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, request, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mailServer } from '../example/server.mjs';

const listen = async (server: Server): Promise<URL> => {
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  return new URL(`http://127.0.0.1:${String((server.address() as AddressInfo).port)}`);
};

describe('the server of the example', () => {
  let directory: string;
  let dav: Server;
  let mail: Server;
  let origin: URL;
  let asked: IncomingHttpHeaders = {};

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'nymphmist-example-'));
    for (const folder of ['pages', 'pages-of-others']) await mkdir(join(directory, folder));
    await writeFile(join(directory, 'pages', 'index.html'), 'the page');
    await writeFile(join(directory, 'secret.txt'), 'secret');
    await writeFile(join(directory, 'pages-of-others', 'secret.txt'), 'secret');
    // A DAV server that has pages, a session and opinions of its own.
    dav = createServer((incoming, outgoing) => {
      asked = incoming.headers;
      outgoing
        .writeHead(207, {
          'Content-Type': 'application/xml; charset=utf-8',
          ETag: '"1"',
          DAV: '1, calendar-access',
          'Set-Cookie': 'session=theirs',
          'Content-Security-Policy': "script-src *",
          'X-Content-Type-Options': 'none',
          'Referrer-Policy': 'unsafe-url',
          'Strict-Transport-Security': 'max-age=0',
          'Clear-Site-Data': '"storage"',
          'Service-Worker-Allowed': '/',
          'WWW-Authenticate': 'Basic realm="theirs"',
        })
        .end('<multistatus xmlns="DAV:"/>');
    });
    mail = mailServer({ pages: join(directory, 'pages'), dav: await listen(dav), user: { name: 'alice', password: 'password' } });
    origin = await listen(mail);
  });
  afterAll(async () => {
    for (const server of [mail, dav]) await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  });

  it('passes back what an answer of the DAV server says, and nothing that would become its own', async () => {
    const answer = await fetch(new URL('/dav/alice/', origin), { method: 'PROPFIND', headers: { 'Sec-Fetch-Site': 'same-origin' } });
    expect(answer.status).toBe(207);
    expect(await answer.text()).toBe('<multistatus xmlns="DAV:"/>');
    // But for what Node.js says of the connection.
    const said = [...answer.headers].filter(([name]) => !['connection', 'date', 'keep-alive', 'transfer-encoding'].includes(name));
    expect(Object.fromEntries(said)).toEqual({
      'content-type': 'application/xml; charset=utf-8',
      etag: '"1"',
      dav: '1, calendar-access',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
    });
  });

  it('passes on what a request says, with the password that the page does not know', async () => {
    await fetch(new URL('/dav/alice/', origin), {
      method: 'PROPFIND',
      headers: { 'Sec-Fetch-Site': 'same-origin', Depth: '1', Cookie: 'mail=ours', Authorization: 'Basic other', 'X-Forwarded-For': '192.0.2.1' },
    });
    expect(asked).toMatchObject({ depth: '1', authorization: `Basic ${Buffer.from('alice:password').toString('base64')}` });
    for (const name of ['cookie', 'x-forwarded-for', 'sec-fetch-site', 'user-agent']) expect(asked, name).not.toHaveProperty(name);
  });

  // Sent as they are written: fetch() would tidy them up first.
  it.each(['/../secret.txt', '/%2E%2E/secret.txt', '/..%2Fsecret.txt', '/..\\secret.txt', '/../pages-of-others/secret.txt', '//secret.txt', '/.', '/index.html/../../secret.txt'])(
    'serves nothing outside the folder of the page: %s',
    async (path) => {
      const answer = await new Promise<{ readonly status: number | undefined; readonly body: string }>((resolve, reject) => {
        request({ hostname: origin.hostname, port: origin.port, path }, (incoming) => {
          let body = '';
          incoming.on('data', (chunk: Buffer) => (body += chunk.toString()));
          incoming.on('end', () => {
            resolve({ status: incoming.statusCode, body });
          });
        })
          .on('error', reject)
          .end();
      });
      expect(answer.body).not.toContain('secret');
      expect([200, 404]).toContain(answer.status);
      if (answer.status === 200) expect(answer.body).toBe('the page');
    },
  );
});
