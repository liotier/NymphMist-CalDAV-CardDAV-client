// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { readServer, type ServerAddress } from '../../src/index.js';

const addresses = (address: ServerAddress) => (address.ok ? address.candidates.map((url) => url.href) : address.problem);

describe('readServer (7.2, 3.3 step 1)', () => {
  const ROOT = ['https://dav.example/.well-known/caldav', 'https://dav.example/.well-known/carddav', 'https://dav.example/'];

  it.each([
    ['a host name', 'dav.example'],
    ['an origin', ' https://dav.example '],
    ['an e-mail address, by its domain (RFC 6764 section 6)', 'alice@dav.example'],
    ['a host name with a final slash', 'dav.example/'],
    ['an upper case scheme', 'HTTPS://DAV.example/#top'],
  ])('looks at the well-known addresses, then the root, for %s', (_name, typed) => {
    expect(addresses(readServer(typed, 'any'))).toEqual(ROOT);
  });

  it('tries first the path that the user typed: it names one service among those of the origin', () => {
    expect(addresses(readServer('dav.example/radicale/alice/', 'any'))).toEqual(['https://dav.example/radicale/alice/', ...ROOT]);
    expect(addresses(readServer('https://dav.example:8443/dav.php?x=1', 'any'))).toEqual([
      'https://dav.example:8443/dav.php?x=1',
      'https://dav.example:8443/.well-known/caldav',
      'https://dav.example:8443/.well-known/carddav',
      'https://dav.example:8443/',
    ]);
  });

  it.each([
    ['nothing', '  ', 'invalid'],
    ['words', 'my server', 'invalid'],
    ['another scheme', 'ftp://dav.example/', 'invalid'],
    ['a script', 'javascript:alert(1)', 'invalid'],
    ['a password in the address', 'https://alice:secret@dav.example/', 'invalid'],
    ['a user name in the address', 'https://alice@dav.example/', 'invalid'],
    ['plain HTTP (R-PROTO-6)', 'http://dav.example/', 'insecure'],
  ])('refuses %s', (_name, typed, problem) => {
    expect(addresses(readServer(typed, 'any'))).toBe(problem);
  });

  it('accepts plain HTTP on a loopback host', () => {
    expect(readServer('http://localhost:5232', 'any').ok).toBe(true);
  });

  it('holds to the servers that the administrator allows', () => {
    const allowed = ['https://dav.example', 'https://dav.example:8443'];
    expect(readServer('dav.example/alice/', allowed).ok).toBe(true);
    expect(readServer('alice@dav.example', allowed).ok).toBe(true);
    expect(readServer('https://dav.example:8443', allowed).ok).toBe(true);
    expect(addresses(readServer('dav.example.net', allowed))).toBe('not-allowed');
    expect(addresses(readServer('https://dav.example:444', allowed))).toBe('not-allowed');
  });
});
