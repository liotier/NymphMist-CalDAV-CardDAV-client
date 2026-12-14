// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { productId } from '../src/index.js';

describe('productId (R-DATA-6)', () => {
  it('formats the PRODID of the specification', () => {
    expect(productId('1.2.3')).toBe('-//NymphMist//NymphMist 1.2.3//EN');
    expect(productId('0.1.0-beta.2')).toBe('-//NymphMist//NymphMist 0.1.0-beta.2//EN');
  });

  it.each(['', '1.2', '1.2.3//EN', '1.2.3\r\nX-EVIL:1', ' 1.2.3', 'v1.2.3'])(
    'refuses %j, which is not a semantic version',
    (version) => {
      expect(() => productId(version)).toThrow(RangeError);
    },
  );
});
