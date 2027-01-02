// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Reading .vcf files (R-DATA-41, R-DATA-43): cards of 3.0 and 4.0 as they are, and those of 2.1 converted (R-DATA-11).

import { describe, expect, it } from 'vitest';
import { findProperties, firstProperty, parseComponent, readContact, type Contact } from '../../src/index.js';
import { fixture, inTime, lines, many, onlyItem, readFixture, readText } from './support.js';

const card21 = (...content: string[]): string => lines('BEGIN:VCARD', 'VERSION:2.1', ...content, 'END:VCARD');
const contact = (text: string | undefined): Contact => readContact(parseComponent(text ?? ''));
/** The lines of a card that hold this property, unfolded. */
const written = (text: string | undefined, name: string): string[] =>
  (text ?? '').replace(/\r\n /gu, '').split('\r\n').filter((line) => new RegExp(`^${name}[;:]`, 'u').test(line));

describe('cards of vCard 3.0 and 4.0 (R-DATA-41)', () => {
  it.each(['apple-contact.vcf', 'google-contact.vcf', 'davx5-contact.vcf', 'evolution-contact.vcf', 'vcard4-contact.vcf', 'vcard4-group.vcf', 'apple-group.vcf'])(
    '%s keeps its bytes when nothing is missing',
    (name) => {
      const source = new TextDecoder().decode(fixture(`corpus/${name}`));
      const item = onlyItem(readText(source));
      expect(item.named).toBe(/^UID/mu.test(source));
      if (item.named) expect(item.text).toBe(source);
      expect(item.group).toBe(name.includes('group') ? true : undefined);
    },
  );

  it('adds what the version requires and the file lacks', () => {
    const file = readFixture('broken.vcf');
    expect(file.items.map(({ title }) => title)).toEqual(['Newer Doe', 'Pierre Curie', 'Ada Lovelace']);
    const [, pierre, ada] = file.items;
    expect(pierre?.text).toBe(lines('BEGIN:VCARD', 'VERSION:3.0', `UID:${pierre?.uid ?? ''}`, 'FN:Pierre Curie', 'N:Curie;Pierre;;;', 'EMAIL;TYPE=INTERNET:pierre.curie@example.com', 'END:VCARD'));
    expect(ada?.text).toBe(lines('BEGIN:VCARD', 'VERSION:4.0', `UID;VALUE=text:${ada?.uid ?? ''}`, 'FN:Ada Lovelace', 'END:VCARD'));
  });

  it('lists what is not imported, with the reason (R-DATA-43)', () => {
    expect(readFixture('broken.vcf').skipped).toEqual([
      { reason: 'repeated', title: 'Older Doe', line: 1 },
      { reason: 'unreadable', title: 'Broken "line', line: 24 },
      { reason: 'incomplete', title: undefined, line: 29 },
      { reason: 'unreadable', title: 'From the future', line: 34 },
      { reason: 'unreadable', title: 'Cut short', line: 38 },
    ]);
  });

  it('reads a file of several cards, whatever the case of their lines', () => {
    expect(readText(new TextDecoder().decode(fixture('corpus/two-vcards.vcf'))).items).toHaveLength(2);
  });
});

