// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The requirements of the specification and those who cite them (9.3):
//
// - an identifier that is cited anywhere is that of a requirement, or of one
//   that was withdrawn and is said to be;
// - every requirement is named by a test that establishes it, or stands in the
//   table of 9.3 with what holds it instead.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const SPECIFICATION = 'docs/development/spec/';
const QUALITY = `${SPECIFICATION}09-quality.md`;
/** What is said of a day, and stays as it was written. */
const RECORDS = /^docs\/development\/(?:research|reviews)\//u;
const TESTS = /(?:^|\/)test\//u;

/** The identifiers in a text, those between the two ends of "R-SEC-1 to R-SEC-3" included. @param {string} text */
function cited(text) {
  const found = new Set([...text.matchAll(/\bR-[A-Z]+-\d+\b/gu)].map(([name]) => name));
  for (const [, series = '', first, last] of text.matchAll(/\b(R-[A-Z]+-)(\d+) to \1?(\d+)\b/gu)) {
    for (let number = Number(first); number <= Number(last); number++) found.add(series + String(number));
  }
  return found;
}

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.ts', '*.js', '*.mjs', '*.md', '*.yml', '*.yaml', '*.sh', '*.conf', '*Caddyfile', '*Dockerfile', '*.html'], { encoding: 'utf8' })
  .split('\n')
  .filter((file) => file !== '' && !RECORDS.test(file))
  .map((file) => ({ file, text: readFileSync(file, 'utf8') }));
const specification = files.filter(({ file }) => file.startsWith(SPECIFICATION)).flatMap(({ text }) => text.split('\n'));

const withdrawn = new Set(specification.filter((line) => line.includes('withdrawn')).flatMap((line) => [...cited(line)]));
const defined = new Set(specification.flatMap((line) => /^- \*\*(R-[A-Z]+-\d+)\b/u.exec(line)?.[1] ?? []).filter((name) => !withdrawn.has(name)));
const tested = new Set(files.filter(({ file }) => TESTS.test(file)).flatMap(({ text }) => [...cited(text)]));
const table = readFileSync(QUALITY, 'utf8').split('| Requirement | What holds it |')[1]?.split('\n\n')[0] ?? '';
const held = new Set([...table.matchAll(/^ *\| (R-[A-Z]+-\d+) \|/gmu)].map(([, name = '']) => name));

const faults = [
  ...files.flatMap(({ file, text }) => [...cited(text)].filter((name) => !defined.has(name) && !withdrawn.has(name)).map((name) => `${file} cites ${name}, which the specification does not define.`)),
  ...[...defined].filter((name) => !tested.has(name) && !held.has(name)).map((name) => `${name}: no test names it, and the table of 9.3 does not say what holds it (${QUALITY}).`),
];
if (faults.length > 0) {
  for (const fault of faults) console.error(fault);
  process.exit(1);
}
console.log(`Of ${String(defined.size)} requirements, tests name ${String([...defined].filter((name) => tested.has(name)).length)}, and the specification says what holds the others.`);
