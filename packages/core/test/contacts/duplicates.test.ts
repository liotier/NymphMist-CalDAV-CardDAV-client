// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Contacts that may be the same person (R-DATA-73): which telephone numbers
// are one, which pairs are proposed and why, which are not, those of whom the
// user said that they are two people (R-DATA-75), and thousands of contacts.

import { describe, expect, it } from 'vitest';
import { distinctPair, entryOf, findDuplicates, hrefKey, samePhone, type ContactEntry, type DuplicatePair } from '../../src/index.js';

const HOME = hrefKey('https://dav.example.org/alice/home/');

function entry(name: string, lines: readonly string[], collection = HOME): ContactEntry {
  const text = ['BEGIN:VCARD', 'VERSION:3.0', ...(lines.some((line) => line.startsWith('UID:')) ? [] : [`UID:${name}`]), ...lines, 'END:VCARD', ''].join('\r\n');
  return entryOf(collection, { url: `${collection}/${encodeURIComponent(name)}.vcf`, etag: '"1"', text });
}

/** What makes a pair of the two cards, or nothing. */
function reasons(one: readonly string[], other: readonly string[]): string[] {
  const [pair] = findDuplicates([entry('one', one), entry('other', other)]);
  return (pair?.reasons ?? []).map(({ kind, text }) => (text === '' ? kind : `${kind}: ${text}`));
}

const names = (entries: readonly ContactEntry[], pairs: readonly DuplicatePair[]) =>
  pairs.map(({ ids }) => ids.map((id) => entries.find((candidate) => candidate.id === id)?.formattedName).join(' + '));

describe('samePhone (R-DATA-73)', () => {
  it.each([
    ['01 00 00 00 06', '0100000006'],
    ['+33 1 00 00 00 06', '+33100000006'],
    ['+33 (0)1 00 00 00 06', '01.00.00.00.06'],
    ['0033 1 00 00 00 06', '01 00 00 00 06'],
    ['tel:+33-1-00-00-00-06', '+33 1 00 00 00 06'],
    ['+1 212 555 0100', '(212) 555-0100'],
    ['+39 06 0000 0001', '06 0000 0001'],
    ['*#06#', '*#06#'],
  ])('%s is %s', (a, b) => {
    expect(samePhone(a, b)).toBe(true);
    expect(samePhone(b, a)).toBe(true);
  });

  it.each([
    ['01 00 00 00 06', '01 00 00 00 07'],
    ['+33 1 00 00 00 06', '+32 1 00 00 00 06'],
    // Too short to tell a country from an area.
    ['+33 1234', '1234'],
    ['01 00 00 00 06 #12', '01 00 00 00 06'],
    ['', ''],
    ['unknown', 'unknown'],
  ])('%s is not %s', (a, b) => {
    expect(samePhone(a, b)).toBe(false);
  });
});

