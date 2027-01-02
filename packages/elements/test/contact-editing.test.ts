// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The helpers of the contact editor (M4b): labels offered and recognised
// (R-DATA-13), the conversions between an item's parts and the fields of the
// form, dates in each vCard version (R-DATA-10), and where each property is
// edited.

import { forVersion, relatedProperty } from '@nymphmist/core';
import { describe, expect, it } from 'vitest';
import {
  choiceOf,
  dateFields,
  dateOrder,
  LABEL_CHOICES,
  linesFromText,
  listFromText,
  newItem,
  NO_LABEL,
  partsOf,
  partText,
  readDate,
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

describe('dates in the form (R-DATA-17)', () => {
  const fields = (day: string, month: string, year: string) => ({ day, month, year });

  it.each([
    ['19960415', fields('15', '4', '1996')],
    ['1996-04-15', fields('15', '4', '1996')],
    ['--0415', fields('15', '4', '')],
    ['--04-15', fields('15', '4', '')],
    ['0070-01-02', fields('2', '1', '0070')],
    ['1996-04', fields('', '4', '1996')],
    ['1996', fields('', '', '1996')],
    ['---15', fields('15', '', '')],
    ['1996-04-15T10:00:00Z', fields('15', '4', '1996')],
    ['', fields('', '', '')],
  ])('shows %j in three fields', (value, shown) => {
    expect(dateFields(value)).toEqual(shown);
  });

  it('has no fields for what is no date', () => {
    for (const value of ['circa 1815', '15/04/1996', 'T1000']) expect(dateFields(value)).toBeUndefined();
  });

  it.each([
    [fields('15', '4', '1996'), '19960415', '1996-04-15'],
    [fields(' 5', '4', ' 1996 '), '19960405', '1996-04-05'],
    [fields('15', '4', ''), '--0415', '--04-15'],
    [fields('29', '2', ''), '--0229', '--02-29'],
    [fields('29', '2', '2024'), '20240229', '2024-02-29'],
    [fields('', '', ''), '', ''],
  ])('writes %j as the version has it', (typed, v4, v3) => {
    expect(readDate(typed, '4.0')).toEqual({ value: v4 });
    expect(readDate(typed, '3.0')).toEqual({ value: v3 });
  });

  it('takes a year, or a year and a month, where the version has them', () => {
    expect(readDate(fields('', '', '1996'), '4.0')).toEqual({ value: '1996' });
    expect(readDate(fields('', '4', '1996'), '4.0')).toEqual({ value: '1996-04' });
    expect(readDate(fields('', '4', '1996'), '3.0')).toEqual({ problem: 'incomplete', field: 'day' });
  });

  it.each([
    [fields('15', '', ''), 'incomplete', 'month'],
    [fields('15', '', '1996'), 'incomplete', 'month'],
    [fields('', '4', ''), 'incomplete', 'day'],
    [fields('15th', '4', ''), 'incomplete', 'day'],
    [fields('15', '4', '96'), 'incomplete', 'year'],
    [fields('0', '4', ''), 'impossible', 'day'],
    [fields('31', '4', ''), 'impossible', 'day'],
    [fields('30', '2', ''), 'impossible', 'day'],
    [fields('29', '2', '2023'), 'impossible', 'day'],
  ])('refuses %j, and says where', (typed, problem, field) => {
    expect(readDate(typed, '4.0')).toEqual({ problem, field });
  });

  it('keeps the time of the date it replaces, and its way of writing', () => {
    expect(readDate(fields('16', '4', '1996'), '4.0', '1996-04-15T10:00:00Z')).toEqual({ value: '1996-04-16T10:00:00Z' });
    expect(readDate(fields('16', '4', '1996'), '3.0', '19960415T100000-0500')).toEqual({ value: '19960416T100000-0500' });
    expect(readDate(fields('16', '4', ''), '4.0', '--0415T10')).toEqual({ value: '--0416T10' });
    expect(readDate(fields('16', '4', '1996'), '4.0', 'the fifteenth')).toEqual({ value: '19960416' });
  });

  it('reads the digits of Persian and Arabic, and writes those of vCard', () => {
    expect(readDate(fields('۱۵', '4', '۱۹۹۶'), '4.0')).toEqual({ value: '19960415' });
    expect(readDate(fields('١٥', '4', ''), '4.0')).toEqual({ value: '--0415' });
  });

  it('puts the fields in the order of the locale', () => {
    expect(dateOrder('en-US')).toEqual(['month', 'day', 'year']);
    for (const locale of ['en-GB', 'fr', 'de', 'es', 'it', 'pt', 'cs', 'da', 'fa', 'fi', 'id', 'nl', 'pl', 'sv', 'te', 'tr', 'uk']) expect(dateOrder(locale), locale).toEqual(['day', 'month', 'year']);
    for (const locale of ['hu', 'zh']) expect(dateOrder(locale), locale).toEqual(['year', 'month', 'day']);
  });
});

describe('a new contact whose address book changes (R-DATA-10, R-DATA-13)', () => {
  it('writes related persons and anniversaries as the version of the address book chosen has them', () => {
    const related = newItem('RELATED', [['Pierre Curie']], label(['spouse']));
    const anniversary = newItem('ANNIVERSARY', [['']]);
    expect(forVersion(related, '3.0')).toEqual({ ...related, property: 'X-ABRELATEDNAMES' });
    expect(forVersion(anniversary, '3.0')).toEqual({ ...anniversary, property: 'X-ABDATE', label: label(['anniversary']) });
    expect(forVersion(forVersion(related, '3.0'), '4.0')).toEqual(related);
  });

  it('keeps other items', () => {
    const phone = newItem('TEL', [['+33 1 00 00 00 06']]);
    const birthday = newItem('BDAY', [['']]);
    expect(forVersion(phone, '3.0')).toBe(phone);
    expect(forVersion(birthday, '3.0')).toBe(birthday);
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

describe('what an event tells of somebody, in the form of a new contact (5.1)', () => {
  const fields = (name: string) => {
    const parts = partsOf({ name, email: 'otto@example.org' });
    const [family, given] = parts.get('N') ?? [];
    return { family: family?.[0], given: given?.[0], shown: parts.get('FN')?.[0]?.[0], email: parts.get('EMAIL')?.[0]?.[0] };
  };

  it('has the parts of a name that says where they are, and any other whole', () => {
    const email = 'otto@example.org';
    expect(fields('Otto Hahn')).toEqual({ given: 'Otto', family: 'Hahn', shown: 'Otto Hahn', email });
    expect(fields(' Hahn, Otto ')).toEqual({ given: 'Otto', family: 'Hahn', shown: 'Otto Hahn', email });
    expect(fields('Ludwig van Beethoven')).toEqual({ given: '', family: '', shown: 'Ludwig van Beethoven', email });
    expect(fields('Otto')).toEqual({ given: '', family: '', shown: 'Otto', email });
    expect(fields('')).toEqual({ given: '', family: '', shown: '', email });
  });
});
