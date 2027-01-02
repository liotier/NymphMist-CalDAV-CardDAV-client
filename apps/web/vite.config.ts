// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { PAGE_POLICY, SECURITY_HEADERS } from './security-headers.js';

const root = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const { version } = JSON.parse(root('package.json')) as { readonly version: string };

// Whoever passes the built application on passes on the notices of what is in
// it. Vite knows those of the dependencies; before them come ours, and that
// of the data that we took from elsewhere (/AUTHORS).
const LICENCES = 'licences.txt';
const notices: Plugin = {
  name: 'nymphmist-notices',
  apply: 'build',
  writeBundle({ dir = '' }) {
    const path = join(dir, LICENCES);
    const ours = `# NymphMist ${version}

Copyright the contributors to NymphMist. Free software under the GNU Affero General Public License, version 3 or any later version: https://www.gnu.org/licenses/agpl-3.0.html. The application links to its source code.

It holds a table of time-zone names made from Unicode CLDR, and the dependencies further down.

## Unicode CLDR, supplemental/windowsZones (Unicode-3.0)

${root('node_modules/cldr-core/LICENSE').trim()}

`;
    writeFileSync(path, ours + readFileSync(path, 'utf8').replace(/^# .*\n/u, '# Dependencies\n'));
  },
};

// The policy of the page itself (R-SEC-8), before anything that loads. Not in
// the page of the development server, whose own scripts it would forbid.
const CHARSET = '<meta charset="utf-8">';
const policy: Plugin = {
  name: 'nymphmist-policy',
  apply: 'build',
  transformIndexHtml(html) {
    if (!html.includes(CHARSET)) this.error(`index.html has no ${CHARSET}, which the policy of the page follows.`);
    return html.replace(CHARSET, `${CHARSET}\n    <meta http-equiv="Content-Security-Policy" content="${PAGE_POLICY}">`);
  },
};

export default defineConfig({
  // The version of the whole (CHANGELOG.md), shown beside the source (R-SIGN-21).
  define: { NYMPHMIST_VERSION: JSON.stringify(version) },
  build: {
    // Only engines that ship ES modules natively are supported (ADR 0006):
    // the module-preload polyfill would be dead code.
    modulePreload: { polyfill: false },
    // Never inline assets as data: URLs into scripts or styles; keep every
    // asset a file served from 'self'.
    assetsInlineLimit: 0,
    license: { fileName: LICENCES },
  },
  plugins: [notices, policy],
  // The worker of the imports is a module, like the application.
  worker: { format: 'es' },
  // The built application is what the end-to-end tests exercise (9.3); the
  // development server injects scripts that the policy forbids, so it gets
  // no policy.
  preview: {
    headers: SECURITY_HEADERS,
  },
});
