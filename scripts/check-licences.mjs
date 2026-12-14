// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Runtime dependencies must carry a licence compatible with the AGPL
// (R-SEC-50). Development tools are not distributed and are not checked.

import { execFileSync } from 'node:child_process';

const COMPATIBLE = new Set([
  'AGPL-3.0-or-later',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
  'MIT',
  'MPL-2.0',
  '0BSD',
]);

// npm's own output; the JSDoc cast is invisible to the lint rule.
// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
const packages = /** @type {Array<{name: string, version: string, license?: string}>} */ (
  JSON.parse(execFileSync('npm', ['query', '.prod'], { encoding: 'utf8' }))
);
const unique = new Map(packages.map((pkg) => [`${pkg.name}@${pkg.version}`, pkg.license ?? '(none)']));
const refused = [...unique].filter(([, licence]) => !COMPATIBLE.has(licence));

for (const [pkg, licence] of [...unique].sort()) console.log(`${COMPATIBLE.has(licence) ? 'ok     ' : 'REFUSED'} ${licence.padEnd(20)} ${pkg}`);
if (refused.length > 0) {
  console.error(`\n${String(refused.length)} runtime dependencies without an accepted licence.`);
  process.exit(1);
}
