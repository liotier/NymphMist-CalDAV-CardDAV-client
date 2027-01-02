// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M2: the shell starts from config.json (7.6) and stops with an explicit,
// localised message when the configuration cannot be used (R-SIGN-1,
// R-UX-20), or when the browser is too old (R-QA-3). Whatever else fails as
// it starts is said too, and a browser that keeps nothing is no failure.

import { readFileSync } from 'node:fs';
import type { Browser, Page } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { refreshed } from './contact-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { prepare as recording, submitForm } from './sign-in-helpers.js';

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

  it('does not wait for ever for a configuration that does not come (7.6)', async () => {
    const { page } = await openApplication(browser, applicationUrl, {
      prepare: async (page) => {
        // The thirty seconds of the application, sooner.
        await page.evaluateOnNewDocument(() => {
          const timeout = AbortSignal.timeout.bind(AbortSignal);
          AbortSignal.timeout = (milliseconds) => timeout(milliseconds / 100);
        });
        await page.setRequestInterception(true);
        page.on('request', (request) => {
          if (new URL(request.url()).pathname !== '/config.json') void request.continue();
        });
      },
    });
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('.alert') !== null);
    const { alert, details } = await screen(page);
    expect(alert).toEqual(FAILED);
    expect(details).toEqual([`The configuration file ${applicationUrl}config.json could not be loaded: the request failed.`]);
    await page.close();
  });

  it('says that it could not start, whatever the reason, and never shows an empty page (7.4, R-SIGN-1)', async () => {
    const { page, errors } = await openApplication(browser, applicationUrl, {
      prepare: async (page) => {
        await page.evaluateOnNewDocument(() => {
          Object.defineProperty(navigator, 'languages', {
            get: () => {
              throw new Error('No language here');
            },
          });
        });
      },
    });
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('.alert') !== null);
    const { alert, details } = await screen(page);
    expect(alert).toEqual(['The application could not start.', 'Reload the page; if this persists, tell the administrator of this site.']);
    expect(details).toEqual(['An error the application does not classify; the lines below help a bug report.', 'Error: internal, Error: No language here']);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('tells the user, in the last resort, what nothing else did (7.4)', async () => {
    // One more script of the page: of what a test evaluates, Chromium tells the page no failure.
    const script = `
      addEventListener('test:reject', () => void Promise.reject(new RangeError('Nobody handled this')));
      addEventListener('test:throw', () => { throw new TypeError('Nor this'); });`;
    const served = await fetch(applicationUrl);
    const policy = served.headers.get('content-security-policy') ?? '';
    const html = (await served.text()).replace('</head>', '<script src="/failing.js"></script></head>');
    const { page } = await openApplication(browser, applicationUrl, {
      prepare: async (page) => {
        await page.setRequestInterception(true);
        page.on('request', (request) => {
          const { pathname } = new URL(request.url());
          if (pathname === '/') void request.respond({ status: 200, contentType: 'text/html', headers: { 'Content-Security-Policy': policy }, body: html });
          else if (pathname === '/failing.js') void request.respond({ status: 200, contentType: 'text/javascript', body: script });
          else void request.continue();
        });
      },
    });
    const fail = (how: string) => page.evaluate((type) => new Promise((resolve) => {
      window.dispatchEvent(new Event(type));
      setTimeout(resolve, 50);
    }), `test:${how}`);
    await page.waitForSelector('nm-shell >>> nm-sign-in >>> form');
    const said = () => page.evaluate(() => [...(document.querySelector('nm-shell')?.shadowRoot?.querySelectorAll('.unexpected :is(.alert p, li)') ?? [])].map((node) => node.textContent.replaceAll(/[\u2068\u2069]/gu, '').trim()));
    // A message without an error, such as that of a size observed too late, is none of a script.
    await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { message: 'ResizeObserver loop completed with undelivered notifications.' })));
    expect(await said()).toEqual([]);
    await fail('reject');
    await page.waitForSelector('nm-shell >>> .unexpected .alert');
    // The first is mostly the cause of the next.
    await fail('throw');
    const first = ['Something unexpected went wrong.', 'Try again; if this persists, tell the administrator of this site.', 'Error: internal, RangeError: Nobody handled this'];
    expect(await said()).toEqual(first);
    await page.click('nm-shell >>> .unexpected > button');
    expect(await said()).toEqual([]);
    expect(await violations(page)).toEqual([]);
    await page.close();
  });
});

describe.each(targets)('$label, whose user lets no site keep anything', (target) => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launch(target, { keepsNothing: true });
  });
  afterAll(async () => {
    await browser.close();
  });

  it('works for the time of the visit, with all in memory (R-ARCH-7, R-SEC-10)', async () => {
    const methods: string[] = [];
    const { page, errors } = await openApplication(browser, applicationUrl, { prepare: recording(methods) });
    const refusal = await page.evaluate(() => {
      try {
        return typeof sessionStorage;
      } catch (error) {
        return (error as Error).name;
      }
    });
    expect(refusal).toBe('SecurityError');
    const alice = referenceServer().accounts.find(({ user }) => user === 'alice');
    await submitForm(page, { username: 'alice', password: alice?.password ?? '' });
    await page.waitForSelector('nm-shell >>> nm-calendar >>> .view');
    await refreshed(page);
    // Both the first refresh and one that the user asks for end well, without the locks that the browser refuses.
    const before = methods.length;
    await page.click('nm-shell >>> nm-sync-status >>> .bar button');
    await expect.poll(() => methods.length).toBeGreaterThan(before);
    await refreshed(page);
    expect(await page.evaluate(() => [...(document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sync-status')?.shadowRoot?.querySelectorAll('.failure p, details li') ?? [])].map((node) => node.textContent))).toEqual([]);
    expect(await page.$('nm-shell >>> nm-calendar >>> .view')).not.toBeNull();
    expect(await violations(page)).toEqual([]);
    // Nothing was kept: the user signs in again.
    await page.reload();
    await page.waitForSelector('nm-shell >>> nm-sign-in >>> form');
    expect(errors).toEqual([]);
    await page.close();
  });
});
