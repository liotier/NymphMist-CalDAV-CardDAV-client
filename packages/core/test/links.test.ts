// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { safeLinkUrl } from '../src/index.js';

describe('safeLinkUrl (R-SEC-3)', () => {
  it.each([
    ['https://example.org/a?b=c', 'https://example.org/a?b=c'],
    ['http://example.org', 'http://example.org/'],
    ['mailto:someone@example.org', 'mailto:someone@example.org'],
    ['tel:+33612345678', 'tel:+33612345678'],
    ['  https://example.org/  ', 'https://example.org/'],
    ['HTTPS://EXAMPLE.ORG/', 'https://example.org/'],
  ])('accepts %j as %j', (raw, expected) => {
    expect(safeLinkUrl(raw)).toBe(expected);
  });

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'java\nscript:alert(1)',
    'java\tscript:alert(1)',
    '\u0000javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    'geo:48.85,2.35',
    'blob:https://example.org/uuid',
    '//example.org/protocol-relative',
    '/relative/path',
    'not a url',
    '',
  ])('refuses %j', (raw) => {
    expect(safeLinkUrl(raw)).toBeUndefined();
  });

  it('accepts a narrower allowlist given by the caller', () => {
    const webOnly = new Set(['https:']);
    expect(safeLinkUrl('https://example.org/', webOnly)).toBe('https://example.org/');
    expect(safeLinkUrl('mailto:a@example.org', webOnly)).toBeUndefined();
  });
});
