// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Installs the DAV servers of the test matrix (specification 9.3) into
// .cache/servers/, natively:
// - Radicale in a Python virtual environment, from wheels pinned by hash
//   (test/servers/radicale/requirements.txt);
// - Baïkal from its release archive (test/servers/baikal/release.json),
//   checked against its pinned SHA-256. It needs PHP at run time;
// - the reference for recurrences, no server but installed like Radicale
//   (test/reference/requirements.txt).
//
// Usage: node scripts/install-servers.mjs [radicale] [baikal] [reference]
// Without arguments, all; a failed Baïkal download is then a warning
// unless NM_REQUIRE_BAIKAL=1.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPOSITORY = fileURLToPath(new URL('..', import.meta.url));
const SERVERS = join(REPOSITORY, '.cache', 'servers');
const RADICALE = join(SERVERS, 'radicale');
const BAIKAL = join(SERVERS, 'baikal');
const REFERENCE = join(SERVERS, 'reference');

/**
 * A Python virtual environment with the wheels of a requirements file, pinned by hash.
 *
 * @param {string} directory
 * @param {string} requirements
 */
function installWheels(directory, requirements) {
  const python = process.env['NM_PYTHON'] ?? 'python3';
  if (!existsSync(join(directory, 'bin', 'python'))) {
    execFileSync(python, ['-m', 'venv', directory], { stdio: 'inherit' });
  }
  execFileSync(
    join(directory, 'bin', 'python'),
    ['-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', '--only-binary', ':all:', '--require-hashes', '-r', requirements],
    { stdio: 'inherit' },
  );
}

function installReference() {
  installWheels(REFERENCE, join(REPOSITORY, 'test', 'reference', 'requirements.txt'));
  console.log(`Reference for recurrences in ${REFERENCE}`);
}

function installRadicale() {
  installWheels(RADICALE, join(REPOSITORY, 'test', 'servers', 'radicale', 'requirements.txt'));
  const version = execFileSync(join(RADICALE, 'bin', 'python'), ['-c', 'import radicale; print(radicale.VERSION)'], { encoding: 'utf8' }).trim();
  console.log(`Radicale ${version} in ${RADICALE}`);
}

/** @returns {Promise<{ version: string, url: string, sha256: string }>} */
async function baikalRelease() {
  /** @type {unknown} */
  const value = JSON.parse(await readFile(join(REPOSITORY, 'test', 'servers', 'baikal', 'release.json'), 'utf8'));
  if (typeof value !== 'object' || value === null) throw new Error('release.json: not an object');
  const { version, url, sha256 } = /** @type {Record<string, unknown>} */ (value);
  if (typeof version !== 'string' || typeof url !== 'string' || typeof sha256 !== 'string') {
    throw new Error('release.json: version, url and sha256 must be strings');
  }
  return { version, url, sha256 };
}

async function installBaikal() {
  const release = await baikalRelease();
  const marker = join(BAIKAL, '.nymphmist-version');
  if (existsSync(marker) && (await readFile(marker, 'utf8')).trim() === release.version) {
    console.log(`Baïkal ${release.version} already in ${BAIKAL}`);
    return;
  }
  const response = await fetch(release.url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${release.url}: HTTP ${String(response.status)}`);
  const archive = Buffer.from(await response.arrayBuffer());
  const digest = createHash('sha256').update(archive).digest('hex');
  if (release.sha256 === '') {
    // Trust on first use: the digest is printed so that it can be pinned.
    console.warn(`Baïkal ${release.version} is not pinned; its archive has SHA-256 ${digest}. Pin it in test/servers/baikal/release.json.`);
  } else if (digest !== release.sha256) {
    throw new Error(`Baïkal ${release.version}: SHA-256 ${digest} differs from the pinned ${release.sha256}.`);
  }
  await mkdir(SERVERS, { recursive: true });
  const staging = await mkdtemp(join(SERVERS, 'baikal-'));
  try {
    const zip = join(staging, 'baikal.zip');
    await writeFile(zip, archive);
    execFileSync('unzip', ['-q', zip, '-d', staging], { stdio: 'inherit' });
    await rm(BAIKAL, { recursive: true, force: true });
    await rename(join(staging, 'baikal'), BAIKAL);
    await writeFile(marker, `${release.version}\n`);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
  console.log(`Baïkal ${release.version} in ${BAIKAL}`);
}

const wanted = process.argv.slice(2);
const all = wanted.length === 0;
for (const name of wanted) {
  if (name !== 'radicale' && name !== 'baikal' && name !== 'reference') {
    console.error(`Unknown server "${name}": expected radicale, baikal or reference.`);
    process.exit(2);
  }
}

if (all || wanted.includes('radicale')) installRadicale();
if (all || wanted.includes('reference')) installReference();
if (all || wanted.includes('baikal')) {
  try {
    await installBaikal();
  } catch (error) {
    if (!all || process.env['NM_REQUIRE_BAIKAL'] === '1') throw error;
    console.warn(`Baïkal not installed (${String(error)}); its tests will be skipped.`);
  }
}
