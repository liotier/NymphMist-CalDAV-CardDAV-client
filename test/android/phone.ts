// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Firefox on an Android phone: pages and scripts go through geckodriver, and
// fingers through Android itself, as those of a person do, so that whatever
// stands between the glass and the page has its say.

import { execFile, spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';

const execute = promisify(execFile);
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
const EV_ABS = '3';
const ABS_MT_SLOT = '47';
const ABS_MT_POSITION_X = '53';
const ABS_MT_POSITION_Y = '54';
const ABS_MT_TRACKING_ID = '57';
const ABS_MT_PRESSURE = '58';
const SYN_REPORT = '0 0 0';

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
  }).catch((error: unknown) => {
    driver.kill();
    throw error;
  })) as { readonly sessionId: string };
  const session = `/session/${sessionId}`;
  const run = async <T>(script: string, ...args: readonly unknown[]) => (await ask('POST', `${session}/execute/sync`, { script, args })) as T;
  const glass = await glassOf();
  /** A point of the screen, as the glass tells it. */
  const at = ([x, y]: Point): string[] => [`${EV_ABS} ${ABS_MT_POSITION_X} ${String(Math.round((x * glass.max) / glass.width))}`, `${EV_ABS} ${ABS_MT_POSITION_Y} ${String(Math.round((y * glass.max) / glass.height))}`];
  /** Events of the glass, and milliseconds to wait for. */
  const send = (steps: readonly (readonly string[] | number)[]) =>
    adb('shell', steps.flatMap((step) => (typeof step === 'number' ? [`sleep ${String(step / 1000)}`] : step.map((event) => `sendevent ${glass.path} ${event}`))).join('; '));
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
      const [left, top, ratio] = await run<[number, number, number]>('return [mozInnerScreenX, mozInnerScreenY, devicePixelRatio];');
      return [Math.round((left + x) * ratio), Math.round((top + y) * ratio)];
    },
    slide: async (from, to, rest) => {
      const steps = Array.from({ length: 12 }, (_, i) => [...at([from[0] + ((to[0] - from[0]) * (i + 1)) / 12, from[1] + ((to[1] - from[1]) * (i + 1)) / 12]), SYN_REPORT]);
      await send([
        [`${EV_ABS} ${ABS_MT_SLOT} 0`, `${EV_ABS} ${ABS_MT_TRACKING_ID} ${String((finger += 1))}`, `${EV_ABS} ${ABS_MT_PRESSURE} 1024`, ...at(from), SYN_REPORT],
        rest,
        ...steps,
        [`${EV_ABS} ${ABS_MT_TRACKING_ID} -1`, SYN_REPORT],
      ]);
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
