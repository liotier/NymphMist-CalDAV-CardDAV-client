// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What GitHub says too late about a workflow, or not at all (R-SEC-50):
//
// - every action stands in actions.lock, with the commit that its version
//   means. Otherwise the workflow does not start, and only the list of its
//   runs tells so;
// - every job has a limit of time: that of GitHub is six hours;
// - every job that checks something stands under "needs" of "everything",
//   the only one that the rule of main looks at.
//
// Workflows are read line by line, as they are written here: two spaces for
// each level, and the actions of a job in "uses:" lines.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FOLDER = '.github/workflows';
const LOCK = join(FOLDER, 'actions.lock');
const ON_TAGS = "startsWith(github.ref, 'refs/tags/";

/** What is wrong, each fault once: a job names the same action several times. @type {Set<string>} */
const faults = new Set();

/** What each workflow uses, as the lock has it. @type {Map<string, Set<string>>} */
const locked = new Map();
/** The commit of each action. @type {Map<string, string>} */
const commits = new Map();
let entry = '';
for (const line of existsSync(LOCK) ? readFileSync(LOCK, 'utf8').split('\n') : []) {
  const key = /^ {4}'([^']+)':$/u.exec(line)?.[1];
  const used = /^ {8,}- '([^']+)'$/u.exec(line)?.[1];
  const commit = /^ {8}commit: 'sha1-([0-9a-f]{40})'$/u.exec(line)?.[1];
  if (key !== undefined) {
    entry = key;
    locked.set(entry, new Set());
  } else if (used !== undefined) locked.get(entry)?.add(used);
  else if (commit !== undefined) commits.set(entry, commit);
}
// An action may use others, which are locked as well.
for (const [name, uses] of locked) for (const used of uses) if (!commits.has(used)) faults.add(`${LOCK}: ${name} uses ${used}, which has no commit.`);
/** The name in the lock of an action in a folder of its repository: that of the repository. @param {string} used */
const lockName = (used) => used.replace(/^([^/@]+\/[^/@]+)\/[^@]+@/u, '$1@');

const workflows = readdirSync(FOLDER).filter((name) => name.endsWith('.yml'));
for (const name of workflows) {
  const path = `${FOLDER}/${name}`;
  const text = readFileSync(path, 'utf8');
  for (const [, used = ''] of text.matchAll(/^ +(?:- )?uses: (\S+)/gmu)) {
    if (!used.startsWith('./') && locked.get(path)?.has(lockName(used)) !== true) faults.add(`${path}: ${used} is not in ${LOCK}. Run "gh actions-lock", or take the correction that the workflow "Lock of the actions" prints (CONTRIBUTING.md).`);
  }
  for (const [, image = ''] of text.matchAll(/^ +image: (\S+)/gmu)) if (!image.includes('@sha256:')) faults.add(`${path}: the image ${image} is not pinned by digest.`);

  /** @type {Map<string, { limited: boolean, needs: string[], onTags: boolean }>} */
  const jobs = new Map();
  for (const block of text.slice(text.indexOf('\njobs:\n')).split(/\n(?= {2}[\w-]+:\n)/u).slice(1)) {
    /** @param {string} key */
    const value = (key) => new RegExp(`^ {4}${key}: (.+)$`, 'mu').exec(block)?.[1] ?? '';
    const job = block.slice(2, block.indexOf(':'));
    jobs.set(job, { limited: value('timeout-minutes') !== '', needs: value('needs').match(/[\w-]+/gu) ?? [], onTags: value('if').startsWith(ON_TAGS) });
  }
  /** Whether a job runs for a tag alone: by itself, or because one that it waits for does. @param {string} job @returns {boolean} */
  const onTags = (job) => jobs.get(job)?.onTags === true || (jobs.get(job)?.needs ?? []).some(onTags);
  for (const [job, { limited }] of jobs) if (!limited) faults.add(`${path}: the job "${job}" has no "timeout-minutes".`);
  const required = jobs.get('everything')?.needs;
  if (required !== undefined) {
    for (const job of jobs.keys()) if (job !== 'everything' && !onTags(job) && !required.includes(job)) faults.add(`${path}: the job "${job}" is not under "needs" of "everything", which the rule of main requires.`);
  }
}

if (faults.size > 0) {
  for (const fault of faults) console.error(fault);
  process.exit(1);
}
console.log(`The actions of ${String(workflows.length)} workflows are locked, their jobs limited and required.`);
