// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Makes the files of a release (specification 8.7) in dist/, from the built
// application:
//
//   nymphmist.tar.gz    the folder to serve, the reference configurations and
//                       their guides, the licence, the bill of materials
//   compose*.yaml       the two stacks
//   SHA256SUMS          of all of these
//   notes.md            what the change log says of this version
//
// The same commit gives the same bytes, whoever runs it and wherever
// (R-SEC-51): files in a fixed order, owned by nobody, dated as the commit.
//
// Usage: npm run build && npm run package

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = join(root, 'dist');
const REPOSITORY = 'https://github.com/liotier/NymphMist-CalDAV-CardDAV-client';

/** What the archive holds: where it stands here, and there. @type {[string, string][]} */
const CONTENT = [
  ['apps/web/dist', 'site'],
  ['deploy/README.md', 'README.md'],
  ['deploy/caddy', 'caddy'],
  ['deploy/nginx', 'nginx'],
  ['CHANGELOG.md', 'CHANGELOG.md'],
  ['LICENSE', 'LICENSE'],
  ['AUTHORS', 'AUTHORS'],
];
const STACKS = ['compose.yaml', 'compose-alone.yaml'];

/** @param {string} command @param {string[]} args */
const run = (command, ...args) => execFileSync(command, args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
/** @param {string} path */
const read = (path) => readFileSync(join(root, path), 'utf8');

// The JSDoc cast is invisible to the lint rule.
// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
const { version } = /** @type {{ version: string }} */ (JSON.parse(read('package.json')));
const commit = run('git', 'rev-parse', 'HEAD');
const date = Number(process.env['SOURCE_DATE_EPOCH'] ?? run('git', 'log', '-1', '--format=%ct'));
// What a link leads to, for whoever reads a guide outside the repository.
const source = version.endsWith('-dev') ? commit : `v${version}`;

/**
 * A guide, for the archive: its links lead to the file that came with it, or
 * to the repository as of this version.
 * @param {string} here the guide's path in the repository
 * @param {string} there its path in the archive
 * @param {[string, string][]} beside what came with it
 */
function rehomed(here, there, beside = CONTENT) {
  return read(here).replace(/(?<=\]\()[^)\s#]+/gu, (target) => {
    if (/^[a-z]+:/u.test(target)) return target;
    const path = posix.join(posix.dirname(here), target);
    if (!existsSync(join(root, path))) throw new Error(`${here} links to ${target}, which does not exist.`);
    for (const [from, to] of beside) {
      if (path === from || path.startsWith(`${from}/`)) return posix.relative(posix.dirname(there), to + path.slice(from.length));
    }
    const kind = statSync(join(root, path)).isDirectory() ? 'tree' : 'blob';
    return `${REPOSITORY}/${kind}/${source}/${path.replace(/\/$/u, '')}`;
  });
}

/**
 * What the change log says of this version, without the title. A candidate is
 * described by the version it prepares; the guides lead to the latest one,
 * which it is not, hence how to try it.
 */
function notes() {
  const [wanted = ''] = version.split('-');
  const parts = rehomed('CHANGELOG.md', '', []).split(/^## /mu).slice(1);
  const part = parts.find((text) => text.startsWith(`${wanted} `) || text.startsWith(`${wanted}\n`));
  if (part === undefined) throw new Error(`CHANGELOG.md says nothing of ${wanted}.`);
  const trial = `**This is a candidate, offered for trial.** The addresses in the guides lead to the latest version, which it is not: take the files from this page instead. With a stack, save its file as \`compose.yaml\`, write \`NYMPHMIST_VERSION=${version}\` in a file named \`.env\` beside it, and begin with \`docker compose up --detach --wait\` ([guide](${REPOSITORY}/blob/${source}/deploy/compose/README.md)). Without a container, take \`nymphmist.tar.gz\` ([guide](${REPOSITORY}/blob/${source}/deploy/README.md)).\n\n`;
  return `${version === wanted ? '' : trial}${part.slice(part.indexOf('\n')).trim()}\n`;
}

/** The runtime dependencies; without what npm draws at random, or reads from a clock or the name of a folder. */
function billOfMaterials() {
  // The JSDoc cast is invisible to the lint rule.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const bill = /** @type {{ serialNumber?: string, metadata: { timestamp: string, component: { name: string } } }} */ (JSON.parse(run('npm', 'sbom', '--omit=dev', '--sbom-format=cyclonedx', '--sbom-type=application')));
  delete bill.serialNumber;
  bill.metadata.timestamp = new Date(date * 1000).toISOString();
  bill.metadata.component.name = 'nymphmist';
  return `${JSON.stringify(bill, null, 2)}\n`;
}

/** @param {string} folder @returns {string[]} */
const files = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(folder, entry.name)) : [join(folder, entry.name)]));

if (!existsSync(join(root, 'apps/web/dist/index.html'))) throw new Error('The application is not built: run "npm run build".');
rmSync(output, { recursive: true, force: true });
const name = `nymphmist-${version}`;
const folder = join(output, name);
mkdirSync(folder, { recursive: true });
for (const [from, to] of CONTENT) cpSync(join(root, from), join(folder, to), { recursive: true });
for (const [from, to] of CONTENT) {
  const inside = statSync(join(root, from)).isDirectory() ? files(join(root, from)).map((path) => `/${relative(join(root, from), path)}`) : [''];
  for (const guide of inside.filter((path) => (from + path).endsWith('.md'))) writeFileSync(join(folder, to + guide), rehomed(from + guide, to + guide));
}
writeFileSync(join(folder, 'sbom.json'), billOfMaterials());
if (!readFileSync(join(folder, 'site/licences.txt'), 'utf8').startsWith(`# NymphMist ${version}\n`)) throw new Error(`The built application is not ${version}: run "npm run build" again.`);

const archive = join(output, 'nymphmist.tar');
run('tar', '--create', '--file', archive, '--directory', dirname(folder), '--sort=name', '--format=ustar', `--mtime=@${String(date)}`, '--owner=0', '--group=0', '--numeric-owner', '--mode=u=rwX,go=rX', name);
run('gzip', '--no-name', '--best', archive);
rmSync(folder, { recursive: true });

for (const stack of STACKS) cpSync(join(root, 'deploy/compose', stack), join(output, stack));
const made = ['nymphmist.tar.gz', ...STACKS];
writeFileSync(join(output, 'SHA256SUMS'), made.map((file) => `${createHash('sha256').update(readFileSync(join(output, file))).digest('hex')}  ${file}\n`).join(''));
writeFileSync(join(output, 'notes.md'), notes());
console.log(`NymphMist ${version}, in dist/:\n${read('dist/SHA256SUMS')}`);
