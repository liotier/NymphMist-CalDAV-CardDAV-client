// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M0b acceptance, in the browser: the DAV server is reachable on the
// application's own origin under the policy of R-SEC-4 (connect-src
// 'self'), the well-known redirect is followed, and a 401 reaches the page
// without WWW-Authenticate, so that no native dialog can appear (R-SEC-30,
// R-SIGN-2).

import type { Browser } from 'puppeteer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PROPFIND_HOMES } from '../servers/dav.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';

const targets = await browserTargets();
const server = referenceServer();
const alice = server.accounts.find((a) => a.user === 'alice');
if (alice === undefined) throw new Error('No account alice.');

interface Observed {
  readonly status: number;
  readonly url: string;
  readonly redirected: boolean;
  readonly wwwAuthenticate: string | null;
  readonly body: string;
}

describe.each(targets)('$label', (target) => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launch(target);
  });
  afterAll(async () => {
    await browser.close();
  });

  it('receives 401 without WWW-Authenticate, after following the well-known redirect', async () => {
    const { page } = await openApplication(browser, `${server.origin}/`);
    const observed = await page.evaluate(async (): Promise<Observed[]> => {
      const requests: [string, RequestInit][] = [
        ['/dav/', { method: 'PROPFIND', headers: { Depth: '0' } }],
        ['/dav/', { method: 'PROPFIND', headers: { Depth: '0', Authorization: `Basic ${btoa('alice:wrong')}` } }],
        ['/.well-known/caldav', { method: 'PROPFIND', headers: { Depth: '0' } }],
      ];
      return Promise.all(
        requests.map(async ([path, init]) => {
          const response = await fetch(path, init);
          return {
            status: response.status,
            url: new URL(response.url).pathname,
            redirected: response.redirected,
            wwwAuthenticate: response.headers.get('WWW-Authenticate'),
            body: '',
          };
        }),
      );
    });
    expect(observed).toEqual([
      { status: 401, url: '/dav/', redirected: false, wwwAuthenticate: null, body: '' },
      { status: 401, url: '/dav/', redirected: false, wwwAuthenticate: null, body: '' },
      { status: 401, url: server.contextPath, redirected: true, wwwAuthenticate: null, body: '' },
    ]);
    expect(await violations(page)).toEqual([]);
    await page.close();
  });

  it('reads the principal through the proxy with credentials, under the policy (R-SEC-4)', async () => {
    const { page } = await openApplication(browser, `${server.origin}/`);
    const observed = await page.evaluate(
      async (user: string, password: string, body: string): Promise<Observed> => {
        const response = await fetch('/dav/', {
          method: 'PROPFIND',
          headers: { Depth: '0', Authorization: `Basic ${btoa(`${user}:${password}`)}`, 'Content-Type': 'application/xml; charset=utf-8' },
          body,
        });
        return {
          status: response.status,
          url: new URL(response.url).pathname,
          redirected: response.redirected,
          wwwAuthenticate: response.headers.get('WWW-Authenticate'),
          body: await response.text(),
        };
      },
      alice.user,
      alice.password,
      PROPFIND_HOMES,
    );
    expect(observed.status).toBe(207);
    expect(observed.body).toContain(`<href>${alice.principal}</href>`);
    expect(await violations(page)).toEqual([]);
    await page.close();
  });
});
