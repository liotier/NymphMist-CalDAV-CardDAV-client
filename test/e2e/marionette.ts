// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Firefox under a finger. WebDriver gives its touches to the page alone; a
// real one first goes through the part of Firefox that scrolls, which decides
// whether the page keeps the finger. Only Firefox's own window utilities can
// send such a touch, and only its Marionette protocol reaches them
// (https://firefox-source-docs.mozilla.org/testing/marionette/Protocol.html).

import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { connect, createServer, type AddressInfo, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface TouchedFirefox {
  readonly goTo: (url: string) => Promise<void>;
  /** Runs the body of a function in the page, with `arguments`. */
  readonly run: <T>(body: string, ...args: readonly unknown[]) => Promise<T>;
  /** Puts the finger down or moves it to a point of the page, or lifts it there. */
  readonly touch: (state: 'down' | 'up', x: number, y: number) => Promise<void>;
  readonly close: () => Promise<void>;
}

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function reach(port: number): Promise<Socket> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await new Promise<Socket>((resolve, reject) => {
        const socket = connect(port, '127.0.0.1', () => { resolve(socket); });
        socket.once('error', reject);
      });
    } catch (error) {
      if (attempt === 120) throw error;
      await pause(250);
    }
  }
}

const TOUCH = `
  const [down, x, y, done] = arguments;
  const { left, top } = gBrowser.selectedBrowser.getBoundingClientRect();
  const screen = (at) => Math.round(at * window.devicePixelRatio);
  const { TOUCH_CONTACT, TOUCH_REMOVE } = windowUtils;
  windowUtils.sendNativeTouchPoint(1, down ? TOUCH_CONTACT : TOUCH_REMOVE, screen(mozInnerScreenX + left + x), screen(mozInnerScreenY + top + y), 1, 90, null);
  setTimeout(done, 0);`;

/** How far a finger may tremble before it scrolls, in inches: as on a phone, where automation allows nothing. */
const PHONE = `
  Services.prefs.setStringPref('apz.touch_start_tolerance', '0.0625');
  arguments[0]();`;

/** Firefox makes no window narrower than 450 pixels. */
export async function touchedFirefox(executablePath: string, { width, height } = { width: 1300, height: 1000 }): Promise<TouchedFirefox> {
  const profile = await mkdtemp(join(tmpdir(), 'nymphmist-touch-'));
  const port = await freePort();
  await writeFile(join(profile, 'user.js'), `user_pref('marionette.port', ${String(port)});\nuser_pref('dom.w3c_touch_events.enabled', 1);\n`);
  const child = spawn(executablePath, ['--headless', '--marionette', '--profile', profile, '--no-remote', 'about:blank'], {
    stdio: 'ignore',
    env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1', MOZ_HEADLESS_WIDTH: String(width), MOZ_HEADLESS_HEIGHT: String(height) },
  });
  const ended = new Promise((resolve) => child.once('exit', resolve));
  const socket = await reach(port);
  const waiting = new Map<number, { readonly resolve: (value: unknown) => void; readonly reject: (error: Error) => void }>();
  let received = Buffer.alloc(0);
  let last = 0;
  // Each message is its length in bytes, a colon and its JSON; the first one only says hello.
  socket.on('data', (data: Buffer) => {
    received = Buffer.concat([received, data]);
    for (;;) {
      const colon = received.indexOf(':');
      const end = colon + 1 + Number(received.subarray(0, Math.max(colon, 0)).toString());
      if (colon < 0 || received.length < end) return;
      const message = JSON.parse(received.subarray(colon + 1, end).toString()) as unknown;
      received = received.subarray(end);
      if (!Array.isArray(message)) continue;
      const [, id, error, result] = message as [number, number, unknown, { readonly value?: unknown } | null];
      const answer = waiting.get(id);
      waiting.delete(id);
      if (error === null) answer?.resolve(result?.value);
      else answer?.reject(new Error(JSON.stringify(error)));
    }
  });
  const send = (command: string, parameters: object): Promise<unknown> =>
    new Promise((resolve, reject) => {
      last += 1;
      waiting.set(last, { resolve, reject });
      const text = JSON.stringify([0, last, command, parameters]);
      // eslint-disable-next-line no-restricted-syntax -- a socket, not a document
      socket.write(`${String(Buffer.byteLength(text))}:${text}`);
    });
  const privileged = async (script: string, args: readonly unknown[]): Promise<void> => {
    await send('Marionette:SetContext', { value: 'chrome' });
    try {
      await send('WebDriver:ExecuteAsyncScript', { script, args });
    } finally {
      await send('Marionette:SetContext', { value: 'content' });
    }
  };
  await send('WebDriver:NewSession', { capabilities: { alwaysMatch: {} } });
  await privileged(PHONE, []);
  return {
    goTo: async (url) => {
      await send('WebDriver:Navigate', { url });
    },
    run: async <T>(script: string, ...args: readonly unknown[]) => (await send('WebDriver:ExecuteScript', { script, args })) as T,
    touch: (state, x, y) => privileged(TOUCH, [state === 'down', x, y]),
    close: async () => {
      socket.destroy();
      child.kill();
      await ended;
      await rm(profile, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