describe('a card of vCard 2.1 from Outlook (R-DATA-11)', () => {
  const item = onlyItem(readFixture('outlook-21.vcf'));

  it('is converted to either version, with all it says', () => {
    for (const [version, text] of [['3.0', item.text], ['4.0', item.text4]] as const) {
      const read = contact(text);
      expect(read.version).toBe(version);
      expect(read.formattedName).toBe('Prof. Irène Joliot-Curie');
      expect(read.name).toEqual({ family: ['Joliot-Curie'], given: ['Irène'], additional: [], prefixes: ['Prof.'], suffixes: [] });
      expect(written(text, 'ORG')).toEqual(['ORG:Institut du Radium;Chimie\\, physique']);
      // The character set of the note is UTF-8, although nothing says so; its line break is that of the value.
      expect(written(text, 'NOTE')).toEqual(['NOTE:Radioactivité artificielle\\nPrix Nobel\\; avec Frédéric']);
      expect(read.fields.find(({ kind }) => kind === 'address')?.address).toMatchObject({ street: ['11 rue Pierre-et-Marie-Curie; bâtiment B'], locality: ['Paris'], postalCode: ['75005'], country: ['France'] });
      expect(read.photos).toEqual([expect.objectContaining({ kind: 'inline', mediaType: 'image/png' })]);
      expect(firstProperty(parseComponent(text ?? ''), 'UID')?.value).toBe(item.uid);
    }
  });

  it('keeps the types that the version knows, and the preferred one', () => {
    expect(written(item.text, 'TEL')).toEqual(['TEL;TYPE=WORK,VOICE:+33 1 99 00 12 34', 'TEL;TYPE=CELL,VOICE:+33 6 39 98 12 34', 'TEL;TYPE=WORK,FAX,PREF:+33 1 99 00 12 35']);
    expect(written(item.text4, 'TEL')).toEqual(['TEL;TYPE=WORK,VOICE:+33 1 99 00 12 34', 'TEL;TYPE=CELL,VOICE:+33 6 39 98 12 34', 'TEL;TYPE=WORK,FAX;PREF=1:+33 1 99 00 12 35']);
    expect(written(item.text, 'EMAIL')).toEqual(['EMAIL;TYPE=INTERNET,PREF:irene.joliot-curie@example.com']);
    expect(written(item.text4, 'EMAIL')).toEqual(['EMAIL;PREF=1:irene.joliot-curie@example.com']);
  });

  it('writes dates, places and labels as each version has them', () => {
    expect([written(item.text, 'BDAY'), written(item.text4, 'BDAY')]).toEqual([['BDAY:1897-09-12'], ['BDAY:18970912']]);
    expect([written(item.text, 'GEO'), written(item.text4, 'GEO')]).toEqual([['GEO:48.8443;2.3445'], ['GEO:geo:48.8443,2.3445']]);
    expect(written(item.text, 'LABEL')).toEqual(['LABEL;TYPE=WORK,PREF:11 rue Pierre-et-Marie-Curie\\n75005 Paris\\nFrance']);
    expect(written(item.text4, 'LABEL')).toEqual([]);
    expect(findProperties(parseComponent(item.text4 ?? ''), 'ADR')[0]?.parameters.find(({ name }) => name === 'LABEL')?.values).toEqual(['11 rue Pierre-et-Marie-Curie\n75005 Paris\nFrance']);
  });
});

describe('cards of vCard 2.1 from Android (R-DATA-11)', () => {
  const file = readFixture('android-21.vcf');

  it('are converted, one by one; a card that names nobody is left out', () => {
    expect(file.items.map(({ title }) => title)).toEqual(['Jan Łukasiewicz', '112', 'The Secretary']);
    expect(file.skipped).toEqual([{ reason: 'incomplete', title: undefined, line: 20 }]);
  });

  it('keep the nickname, the anniversary and the photo that Android writes its own way', () => {
    const [jan] = file.items;
    expect(written(jan?.text, 'NICKNAME')).toEqual(['NICKNAME:Janek']);
    expect([written(jan?.text, 'X-ANNIVERSARY'), written(jan?.text4, 'ANNIVERSARY')]).toEqual([['X-ANNIVERSARY:1902-07-15'], ['ANNIVERSARY:19020715']]);
    // What has no place in the model stays as it was.
    expect(written(jan?.text, 'X-ANDROID-CUSTOM')).toEqual(['X-ANDROID-CUSTOM:vnd.android.cursor.item/relation;Regina;14;;;;;;;;;;;;;']);
    for (const text of [jan?.text, jan?.text4]) expect(contact(text).photos).toEqual([expect.objectContaining({ kind: 'inline', mediaType: 'image/png' })]);
  });

  it('do not take the card of an agent for another contact, nor its name for theirs', () => {
    const secretary = file.items[2];
    expect(secretary?.text).not.toContain('Agent');
    expect(written(secretary?.text, 'N')).toEqual(['N:Secretary;The;;;']);
  });

  it('write a birthday without a year as others read it', () => {
    const secretary = file.items[2];
    expect(written(secretary?.text, 'BDAY')).toEqual(['BDAY;X-APPLE-OMIT-YEAR=1604:1604-04-12']);
    expect(written(secretary?.text4, 'BDAY')).toEqual(['BDAY:--0412']);
    for (const text of [secretary?.text, secretary?.text4]) expect(contact(text).fields.find(({ kind }) => kind === 'date')?.date).toEqual({ year: undefined, month: 4, day: 12 });
  });
});

