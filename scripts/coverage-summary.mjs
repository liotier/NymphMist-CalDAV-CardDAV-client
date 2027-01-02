// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What the unit tests execute, folder by folder, as a table in Markdown: on
// the page of the run in CI, and on the terminal elsewhere. The pages of
// coverage/ show the lines themselves.
//
// Usage: npm run test:coverage

import { appendFileSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/** @typedef {Record<typeof MEASURES[number], { covered: number, total: number }>} Coverage */

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MEASURES = /** @type {const} */ (['statements', 'branches', 'functions', 'lines']);

/** @type {Record<string, Coverage>} */
// The JSDoc type is invisible to the lint rule.
// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
const files = JSON.parse(readFileSync(join(ROOT, 'coverage', 'coverage-summary.json'), 'utf8'));

/** @type {Map<string, Coverage>} */
const folders = new Map();
for (const [file, coverage] of Object.entries(files)) {
  if (file === 'total') continue;
  // packages/core/src/dav/objects.ts counts for the package, then for its folder.
  const folder = dirname(relative(ROOT, file)).replaceAll('\\', '/');
  const unit = folder.replace(/\/src\b.*$/u, '');
  for (const name of new Set([unit, folder])) {
    const sum = folders.get(name) ?? /** @type {Coverage} */ (Object.fromEntries(MEASURES.map((measure) => [measure, { covered: 0, total: 0 }])));
    for (const measure of MEASURES) {
      sum[measure].covered += coverage[measure].covered;
      sum[measure].total += coverage[measure].total;
    }
    folders.set(name, sum);
  }
}

/** @param {{ covered: number, total: number }} sum */
const share = ({ covered, total }) => (total === 0 ? '-' : `${((100 * covered) / total).toFixed(1)} %`);
/** A package of one folder is said once. @param {string} name */
const alone = (name) => name.endsWith('/src') && ![...folders.keys()].some((other) => other.startsWith(`${name}/`));
/** That of a package stands out from those of its folders. @param {string} name */
const title = (name) => (name.includes('/src') ? `- \`${name}\`` : `**\`${name}\`**`);
/** @param {readonly string[]} cells */
const row = (cells) => `| ${cells.join(' | ')} |`;
const rows = [...folders]
  .filter(([name]) => !alone(name))
  .sort(([one], [other]) => one.localeCompare(other))
  .map(([name, sum]) => row([title(name), ...MEASURES.map((measure) => share(sum[measure]))]));
const table = ['### What the unit tests execute', '', row(['Folder', ...MEASURES]), row(['---', ...MEASURES.map(() => '--:')]), ...rows, ''].join('\n');

const page = process.env['GITHUB_STEP_SUMMARY'];
if (page === undefined) console.log(table);
else appendFileSync(page, `${table}\n`);
