// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { Address } from '@nymphmist/core';
import { describe, expect, it } from 'vitest';
import {
  addressLines,
  addressQuery,
  formatPartialDate,
  labelText,
  languageName,
  mailLink,
  messageLink,
  mapLink,
  OPENSTREETMAP,
  propertyCaption,
  telephoneLink,
  telephoneText,
} from '../src/contact-format.js';
import { Messages } from '../src/i18n/messages.js';

const t = new Messages();

function address(parts: Partial<Address>): Address {
  return { poBox: [], extended: [], street: [], locality: [], region: [], postalCode: [], country: [], ...parts };
}

describe('telephone links (R-SEC-3)', () => {
  it.each([
    ['+33 1 23 45 67 89', 'tel:+33123456789'],
    ['(555) 010-0199', 'tel:(555)010-0199'],
    ['tel:+1-555-010-0199', 'tel:+1-555-010-0199'],
    ['TEL:+44 20 7946 0958;ext=12', 'tel:+442079460958;ext=12'],
    ['*31#', 'tel:*31%23'],
    ['tel:*31#', 'tel:*31%23'],
  ])('links %s as %s', (value, link) => {
    expect(telephoneLink(value)).toBe(link);
  });

  it.each(['call me', '+33 1 23 45 67 89 ext. 12', 'javascript:alert(1)', ''])('shows %s as text only', (value) => {
    expect(telephoneLink(value)).toBeUndefined();
  });

  it('shows a vCard 4.0 tel: URI without its scheme', () => {
    expect(telephoneText('tel:+1-555-010-0199')).toBe('+1-555-010-0199');
    expect(telephoneText(' 01 23 ')).toBe('01 23');
  });
});

describe('mail links (R-SEC-3)', () => {
  it('links an address, and refuses one that would add headers or a fragment', () => {
    expect(mailLink(' ann@example.org ')).toBe('mailto:ann@example.org');
    expect(mailLink('ann@example.org?bcc=eve@example.org')).toBeUndefined();
    expect(mailLink('ann@example.org#x')).toBeUndefined();
    expect(mailLink('')).toBeUndefined();
    expect(mailLink('"><img src=x onerror=alert(1)>@example.org')).toBeUndefined();
    expect(mailLink('ann @example.org')).toBeUndefined();
    expect(mailLink('ann@example.org, eve@example.org')).toBeUndefined();
    expect(mailLink('annexample.org')).toBeUndefined();
    expect(mailLink('ann@')).toBeUndefined();
    expect(mailLink('élodie@exemple.fr')).toBe('mailto:%C3%A9lodie@exemple.fr');
    // An example of RFC 6068 section 6.1, and an address that would carry a header if it were decoded.
    expect(mailLink('gorby%kremvax@example.com')).toBe('mailto:gorby%25kremvax@example.com');
    expect(mailLink('a%0D%0ABcc%3Aeve@example.org')).toBe('mailto:a%250D%250ABcc%253Aeve@example.org');
    expect(mailLink('a/b&c=d+e@example.org')).toBe('mailto:a%2Fb%26c%3Dd+e@example.org');
  });
});

describe('map links (R-SEC-3)', () => {
  it('encodes the values in the template', () => {
    expect(mapLink(OPENSTREETMAP.address, { query: '11 rue Pierre et Marie Curie, Paris & co' })).toBe(
      'https://www.openstreetmap.org/search?query=11%20rue%20Pierre%20et%20Marie%20Curie%2C%20Paris%20%26%20co',
    );
    expect(mapLink(OPENSTREETMAP.coordinates, { latitude: '48.8447', longitude: '2.3445' })).toBe(
      'https://www.openstreetmap.org/?mlat=48.8447&mlon=2.3445#map=17/48.8447/2.3445',
    );
  });

  it('offers no link without a template, or when the template is not http or https', () => {
    expect(mapLink(undefined, { query: 'Paris' })).toBeUndefined();
    expect(mapLink('javascript:alert({query})', { query: 'Paris' })).toBeUndefined();
    expect(mapLink('geo:{latitude},{longitude}', { latitude: '1', longitude: '2' })).toBeUndefined();
  });

  it('cannot be turned into another scheme by a value', () => {
    expect(mapLink('{query}', { query: 'javascript:alert(1)' })).toBeUndefined();
  });
});

