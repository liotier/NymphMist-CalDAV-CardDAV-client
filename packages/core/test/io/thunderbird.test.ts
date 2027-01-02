// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Files exchanged with Thunderbird 153.9.0 ESR (test/fixtures/README.md):
// what NymphMist exported, and what Thunderbird exported once it had
// imported that. Its files read whole, and what it only wrote in other words
// is not said to differ (R-DATA-43).

import { describe, expect, it } from 'vitest';
import { countPlan, planImport, readImportFile, type ReadFile } from '../../src/index.js';
import { fixture, options } from './support.js';

const read = (name: string): ReadFile => readImportFile(fixture(`thunderbird/${name}`), options());

async function compared(theirs: ReadFile, ours: ReadFile): Promise<{ readonly counts: unknown; readonly differing: string[] }> {
  const stored = ours.items.map(({ text }, index) => ({ url: `https://dav.example.org/home/${String(index)}`, etag: '"1"', text }));
  const plan = await planImport(theirs, stored, { collection: 'home', version: '4.0' });
  return { counts: countPlan(plan), differing: plan.duplicates.flatMap((duplicate, index) => (duplicate?.same === true ? [] : (theirs.items[index]?.title ?? ''))) };
}

describe('the files of Thunderbird', () => {
  it('hold every event; the only ones that differ are those of which it lost something', async () => {
    const theirs = read('exported.ics');
    expect(theirs.skipped).toEqual([]);
    const { counts, differing } = await compared(theirs, read('given.ics'));
    expect(counts).toMatchObject({ added: 0, same: 67, differing: 10 });
    expect(differing).toEqual([
      // A line break in a parameter, no longer encoded (RFC 6868).
      'Night of the clock change',
      // The language of the title.
      'Weekly review',
      // An unknown zone: the time is now a local one.
      'Lunch who knows where',
      'Réunion de lancement',
      // Parameters with several values, those it does not know.
      's',
      // SKIP (RFC 7529), and occurrences given with their duration.
      'Clôture mensuelle',
      // The address of a meeting online (RFC 7986).
      'Assemblée générale',
      'rdate-period',
      // RANGE=THISANDFUTURE.
      'this-and-future',
      // An occurrence without its series, to which it adds one.
      '',
    ]);
  });

  it('hold every contact, photos and positions included', async () => {
    const theirs = read('exported.vcf');
    expect(theirs.skipped).toEqual([]);
    const { counts, differing } = await compared(theirs, read('given.vcf'));
    expect(counts).toMatchObject({ added: 0, same: 13, differing: 1 });
    // "\;" in a note became a backslash and a semicolon.
    expect(differing).toEqual(['Prof. Irène Joliot-Curie']);
  });
});
