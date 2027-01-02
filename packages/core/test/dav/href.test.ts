// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { hrefKey, isWithin, resolveHref, sameResource } from '../../src/index.js';

const request = 'https://dav.example.org/dav/alice/contacts/';

describe('href resolution (R-PROTO-5)', () => {
  it.each([
    ['an absolute path', '/dav/alice/contacts/a.vcf', 'https://dav.example.org/dav/alice/contacts/a.vcf'],
    ['a full URL', 'https://dav.example.org/dav/alice/contacts/a.vcf', 'https://dav.example.org/dav/alice/contacts/a.vcf'],
    ['a relative path', 'a.vcf', 'https://dav.example.org/dav/alice/contacts/a.vcf'],
    ['surrounding white space', '\n  /dav/alice/contacts/a.vcf \n', 'https://dav.example.org/dav/alice/contacts/a.vcf'],
    ['a fragment', '/dav/alice/contacts/a.vcf#x', 'https://dav.example.org/dav/alice/contacts/a.vcf'],
    ['another origin', 'https://other.example.org/x/', 'https://other.example.org/x/'],
  ])('resolves %s against the request URL', (_label, href, expected) => {
    expect(resolveHref(href, request).href).toBe(expected);
  });

  it.each([
    ['%40 and @', '/dav/alice/contacts/a%40b.vcf', '/dav/alice/contacts/a@b.vcf'],
    ['lower- and upper-case escapes', '/dav/alice/contacts/caf%c3%a9.vcf', '/dav/alice/contacts/caf%C3%A9.vcf'],
    ['an escape and the character itself', '/dav/alice/contacts/caf%C3%A9.vcf', `/dav/alice/contacts/caf${String.fromCodePoint(0xe9)}.vcf`],
    ['an escaped and a plain unreserved character', '/dav/alice/con%74acts/a.vcf', '/dav/alice/contacts/a.vcf'],
    ['a space as %20 and as typed', '/dav/alice/my%20book/', '/dav/alice/my book/'],
    ['with and without a trailing slash', '/dav/alice/contacts', '/dav/alice/contacts/'],
    ['host case and default port', 'https://DAV.Example.org:443/dav/alice/contacts/a.vcf', '/dav/alice/contacts/a.vcf'],
    ['undecodable escapes in either case', '/dav/alice/contacts/%ff.vcf', '/dav/alice/contacts/%FF.vcf'],
  ])('treats %s as the same resource', (_label, a, b) => {
    expect(sameResource(resolveHref(a, request), resolveHref(b, request))).toBe(true);
  });

  it.each([
    ['an encoded slash and a slash', '/dav/alice/a%2Fb.vcf', '/dav/alice/a/b.vcf'],
    ['another origin', 'https://other.example.org/dav/alice/contacts/a.vcf', '/dav/alice/contacts/a.vcf'],
    ['another scheme', 'http://dav.example.org/dav/alice/contacts/a.vcf', '/dav/alice/contacts/a.vcf'],
    ['different case in the path', '/dav/alice/contacts/A.vcf', '/dav/alice/contacts/a.vcf'],
    ['a plus sign and a space', '/dav/alice/a+b.vcf', '/dav/alice/a%20b.vcf'],
  ])('keeps %s apart', (_label, a, b) => {
    expect(sameResource(resolveHref(a, request), resolveHref(b, request))).toBe(false);
  });

  it('keeps the root path', () => {
    expect(hrefKey('https://dav.example.org/')).toBe('https://dav.example.org/');
  });

  it('tells members of a collection from neighbours', () => {
    const collection = 'https://dav.example.org/dav/alice/contacts/';
    expect(isWithin('https://dav.example.org/dav/alice/contacts/a.vcf', collection)).toBe(true);
    expect(isWithin('https://dav.example.org/dav/alice/contacts', collection)).toBe(true);
    expect(isWithin('https://dav.example.org/dav/alice/contacts-old/a.vcf', collection)).toBe(false);
    expect(isWithin('https://dav.example.org/dav/bob/contacts/a.vcf', collection)).toBe(false);
    expect(isWithin('https://dav.example.org/x', 'https://dav.example.org/')).toBe(true);
  });
});