describe('findDuplicates (R-DATA-73)', () => {
  it('pairs two contacts of one name, whatever its order, case, accents and punctuation', () => {
    expect(reasons(['FN:Marie Curie', 'N:Curie;Marie;;;'], ['FN:CURIE, Marie', 'N:;;;;'])).toEqual(['name: Marie Curie']);
    expect(reasons(['FN:Émilie du Châtelet'], ['FN:Emilie du Chatelet'])).toEqual(['name: Émilie du Châtelet']);
    // Middle names, prefixes and suffixes are written by some and left out by others.
    expect(reasons(['FN:Dr Marie Salomea Curie', 'N:Curie;Marie;Salomea;Dr;'], ['FN:Marie Curie', 'N:Curie;Marie;;;'])).toEqual(['name: Dr Marie Salomea Curie']);
    expect(reasons(['FN:Marie Curie'], ['FN:Pierre Curie'])).toEqual([]);
  });

  it('but not when they were born on different days', () => {
    expect(reasons(['FN:Johann Strauss', 'BDAY:1804-03-14'], ['FN:Johann Strauss', 'BDAY:1825-10-25'])).toEqual([]);
    expect(reasons(['FN:Johann Strauss', 'BDAY:1804-03-14'], ['FN:Johann Strauss', 'BDAY;X-APPLE-OMIT-YEAR=1604:1604-03-14'])).toEqual(['name: Johann Strauss']);
  });

  it('pairs those who share an e-mail address and a word of their name', () => {
    const mail = 'EMAIL:Marie.Curie@example.org';
    expect(reasons(['FN:Marie Curie', mail], ['FN:Marie Skłodowska', 'EMAIL:marie.curie@example.org'])).toEqual(['email: Marie.Curie@example.org']);
    expect(reasons(['FN:Marie Curie', mail], ['FN:marie.curie@example.org', mail])).toEqual(['email: Marie.Curie@example.org']);
    // The address of an office, and of two people in it.
    expect(reasons(['FN:Marie Curie', 'EMAIL:institute@example.org'], ['FN:Lise Meitner', 'EMAIL:institute@example.org'])).toEqual([]);
  });

  it('pairs those who share a telephone number and whose names do not contradict each other', () => {
    const at = (name: string, number: string) => [`FN:${name}`, `TEL:${number}`];
    expect(reasons(at('Marie Curie', '+33 1 00 00 00 06'), at('M. Curie', '01 00 00 00 06'))).toEqual(['phone: +33 1 00 00 00 06']);
    expect(reasons(at('Marie Curie', '01 00 00 00 06'), at('01 00 00 00 06', '01 00 00 00 06'))).toEqual(['phone: 01 00 00 00 06']);
    // A couple, at home.
    expect(reasons(at('Marie Curie', '01 00 00 00 06'), at('Pierre Curie', '01 00 00 00 06'))).toEqual([]);
    // An extension is shared by whoever has it at their office.
    expect(reasons(at('Marie', '1234'), at('Marie Curie', '1234'))).toEqual([]);
  });

  it('pairs the copy of a card in another address book, whatever became of it, and says every reason once', () => {
    const work = hrefKey('https://dav.example.org/alice/work/');
    const both = ['UID:7b1c', 'FN:Marie Curie', 'EMAIL:marie@example.org', 'EMAIL:curie@example.org'];
    const [pair] = findDuplicates([entry('one', both), entry('two', both, work)]);
    expect(pair?.reasons.map(({ kind }) => kind)).toEqual(['card', 'name', 'email']);
    expect(findDuplicates([entry('one', ['UID:7b1c', 'FN:Marie']), entry('two', ['UID:urn:uuid:7B1C', 'FN:Pierre'], work)])[0]?.reasons).toEqual([{ kind: 'card', text: '' }]);
  });

  it('passes over groups and what cannot be read, and never pairs a contact with itself', () => {
    const group = ['FN:Friends', 'X-ADDRESSBOOKSERVER-KIND:group'];
    expect(reasons(group, group.map((line) => line))).toEqual([]);
    expect(reasons(['FN:Marie Curie', 'EMAIL:m@example.org', 'EMAIL:M@example.org', 'TEL:0100000006', 'TEL:+33 1 00 00 00 06'], ['FN:Lise Meitner'])).toEqual([]);
  });

  it('gives the pairs with the most in common first, then the order of the list', () => {
    const entries = [
      entry('a', ['FN:Ada Lovelace']),
      entry('b', ['FN:Marie Curie', 'EMAIL:m@example.org', 'TEL:0100000006']),
      entry('c', ['FN:Ada Lovelace']),
      entry('d', ['FN:Marie Curie', 'EMAIL:m@example.org', 'TEL:0100000006']),
      entry('e', ['FN:Emmy Noether', 'TEL:0100000008']),
      entry('f', ['FN:E. Noether', 'TEL:0100000008']),
    ];
    expect(names(entries, findDuplicates(entries))).toEqual(['Marie Curie + Marie Curie', 'Ada Lovelace + Ada Lovelace', 'Emmy Noether + E. Noether']);
  });

  it('leaves out those of whom the user said that they are two people (R-DATA-75)', () => {
    const [one, two, three] = ['x', 'y', 'z'].map((uid) => entry(uid, ['FN:John Smith'])) as [ContactEntry, ContactEntry, ContactEntry];
    expect(findDuplicates([one, two, three])).toHaveLength(3);
    const left = findDuplicates([one, two, three], [distinctPair(two, one)]);
    expect(left.map(({ ids }) => ids)).toEqual([
      [one.id, three.id],
      [two.id, three.id],
    ]);
  });

  it('reads 10,000 contacts at once, and does not pair hundreds of one name with each other (9.4)', () => {
    const many = Array.from({ length: 10_000 }, (_, at) =>
      entry(String(at), at % 10 === 0 ? ['FN:Reception'] : [`FN:Given${String(at % 5000)} Family${String(at % 5000)}`, `EMAIL:p${String(at)}@example.org`, `TEL:+33 1 ${String(10_000_000 + at)}`]),
    );
    const start = performance.now();
    const pairs = findDuplicates(many);
    const spent = performance.now() - start;
    expect(pairs).toHaveLength(4500 + (20 * 19) / 2);
    // Measured at some 60 ms: far from what a user waits for (5.4), on a machine as slow as one likes.
    expect(spent).toBeLessThan(2000);
  });
});
