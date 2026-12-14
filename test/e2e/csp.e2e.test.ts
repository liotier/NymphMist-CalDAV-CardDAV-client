// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M0a acceptance: the built empty application renders under the policy of
// R-SEC-4, Trusted Types included, with no violation (R-SEC-6, R-SEC-7).

import { readFile } from 'node:fs/promises';
import type { Browser, Page } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SECURITY_HEADERS } from '../../apps/web/security-headers.js';
import { browserTargets, launch, serveBuiltApplication, type RunningServer } from './harness.js';

interface Violation {
  readonly directive: string;
  readonly blocked: string;
  readonly sample: string;
}

declare global {
  interface Window {
    nmViolations?: Violation[];
  }
}

const targets = await browserTargets();
let server: RunningServer;

beforeAll(async () => {
  server = await serveBuiltApplication();
});
afterAll(async () => {
  await server.close();
});

describe('served headers (R-SEC-4, R-SEC-5)', () => {
  it('sends every security header on the entry point', async () => {
    const response = await fetch(server.url);
    expect(response.status).toBe(200);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(response.headers.get(name), name).toBe(value);
    }
  });

  it('builds an entry point without inline script, style or event handler', async () => {
    const html = await readFile(new URL('../../apps/web/dist/index.html', import.meta.url), 'utf8');
    expect(html).not.toMatch(/<script(?![^>]*\ssrc=)[^>]*>/i);
    expect(html).not.toMatch(/<style[\s>]/i);
    expect(html).not.toMatch(/\sstyle=/i);
    expect(html).not.toMatch(/\son[a-z]+=/i);
  });
});

interface OpenedApplication {
  readonly page: Page;
  /** Uncaught exceptions and console errors, from the first script onwards. */
  readonly errors: readonly string[];
}

/** Opens the application, recording violations and errors from the start. */
async function openApplication(browser: Browser, url: string): Promise<OpenedApplication> {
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
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(
    () => document.querySelector('nm-shell')?.shadowRoot?.querySelector('h1')?.textContent === 'NymphMist',
  );
  return { page, errors };
}

async function violations(page: Page): Promise<Violation[]> {
  return page.evaluate(() => window.nmViolations ?? []);
}

describe.each(targets)('$label', (target) => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launch(target);
  });
  afterAll(async () => {
    await browser.close();
  });

  it('renders the shell and its elements with no violation and no error (R-SEC-6)', async () => {
    const { page, errors } = await openApplication(browser, server.url);

    const link = await page.evaluate(() => {
      const anchor = document
        .querySelector('nm-shell')
        ?.shadowRoot?.querySelector('nm-source-link')
        ?.shadowRoot?.querySelector('a');
      return anchor ? { href: anchor.href, rel: anchor.rel, text: anchor.textContent } : null;
    });
    expect(link).toEqual({
      href: 'https://github.com/liotier/NymphMist-CalDAV-CardDAV-client',
      rel: 'noopener noreferrer',
      text: 'Source code',
    });
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('styles shadow roots with constructable style sheets, not style elements (R-SEC-4)', async () => {
    const { page } = await openApplication(browser, server.url);
    const styling = await page.evaluate(() => {
      const root = document.querySelector('nm-shell')?.shadowRoot;
      return { adopted: root?.adoptedStyleSheets.length ?? 0, styleElements: document.querySelectorAll('style').length + (root?.querySelectorAll('style').length ?? 0) };
    });
    expect(styling.adopted).toBeGreaterThan(0);
    expect(styling.styleElements).toBe(0);
    await page.close();
  });

  // Controls: the detection above is meaningful only if the browser enforces
  // the policy and reports violations.
  it('enforces Trusted Types: an HTML string sink throws and is reported (R-SEC-7)', async () => {
    const { page } = await openApplication(browser, server.url);
    const outcome = await page.evaluate(() => {
      try {
        // eslint-disable-next-line no-restricted-syntax -- deliberate violation
        document.body.insertAdjacentHTML('beforeend', '<b>injected</b>');
        return 'not blocked';
      } catch (error) {
        return error instanceof TypeError ? 'TypeError' : String(error);
      }
    });
    expect(outcome).toBe('TypeError');
    await expect.poll(async () => (await violations(page)).map((v) => v.directive)).toContain('require-trusted-types-for');
    await page.close();
  });

  it('enforces style-src: a style attribute is blocked and reported (R-SEC-4)', async () => {
    const { page } = await openApplication(browser, server.url);
    const applied = await page.evaluate(() => {
      const probe = document.createElement('div');
      document.body.append(probe);
      probe.setAttribute('style', 'outline-width: 7px');
      return getComputedStyle(probe).outlineWidth;
    });
    expect(applied).not.toBe('7px');
    await expect.poll(async () => (await violations(page)).map((v) => v.directive)).toContain('style-src-attr');
    await page.close();
  });
});
