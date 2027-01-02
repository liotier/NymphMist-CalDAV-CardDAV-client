// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Builds the website into website/dist/: the landing page, and under it the
// documentation, which Sphinx makes from the Markdown files of the repository
// (ADR 0021). Sphinx is installed in .cache/website/, from wheels pinned by
// hash; it needs Python 3.13 or later, which NM_PYTHON may name.
//
// Usage: node scripts/build-website.mjs

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPOSITORY = fileURLToPath(new URL('..', import.meta.url));
const WEBSITE = join(REPOSITORY, 'website');
const DOCUMENTATION = join(WEBSITE, 'documentation');
const OUTPUT = join(WEBSITE, 'dist');
const TOOLS = join(REPOSITORY, '.cache', 'website');
const python = join(TOOLS, 'bin', 'python');

/**
 * @param {string} program
 * @param {readonly string[]} options
 */
const run = (program, options) => execFileSync(program, options, { cwd: REPOSITORY, stdio: 'inherit' });

if (!existsSync(python)) run(process.env['NM_PYTHON'] ?? 'python3', ['-m', 'venv', TOOLS]);
run(python, ['-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', '--only-binary', ':all:', '--require-hashes', '-r', join(DOCUMENTATION, 'requirements.txt')]);

await rm(OUTPUT, { recursive: true, force: true });
await mkdir(OUTPUT);
for (const name of ['index.html', 'style.css', 'pictures']) await cp(join(WEBSITE, name), join(OUTPUT, name), { recursive: true });
await cp(join(REPOSITORY, 'apps', 'web', 'public', 'favicon.svg'), join(OUTPUT, 'favicon.svg'));
// Every file is read again, and a warning, such as a link that leads nowhere, is an error.
run(python, ['-m', 'sphinx', '--fresh-env', '--fail-on-warning', '--quiet', '--jobs', 'auto', '-d', join(TOOLS, 'doctrees'), '-c', DOCUMENTATION, REPOSITORY, join(OUTPUT, 'documentation')]);
// Short addresses, for pages that are where their files are: that of the manual,
// and that of the XML namespace of the preferences (ADR 0019).
for (const { address, page, title } of [
  { address: 'documentation', page: 'docs/README.html', title: 'The documentation of NymphMist' },
  { address: 'ns', page: '../documentation/docs/development/ns/index.html', title: 'NymphMist properties' },
]) {
  await mkdir(join(OUTPUT, address), { recursive: true });
  await writeFile(
    join(OUTPUT, address, 'index.html'),
    `<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<title>${title}</title>\n<meta http-equiv="refresh" content="0; url=${page}">\n<p><a href="${page}">${title}</a></p>\n</html>\n`,
  );
}
console.log(`The website is in ${OUTPUT}.`);
