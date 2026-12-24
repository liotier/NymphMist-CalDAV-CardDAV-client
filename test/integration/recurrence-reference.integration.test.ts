// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The committed occurrences that unit tests compare with (9.3, R-DATA-25)
// are those the independent reference gives today for these fixtures. To
// write them again after changing a fixture:
//   .cache/servers/reference/bin/python -I test/reference/occurrences.py test/fixtures > test/fixtures/recurrence/expected.json

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const path = (relative: string): string => fileURLToPath(new URL(`../../${relative}`, import.meta.url));
const PYTHON = path('.cache/servers/reference/bin/python');

describe.runIf(process.env['NM_REQUIRE_REFERENCE'] === '1' || existsSync(PYTHON))('the reference for recurrences', () => {
  it('gives the committed occurrences', () => {
    const written = execFileSync(PYTHON, ['-I', path('test/reference/occurrences.py'), path('test/fixtures')], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    // Compared as text, but reported briefly.
    expect(written === readFileSync(path('test/fixtures/recurrence/expected.json'), 'utf8')).toBe(true);
  }, 60_000);
});
