// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M0a acceptance, served by the reference nginx configuration since M0b:
// the built empty application renders under the policy of R-SEC-4, Trusted
// Types included, with no violation (R-SEC-6, R-SEC-7). The headers
// themselves are tested in test/integration/proxy.integration.test.ts.
// The same holds behind a web server that sends none, by the policy that the
// page carries (R-SEC-8).

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Browser } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { serveFolder } from './static.js';

const targets = await browserTargets();
const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { readonly version: string };
const bare = await serveFolder(fileURLToPath(new URL('../../apps/web/dist', import.meta.url)), {});
afterAll(() => bare.close());

const servers = [
  { served: 'the reference configuration', applicationUrl: `${referenceServer().origin}/` },
  { served: 'a web server that sends no header (R-SEC-8)', applicationUrl: `${bare.origin}/` },
];

it('carries its policy before anything that loads (R-SEC-8)', async () => {
  const response = await fetch(bare.origin);
  expect(response.headers.get('Content-Security-Policy')).toBeNull();
  const head = (await response.text()).replace(/<!--.*?-->/gs, '');
  expect(head.slice(head.indexOf('<head>') + '<head>'.length).trimStart()).toMatch(
    /^<meta charset="utf-8">\s*<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; [^"]*trusted-types lit-html nymphmist-worker nymphmist-xml">/,
  );
});

describe.each(targets.flatMap((target) => servers.map((server) => ({ target, ...server, label: target.label }))))('$label, behind $served', ({ target, applicationUrl }) => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launch(target);
  });
  afterAll(async () => {
    await browser.close();
  });

  it('renders the shell and its elements with no violation and no error (R-SEC-6)', async () => {
    const { page, errors } = await openApplication(browser, applicationUrl);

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
      text: `Source code (${version})`,
    });
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('styles shadow roots with constructable style sheets, not style elements (R-SEC-4)', async () => {
    const { page } = await openApplication(browser, applicationUrl);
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
    const { page } = await openApplication(browser, applicationUrl);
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
    const { page } = await openApplication(browser, applicationUrl);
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
