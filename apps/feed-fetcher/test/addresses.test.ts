// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { isPublicAddress } from '../src/addresses.js';
import { FeedError, publicLookup } from '../src/fetch-feed.js';

describe('addresses that the fetcher may connect to (R-SEC-31)', () => {
  it.each(['1.1.1.1', '8.8.8.8', '100.63.255.255', '100.128.0.0', '172.15.255.255', '172.32.0.1', '192.0.1.1', '193.0.0.1', '223.255.255.255'])('%s is public', (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    ['this host', '0.0.0.0'],
    ['loopback', '127.0.0.1'],
    ['loopback, further', '127.255.255.254'],
    ['private', '10.1.2.3'],
    ['private', '172.16.0.1'],
    ['private', '172.31.255.255'],
    ['private', '192.168.1.1'],
    ['shared by carriers', '100.64.0.1'],
    ['link-local, the metadata of clouds', '169.254.169.254'],
    ['protocol assignments', '192.0.0.192'],
    ['documentation', '192.0.2.1'],
    ['benchmarks', '198.19.255.255'],
    ['multicast', '224.0.0.1'],
    ['reserved', '240.0.0.1'],
    ['broadcast', '255.255.255.255'],
  ])('%s, %s, is not', (_, address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(['2606:4700:4700::1111', '2a00:1450:4007:80e::200e', '2620:fe::fe'])('%s is public', (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    ['unspecified', '::'],
    ['loopback', '::1'],
    ['unique local', 'fd12:3456:789a::1'],
    ['link-local', 'fe80::1'],
    ['link-local with its interface', 'fe80::1%eth0'],
    ['multicast', 'ff02::1'],
    ['documentation', '2001:db8::1'],
    ['documentation', '3fff::1'],
    ['Teredo', '2001:0:4136:e378:8000:63bf:3fff:fdd2'],
    ['6to4 around a private address', '2002:c0a8:101::1'],
    ['former site-local', 'fec0::1'],
    ['compatible with IPv4, deprecated', '::127.0.0.1'],
    ['local-use translation', '64:ff9b:1::1'],
    ['not assigned', '4000::1'],
  ])('%s, %s, is not', (_, address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each([
    ['::ffff:127.0.0.1', false],
    ['::ffff:7f00:1', false],
    ['0:0:0:0:0:ffff:c0a8:0101', false],
    ['::ffff:8.8.8.8', true],
    ['64:ff9b::10.0.0.1', false],
    ['64:ff9b::a00:1', false],
    ['64:ff9b::808:808', true],
  ])('%s is judged by the IPv4 address inside', (address, expected) => {
    expect(isPublicAddress(address)).toBe(expected);
  });

  it.each(['', 'localhost', '127.1', '1.2.3.4.5', '2130706433'])('"%s" is no address', (text) => {
    expect(isPublicAddress(text)).toBe(false);
  });
});

describe('the lookup that makes the connection (R-SEC-31)', () => {
  const resolver =
    (addresses: readonly string[]): Parameters<typeof publicLookup>[0] =>
    (_name, _options, done) => {
      done(null, addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 })));
    };
  const found = (addresses: readonly string[], all: boolean): Promise<unknown> =>
    new Promise((resolve) => {
      publicLookup(resolver(addresses))('feeds.example', { all }, (error, address, family) => {
        resolve(error ?? (all ? address : { address, family }));
      });
    });

  it('gives the public addresses alone', async () => {
    expect(await found(['10.0.0.1', '8.8.8.8', '::1', '2620:fe::fe'], true)).toEqual([
      { address: '8.8.8.8', family: 4 },
      { address: '2620:fe::fe', family: 6 },
    ]);
    expect(await found(['10.0.0.1', '8.8.8.8'], false)).toEqual({ address: '8.8.8.8', family: 4 });
  });

  it('refuses a name that stands for no public address', async () => {
    for (const all of [true, false]) {
      const error = await found(['127.0.0.1', 'fd00::1'], all);
      expect(error).toBeInstanceOf(FeedError);
      expect(error).toMatchObject({ code: 'private' });
    }
  });

  it('passes on what the system says of a name it does not know', async () => {
    const failure = new Error('getaddrinfo ENOTFOUND');
    const error = await new Promise((resolve) => {
      publicLookup((_name, _options, done) => {
        done(failure, []);
      })('nowhere.example', {}, resolve);
    });
    expect(error).toBe(failure);
  });
});
