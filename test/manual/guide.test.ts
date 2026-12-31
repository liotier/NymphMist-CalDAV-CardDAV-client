// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The page of the tests that await the owner is read by a person and by
// guide.sh alike: what the guide needs of it, so that nobody is stopped
// halfway by a page that was edited since.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const file = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
const page = readFileSync(file('../../docs/acceptance/for-the-owner.md'), 'utf8');
const steps = page
  .split(/^(?=#{2,3} )/mu)
  .filter((section) => /^### \d/u.test(section))
  .map((section) => ({ title: section.slice(4, section.indexOf('\n')), text: section.slice(section.indexOf('\n')) }));

describe('the page that guide.sh reads', () => {
  let folder: string;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'guide-'));
  });
  afterEach(() => {
    rmSync(folder, { recursive: true });
  });
  const guide = (...args: string[]) => {
    const { status, stdout, stderr } = spawnSync('bash', [file('guide.sh'), ...args], { env: { ...process.env, XDG_STATE_HOME: folder }, encoding: 'utf8' });
    return { status, stdout, stderr };
  };

  it('numbers its steps in order, under titles of their own', () => {
    expect(steps.length).toBeGreaterThan(2);
    expect(steps.map(({ title }) => Number.parseInt(title, 10))).toEqual(steps.map((_, i) => i + 1));
    expect(new Set(steps.map(({ title }) => title.replace(/^\d+\. /u, ''))).size).toBe(steps.length);
  });

  it('asks for commands that exist, and that the guide runs', () => {
    const allowed = new RegExp(/^allowed='(.*)'$/mu.exec(readFileSync(file('guide.sh'), 'utf8'))?.[1] ?? '$^', 'u');
    const checks = [...readFileSync(file('clients/clients.ts'), 'utf8').matchAll(/^ {2}([A-Z]\d): \{/gmu)].map(([, id]) => id);
    const commands = steps.flatMap(({ text }) => [...text.matchAll(/^```bash\n([\s\S]*?)^```$/gmu)].flatMap(([, block = '']) => block.trimEnd().split('\n')));
    expect(commands.filter((command) => !allowed.test(command))).toEqual([]);
    expect(checks).toEqual(expect.arrayContaining(commands.flatMap((command) => / check (.+)$/u.exec(command)?.[1] ?? [])));
  });

  it('is read by the guide, which forgets one answer when told to', () => {
    const [first, second, third] = steps.map(({ title }) => title);
    mkdirSync(join(folder, 'nymphmist-guide'));
    // The answers to a former page are kept, and neither counted nor printed.
    const former = '### 9. A step of last year\n\nAs said.\n\n';
    const kept = join(folder, 'nymphmist-guide', 'answers.md');
    writeFileSync(kept, former);
    expect(guide('answers').stdout).toBe('No answer yet.\n');
    writeFileSync(kept, former + [first, second].map((title) => `### ${title ?? ''}\n\nAs said.\n\n`).join(''));
    expect(guide('steps').stdout.split('\n').slice(0, 3)).toEqual([`  done  ${first ?? ''}`, `  done  ${second ?? ''}`, `        ${third ?? ''}`]);
    expect(guide('again', '1').status).toBe(0);
    expect(guide('answers').stdout).toBe(`### ${second ?? ''}\n\nAs said.\n\n`);
    expect(readFileSync(kept, 'utf8')).toBe(`${former}### ${second ?? ''}\n\nAs said.\n\n`);
    expect(guide('again', '1')).toMatchObject({ status: 2, stderr: 'guide.sh: step 1 has no answer yet.\n' });
  });
});
