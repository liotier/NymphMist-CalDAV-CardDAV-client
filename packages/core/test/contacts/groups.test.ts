// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Group membership (R-DATA-12): categories added and removed, members added
// in each model a group card is written in and removed wherever they are
// listed, and new group cards in both models. Lines a change does not touch
// stay as they were (R-DATA-3).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  cardModels,
  draftItems,
  editContact,
  editOperations,
  groupKey,
  memberUri,
  newGroupCard,
  parseComponent,
  productId,
  readContact,
  serialise,
  withCategory,
  withMember,
  type DraftItem,
} from '../../src/index.js';

const WRITE = { now: new Date('2026-12-15T10:00:00Z'), product: productId('1.0.0') };
const corpus = (file: string) => readFileSync(new URL(`../../../../test/fixtures/corpus/${file}`, import.meta.url), 'utf8');

function card(...lines: string[]): string {
  return ['BEGIN:VCARD', 'VERSION:3.0', 'UID:ann', 'FN:Ann', ...lines, 'END:VCARD', ''].join('\r\n');
}

/** The text after a change of items, as an edit writes it. */
function applied(text: string, change: (items: readonly DraftItem[]) => DraftItem[] | undefined): string | undefined {
  const base = parseComponent(text);
  const items = draftItems(base);
  const next = change(items);
  return next === undefined ? undefined : serialise(editContact(base, editOperations(items, next), WRITE));
}

const lines = (text: string | undefined) => (text ?? '').split('\r\n');

describe('group keys and member URIs (R-DATA-12)', () => {
  it('folds names as the directory does, ignoring case and accents', () => {
    expect(groupKey(' Comité ')).toBe(groupKey('comite'));
    expect(groupKey('Famille')).not.toBe(groupKey('Amis'));
  });

  it('names a member by its UID when that is a URI, else as a UUID URN', () => {
    expect(memberUri('3e7b1c9a-2d4f-4a6e-8b0c-1f5d7a9e3b05')).toBe('urn:uuid:3e7b1c9a-2d4f-4a6e-8b0c-1f5d7a9e3b05');
    expect(memberUri('urn:uuid:ABC')).toBe('urn:uuid:ABC');
    expect(memberUri('mailto:ann@example.org')).toBe('mailto:ann@example.org');
  });

  it('writes to a group card in the models it shows, KIND:group when it shows none', () => {
    expect(cardModels(parseComponent(corpus('apple-group.vcf')))).toEqual(['apple']);
    expect(cardModels(parseComponent(corpus('vcard4-group.vcf')))).toEqual(['kind']);
    expect(cardModels(parseComponent(card('KIND:group', 'X-ADDRESSBOOKSERVER-KIND:group')))).toEqual(['kind', 'apple']);
    expect(cardModels(parseComponent(card()))).toEqual(['kind']);
  });
});

describe('categories', () => {
  it('adds a category to the first CATEGORIES line, or in a new one', () => {
    expect(lines(applied(card('CATEGORIES:Amis,Voisins', 'CATEGORIES:Club'), (items) => withCategory(items, 'Famille', true)))).toEqual(
      expect.arrayContaining(['CATEGORIES:Amis,Voisins,Famille', 'CATEGORIES:Club']),
    );
    expect(lines(applied(card(), (items) => withCategory(items, 'Famille, proche', true)))).toContain('CATEGORIES:Famille\\, proche');
  });

  it('changes nothing when the contact already carries it, in any case or accent', () => {
    expect(applied(card('CATEGORIES:famille'), (items) => withCategory(items, 'Famille', true))).toBeUndefined();
    expect(applied(card('CATEGORIES:Amis'), (items) => withCategory(items, 'Famille', false))).toBeUndefined();
  });

  it('removes it from every line, and a line left empty with it', () => {
    const after = lines(applied(card('CATEGORIES:Comité,Amis', 'CATEGORIES:comite'), (items) => withCategory(items, 'Comité', false)));
    expect(after).toContain('CATEGORIES:Amis');
    expect(after.filter((line) => line.startsWith('CATEGORIES'))).toHaveLength(1);
  });
});

