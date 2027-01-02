// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.doUnmock('../../src/contacts/merge.js');
  vi.resetModules();
});

describe('what the session fetches later (R-EMB-8)', () => {
  it('has the files and the merge at hand for a host that asks for them', async () => {
    const { fetchRest, fileReader, readImportFile } = await import('../../src/index.js');
    await expect(fetchRest()).resolves.toBeUndefined();
    expect(await fileReader()).toBe(readImportFile);
  });

  it('fails as an operation does without the network when a part cannot be had', async () => {
    vi.resetModules();
    vi.doMock('../../src/contacts/merge.js', () => {
      throw new TypeError('error loading dynamically imported module');
    });
    const { merging } = await import('../../src/session/later.js');
    await expect(merging()).rejects.toMatchObject({ name: 'DavError', kind: 'network' });
  });
});
