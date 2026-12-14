// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// End-to-end harness (ADR 0010): stock browsers driven through WebDriver
// BiDi by puppeteer-core, against the built application.

import { Browser as BrowserName, getInstalledBrowsers } from '@puppeteer/browsers';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer, { type Browser } from 'puppeteer-core';
import { preview } from 'vite';

export const BROWSER_CACHE = fileURLToPath(new URL('../../.cache/browsers', import.meta.url));
const WEB_ROOT = fileURLToPath(new URL('../../apps/web/', import.meta.url));

export interface BrowserTarget {
  /** For example "firefox esr_153.9.0esr". */
  readonly label: string;
  readonly browser: 'firefox' | 'chrome';
  readonly executablePath: string;
}

/**
 * The browsers installed by `npm run browsers` (or by CI, one per job).
 * `NM_BROWSERS` narrows the set by browser name, for example "firefox".
 */
export async function browserTargets(): Promise<BrowserTarget[]> {
  const wanted = (process.env['NM_BROWSERS'] ?? '').split(',').map((name) => name.trim()).filter(Boolean);
  const installed = await getInstalledBrowsers({ cacheDir: BROWSER_CACHE });
  const targets: BrowserTarget[] = [];
  for (const b of installed) {
    const browser = b.browser === BrowserName.FIREFOX ? 'firefox' : b.browser === BrowserName.CHROME ? 'chrome' : undefined;
    if (browser !== undefined && (wanted.length === 0 || wanted.includes(browser))) {
      targets.push({ label: `${browser} ${b.buildId}`, browser, executablePath: b.executablePath });
    }
  }
  targets.sort((a, b) => a.label.localeCompare(b.label));
  if (targets.length === 0) {
    throw new Error(`No browser installed in ${BROWSER_CACHE}: run "npm run browsers".`);
  }
  return targets;
}

export async function launch(target: BrowserTarget): Promise<Browser> {
  // Chromium refuses to start its sandbox as root, as in some containers.
  const runningAsRoot = process.getuid?.() === 0;
  return puppeteer.launch({
    browser: target.browser,
    executablePath: target.executablePath,
    protocol: 'webDriverBiDi',
    headless: true,
    args: target.browser === 'chrome' && runningAsRoot ? ['--no-sandbox'] : [],
  });
}

export interface RunningServer {
  readonly url: string;
  close(): Promise<void>;
}

/** Serves apps/web/dist with the headers of the reference deployment. */
export async function serveBuiltApplication(): Promise<RunningServer> {
  const server = await preview({
    root: WEB_ROOT,
    configFile: join(WEB_ROOT, 'vite.config.ts'),
    logLevel: 'warn',
    preview: { host: '127.0.0.1', port: 4173, strictPort: false, open: false },
  });
  const url = server.resolvedUrls?.local[0];
  if (url === undefined) {
    await server.close();
    throw new Error('The preview server reported no URL.');
  }
  return { url, close: () => server.close() };
}