describe('members of group cards', () => {
  const apple = corpus('apple-group.vcf');

  it("adds a member in Apple's dialect to an Apple card, leaving every other line as it was (R-DATA-3)", () => {
    const after = lines(applied(apple, (items) => withMember(items, '3e7b1c9a-2d4f-4a6e-8b0c-1f5d7a9e3b05', true, ['apple'])));
    expect(after).toContain('X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:3e7b1c9a-2d4f-4a6e-8b0c-1f5d7a9e3b05');
    for (const line of lines(apple).filter((line) => line !== '' && !/^(?:REV|PRODID):/u.test(line))) expect(after).toContain(line);
    expect(after.filter((line) => line.startsWith('MEMBER'))).toEqual([]);
  });

  it('adds a member to each model a card is written in, and nothing when it is listed already, whatever the case', () => {
    const both = card('KIND:group', 'X-ADDRESSBOOKSERVER-KIND:group');
    const after = lines(applied(both, (items) => withMember(items, 'urn:uuid:ABC', true, ['kind', 'apple'])));
    expect(after).toEqual(expect.arrayContaining(['MEMBER:urn:uuid:ABC', 'X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:ABC']));
    expect(applied(apple, (items) => withMember(items, '6b29fc40-ca47-1067-b31d-00dd010662da', true, ['apple']))).toBeUndefined();
  });

  it('removes a member wherever it is listed, matched as R-DATA-12 says', () => {
    const after = lines(applied(apple, (items) => withMember(items, '6b29fc40-ca47-1067-b31d-00dd010662da', false, ['apple'])));
    expect(after.filter((line) => line.startsWith('X-ADDRESSBOOKSERVER-MEMBER'))).toEqual(['X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:8a2d4f6b-1c3e-4b5a-9e7d-0f2a4c6e8b06']);
    expect(applied(apple, (items) => withMember(items, 'nobody', false, ['apple']))).toBeUndefined();
  });
});

describe('new group cards (R-DATA-12)', () => {
  const options = { ...WRITE, uid: 'd1c2b3a4-9e8f-4d7c-b6a5-4f3e2d1c0b9a' };

  it('writes KIND:group with MEMBER in vCard 4.0', () => {
    const text = serialise(newGroupCard('Comité', ['3e7b1c9a-2d4f-4a6e-8b0c-1f5d7a9e3b05'], { ...options, version: '4.0', model: 'kind' }));
    expect(lines(text)).toEqual([
      'BEGIN:VCARD',
      'VERSION:4.0',
      'PRODID:-//NymphMist//NymphMist 1.0.0//EN',
      'UID;VALUE=text:d1c2b3a4-9e8f-4d7c-b6a5-4f3e2d1c0b9a',
      'KIND:group',
      'FN:Comité',
      'MEMBER:urn:uuid:3e7b1c9a-2d4f-4a6e-8b0c-1f5d7a9e3b05',
      'REV:20261215T100000Z',
      'END:VCARD',
      '',
    ]);
    expect(readContact(parseComponent(text))).toMatchObject({ kind: 'group', members: ['urn:uuid:3e7b1c9a-2d4f-4a6e-8b0c-1f5d7a9e3b05'] });
  });

  it("writes Apple's dialect, with the N that vCard 3.0 requires", () => {
    const text = serialise(newGroupCard('Famille; proche', ['ANN'], { ...options, version: '3.0', model: 'apple' }));
    expect(lines(text)).toEqual(
      expect.arrayContaining(['VERSION:3.0', 'UID:d1c2b3a4-9e8f-4d7c-b6a5-4f3e2d1c0b9a', 'FN:Famille\\; proche', 'N:Famille\\; proche;;;;', 'X-ADDRESSBOOKSERVER-KIND:group', 'X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:ANN']),
    );
    expect(readContact(parseComponent(text))).toMatchObject({ kind: 'group', formattedName: 'Famille; proche' });
  });

  it('refuses KIND:group in vCard 3.0, which defines neither KIND nor MEMBER', () => {
    expect(() => newGroupCard('G', [], { ...options, version: '3.0', model: 'kind' })).toThrow(RangeError);
  });
});