describe('addresses', () => {
  const paris = address({
    street: ['11 rue Pierre et Marie Curie\nBâtiment A'],
    postalCode: ['75005'],
    locality: ['Paris'],
    country: ['France'],
  });

  it('writes the lines of an address, without empty lines', () => {
    expect(addressLines(paris)).toEqual(['11 rue Pierre et Marie Curie', 'Bâtiment A', '75005 Paris', 'France']);
    expect(addressLines(address({ poBox: ['BP 12'], region: ['Bretagne'] }))).toEqual(['BP 12', 'Bretagne']);
    expect(addressLines(address({}))).toEqual([]);
  });

  it('writes the address on one line to search a map with', () => {
    expect(addressQuery(paris)).toBe('11 rue Pierre et Marie Curie\nBâtiment A, 75005, Paris, France');
    expect(addressQuery(address({ poBox: ['BP 12'] }))).toBe('');
  });
});

describe('partial dates (R-DATA-15)', () => {
  it('writes the parts that are known', () => {
    expect(formatPartialDate({ year: 1867, month: 11, day: 7 }, 'en-GB')).toBe('7 November 1867');
    expect(formatPartialDate({ year: 1867, month: 11, day: 7 }, 'fr')).toBe('7 novembre 1867');
    expect(formatPartialDate({ year: undefined, month: 2, day: 29 }, 'en-GB')).toBe('29 February');
    expect(formatPartialDate({ year: 1867, month: 11, day: undefined }, 'en-GB')).toBe('November 1867');
    expect(formatPartialDate({ year: 1867, month: undefined, day: undefined }, 'en-GB')).toBe('1867');
    expect(formatPartialDate({ year: undefined, month: undefined, day: 7 }, 'en-GB')).toBe('7');
  });
});

describe('labels (R-DATA-13)', () => {
  it('translates the known types and keeps the others as written', () => {
    expect(labelText({ types: ['work', 'cell'], custom: undefined }, t)).toBe('work mobile');
    expect(labelText({ types: ['x-boat'], custom: undefined }, t)).toBe('x-boat');
    expect(labelText({ types: [], custom: undefined }, t)).toBe('');
  });

  it('shows a custom label as written', () => {
    expect(labelText({ types: ['work'], custom: 'Lab bench' }, t)).toBe('Lab bench');
  });

  it('names a property without label, or shows it as written', () => {
    expect(propertyCaption('EXPERTISE', t)).toBe('expertise');
    expect(propertyCaption('X-UNKNOWN', t)).toBe('X-UNKNOWN');
  });

  it('names a language, or shows its tag when unknown or invalid', () => {
    expect(languageName('fr', 'en')).toBe('French');
    expect(languageName('not a tag', 'en')).toBe('not a tag');
  });
});

describe('A message to several people (RFC 6068)', () => {
  it('names each of them, and proposes its subject and its first lines', () => {
    expect(messageLink({ addresses: ['lise@example.org', 'a&b@example.org'], subject: 'Tea & cake?', body: 'Tea\n4 January' })).toBe(
      'mailto:lise@example.org,a%26b@example.org?subject=Tea%20%26%20cake%3F&body=Tea%0D%0A4%20January',
    );
    expect(messageLink({ addresses: ['lise@example.org'], subject: '' })).toBe('mailto:lise@example.org');
  });

  it('leaves out what is no address, and is none without any (R-SEC-3)', () => {
    expect(messageLink({ addresses: ['urn:uuid:1', 'lise@example.org?bcc=eve@example.org', 'otto@example.org'] })).toBe('mailto:otto@example.org');
    expect(messageLink({ addresses: ['urn:uuid:1'] })).toBeUndefined();
  });
});
