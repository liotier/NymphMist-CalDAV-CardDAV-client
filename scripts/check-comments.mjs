// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// A documentation comment stands just above what it documents. One that
// another follows documents nothing: something was added between it and what
// it was about. The comment at the head of a file is about the file.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const FOLLOWED = /\/\*\*(?:[^*]|\*(?!\/))*\*\/\s*\/\*\*/gu;
const HEAD = /^(?:\/\/.*\n|\s)*$/u;

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.ts', '*.js', '*.mjs'], { encoding: 'utf8' })
  .split('\n')
  .filter((file) => file !== '');

const strays = files.flatMap((file) => {
  const text = readFileSync(file, 'utf8');
  return [...text.matchAll(FOLLOWED)]
    .filter(({ index }) => !HEAD.test(text.slice(0, index)))
    .map(({ index }) => `${file}:${String(text.slice(0, index).split('\n').length)}`);
});

if (strays.length > 0) {
  console.error('Documentation comments above another one, and not above what they are about:');
  for (const stray of strays) console.error(`  ${stray}`);
  process.exit(1);
}
console.log(`Documentation comments stand in their places in ${String(files.length)} files.`);
