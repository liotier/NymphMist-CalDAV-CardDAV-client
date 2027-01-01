// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The last step of every guide: signs in, in a browser, to a deployment that
// runs ($NM_APP), as $NM_USER with $NM_PASSWORD, in the browsers that "npm run
// browsers" has installed.

/* global document */

import { Browser, getInstalledBrowsers } from '@puppeteer/browsers';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const { NM_APP = 'http://localhost:8080', NM_USER = '', NM_PASSWORD = '' } = process.env;
const browsers = await getInstalledBrowsers({ cacheDir: fileURLToPath(new URL('../../.cache/browsers', import.meta.url)) });
if (browsers.length === 0) throw new Error('No browser: run "npm run browsers".');

for (const { browser: name, buildId, executablePath } of browsers) {
  const firefox = name === Browser.FIREFOX;
  const browser = await puppeteer.launch({
    browser: firefox ? 'firefox' : 'chrome',
    executablePath,
    protocol: 'webDriverBiDi',
    headless: true,
    // The certificate of a test is signed by nobody the browser knows.
    acceptInsecureCerts: NM_APP.startsWith('https://'),
    args: !firefox && process.getuid?.() === 0 ? ['--no-sandbox'] : [],
  });
  try {
    const page = await browser.newPage();
    /** @type {string[]} */
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    await page.goto(NM_APP);
    await (await page.waitForSelector('nm-shell >>> nm-sign-in >>> input[autocomplete="username"]'))?.type(NM_USER);
    await (await page.waitForSelector('nm-shell >>> nm-sign-in >>> input[type="password"]'))?.type(NM_PASSWORD);
    await page.keyboard.press('Enter');
    await page.waitForSelector('nm-shell >>> .open-account');
    await page.waitForSelector('nm-shell >>> nm-source-link >>> a');
    const source = await page.evaluate(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-source-link')?.shadowRoot?.textContent.trim());
    if (errors.length > 0) throw new Error(errors.join('\n'));
    console.log(`ok - ${NM_USER} signs in with ${name} ${buildId}; ${source ?? ''}`);
  } finally {
    await browser.close();
  }
}
