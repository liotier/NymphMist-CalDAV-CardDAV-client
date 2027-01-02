// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The page of the tests that await the owner is read by a person and by
// guide.sh alike: what the guide needs of it, so that nobody is stopped
// halfway by a page that was edited since.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const file = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
const page = readFileSync(file('../../docs/development/acceptance/for-the-owner.md'), 'utf8');
const steps = page
  .split(/^(?=#{2,3} )/mu)
  .filter((section) => /^### \d/u.test(section))
  .map((section) => ({ title: section.slice(4, section.indexOf('\n')), text: section.slice(section.indexOf('\n')) }));

describe('the page that guide.sh reads', () => {
  let folder: string;
  /** The page of this test: the one that is there, which may have no step, or one of its own. */
  let read: string;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'guide-'));
    read = file('../../docs/development/acceptance/for-the-owner.md');
  });
  afterEach(() => {
    rmSync(folder, { recursive: true });
  });
  const guide = (...args: string[]) => {
    const { status, stdout, stderr } = spawnSync('bash', [file('guide.sh'), ...args], { env: { ...process.env, XDG_STATE_HOME: folder, GUIDE_PAGE: read }, encoding: 'utf8' });
    return { status, stdout, stderr };
  };

  it('numbers its steps in order, under titles of their own', () => {
    expect(guide('steps').stdout.trimEnd().split('\n')).toEqual(steps.length === 0 ? [expect.stringMatching(/^No step awaits you\./u)] : steps.map(({ title }) => `        ${title}`));
    expect(steps.map(({ title }) => Number.parseInt(title, 10))).toEqual(steps.map((_, i) => i + 1));
    expect(new Set(steps.map(({ title }) => title.replace(/^\d+\. /u, ''))).size).toBe(steps.length);
  });

  // The guide would take a new step for the one that was answered under its title.
  it('takes no title of a former page up again', () => {
    const git = (...args: string[]) => spawnSync('git', args, { cwd: file('../..'), encoding: 'utf8' }).stdout;
    const titles = (text: string) => new Set([...text.matchAll(/^### \d+\. (.*)$/gmu)].map(([, title]) => title));
    const path = 'docs/development/acceptance/for-the-owner.md';
    const former = git('log', '--format=%H', '--', path)
      .split('\n')
      .filter(Boolean)
      .map((commit) => titles(git('show', `${commit}:${path}`)));
    for (const title of titles(page)) {
      const since = former.findIndex((of) => !of.has(title));
      expect(since === -1 ? [] : former.slice(since).filter((of) => of.has(title)), title).toEqual([]);
    }
  });

  it('runs on a stack of this version, and the scripts say how to have one', () => {
    const state = join(folder, 'nymphmist-m4');
    // A Docker that answers, and does nothing.
    writeFileSync(join(folder, 'docker'), '#!/bin/sh\n', { mode: 0o755 });
    const script = (path: string, ...args: string[]) =>
      spawnSync('bash', [file(path), ...args], { cwd: file('.'), env: { ...process.env, PATH: `${folder}:${process.env['PATH'] ?? ''}`, XDG_STATE_HOME: folder, M4_PASSWORD: 'none' }, encoding: 'utf8' });
    expect(script('m4/m4.sh', 'stale').status).toBe(1);
    mkdirSync(state);
    writeFileSync(join(state, 'compose.override.yaml'), '');
    expect(script('m4/m4.sh', 'stale').status).toBe(0);
    for (const [path, ...args] of [['m6/m6.sh', 'seed'], ['clients/clients.sh', 'seed'], ['finger/finger.sh', 'watch']] as const) {
      const { status, stderr } = script(path, ...args);
      expect(status).toBe(2);
      const advised = /another version of NymphMist: run "(.*m6\.sh) up" first/u.exec(stderr)?.[1];
      expect(existsSync(new URL(advised ?? 'nothing', import.meta.url)), stderr).toBe(true);
    }
  });

  it('asks for commands that exist, and that the guide runs', () => {
    const allowed = new RegExp(/^allowed='(.*)'$/mu.exec(readFileSync(file('guide.sh'), 'utf8'))?.[1] ?? '$^', 'u');
    const checks = [...readFileSync(file('clients/clients.ts'), 'utf8').matchAll(/^ {2}([A-Z]\d): \{/gmu)].map(([, id]) => id);
    const commands = steps.flatMap(({ text }) => [...text.matchAll(/^```bash\n([\s\S]*?)^```$/gmu)].flatMap(([, block = '']) => block.trimEnd().split('\n')));
    expect(commands.filter((command) => !allowed.test(command))).toEqual([]);
    expect(checks).toEqual(expect.arrayContaining(commands.flatMap((command) => / check (.+)$/u.exec(command)?.[1] ?? [])));
  });

  it('is read by the guide, which forgets one answer when told to', () => {
    const [first, second, third] = ['1. Look', '2. Look again', '3. Tell'] as const;
    read = join(folder, 'page.md');
    writeFileSync(read, `# Steps\n\n## Part 1 - Eyes\n\n### ${first}\n\nA.\n\n### ${second}\n\nB.\n\n### ${third}\n\n> C ?\n`);
    mkdirSync(join(folder, 'nymphmist-guide'));
    // The answers to a former page are kept, and neither counted nor printed.
    const former = '### 9. A step of last year\n\nAs said.\n\n';
    const kept = join(folder, 'nymphmist-guide', 'answers.md');
    writeFileSync(kept, former);
    expect(guide('answers').stdout).toBe('No answer yet.\n');
    writeFileSync(kept, former + [first, second].map((title) => `### ${title}\n\nAs said.\n\n`).join(''));
    expect(guide('steps').stdout.split('\n').slice(0, 3)).toEqual([`  done  ${first}`, `  done  ${second}`, `        ${third}`]);
    expect(guide('again', '1').status).toBe(0);
    expect(guide('answers').stdout).toBe(`### ${second}\n\nAs said.\n\n`);
    expect(readFileSync(kept, 'utf8')).toBe(`${former}### ${second}\n\nAs said.\n\n`);
    expect(guide('again', '1')).toMatchObject({ status: 2, stderr: 'guide.sh: step 1 has no answer yet.\n' });
  });
});
