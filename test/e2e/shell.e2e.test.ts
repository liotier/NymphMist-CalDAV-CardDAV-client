// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M2: the shell starts from config.json (7.6) and stops with an explicit,
// localised message when the configuration cannot be used (R-SIGN-1,
// R-UX-20), or when the browser is too old (R-QA-3).

import { readFileSync } from 'node:fs';
import type { Browser, Page } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';

const targets = await browserTargets();
const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { readonly version: string };
const applicationUrl = `${referenceServer().origin}/`;

/** Answers the application's request for config.json with `body`. */
function serveConfig(body: string, status = 200): (page: Page) => Promise<void> {
  return async (page) => {
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/config.json') {
        void request.respond({ status, contentType: 'application/json', body });
      } else {
        void request.continue();
      }
    });
  };
}

interface Screen {
  readonly alert: string[];
  readonly details: string[];
  readonly sourceLink: string | null;
  readonly sourceText: string;
}

/** The visible texts of the shell, without the invisible bidi isolates. */
async function screen(page: Page): Promise<Screen> {
  return page.evaluate(() => {
    const root = document.querySelector('nm-shell')?.shadowRoot;
    const clean = (text: string | null | undefined) =>
      (text ?? '').replaceAll(String.fromCodePoint(0x2068), '').replaceAll(String.fromCodePoint(0x2069), '').trim();
    const texts = (selector: string) => [...(root?.querySelectorAll(selector) ?? [])].map((node) => clean(node.textContent));
    const anchor = root?.querySelector('nm-source-link')?.shadowRoot?.querySelector('a');
    return { alert: texts('.alert p'), details: texts('details p, details li'), sourceLink: anchor?.href ?? null, sourceText: clean(anchor?.textContent) };
  });
}

const FAILED = [
  'This site is not set up correctly, so the application cannot start.',
  'Please tell the administrator of this site; the details below will help them.',
];

/** Makes the browser one of those that do not have these functions yet, before any script of the page. */
function without(...missing: readonly string[]): (page: Page) => Promise<void> {
  return async (page) => {
    await page.evaluateOnNewDocument((names: readonly string[]) => {
      for (const name of names) {
        const path = name.split('.');
        const key = path.pop() ?? '';
        Reflect.deleteProperty(path.reduce<object>((holder, step) => Reflect.get(holder, step) as object, globalThis), key);
      }
    }, missing);
  };
}

describe.each(targets)('$label', (target) => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launch(target);
  });
  afterAll(async () => {
    await browser.close();
  });

  it('takes the title and the source link from the configuration, and says its version (7.6, R-SIGN-21)', async () => {
    const config = {
      dav: { mode: 'pinned', base: '/dav/' },
      sourceUrl: 'https://source.example/nymphmist-modified.tar.gz',
      branding: { title: 'Agenda' },
    };
    const { page, errors } = await openApplication(browser, applicationUrl, { prepare: serveConfig(JSON.stringify(config)), title: 'Agenda' });
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-source-link') !== null);
    expect(await screen(page)).toEqual({ alert: [], details: [], sourceLink: 'https://source.example/nymphmist-modified.tar.gz', sourceText: `Source code (${version})` });
    const accessibility = await page.$eval('nm-shell >>> footer > p > a', (link) => [link.textContent, link.href]);
    expect(accessibility).toEqual(['Accessibility', 'https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/blob/main/ACCESSIBILITY.md']);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('can be installed as an application with a window of its own (8.1)', async () => {
    const { page, errors } = await openApplication(browser, applicationUrl);
    const manifest = await page.evaluate(async () => {
      const response = await fetch(document.querySelector<HTMLLinkElement>('link[rel="manifest"]')?.href ?? '');
      return { type: response.headers.get('Content-Type'), content: (await response.json()) as Record<string, unknown> };
    });
    expect(manifest).toMatchObject({ type: 'application/json', content: { name: 'NymphMist', start_url: './', scope: './', display: 'standalone' } });
    if (target.browser === 'chrome') {
      const client = await page.createCDPSession();
      expect((await client.send('Page.getAppManifest')).errors).toEqual([]);
      expect((await client.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);
    }
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
    await page.close();
  });

  it.each([
    [
      'lists every problem of an invalid configuration',
      serveConfig(JSON.stringify({ dav: { mode: 'open', base: '/dav/' }, sourceURL: 'https://source.example/' })),
      [
        `The configuration file ${applicationUrl}config.json has errors:`,
        'sourceURL: unknown setting; check its spelling.',
        'dav.base: unknown setting; check its spelling.',
        'dav.servers: this setting is required.',
        'sourceUrl: this setting is required.',
      ],
    ],
    [
      'reports a configuration that is not JSON',
      serveConfig('{"dav": '),
      [`The configuration file ${applicationUrl}config.json is not valid JSON.`],
    ],
    [
      'reports a configuration that cannot be loaded',
      serveConfig('', 404),
      [`The configuration file ${applicationUrl}config.json could not be loaded: the server answered with HTTP status 404.`],
    ],
  ])('%s, and stops (R-SIGN-1)', async (_name, prepare, details) => {
    const { page, errors } = await openApplication(browser, applicationUrl, { prepare });
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('.alert') !== null);
    expect(await screen(page)).toEqual({ alert: FAILED, details, sourceLink: null, sourceText: '' });
    expect(await violations(page)).toEqual([]);
    // The 404 is a resource error the browser logs; nothing else may be.
    expect(errors.filter((error) => !error.includes('404'))).toEqual([]);
    await page.close();
  });

  it.each([
    ['Chromium 143', ['Temporal'], []],
    ['Firefox 152', ['Intl.Locale.prototype.getWeekInfo', 'Intl.Locale.prototype.getTimeZones'], []],
    // It cannot read the configuration either, hence has no link to the source.
    ['Firefox 115', ['Temporal', 'Intl.Locale.prototype.getWeekInfo', 'Intl.Locale.prototype.getTimeZones'], ['URL.parse']],
  ])('says that a browser with the gaps of %s is too old, in place of the sign-in form (R-QA-3, R-SIGN-1)', async (_name, missing, others) => {
    const { page, errors } = await openApplication(browser, applicationUrl, { prepare: without(...missing, ...others) });
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('.alert') !== null);
    const { alert, details, sourceText } = await screen(page);
    expect(alert).toEqual([
      'This browser is too old, so the application cannot start.',
      'Please update it. The application needs Firefox 153, Chrome or Edge 144, Safari 27.3, or a later version.',
    ]);
    expect(details).toEqual(['This browser lacks:', ...missing]);
    // What a report needs: the version is there all the same (R-SIGN-21).
    expect(sourceText).toBe(others.length === 0 ? `Source code (${version})` : '');
    expect(await page.$('nm-shell >>> nm-sign-in')).toBeNull();
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
    await page.close();
  });
});