describe('the details of vCard 2.1', () => {
  const convert = (...content: string[]): string => onlyItem(readText(card21('FN:X', ...content))).text;
  const convert4 = (...content: string[]): string => onlyItem(readText(card21('FN:X', ...content))).text4 ?? '';

  it('reads quoted-printable in the character set it names, soft breaks included', () => {
    expect(written(convert('NOTE;CHARSET=ISO-8859-2;ENCODING=QUOTED-PRINTABLE:=A3=F3d=', '=BC'), 'NOTE')).toEqual(['NOTE:Łódź']);
    // One that does not exist, and bytes that are not UTF-8.
    expect(written(convert('NOTE;CHARSET=NONE-SUCH;QUOTED-PRINTABLE:caf=E9'), 'NOTE')).toEqual(['NOTE:café']);
    // "=" that encodes nothing, and characters that needed encoding.
    expect(written(convert('NOTE;ENCODING=QUOTED-PRINTABLE:1+1=2, naïve 🙂'), 'NOTE')).toEqual(['NOTE:1+1=2\\, naïve 🙂']);
  });

  it('leaves no line break in an address, where one would cut the line written (R-DATA-11)', () => {
    const lines = ['URL;ENCODING=QUOTED-PRINTABLE:http://example.com/=0D=0ANOTE:not a note', 'PHOTO;VALUE=URL;ENCODING=QUOTED-PRINTABLE:http://example.com/a=0Ab.png', 'UID;ENCODING=QUOTED-PRINTABLE:urn:uuid:1=0A2'];
    for (const text of [convert(...lines), convert4(...lines)]) {
      expect(written(text, 'URL')).toEqual(['URL:http://example.com/NOTE:notanote']);
      expect(written(text, 'NOTE')).toEqual([]);
      expect(contact(text).photos).toEqual([{ kind: 'external', uri: 'http://example.com/ab.png' }]);
    }
    expect(written(convert4(...lines), 'UID')).toEqual(['UID:urn:uuid:12']);
  });

  it('escapes what 2.1 leaves as it is', () => {
    expect(written(convert('NOTE:a, b; c\\d'), 'NOTE')).toEqual(['NOTE:a\\, b\\; c\\\\d']);
    expect(written(convert('ORG:R\\;D;Sales, too'), 'ORG')).toEqual(['ORG:R\\;D;Sales\\, too']);
  });

  it('keeps the white space of a fold, which is that of the value', () => {
    expect(written(convert('NOTE:one', ' two'), 'NOTE')).toEqual(['NOTE:one two']);
  });

  it('ends base64 at an empty line or at the next property', () => {
    for (const between of [[''], []]) {
      const text = convert('PHOTO;JPEG;BASE64:', '/9j/4AAQ', ' SkZJRg==', ...between, 'TEL:1');
      expect(written(text, 'PHOTO')).toEqual(['PHOTO;ENCODING=b;TYPE=JPEG:/9j/4AAQSkZJRg==']);
      expect(written(text, 'TEL')).toEqual(['TEL:1']);
    }
  });

  it('keeps the address of a photo, and forgets one that the message carried beside the card', () => {
    expect(written(convert('PHOTO;VALUE=URL:https://example.com/a.png'), 'PHOTO')).toEqual(['PHOTO;VALUE=uri:https://example.com/a.png']);
    expect(written(convert4('PHOTO;VALUE=URL:https://example.com/a.png'), 'PHOTO')).toEqual(['PHOTO:https://example.com/a.png']);
    expect(written(convert('PHOTO;VALUE=CONTENT-ID:<photo@example.com>'), 'PHOTO')).toEqual([]);
  });

  it('keeps a birthday that is no date, beside in 3.0 and as text in 4.0', () => {
    expect(written(convert('BDAY:in spring'), 'X-BDAY')).toEqual(['X-BDAY:in spring']);
    expect(written(convert4('BDAY:in spring'), 'BDAY')).toEqual(['BDAY;VALUE=text:in spring']);
  });

  it('makes a formatted name of what there is (R-DATA-16)', () => {
    expect(onlyItem(readText(card21('N:Curie;Marie;Salomea;Dr'))).title).toBe('Dr Marie Salomea Curie');
    expect(onlyItem(readText(card21('N:;;', 'ORG:Radium Ltd;Sales'))).title).toBe('Radium Ltd');
  });

  it('keeps the UID and the property groups that the file gives', () => {
    const item = onlyItem(readText(card21('FN:X', 'UID:abc', 'A.TEL;HOME:1', 'A.NOTE:their home')));
    expect(item).toMatchObject({ uid: 'abc', named: true });
    expect(item.text).toContain('A.TEL;TYPE=HOME:1\r\nA.NOTE:their home\r\n');
  });

  it('gives a property it does not know a name that vCard 4.0 allows', () => {
    expect(convert4('X-THING;WORK:a;b', 'MYPROP:c')).toContain('X-THING;TYPE=WORK:a;b\r\nX-MYPROP:c\r\n');
  });
});

