// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Firefox on an Android phone: pages and scripts go through geckodriver, and
// fingers through Android itself, as those of a person do, so that whatever
// stands between the glass and the page has its say.

import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';

const execute = promisify(execFile);
/** Between two reports of the glass, in milliseconds, when the finger goes and when it rests. */
const FRAME = 16;
const TREMBLE = 60;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const PORT = 4488;

/** What geckodriver sets for the sake of other tests, and no phone has: a page that answers a touch at leisure, and a finger that may not tremble. */
const AS_ON_A_PHONE = {
  'remote.prefs.recommended': false,
  'apz.content_response_timeout': 600,
  'apz.touch_start_tolerance': '0.06',
};

export async function adb(...args: readonly string[]): Promise<string> {
  return (await execute('adb', args, { maxBuffer: 1 << 28 })).stdout;
}

/** A point of the glass, in its own pixels. */
export type Point = readonly [x: number, y: number];

export interface Phone {
  readonly goTo: (url: string) => Promise<void>;
  /** Runs the body of a function in the page, with `arguments`. */
  readonly run: <T>(body: string, ...args: readonly unknown[]) => Promise<T>;
  /** Runs the body of a function in Firefox itself. */
  readonly inFirefox: <T>(body: string) => Promise<T>;
  /** A finger that comes down, rests, goes to another point, and leaves. */
  readonly slide: (from: Point, to: Point, rest: number) => Promise<void>;
  /** Where a point of the page is on the glass. */
  readonly onGlass: (x: number, y: number) => Promise<Point>;
  readonly picture: (file: string) => Promise<void>;
  readonly close: () => Promise<void>;
}

/**
 * What the glass of a phone tells the kernel, of a finger and of where it is.
 * https://docs.kernel.org/input/multi-touch-protocol.html
 */
const ABS_MT_SLOT = 47;
const ABS_MT_POSITION_X = 53;
const ABS_MT_POSITION_Y = 54;
const ABS_MT_TRACKING_ID = 57;
const ABS_MT_PRESSURE = 58;

/** What the glass says at once: axes and their values, then the end of the report; as the kernel reads it, a `struct input_event` of 64 bits each. */
function report(...axes: readonly (readonly [code: number, value: number])[]): string {
  const bytes = Buffer.alloc((axes.length + 1) * 24);
  axes.forEach(([code, value], i) => {
    bytes.writeUInt16LE(3, i * 24 + 16); // EV_ABS
    bytes.writeUInt16LE(code, i * 24 + 18);
    bytes.writeInt32LE(value, i * 24 + 20);
  });
  return bytes.toString('base64');
}

/** The glass of the first screen, the size of that screen, and how far its coordinates go. */
async function glassOf(): Promise<{ readonly path: string; readonly max: number; readonly width: number; readonly height: number }> {
  const devices = await adb('shell', 'getevent -p');
  const size = /(\d{1,5})x(\d{1,5})/u.exec(await adb('shell', 'wm size'));
  const found = devices.split(/^add device \d+: /mu).filter((device) => /\b0035\s.*max \d+/u.test(device));
  const first = found.find((device) => device.includes('multi_touch_1"')) ?? found[0];
  const path = first?.split('\n')[0]?.trim();
  const max = /\b0035\s.*?max (\d+)/u.exec(first ?? '')?.[1];
  if (path === undefined || max === undefined || size === null) throw new Error(`No glass among ${devices}`);
  return { path, max: Number(max), width: Number(size[1]), height: Number(size[2]) };
}

/**
 * A new Firefox begins with its welcome, which hides the page until somebody
 * agrees to its terms of use. A test agrees to nothing: the page is opened in
 * the tab that Firefox itself opens during its welcome, to show those terms.
 * https://hg-edge.mozilla.org/releases/mozilla-release/file/tip/mobile/android/fenix/app/src/main/java/org/mozilla/fenix/ext/AllowedDuringOnboardingIntent.kt
 */
const WITHOUT_WELCOME = ['-a', 'android.intent.action.VIEW', '-d', 'about:blank', '--esn', 'android.support.customtabs.extra.SESSION', '--ez', 'org.mozilla.fenix.customtabs.EXTRA_IS_SANDBOX_CUSTOM_TAB', 'true'];

export async function phone(log = ''): Promise<Phone> {
  // An emulated phone that has just started may be too busy for Firefox to answer its driver: nothing has been tested yet.
  for (let attempt = 1; ; attempt++) {
    try {
      return await connect(log);
    } catch (error) {
      if (attempt === 3) throw error;
      console.log(`Firefox did not begin (${String(error)}): once more.`);
      await pause(10_000);
    }
  }
}

