// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';

import { afterAll, beforeAll, expect, it } from 'vitest';

import { witness } from './finger/witness.js';

// The witness stands in front of a NymphMist, in reach of a network: it must
// not fetch for a stranger what another machine shows to this one.

const portOf = (server: Server): number => (server.address() as AddressInfo).port;
const named = (name: string): Server => createServer((_, answer) => answer.end(name));
const servers: Server[] = [];

async function listening(server: Server): Promise<number> {
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return portOf(server);
}

let front = 0;
let elsewhere = 0;
beforeAll(async () => {
  const application = await listening(named('the application'));
  elsewhere = await listening(named('another machine'));
  front = await listening(witness(`http://127.0.0.1:${String(application)}`, () => undefined));
});
afterAll(() => {
  for (const server of servers) server.close();
});

const ask = (path: string): Promise<string> =>
  new Promise((done, fail) => {
    request({ host: '127.0.0.1', port: front, path }, (answer) => {
      text(answer).then(done, fail);
    })
      .on('error', fail)
      .end();
  });

it.each(['/config.json', '//ELSEWHERE/secret', 'http://ELSEWHERE/secret', '/\\ELSEWHERE/secret'])('asks the application, and nobody else, for %s', async (path) => {
  expect(await ask(path.replace('ELSEWHERE', `127.0.0.1:${String(elsewhere)}`))).toBe('the application');
});
