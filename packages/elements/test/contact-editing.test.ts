// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The helpers of the contact editor (M4b): labels offered and recognised
// (R-DATA-13), the conversions between an item's parts and the fields of the
// form, dates in each vCard version (R-DATA-10), and where each property is
// edited.

import { describe, expect, it } from 'vitest';
import {
  choiceOf,
  dateFromInput,
  dateInput,
  forVersion,
  LABEL_CHOICES,
  linesFromText,
  listFromText,
  newItem,
  NO_LABEL,
  partText,
  relatedProperty,
  sectionOf,
  withPart,
} from '../src/contact-editing.js';
import { en } from '../src/i18n/en.js';

const TEL = LABEL_CHOICES['TEL'] ?? [];

function label(types: string[], custom?: string) {
  return { types, custom };
}

describe('the labels offered (R-DATA-13)', () => {
  it('name messages of the catalogue, and no two choices of a property alike', () => {
    for (const [property, choices] of Object.entries(LABEL_CHOICES)) {
      for (const choice of choices) expect(Object.keys(en), `${property} ${choice.message}`).toContain(choice.message);
      const keys = choices.map((choice) => [...choice.types].sort().join(','));
      expect(new Set(keys).size, property).toBe(keys.length);
    }
  });

  it.each([
    [['cell'], 0],
    [['CELL'], 0],
    // Apple writes "mobile"; "voice" beside another type says nothing more.
    [['mobile'], 0],
    [['cell', 'voice'], 0],
    [['home'], 1],
    [['fax', 'home'], 4],
    [['WORK', 'FAX'], 5],
    [['voice'], undefined],
    [['x-custom'], undefined],
    [['home', 'cell'], undefined],
  ])('recognises the telephone types %j as choice %s', (types, expected) => {
    expect(choiceOf(label(types), TEL)).toBe(expected);
  });

  it('recognises no choice in a custom label or in no label', () => {
    expect(choiceOf(label(['home'], 'Chalet'), TEL)).toBeUndefined();
    expect(choiceOf(NO_LABEL, TEL)).toBeUndefined();
  });

  it('offers related people as RELATED in vCard 4.0 and as Apple X-ABRELATEDNAMES in 3.0', () => {
    expect(relatedProperty('4.0')).toBe('RELATED');
    expect(relatedProperty('3.0')).toBe('X-ABRELATEDNAMES');
    expect(LABEL_CHOICES['RELATED']).toBe(LABEL_CHOICES['X-ABRELATEDNAMES']);
  });
});

describe('the parts of an item as fields', () => {
  it('joins the texts of a component, and reads a missing component as empty', () => {
    expect(partText([['Lovelace'], ['Ada', 'Augusta']], 1)).toBe('Ada, Augusta');
    expect(partText([['1 rue A', 'Bâtiment B']], 0, '\n')).toBe('1 rue A\nBâtiment B');
    expect(partText([['x']], 4)).toBe('');
  });

  it('replaces one component, adding the empty ones before it, without changing the parts given', () => {
    const parts = [['Lovelace'], ['Ada']];
    expect(withPart(parts, 1, ['Augusta'])).toEqual([['Lovelace'], ['Augusta']]);
    expect(withPart(parts, 4, ['Countess'])).toEqual([['Lovelace'], ['Ada'], [], [], ['Countess']]);
    expect(parts).toEqual([['Lovelace'], ['Ada']]);
  });

  it('splits a typed list at commas, trimmed, without empty entries', () => {
    expect(listFromText(' Ada , Countess,, ')).toEqual(['Ada', 'Countess']);
    expect(listFromText('')).toEqual([]);
  });

  it('keeps the lines of a street, whatever their line breaks, without trailing empty lines', () => {
    expect(linesFromText('1 rue A\r\nBâtiment B\n\n')).toEqual(['1 rue A', 'Bâtiment B']);
    expect(linesFromText('1 rue A\rBâtiment B')).toEqual(['1 rue A', 'Bâtiment B']);
    expect(linesFromText('')).toEqual([]);
  });

  it('makes new items without origin, label or preference', () => {
    expect(newItem('TEL', [['']])).toEqual({ property: 'TEL', parts: [['']], label: NO_LABEL, preferred: false, origin: undefined });
    expect(newItem('X-ABDATE', [['']], label(['anniversary'])).label).toEqual(label(['anniversary']));
  });
});

describe('dates in the form (R-DATA-10)', () => {
  it.each([
    ['19960415', '1996-04-15'],
    ['1996-04-15', '1996-04-15'],
    ['', ''],
  ])('shows the full date %j in a date field as %j', (value, input) => {
    expect(dateInput(value)).toBe(input);
  });

  it.each(['--0415', '---15', '1996', '1996-04', '1996-04-15T10:00:00Z', '19960415t1000', 'circa 1815'])(
    'leaves %j as written: no date field holds it',
    (value) => {
      expect(dateInput(value)).toBeUndefined();
    },
  );

  it('writes a date typed in a date field in the format of the vCard version', () => {
    expect(dateFromInput('1996-04-15', '4.0')).toBe('19960415');
    expect(dateFromInput('1996-04-15', '3.0')).toBe('1996-04-15');
    expect(dateFromInput('', '4.0')).toBe('');
  });
});

describe('a new contact whose address book changes (R-DATA-10, R-DATA-13)', () => {
  it('writes related persons and full dates in the version of the address book chosen', () => {
    const related = newItem('RELATED', [['Pierre Curie']], label(['spouse']));
    const birthday = newItem('BDAY', [['18671107']]);
    const anniversary = newItem('ANNIVERSARY', [['18950726']]);
    expect(forVersion(related, '3.0')).toEqual({ ...related, property: 'X-ABRELATEDNAMES' });
    expect(forVersion(birthday, '3.0').parts).toEqual([['1867-11-07']]);
    expect(forVersion(anniversary, '3.0')).toEqual({ ...anniversary, property: 'X-ABDATE', label: label(['anniversary']), parts: [['1895-07-26']] });
    expect(forVersion(forVersion(related, '3.0'), '4.0')).toEqual(related);
    expect(forVersion(newItem('X-ABDATE', [['1895-07-26']], label(['anniversary'])), '4.0').parts).toEqual([['18950726']]);
  });

  it('keeps other items, and dates it shows as written, unchanged', () => {
    const phone = newItem('TEL', [['+33 1 00 00 00 06']]);
    const partial = newItem('BDAY', [['--1107']]);
    expect(forVersion(phone, '3.0')).toBe(phone);
    expect(forVersion(partial, '3.0')).toBe(partial);
    expect(forVersion(newItem('BDAY', [['']]), '3.0').parts).toEqual([['']]);
  });
});

describe('the sections of the form', () => {
  it.each([
    ['N', 'name'],
    ['X-PHONETIC-LAST-NAME', 'name'],
    ['ORG', 'work'],
    ['TEL', 'phone'],
    ['IMPP', 'messaging'],
    ['X-ABRELATEDNAMES', 'related'],
    ['ANNIVERSARY', 'date'],
    ['X-ABDATE', 'date'],
    ['CATEGORIES', 'note'],
  ])('edits %s in the section %s', (property, section) => {
    expect(sectionOf(property)).toBe(section);
  });

  it.each(['PHOTO', 'GEO', 'X-EVOLUTION-SPOUSE', 'MEMBER', 'KEY'])('puts %s in no section: kept as received, or edited apart like the photo (R-DATA-1, R-DATA-14)', (property) => {
    expect(sectionOf(property)).toBeUndefined();
  });
});
