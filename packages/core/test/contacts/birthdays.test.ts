// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it } from 'vitest';
import { ContactDirectory, DEFAULT_CONTACT_PREFERENCES, hrefKey, type StoredObject } from '../../src/index.js';

const BOOK = 'https://dav.example.org/alice/contacts/';
const day = (text: string): Temporal.PlainDate => Temporal.PlainDate.from(text);

function card(name: string, ...lines: readonly string[]): StoredObject {
  return { url: `${BOOK}${name}.vcf`, etag: '"1"', text: ['BEGIN:VCARD', 'VERSION:3.0', `UID:${name}`, `FN:${name}`, ...lines, 'END:VCARD', ''].join('\r\n') };
}

function directory(...cards: readonly StoredObject[]): ContactDirectory {
  const created = new ContactDirectory();
  created.replace(hrefKey(BOOK), new Map(cards.map((one) => [hrefKey(one.url), one])));
  return created;
}

const between = (d: ContactDirectory, from: string, to: string) => d.birthdays({ from: day(from), to: day(to), preferences: DEFAULT_CONTACT_PREFERENCES, locale: 'en' });
const told = (d: ContactDirectory, from: string, to: string): string[] => between(d, from, to).map(({ name, date, age }) => `${date.toString()} ${name ?? '?'} ${String(age)}`);

describe('Birthdays of contacts (R-DATA-72)', () => {
  it('fall each year on their day, with the age if the year is known', () => {
    const d = directory(card('Lise', 'BDAY:1878-11-07'), card('Otto', 'BDAY:18790308'), card('Maria', 'BDAY;X-APPLE-OMIT-YEAR=1604:1604-11-07'), card('Emmy', 'BDAY:--0323'));
    expect(told(d, '2026-11-01', '2026-12-01')).toEqual(['2026-11-07 Lise 148', '2026-11-07 Maria undefined']);
    // From December to April, over the end of a year; the last day is excluded.
    expect(told(d, '2026-12-28', '2027-03-23')).toEqual(['2027-03-08 Otto 148']);
    expect(told(d, '2026-12-28', '2027-03-24')).toEqual(['2027-03-08 Otto 148', '2027-03-23 Emmy undefined']);
    expect(told(d, '2026-11-07', '2028-11-08').filter((text) => text.includes('Lise'))).toEqual(['2026-11-07 Lise 148', '2027-11-07 Lise 149', '2028-11-07 Lise 150']);
  });

  it('of 29 February falls on the 28th in the years that have no 29th', () => {
    const d = directory(card('Leap', 'BDAY:2004-02-29'), card('Unsaid', 'BDAY:--0229'));
    expect(told(d, '2027-02-01', '2027-03-08')).toEqual(['2027-02-28 Leap 23', '2027-02-28 Unsaid undefined']);
    expect(told(d, '2028-02-01', '2028-03-08')).toEqual(['2028-02-29 Leap 24', '2028-02-29 Unsaid undefined']);
  });

  it('do not come before the birth, nor for those who died', () => {
    const d = directory(card('Child', 'BDAY:2026-05-04'), card('Dead', 'BDAY:1912-06-23', 'DEATHDATE:1954-06-07'));
    expect(told(d, '2025-01-01', '2025-12-31')).toEqual([]);
    expect(told(d, '2026-05-01', '2026-07-01')).toEqual(['2026-05-04 Child 0']);
  });

  it.each(['1980', '1980-02', '--02', '---07', '2001-02-29', '--0230', '--1301', '--0100', '7 November', ''])('leave out a date without a day of a month, or that never was: %s', (value) => {
    expect(told(directory(card('One', `BDAY:${value}`)), '2026-01-01', '2029-01-01')).toEqual([]);
  });

  it('leave out groups', () => {
    expect(told(directory(card('Family', 'X-ADDRESSBOOKSERVER-KIND:group', 'BDAY:1980-02-03')), '2026-01-01', '2027-01-01')).toEqual([]);
  });

  it('are the same array until a contact changes', () => {
    const d = directory(card('Lise', 'BDAY:1878-11-07'));
    const found = between(d, '2026-11-01', '2026-12-01');
    expect(between(d, '2026-11-01', '2026-12-01')).toBe(found);
    d.apply(hrefKey(BOOK), { upserts: [{ ...card('Lise', 'BDAY:1878-11-08'), etag: '"2"' }] });
    expect(told(d, '2026-11-01', '2026-12-01')).toEqual(['2026-11-08 Lise 148']);
  });
});
