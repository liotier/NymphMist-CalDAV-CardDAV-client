// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// End-to-end harness (ADR 0010): stock browsers driven through WebDriver
// BiDi by puppeteer-core, against the built application served by the
// reference nginx configuration (test/servers/, started by Vitest).

import { Browser as BrowserName, getInstalledBrowsers } from '@puppeteer/browsers';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer, { type Browser, type BrowserContext, type Page } from 'puppeteer-core';
import { inject } from 'vitest';
import type { DavServer } from '../servers/stack.js';

export const BROWSER_CACHE = fileURLToPath(new URL('../../.cache/browsers', import.meta.url));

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

export interface LaunchOptions {
  /**
   * Chromium only: lift its Local Network Access checks
   * (https://developer.chrome.com/blog/local-network-access). A document
   * served by request interception has no IP address, so Chromium treats it
   * as public and refuses its requests to loopback servers; tests that must
   * serve the document themselves need this. Firefox has no such check.
   */
  readonly withoutLocalNetworkChecks?: boolean;
  /** The zone the browser takes for the computer's: UTC by default, on every machine, since the way to write dates depends on it (5.1). */
  readonly timeZone?: string;
  /** The user prefers a dark theme. */
  readonly dark?: boolean;
  /** The user lets no site keep anything: "Block all cookies", which is about all of its storage. */
  readonly keepsNothing?: boolean;
}

/** Firefox: all cookies, and the storage that goes with them. */
const KEEP_NOTHING = { 'network.cookie.cookieBehavior': 2 } as const;

/** Chromium: a profile whose user has chosen so, removed with the browser. */
async function profileKeepingNothing(): Promise<string> {
  const profile = await mkdtemp(join(tmpdir(), 'nymphmist-profile-'));
  await mkdir(join(profile, 'Default'));
  await writeFile(join(profile, 'Default', 'Preferences'), JSON.stringify({ profile: { default_content_setting_values: { cookies: 2 } } }));
  return profile;
}

export async function launch(target: BrowserTarget, options: LaunchOptions = {}): Promise<Browser> {
  const args: string[] = [];
  if (target.browser === 'chrome') {
    // Chromium refuses to start its sandbox as root, as in some containers.
    if (process.getuid?.() === 0) args.push('--no-sandbox');
    if (options.withoutLocalNetworkChecks === true) args.push('--disable-features=LocalNetworkAccessChecks');
    if (options.dark === true) args.push('--blink-settings=preferredColorScheme=0');
  }
  const profile = options.keepsNothing === true && target.browser === 'chrome' ? await profileKeepingNothing() : undefined;
  const preferences = { ...(options.dark === true ? { 'layout.css.prefers-color-scheme.content-override': 0 } : {}), ...(options.keepsNothing === true ? KEEP_NOTHING : {}) };
  const browser = await puppeteer.launch({
    browser: target.browser,
    executablePath: target.executablePath,
    protocol: 'webDriverBiDi',
    headless: true,
    args,
    ...(target.browser === 'firefox' ? { extraPrefsFirefox: preferences } : {}),
    ...(profile === undefined ? {} : { userDataDir: profile }),
    // File names in UTF-8, as on a desktop: without a locale, as in a container
    // or a CI job, Chromium saves "Comité.vcf" under the name "download".
    env: { ...process.env, LC_CTYPE: 'C.UTF-8', TZ: options.timeZone ?? 'UTC' },
  });
  if (profile !== undefined) browser.process()?.once('exit', () => void rm(profile, { recursive: true, force: true }));
  return browser;
}

/** The reference deployment in front of Radicale, always present. */
export function referenceServer(): DavServer {
  const server = inject('stack').servers.find((s) => s.name === 'radicale');
  if (server === undefined) throw new Error('The server stack has no Radicale.');
  return server;
}

export interface Violation {
  readonly directive: string;
  readonly blocked: string;
  readonly sample: string;
}

declare global {
  interface Window {
    nmViolations?: Violation[];
  }
}

export interface OpenedApplication {
  readonly page: Page;
  /** Uncaught exceptions and console errors, from the first script onwards. */
  readonly errors: readonly string[];
}

export interface OpenOptions {
  /** Runs before navigation, for instance to intercept requests. */
  readonly prepare?: (page: Page) => Promise<void>;
  /** The heading the shell shows once started; "NymphMist" by default. */
  readonly title?: string;
}

/** Opens a page, recording violations and errors from the start, in a browser or one of its contexts. */
export async function openPage(
  browser: Pick<Browser, 'newPage'> | Pick<BrowserContext, 'newPage'>,
  url: string,
  prepare?: OpenOptions['prepare'],
): Promise<OpenedApplication> {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.evaluateOnNewDocument(() => {
    window.nmViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.nmViolations?.push({ directive: event.effectiveDirective, blocked: event.blockedURI, sample: event.sample });
    });
  });
  await prepare?.(page);
  await page.goto(url, { waitUntil: 'load' });
  return { page, errors };
}

/** Opens the application, as `openPage` does, and waits for its title. */
export async function openApplication(...[browser, url, options = {}]: [Parameters<typeof openPage>[0], string, OpenOptions?]): Promise<OpenedApplication> {
  const opened = await openPage(browser, url, options.prepare);
  await opened.page.waitForFunction(
    (title) => document.querySelector('nm-shell')?.shadowRoot?.querySelector('h1')?.textContent === title,
    {},
    options.title ?? 'NymphMist',
  );
  return opened;
}

export async function violations(page: Page): Promise<Violation[]> {
  return page.evaluate(() => window.nmViolations ?? []);
}

/** From now on, the browser gives the page nothing of what it keeps in its database, as when the disk is full or the file is damaged. */
export async function breakDatabase(page: Page): Promise<void> {
  await page.evaluate(() => {
    IDBDatabase.prototype.transaction = () => {
      throw new DOMException('The database is damaged', 'UnknownError');
    };
  });
}
