// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Installs the stock browsers of the end-to-end matrix (ADR 0006, ADR 0010)
// into .cache/browsers. Arguments select browsers as browser@tag, for
// example "firefox@esr"; without arguments, the whole blocking matrix.

import { Browser, detectBrowserPlatform, install, resolveBuildId } from '@puppeteer/browsers';
import { fileURLToPath } from 'node:url';

const MATRIX = ['firefox@stable', 'firefox@esr', 'chrome@stable'];
const cacheDir = fileURLToPath(new URL('../.cache/browsers', import.meta.url));
const platform = detectBrowserPlatform();
if (platform === undefined) {
  console.error('Unsupported platform for browser downloads.');
  process.exit(1);
}

const requested = process.argv.slice(2);
for (const spec of requested.length > 0 ? requested : MATRIX) {
  const [name, tag] = spec.split('@');
  const browser = name === 'firefox' ? Browser.FIREFOX : name === 'chrome' ? Browser.CHROME : undefined;
  if (browser === undefined || tag === undefined) {
    console.error(`Expected firefox@<tag> or chrome@<tag>, got ${spec}`);
    process.exit(1);
  }
  const buildId = await resolveBuildId(browser, platform, tag);
  const installed = await install({ browser, buildId, cacheDir, platform });
  console.log(`${spec}: ${installed.executablePath}`);
}