async function connect(log: string): Promise<Phone> {
  const driver = spawn('geckodriver', ['--port', String(PORT), '--allow-system-access'], { stdio: 'inherit' });
  const ask = async (method: string, path: string, body?: object): Promise<unknown> => {
    const response = await fetch(`http://127.0.0.1:${String(PORT)}${path}`, { method, signal: AbortSignal.timeout(60_000), ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const { value } = (await response.json()) as { readonly value: unknown };
    if (!response.ok) throw new Error(`${path}: ${JSON.stringify(value)}`);
    return value;
  };
  for (let attempt = 0; ; attempt++) {
    try {
      await ask('GET', '/status');
      break;
    } catch (error) {
      if (attempt === 50) throw error;
      await pause(200);
    }
  }
  // Nothing waits for a driver whose session never began.
  const { sessionId } = (await ask('POST', '/session', {
    capabilities: {
      alwaysMatch: { 'moz:firefoxOptions': { androidPackage: 'org.mozilla.firefox', androidIntentArguments: WITHOUT_WELCOME, prefs: AS_ON_A_PHONE, ...(log === '' ? {} : { env: { MOZ_LOG: log } }) } },
    },
  }).catch(async (error: unknown) => {
    // Another one takes its place, at the same port.
    const gone = once(driver, 'exit');
    driver.kill();
    await gone;
    throw error;
  })) as { readonly sessionId: string };
  const session = `/session/${sessionId}`;
  const run = async <T>(script: string, ...args: readonly unknown[]) => (await ask('POST', `${session}/execute/sync`, { script, args })) as T;
  const glass = await glassOf();
  /** A point of the screen, as the glass tells it. */
  const at = ([x, y]: Point): [number, number][] => [[ABS_MT_POSITION_X, Math.round((x * glass.max) / glass.width)], [ABS_MT_POSITION_Y, Math.round((y * glass.max) / glass.height)]];
  /** Reports of the glass, and milliseconds to wait for. */
  const send = (steps: readonly (string | number)[]) =>
    adb('shell', [`exec 3>${glass.path}`, ...steps.map((step) => (typeof step === 'number' ? `sleep ${String(step / 1000)}` : `echo ${step} | base64 -d >&3`))].join('; '));
  let finger = 0;
  return {
    goTo: async (url) => {
      await ask('POST', `${session}/url`, { url });
    },
    run,
    inFirefox: async <T>(script: string) => {
      await ask('POST', `${session}/moz/context`, { context: 'chrome' });
      try {
        return (await ask('POST', `${session}/execute/sync`, { script, args: [] })) as T;
      } finally {
        await ask('POST', `${session}/moz/context`, { context: 'content' });
      }
    },
    onGlass: async (x, y) => {
      // What is seen of the page may be a part of it, smaller than it is.
      const [left, top, ratio, scale, fromLeft, fromTop] = await run<[number, number, number, number, number, number]>(
        'const { scale, offsetLeft, offsetTop } = visualViewport; return [mozInnerScreenX, mozInnerScreenY, devicePixelRatio, scale, offsetLeft, offsetTop];',
      );
      return [Math.round((left + (x - fromLeft) * scale) * ratio), Math.round((top + (y - fromTop) * scale) * ratio)];
    },
    slide: async (from, to, rest) => {
      // One that does not rest swipes: on a runner that is short of time, thirty steps would take so long that it rests all the same.
      const STEPS = rest === 0 ? 8 : 30;
      // No hand is still: a pixel or two of the screen, which are less than one of the page.
      const tremble = Array.from({ length: Math.floor(rest / TREMBLE) }, (_, i) => [TREMBLE, report(...at([from[0] + (i % 3) - 1, from[1] + (i % 2) * 2]))]).flat();
      const way = Array.from({ length: STEPS }, (_, i) => [FRAME, report(...at([from[0] + ((to[0] - from[0]) * (i + 1)) / STEPS, from[1] + ((to[1] - from[1]) * (i + 1)) / STEPS]))]).flat();
      await send([report([ABS_MT_SLOT, 0], [ABS_MT_TRACKING_ID, (finger += 1)], [ABS_MT_PRESSURE, 1024], ...at(from)), ...tremble, ...way, FRAME, report([ABS_MT_TRACKING_ID, -1])]);
      await pause(500);
    },
    picture: async (file) => {
      const { stdout } = await execute('adb', ['exec-out', 'screencap', '-p'], { encoding: 'buffer', maxBuffer: 1 << 28 });
      await writeFile(file, stdout);
    },
    close: async () => {
      try {
        await ask('DELETE', session);
      } finally {
        driver.kill();
      }
    },
  };
}
