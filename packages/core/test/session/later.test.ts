// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { fetchedPart } from '../../src/session/later.js';

describe('what the session fetches later (R-EMB-8)', () => {
  it('has the files and the merge at hand for a host that asks for them', async () => {
    const { fetchRest, fileReader, readImportFile } = await import('../../src/index.js');
    await expect(fetchRest()).resolves.toBeUndefined();
    expect(await fileReader()).toBe(readImportFile);
  });

  it.each([
    ['cannot be had', new TypeError('error loading dynamically imported module'), { name: 'DavError', kind: 'not-loaded' }],
    ['has a defect of its own', new RangeError('a defect'), { name: 'RangeError' }],
  ])('says so when a part %s (7.4)', async (_case, thrown, expected) => {
    await expect(fetchedPart(Promise.reject(thrown))).rejects.toMatchObject(expected);
  });
});