describe('a file made to stop the application (R-SEC-24)', () => {
  const GOOD = lines('BEGIN:VCARD', 'VERSION:3.0', 'UID:good', 'FN:Good', 'N:Good;;;;', 'END:VCARD');

  it.each([
    ['a value that goes on for 16,000 lines', card21('FN:Endless', `NOTE;ENCODING=QUOTED-PRINTABLE:${many(16_000, () => 'caf=C3=A9 '.repeat(7)).join('=\r\n')}`)],
    ['a value that encodes nothing and should', card21('FN:Endless', `NOTE;ENCODING=QUOTED-PRINTABLE:${'é=C3=A9'.repeat(200_000)}`)],
    ['labels that are of no address', card21('FN:Endless', ...many(15_000, (i) => `LABEL;HOME:${String(i)}`), ...many(15_000, (i) => `ADR;WORK:;;${String(i)}`))],
    ['a line with types by the hundred thousand', card21('FN:Endless', `TEL${';HOME'.repeat(200_000)}:1`)],
    ['a card of 3.0 without what it requires', lines('BEGIN:VCARD', 'N:Endless', ...many(50_000, (i) => `X-A:${String(i)}`), 'END:VCARD')],
    ['a card of 3.0 with nicknames by the hundred thousand', lines('BEGIN:VCARD', 'VERSION:3.0', 'FN:Endless', ...many(2, () => `NICKNAME:${many(70_000, (i) => `n${String(i)}`).join(',')}`), 'END:VCARD')],
  ])('takes %s, and the others', (_, text) => {
    const file = inTime(() => readText(text + GOOD));
    expect(file.items.map(({ title }) => title)).toEqual(['Endless', 'Good']);
    for (const { text: written, text4 } of file.items) for (const one of [written, text4 ?? written]) expect(contact(one).formattedName).toMatch(/Endless|Good/u);
  });

  it('reads the value that went on for so many lines, whole', () => {
    const [item] = readText(card21('FN:Endless', `NOTE;ENCODING=QUOTED-PRINTABLE:${many(3_000, (i) => `caf=C3=A9 ${String(i)}`).join('=\r\n')}`)).items;
    expect(contact(item?.text).fields.find(({ kind }) => kind === 'note')?.text).toBe(many(3_000, (i) => `café ${String(i)}`).join(''));
  });

  it('gives each address the label of its place, once, in the order of the file (R-DATA-11)', () => {
    const text = card21('FN:X', 'LABEL;HOME:first home', 'LABEL;WORK:first work', 'LABEL;HOME:second home', 'ADR;WORK:;;1 Work', 'ADR;HOME:;;1 Home', 'ADR;HOME:;;2 Home', 'ADR;HOME:;;3 Home', 'LABEL:nowhere');
    const addresses = findProperties(parseComponent(onlyItem(readText(text)).text4 ?? ''), 'ADR');
    expect(addresses.map(({ value, parameters }) => [value.replaceAll(';', ''), parameters.find(({ name }) => name === 'LABEL')?.values[0]])).toEqual([
      ['1 Work', 'first work'],
      ['1 Home', 'first home'],
      ['2 Home', 'second home'],
      ['3 Home', undefined],
      ['', 'nowhere'],
    ]);
  });
});
