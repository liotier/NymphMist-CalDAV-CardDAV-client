// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Editing contacts (M4): the items an editor offers, the operations an edit
// records (R-UX-1), their replay on the base, which leaves every other line
// as received (R-DATA-1 to R-DATA-3), labels (R-DATA-13), maintained
// properties (R-DATA-6, R-DATA-9), input cleaning (R-DATA-8, R-DATA-16),
// new contacts (R-DATA-5, R-DATA-10), and the merge with a newer version
// from the server (R-UX-2 to R-UX-6).

import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  dateValue,
  draftItems,
  editContact,
  editOperations,
  nameFromParts,
  newContact,
  parseComponent,
  parseComponents,
  productId,
  readContact,
  replay,
  serialise,
  withFormattedName,
  type Choice,
  type Component,
  type DraftItem,
  type ItemValue,
  type Operation,
  type Property,
} from '../../src/index.js';

const FIXTURES = new URL('../../../../test/fixtures/', import.meta.url);
const NOW = new Date('2026-12-15T09:30:05.123Z');
const WRITE = { now: NOW, product: productId('0.1.0') };

function card(text: string): Component {
  return parseComponent(text);
}

function fixture(path: string): { text: string; card: Component } {
  const text = readFileSync(new URL(path, FIXTURES), 'utf8');
  return { text, card: card(text) };
}

function lines(component: Component): string[] {
  return serialise(component).split('\r\n').slice(0, -1);
}

/** Replaces the items the predicate picks by what `change` makes of them, through the draft. */
function edit(base: Component, pick: (item: DraftItem) => boolean, change: (item: DraftItem) => DraftItem | undefined): Operation[] {
  const items = draftItems(base);
  const edited = items.flatMap((item) => {
    if (!pick(item)) return [item];
    const next = change(item);
    return next === undefined ? [] : [next];
  });
  return editOperations(items, edited);
}

const nameless = { types: [], custom: undefined } as const;
const value = (text: string, label: ItemValue['label'] = nameless, preferred = false): ItemValue => ({ parts: [[text]], label, preferred });
const added = (property: string, item: ItemValue): DraftItem => ({ ...item, property, origin: undefined });

describe('draft items (M4)', () => {
  it('lists the editable items in order, with their labels and origins (R-DATA-13)', () => {
    const items = draftItems(fixture('corpus/apple-contact.vcf').card);
    expect(items.map((item) => `${item.property}:${String(item.origin)}`)).toEqual([
      'N:0',
      'FN:0',
      'ORG:0',
      'EMAIL:0',
      'TEL:0',
      'ADR:0',
      'X-ABRELATEDNAMES:0',
      'X-ABDATE:0',
      'BDAY:0',
      'X-SOCIALPROFILE:0',
      'PHOTO:0',
      'NOTE:0',
    ]);
    const tel = items.find((item) => item.property === 'TEL');
    expect(tel).toMatchObject({ parts: [['+33 6 00 00 00 03']], label: { types: ['mobile'], custom: undefined }, preferred: true });
    expect(items.find((item) => item.property === 'N')?.parts).toEqual([['Curie'], ['Marie'], ['Salomea'], [''], ['']]);
    expect(items.find((item) => item.property === 'ADR')?.parts).toEqual([[''], [''], ['11 rue Pierre et Marie Curie'], ['Paris'], [''], ['75005'], ['France']]);
  });

  it('shows a telephone URI without its scheme', () => {
    const items = draftItems(fixture('corpus/vcard4-contact.vcf').card);
    expect(items.filter((item) => item.property === 'TEL').map((item) => item.parts[0]?.[0])).toEqual([
      '+1-418-555-0102;ext=102',
      '+1-418-555-0101',
      '+33612345678',
    ]);
  });

  it('leaves out what an editor does not offer: maintained properties, Apple qualifiers, keys, unknown properties', () => {
    const properties = new Set(draftItems(fixture('corpus/apple-contact.vcf').card).map((item) => item.property));
    for (const absent of ['VERSION', 'PRODID', 'REV', 'UID', 'X-ABLABEL', 'X-ABADR']) expect(properties.has(absent)).toBe(false);
    expect(draftItems(fixture('corpus/vcard4-contact.vcf').card).map((item) => item.property)).not.toContain('KEY');
  });

  it('gives no operation and no write for an edit that changes nothing (R-PROTO-37)', () => {
    const { text, card: base } = fixture('corpus/apple-contact.vcf');
    const operations = edit(base, () => true, (item) => ({ ...item }));
    expect(operations).toEqual([]);
    const result = editContact(base, operations, WRITE);
    expect(result).toBe(base);
    expect(serialise(result)).toBe(text.replaceAll('\r\n', '\n').replaceAll('\n', '\r\n'));
  });

  it('refuses an edit that names an item the base has not, or twice', () => {
    const items = draftItems(fixture('corpus/apple-contact.vcf').card);
    const tel = items.find((item) => item.property === 'TEL');
    if (tel === undefined) throw new Error('No TEL');
    expect(() => editOperations(items, [...items, tel])).toThrow(RangeError);
    expect(() => editOperations(items, [{ ...tel, origin: 5 }])).toThrow(RangeError);
  });
});

/** Physical lines of the properties that are neither the edited ones nor maintained. */
function untouched(base: Component, edited: ReadonlySet<number>): string[] {
  const out: string[] = [];
  base.children.forEach((child, index) => {
    if (child.kind !== 'property' || edited.has(index)) return;
    if (['REV', 'PRODID'].includes(child.name.toUpperCase())) return;
    out.push(...(child.raw ?? []));
  });
  return out;
}

function isSubsequence(needles: readonly string[], haystack: readonly string[]): boolean {
  let at = 0;
  for (const line of haystack) if (line === needles[at]) at++;
  return at === needles.length;
}

const vcards = ['corpus', 'seed'].flatMap((directory) =>
  readdirSync(new URL(`${directory}/`, FIXTURES))
    .filter((file) => file.endsWith('.vcf'))
    .sort()
    .flatMap((file) => {
      const components = parseComponents(readFileSync(new URL(`${directory}/${file}`, FIXTURES), 'utf8'));
      return components.map((component, n) => [`${directory}/${file}${components.length > 1 ? ` #${String(n + 1)}` : ''}`, component] as const);
    }),
);

describe.each(vcards)('an edit of each item of %s (R-DATA-3)', (_name, base) => {
  const indices = new Map<string, number[]>();
  base.children.forEach((child, index) => {
    if (child.kind !== 'property') return;
    const key = child.name.toUpperCase();
    indices.set(key, [...(indices.get(key) ?? []), index]);
  });

  it.each(draftItems(base).map((item) => [`${item.property} ${String(item.origin)}`, item] as const))(
    'changes %s and leaves every other line as received',
    (_label, target) => {
      const operations = edit(
        base,
        (item) => item.property === target.property && item.origin === target.origin,
        (item) => ({ ...item, parts: item.parts.map((part, i) => (i === 0 ? part.map((text, j) => (j === 0 ? `${text}x` : text)) : part)) }),
      );
      expect(operations).toHaveLength(1);
      const edited = editContact(base, operations, WRITE);
      const index = indices.get(target.property)?.[target.origin ?? -1];
      if (index === undefined) throw new Error('No index');
      expect(isSubsequence(untouched(base, new Set([index])), lines(edited))).toBe(true);
      // The edited item reads back with its new value.
      const again = draftItems(card(serialise(edited))).find((item) => item.property === target.property && item.origin === target.origin);
      expect(again?.parts[0]?.[0]).toBe(`${target.parts[0]?.[0] ?? ''}x`);
    },
  );

  it('removes each item, with nothing else but its group qualifiers and REV', () => {
    for (const target of draftItems(base)) {
      const operations = edit(base, (item) => item.property === target.property && item.origin === target.origin, () => undefined);
      const edited = editContact(base, operations, WRITE);
      const index = indices.get(target.property)?.[target.origin ?? -1] ?? -1;
      const removed = base.children[index] as Property;
      const group = removed.group?.toLowerCase();
      const qualifiers = new Set<number>([index]);
      base.children.forEach((child, i) => {
        if (child.kind === 'property' && group !== undefined && child.group?.toLowerCase() === group) qualifiers.add(i);
      });
      expect(isSubsequence(untouched(base, qualifiers), lines(edited)), `${target.property} ${String(target.origin)}`).toBe(true);
      expect(lines(edited)).not.toContain((removed.raw ?? [])[0]);
    }
  });
});

describe('writing an edit', () => {
  const apple = fixture('corpus/apple-contact.vcf').card;
  const v4 = fixture('corpus/vcard4-contact.vcf').card;

  it('rewrites the changed line only, and REV in the vCard 3.0 form (R-DATA-9)', () => {
    const edited = editContact(apple, edit(apple, (i) => i.property === 'TEL', (i) => ({ ...i, parts: [['+33 6 00 00 00 99']] })), WRITE);
    const out = lines(edited);
    expect(out).toContain('item2.TEL;type=CELL;type=VOICE;type=pref:+33 6 00 00 00 99');
    expect(out).toContain('item2.X-ABLabel:_$!<Mobile>!$_');
    expect(out).toContain('REV:2026-12-15T09:30:05Z');
    expect(out).not.toContain('REV:2026-12-01T10:15:00Z');
  });

  it('replaces PRODID where present and adds none where absent (R-DATA-6)', () => {
    const editedApple = lines(editContact(apple, edit(apple, (i) => i.property === 'NOTE', (i) => ({ ...i, parts: [['Note']] })), WRITE));
    expect(editedApple).toContain('PRODID:-//NymphMist//NymphMist 0.1.0//EN');
    const editedV4 = lines(editContact(v4, edit(v4, (i) => i.property === 'FN', (i) => ({ ...i, parts: [['Simone']] })), WRITE));
    expect(editedV4.some((line) => line.startsWith('PRODID'))).toBe(false);
    expect(editedV4).toContain('REV:20261215T093005Z');
  });

  it('escapes text, strips control characters and keeps line breaks as \\n (R-DATA-8)', () => {
    const edited = editContact(apple, edit(apple, (i) => i.property === 'NOTE', (i) => ({ ...i, parts: [['a; b, c\\d\u0007\nline 2']] })), WRITE);
    expect(lines(edited)).toContain('NOTE:a\\; b\\, c\\\\d\\nline 2');
  });

  it('writes a structured value with all its components', () => {
    const edited = editContact(apple, edit(apple, (i) => i.property === 'N', (i) => ({ ...i, parts: [['Skłodowska-Curie'], ['Marie']] })), WRITE);
    expect(lines(edited)).toContain('N:Skłodowska-Curie;Marie;;;');
  });

  it('writes a telephone URI as a URI', () => {
    const edited = editContact(v4, edit(v4, (i) => i.property === 'TEL' && i.origin === 2, (i) => ({ ...i, parts: [['+33 6 12 34 56 79']] })), WRITE);
    expect(lines(edited)).toContain('TEL;VALUE=uri:tel:+33-6-12-34-56-79');
  });

  it('gives a custom label its own Apple group (R-DATA-13)', () => {
    const edited = editContact(v4, edit(v4, (i) => i.property === 'EMAIL', (i) => ({ ...i, label: { types: [], custom: 'Laboratoire' } })), WRITE);
    const out = lines(edited);
    expect(out).toContain('item1.EMAIL:simone@example.org');
    expect(out[out.indexOf('item1.EMAIL:simone@example.org') + 1]).toBe('item1.X-ABLabel:Laboratoire');
    expect(readContact(edited).fields.find((f) => f.property === 'EMAIL')?.label).toEqual({ types: [], custom: 'Laboratoire' });
  });

  it('changes an Apple label in place, and drops it for a standard type', () => {
    const custom = lines(editContact(apple, edit(apple, (i) => i.property === 'TEL', (i) => ({ ...i, label: { types: [], custom: 'Labo' } })), WRITE));
    expect(custom).toContain('item2.X-ABLabel:Labo');
    // The label replaces the types that labelled the item; the preference stays.
    expect(custom).toContain('item2.TEL;type=pref:+33 6 00 00 00 03');

    const standard = editContact(apple, edit(apple, (i) => i.property === 'TEL', (i) => ({ ...i, label: { types: ['home'], custom: undefined } })), WRITE);
    const out = lines(standard);
    expect(out).toContain('item2.TEL;type=home,pref:+33 6 00 00 00 03');
    expect(out.some((line) => line.startsWith('item2.X-ABLabel'))).toBe(false);
    expect(readContact(standard).fields.find((f) => f.property === 'TEL')).toMatchObject({ label: { types: ['home'] }, preferred: true });
  });

  it('writes the relation of an Apple related name as an Apple label', () => {
    const edited = editContact(apple, edit(apple, (i) => i.property === 'X-ABRELATEDNAMES', (i) => ({ ...i, label: { types: ['partner'], custom: undefined } })), WRITE);
    expect(lines(edited)).toContain('item4.X-ABLabel:_$!<Partner>!$_');
  });

  it('marks an item preferred with TYPE=pref in 3.0 and PREF=1 in 4.0', () => {
    const v3 = lines(editContact(apple, edit(apple, (i) => i.property === 'EMAIL', (i) => ({ ...i, preferred: false })), WRITE));
    expect(v3).toContain('item1.EMAIL;type=INTERNET:marie@example.org');
    const four = lines(editContact(v4, edit(v4, (i) => i.property === 'EMAIL', (i) => ({ ...i, preferred: true })), WRITE));
    expect(four).toContain('EMAIL;TYPE=work;PREF=1:simone@example.org');
    const unpref = lines(editContact(v4, edit(v4, (i) => i.property === 'TEL' && i.origin === 0, (i) => ({ ...i, preferred: false })), WRITE));
    expect(unpref).toContain('TEL;VALUE=uri;TYPE="work,voice":tel:+1-418-555-0102;ext=102');
  });

  it('adds items after their kind, with TYPE=internet on 3.0 e-mail addresses (R-DATA-16)', () => {
    const items = draftItems(apple);
    const edited = editContact(apple, editOperations(items, [...items, added('EMAIL', value('marie@radium.example', { types: ['work'], custom: undefined }))]), WRITE);
    const out = lines(edited);
    const at = out.indexOf('EMAIL;TYPE=work,internet:marie@radium.example');
    expect(at).toBeGreaterThan(out.indexOf('item1.X-ABLabel:_$!<Other>!$_'));
    expect(at).toBeLessThan(out.findIndex((line) => line.startsWith('item2.TEL')));

    const four = lines(editContact(v4, editOperations(draftItems(v4), [...draftItems(v4), added('TEL', value('+33 1 00 00 00 00', { types: ['home'], custom: undefined }, true))]), WRITE));
    expect(four).toContain('TEL;TYPE=home;PREF=1:+33 1 00 00 00 00');
    const related = lines(editContact(v4, editOperations(draftItems(v4), [...draftItems(v4), added('RELATED', value('Pierre', { types: ['spouse'], custom: undefined }))]), WRITE));
    expect(related).toContain('RELATED;VALUE=text;TYPE=spouse:Pierre');
  });

  it('numbers the group of a new custom label after the existing ones', () => {
    const items = draftItems(apple);
    const out = lines(editContact(apple, editOperations(items, [...items, added('URL', value('https://radium.example', { types: [], custom: 'Labo' }))]), WRITE));
    expect(out).toContain('item6.URL:https://radium.example');
    expect(out).toContain('item6.X-ABLabel:Labo');
  });

  it('removes an Apple item with its label and address format', () => {
    const out = lines(editContact(apple, edit(apple, (i) => i.property === 'ADR', () => undefined), WRITE));
    expect(out.some((line) => line.startsWith('item3.'))).toBe(false);
    expect(out).toContain('item2.X-ABLabel:_$!<Mobile>!$_');
  });

  it("takes away Samsung's copy of an address with the address that it repeats, and no other (R-DATA-15)", () => {
    const home = 'ADR;TYPE=HOME:;;12 Example Street;Exampleton;;00000;France';
    const work = 'ADR;TYPE=WORK:;;1 Sample Square;Sampleville;;11111;France';
    // As Samsung writes it, and as Radicale escapes it.
    const ofHome = 'X-SAMSUNGADR;TYPE=HOME:;;12 Example Street;Exampleton;;00000;France;12 Example Street, 00000 Exampleton, France';
    const ofWork = 'X-SAMSUNGADR;TYPE=WORK:\\;\\;1 Sample Square\\;Sampleville\\;\\;11111\\;France\\;1 Sample Square 11111 Sampleville France';
    const two = card(['BEGIN:VCARD', 'VERSION:3.0', 'FN:Lise Meitner', home, ofHome, work, ofWork, 'TEL:+33100000000', 'END:VCARD', ''].join('\r\n'));
    const first = (wanted: string) => {
      let met = 0;
      return (item: DraftItem) => item.property === wanted && met++ === 0;
    };
    const copies = (edited: Component) => lines(edited).filter((line) => line.startsWith('X-SAMSUNGADR')).map((line) => line.slice(0, 22));
    const both = ['X-SAMSUNGADR;TYPE=HOME', 'X-SAMSUNGADR;TYPE=WORK'];
    // What is not an address leaves them alone, and so does the label of one.
    expect(copies(editContact(two, edit(two, first('TEL'), () => undefined), WRITE))).toEqual(both);
    expect(copies(editContact(two, edit(two, first('ADR'), (item) => ({ ...item, label: { types: ['work'], custom: undefined } })), WRITE))).toEqual(both);
    const corrected = editContact(two, edit(two, first('ADR'), (item) => ({ ...item, parts: item.parts.map((part, i) => (i === 2 ? ['14 Example Street'] : part)) })), WRITE);
    expect(lines(corrected)).toContain('ADR;TYPE=HOME:;;14 Example Street;Exampleton;;00000;France');
    expect(copies(corrected)).toEqual(both.slice(1));
    const without = editContact(two, edit(two, ({ property }) => property === 'ADR', () => undefined), WRITE);
    expect(copies(without)).toEqual([]);
    expect(readContact(without).fields.map(({ property }) => property)).toEqual(['TEL']);
  });

  it('ignores an added item left empty', () => {
    const items = draftItems(apple);
    expect(editOperations(items, [...items, added('EMAIL', value('  '))])).toEqual([]);
  });
});

describe('photos (R-DATA-14)', () => {
  const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ';
  const v3 = (lines: string) => card(`BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Ada\r\n${lines}END:VCARD\r\n`);
  const v4 = (lines: string) => card(`BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Ada\r\n${lines}END:VCARD\r\n`);
  const photo = (base: Component) => draftItems(base).find((item) => item.property === 'PHOTO');
  const setPhoto = (base: Component, uri: string | undefined) =>
    editContact(base, edit(base, (item) => item.property === 'PHOTO', (item) => (uri === undefined ? undefined : { ...item, parts: [[uri]] })), WRITE);

  it('offers an inline vCard 3.0 photo as one data: URI, its TYPE no label', () => {
    const item = photo(fixture('corpus/apple-contact.vcf').card);
    expect(item?.label).toEqual(nameless);
    expect(item?.preferred).toBe(false);
    expect(item?.parts[0]?.[0]).toMatch(/^data:image\/jpeg;base64,OLTmUuRNp\/I3DZ4mDicTZVCko6bQf1wMMy\+LEiQIP9IrkC\+JEegYGPj/u);
    expect(item?.parts[0]?.[0]).not.toMatch(/\s/u);
  });

  it('offers a vCard 4.0 photo, inline or not, as the URI written', () => {
    expect(photo(v4(`PHOTO:${JPEG}\r\n`))?.parts).toEqual([[JPEG]]);
    expect(photo(v4('PHOTO;MEDIATYPE=image/png:https://example.org/a.png\r\n'))?.parts).toEqual([['https://example.org/a.png']]);
    // An unrecognised type is still one URI, compared as such.
    expect(photo(v3('PHOTO;ENCODING=b;TYPE=TIFF:SUkqAA==\r\n'))?.parts).toEqual([['data:application/octet-stream;base64,SUkqAA==']]);
  });

  it('keeps an untouched photo line for line when something else changes', () => {
    const { card: base } = fixture('corpus/apple-contact.vcf');
    const before = base.children.find((child): child is Property => child.kind === 'property' && child.name === 'PHOTO')?.raw ?? [];
    expect(before.length).toBeGreaterThan(1);
    const edited = editContact(base, edit(base, (i) => i.property === 'TEL', (i) => ({ ...i, parts: [['+33 6 00 00 00 99']] })), WRITE);
    expect(isSubsequence(before, lines(edited))).toBe(true);
  });

  it('writes a new photo afresh in vCard 3.0: ENCODING=b and its type, without the old type or Apple crop', () => {
    const base = v3('PHOTO;ENCODING=b;TYPE=PNG;X-ABCROP-RECTANGLE=ABClipRect_1&0&0&10&10&abc:iVBORw0KGgo=\r\nNOTE:x\r\n');
    const out = lines(setPhoto(base, JPEG));
    expect(out).toContain('PHOTO;ENCODING=b;TYPE=JPEG:/9j/4AAQSkZJRgABAQ');
    expect(out.join('\n')).not.toMatch(/PNG|X-ABCROP/u);
    // In place, before the lines that followed it.
    expect(out.indexOf('PHOTO;ENCODING=b;TYPE=JPEG:/9j/4AAQSkZJRgABAQ')).toBeLessThan(out.indexOf('NOTE:x'));
  });

  it('writes a new photo as a data: URI in vCard 4.0, without the old media type', () => {
    const out = lines(setPhoto(v4('PHOTO;MEDIATYPE=image/png:https://example.org/a.png\r\n'), JPEG));
    expect(out).toContain(`PHOTO:${JPEG}`);
    expect(out.join('\n')).not.toContain('MEDIATYPE');
  });

  it('adds a photo to a contact without one, in either version, and to a new contact', () => {
    const add = (base: Component, uri: string) => {
      const items = draftItems(base);
      return lines(editContact(base, editOperations(items, [...items, added('PHOTO', value(uri))]), WRITE));
    };
    expect(add(v3(''), JPEG)).toContain('PHOTO;ENCODING=b;TYPE=JPEG:/9j/4AAQSkZJRgABAQ');
    expect(add(v4(''), JPEG)).toContain(`PHOTO:${JPEG}`);
    // A URI that is not inline data keeps VALUE=uri in vCard 3.0.
    expect(add(v3(''), 'https://example.org/a.jpg')).toContain('PHOTO;VALUE=uri:https://example.org/a.jpg');
    const created = lines(newContact([added('FN', value('Ada')), added('PHOTO', value(JPEG))], { ...WRITE, version: '3.0', uid: 'u1' }));
    expect(created).toContain('PHOTO;ENCODING=b;TYPE=JPEG:/9j/4AAQSkZJRgABAQ');
  });

  it('removes a photo, all its lines', () => {
    const { card: base } = fixture('corpus/apple-contact.vcf');
    const out = lines(setPhoto(base, undefined));
    expect(out.some((line) => line.startsWith('PHOTO'))).toBe(false);
    expect(out).not.toContain(' EegYGPjJnV1dmDGVdQTZDpRd4uj1TueBzHX2NthQmQlaowAWWmcDb5tUDWuPC+IRJBecPdn3OB');
  });

  it('folds a large photo into lines of 75 octets that read back as the same photo', () => {
    const data = `/9j/${'A'.repeat(40_000)}`;
    for (const base of [v3(''), v4('')]) {
      const items = draftItems(base);
      const edited = editContact(base, editOperations(items, [...items, added('PHOTO', value(`data:image/jpeg;base64,${data}`))]), WRITE);
      const text = serialise(edited);
      expect(text.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
      expect(photo(card(text))?.parts).toEqual([[`data:image/jpeg;base64,${data}`]]);
    }
  });

  it('makes a photo changed on both sides a conflict without "keep both", settled by choice (R-UX-4)', () => {
    const base = v4(`PHOTO:${JPEG}\r\n`);
    const operations = edit(base, (i) => i.property === 'PHOTO', (i) => ({ ...i, parts: [['data:image/jpeg;base64,/9j/mine']] }));
    const theirs = v4('PHOTO:data:image/jpeg;base64,/9j/theirs\r\n');
    const result = replay(base, theirs, operations);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]).toMatchObject({ property: 'PHOTO', several: false });
    expect(lines(replay(base, theirs, operations, new Map([[0, 'mine']])).card)).toContain('PHOTO:data:image/jpeg;base64,/9j/mine');
    // A photo added on both sides is one photo: a conflict too.
    const bare = v4('');
    const adding = editOperations(draftItems(bare), [...draftItems(bare), added('PHOTO', value('data:image/jpeg;base64,/9j/mine'))]);
    expect(replay(bare, theirs, adding).conflicts).toHaveLength(1);
  });
});

describe('new contacts (R-DATA-5, R-DATA-10)', () => {
  const uid = '0f8fad5b-d9cb-469f-a165-70867728950e';
  const items: DraftItem[] = [
    added('N', { parts: [['Meitner'], ['Lise'], [], [], []], label: nameless, preferred: false }),
    added('EMAIL', value('lise@example.org', { types: ['work'], custom: undefined }, true)),
    added('TEL', value('+49 30 0000000', { types: [], custom: 'Institut' })),
  ];

  it('writes vCard 4.0 with a bare UID declared as text (ADR 0017), FN from N, PRODID and REV', () => {
    const contact = newContact(items, { ...WRITE, version: '4.0', uid });
    const out = lines(contact);
    expect(out.slice(0, 4)).toEqual(['BEGIN:VCARD', 'VERSION:4.0', 'PRODID:-//NymphMist//NymphMist 0.1.0//EN', `UID;VALUE=text:${uid}`]);
    expect(out).toContain('FN:Lise Meitner');
    expect(out).toContain('N:Meitner;Lise;;;');
    expect(out).toContain('EMAIL;TYPE=work;PREF=1:lise@example.org');
    expect(out).toContain('item1.TEL:+49 30 0000000');
    expect(out).toContain('item1.X-ABLabel:Institut');
    expect(out.at(-2)).toBe('REV:20261215T093005Z');
    const read = readContact(contact);
    expect(read).toMatchObject({ version: '4.0', uid, formattedName: 'Lise Meitner' });
  });

  it('writes vCard 3.0 with a bare UID, N always and TYPE=pref', () => {
    const out = lines(newContact([added('ORG', { parts: [['Institut du Radium']], label: nameless, preferred: false })], { ...WRITE, version: '3.0', uid }));
    expect(out).toContain(`UID:${uid}`);
    expect(out).toContain('FN:Institut du Radium');
    expect(out).toContain('N:;;;;');
    expect(out).toContain('REV:2026-12-15T09:30:05Z');
    const three = lines(newContact(items, { ...WRITE, version: '3.0', uid }));
    expect(three).toContain('EMAIL;TYPE=work,internet,pref:lise@example.org');
  });

  it('keeps an FN the user typed', () => {
    const out = lines(newContact([...items, added('FN', value('Prof. Meitner'))], { ...WRITE, version: '4.0', uid }));
    expect(out.filter((line) => line.startsWith('FN'))).toEqual(['FN:Prof. Meitner']);
  });
});

describe('the formatted name and dates the editor writes (R-DATA-16, R-DATA-10)', () => {
  it('makes a name from N in reading order: prefixes, given, additional, family, suffixes', () => {
    expect(nameFromParts([['Curie'], ['Marie'], ['Salomea'], ['Dr.'], ['PhD']])).toBe('Dr. Marie Salomea Curie PhD');
    expect(nameFromParts([[' Noether '], ['Emmy'], [''], [], []])).toBe('Emmy Noether');
    expect(nameFromParts([[''], [''], [''], [''], ['']])).toBe('');
    expect(nameFromParts([])).toBe('');
  });

  it('fills an empty or missing FN from N, else the organisation, a nickname or an e-mail address, and keeps one typed', () => {
    const n = added('N', { parts: [['Meitner'], ['Lise'], [], [], []], label: nameless, preferred: false });
    const emptyFn = added('FN', value(''));
    expect(withFormattedName([emptyFn, n])[0]?.parts).toEqual([['Lise Meitner']]);
    const missing = withFormattedName([added('ORG', { parts: [['Institut du Radium']], label: nameless, preferred: false })]);
    expect(missing[0]).toMatchObject({ property: 'FN', parts: [['Institut du Radium']], origin: undefined });
    expect(withFormattedName([added('EMAIL', value('lise@example.org'))])[0]?.parts).toEqual([['lise@example.org']]);
    const typed = [added('FN', value('Prof. Meitner')), n];
    expect(withFormattedName(typed)).toEqual(typed);
  });

  it('writes a full date in the basic format in vCard 4.0 and in the extended one in 3.0', () => {
    expect(dateValue('4.0', 1878, 11, 7)).toBe('18781107');
    expect(dateValue('3.0', 1878, 11, 7)).toBe('1878-11-07');
    expect(dateValue('4.0', 33, 1, 2)).toBe('00330102');
  });
});

describe('merging an edit into a newer version (R-UX-2 to R-UX-6)', () => {
  const base = card(
    [
      'BEGIN:VCARD',
      'VERSION:4.0',
      'UID:urn:uuid:3f2504e0-4f89-41d3-9a0c-0305e82c3301',
      'FN:Ada Lovelace',
      'N:Lovelace;Ada;;;',
      'TEL;TYPE=home:+44 20 0000 0001',
      'TEL;TYPE=work:+44 20 0000 0002',
      'EMAIL:ada@example.org',
      'NOTE:Analyst',
      'REV:20261201T000000Z',
      'END:VCARD',
      '',
    ].join('\r\n'),
  );
  const theirs = (change: (text: string) => string) => card(change(serialise(base)));
  const operationsFor = (pick: (item: DraftItem) => boolean, change: (item: DraftItem) => DraftItem | undefined) => edit(base, pick, change);
  const homePhone = (item: DraftItem) => item.property === 'TEL' && item.origin === 0;
  const newPhone = (item: DraftItem): DraftItem => ({ ...item, parts: [['+44 20 0000 0009']] });

  it('merges without conflict when the other version changed something else (R-UX-3)', () => {
    const other = theirs((t) => t.replace('NOTE:Analyst', 'NOTE:Mathematician'));
    const result = replay(base, other, operationsFor(homePhone, newPhone));
    expect(result.conflicts).toEqual([]);
    expect(result.changed).toBe(true);
    const out = lines(result.card);
    expect(out).toContain('NOTE:Mathematician');
    expect(out).toContain('TEL;TYPE=home:+44 20 0000 0009');
  });

  it('finds the item by its content when the other version removed one before it', () => {
    const other = theirs((t) => t.replace('TEL;TYPE=home:+44 20 0000 0001\r\n', ''));
    const operations = operationsFor((i) => i.property === 'TEL' && i.origin === 1, (i) => ({ ...i, parts: [['+44 20 0000 0008']] }));
    const result = replay(base, other, operations);
    expect(result.conflicts).toEqual([]);
    expect(lines(result.card).filter((line) => line.startsWith('TEL'))).toEqual(['TEL;TYPE=work:+44 20 0000 0008']);
  });

  it('is no conflict when both made the same change', () => {
    const other = theirs((t) => t.replace('+44 20 0000 0001', '+44 20 0000 0009'));
    const result = replay(base, other, operationsFor(homePhone, newPhone));
    expect(result).toMatchObject({ conflicts: [], changed: false });
    expect(result.card).toBe(other);
  });

  it('reports a conflict when both changed the same item differently, and settles it by choice (R-UX-4)', () => {
    const other = theirs((t) => t.replace('+44 20 0000 0001', '+44 20 0000 0007'));
    const operations = operationsFor(homePhone, newPhone);
    const result = replay(base, other, operations);
    expect(result.changed).toBe(false);
    expect(result.conflicts).toEqual([
      {
        operation: 0,
        property: 'TEL',
        base: value('+44 20 0000 0001', { types: ['home'], custom: undefined }),
        mine: value('+44 20 0000 0009', { types: ['home'], custom: undefined }),
        theirs: value('+44 20 0000 0007', { types: ['home'], custom: undefined }),
        several: true,
      },
    ]);
    const settle = (choice: Choice) => lines(replay(base, other, operations, new Map([[0, choice]])).card).filter((l) => l.startsWith('TEL;TYPE=home'));
    expect(settle('mine')).toEqual(['TEL;TYPE=home:+44 20 0000 0009']);
    expect(settle('theirs')).toEqual(['TEL;TYPE=home:+44 20 0000 0007']);
    expect(settle('both')).toEqual(['TEL;TYPE=home:+44 20 0000 0007', 'TEL;TYPE=home:+44 20 0000 0009']);
  });

  it('reports a conflict on a single field changed on both sides', () => {
    const other = theirs((t) => t.replace('FN:Ada Lovelace', 'FN:Augusta Ada King'));
    const result = replay(base, other, operationsFor((i) => i.property === 'FN', (i) => ({ ...i, parts: [['Ada, Countess of Lovelace']] })));
    expect(result.conflicts).toMatchObject([{ property: 'FN', several: false, theirs: { parts: [['Augusta Ada King']] } }]);
  });

  it('reports an item the edit changed and the other version removed; "mine" restores it', () => {
    const other = theirs((t) => t.replace('TEL;TYPE=home:+44 20 0000 0001\r\n', ''));
    const operations = operationsFor(homePhone, newPhone);
    const result = replay(base, other, operations);
    expect(result.conflicts).toMatchObject([{ property: 'TEL', theirs: undefined, mine: { parts: [['+44 20 0000 0009']] } }]);
    const restored = lines(replay(base, other, operations, new Map([[0, 'mine']])).card);
    expect(restored).toContain('TEL;TYPE=home:+44 20 0000 0009');
  });

  it('reports an item the edit removed and the other version changed; removes it on "mine"', () => {
    const other = theirs((t) => t.replace('ada@example.org', 'ada@analytical.example'));
    const operations = operationsFor((i) => i.property === 'EMAIL', () => undefined);
    const result = replay(base, other, operations);
    expect(result.conflicts).toMatchObject([{ property: 'EMAIL', mine: undefined, theirs: { parts: [['ada@analytical.example']] } }]);
    expect(lines(replay(base, other, operations, new Map([[0, 'mine']])).card).some((l) => l.startsWith('EMAIL'))).toBe(false);
  });

  it('is no conflict when both removed the same item', () => {
    const other = theirs((t) => t.replace('EMAIL:ada@example.org\r\n', ''));
    const result = replay(base, other, operationsFor((i) => i.property === 'EMAIL', () => undefined));
    expect(result).toMatchObject({ conflicts: [], changed: false });
  });

  it('adds an item once when both added it, and reports a single field added differently', () => {
    const other = theirs((t) => t.replace('NOTE:Analyst', 'NOTE:Analyst\r\nEMAIL:ada@analytical.example\r\nBDAY:18151210'));
    const items = draftItems(base);
    const operations = editOperations(items, [
      ...items,
      added('EMAIL', value('ada@analytical.example')),
      added('BDAY', value('1815-12-10')),
    ]);
    const result = replay(base, other, operations);
    expect(lines(result.card).filter((l) => l.startsWith('EMAIL'))).toEqual(['EMAIL:ada@example.org', 'EMAIL:ada@analytical.example']);
    expect(result.conflicts).toMatchObject([{ property: 'BDAY', base: undefined, mine: { parts: [['1815-12-10']] }, theirs: { parts: [['18151210']] } }]);
  });

  it('keeps different items added on both sides', () => {
    const other = theirs((t) => t.replace('NOTE:Analyst', 'NOTE:Analyst\r\nTEL;TYPE=cell:+44 7700 000001'));
    const items = draftItems(base);
    const result = replay(base, other, editOperations(items, [...items, added('TEL', value('+44 20 0000 0003'))]));
    expect(result.conflicts).toEqual([]);
    expect(lines(result.card).filter((l) => l.startsWith('TEL'))).toEqual([
      'TEL;TYPE=home:+44 20 0000 0001',
      'TEL;TYPE=work:+44 20 0000 0002',
      'TEL;TYPE=cell:+44 7700 000001',
      'TEL:+44 20 0000 0003',
    ]);
  });

  it('replays the same choices on a version that changed again while the user chose (R-UX-4)', () => {
    const operations = operationsFor(homePhone, newPhone);
    const first = theirs((t) => t.replace('+44 20 0000 0001', '+44 20 0000 0007'));
    const choices = new Map<number, Choice>([[0, 'mine']]);
    expect(replay(base, first, operations).conflicts).toHaveLength(1);
    const second = card(serialise(first).replace('NOTE:Analyst', 'NOTE:Mathematician'));
    const result = replay(base, second, operations, choices);
    expect(result.conflicts).toEqual([]);
    const out = lines(result.card);
    expect(out).toContain('TEL;TYPE=home:+44 20 0000 0009');
    expect(out).toContain('NOTE:Mathematician');
  });
});

describe('dates (R-DATA-17)', () => {
  const text = (version: string, ...dates: readonly string[]) => ['BEGIN:VCARD', `VERSION:${version}`, 'FN:Lise', 'UID:1', ...dates, 'END:VCARD', ''].join('\r\n');
  const shown = (version: string, line: string) => draftItems(card(text(version, line))).find(({ property }) => property !== 'FN')?.parts[0]?.[0];
  /** The line of the date, once it is `value`. */
  const written = (version: string, line: string, value: string) => {
    const base = card(text(version, line));
    const operations = edit(base, ({ property }) => property !== 'FN', (item) => ({ ...item, parts: [[value]] }));
    return lines(editContact(base, operations, WRITE)).filter((one) => /BDAY|DATE|ANNIV/u.test(one));
  };

  it('shows a date without a year as such, also the way Apple writes it', () => {
    expect(shown('3.0', 'BDAY;X-APPLE-OMIT-YEAR=1604:1604-04-12')).toBe('--04-12');
    expect(shown('3.0', 'BDAY;VALUE=date;X-APPLE-OMIT-YEAR=1604:16040412')).toBe('--04-12');
    expect(shown('3.0', 'BDAY;X-APPLE-OMIT-YEAR=1604:1960-04-12')).toBe('1960-04-12');
    expect(shown('3.0', 'BDAY:16040412')).toBe('--04-12');
    expect(shown('4.0', 'BDAY:--0412')).toBe('--0412');
    expect(shown('4.0', 'BDAY;VALUE=text:circa 1800\\, in spring')).toBe('circa 1800, in spring');
  });

  it('writes one as the version has it: Apple\'s way in 3.0, which has whole dates only', () => {
    expect(written('4.0', 'BDAY:19600412', '--0413')).toEqual(['BDAY:--0413']);
    expect(written('3.0', 'BDAY:1960-04-12', '--04-13')).toEqual(['BDAY;X-APPLE-OMIT-YEAR=1604:1604-04-13']);
    expect(written('3.0', 'item1.X-ABDATE;type=pref:1960-04-12', '--04-13')).toEqual(['item1.X-ABDATE;type=pref;X-APPLE-OMIT-YEAR=1604:1604-04-13']);
    expect(written('3.0', 'BDAY:--0412', '--04-13')).toEqual(['BDAY;X-APPLE-OMIT-YEAR=1604:1604-04-13']);
    expect(written('3.0', 'BDAY:16040412', '--04-13')).toEqual(['BDAY;X-APPLE-OMIT-YEAR=1604:1604-04-13']);
  });

  it('drops the parameter once the year is known', () => {
    expect(written('3.0', 'BDAY;X-APPLE-OMIT-YEAR=1604:1604-04-12', '1960-04-12')).toEqual(['BDAY:1960-04-12']);
    expect(written('4.0', 'BDAY;X-APPLE-OMIT-YEAR=1604:16040412', '--0413')).toEqual(['BDAY:--0413']);
  });

  it('declares what the value has become', () => {
    expect(written('4.0', 'BDAY;VALUE=text:circa 1800', '18000412')).toEqual(['BDAY:18000412']);
    expect(written('3.0', 'BDAY;VALUE=date-time:1960-04-12T00:00:00Z', '1960-04-13')).toEqual(['BDAY:1960-04-13']);
    expect(written('3.0', 'BDAY;VALUE=date-time:1960-04-12T00:00:00Z', '1960-04-13T00:00:00Z')).toEqual(['BDAY;VALUE=date-time:1960-04-13T00:00:00Z']);
    expect(written('4.0', 'ANNIVERSARY:19600412', 'in spring, 1960')).toEqual(['ANNIVERSARY;VALUE=text:in spring\\, 1960']);
  });

  it('writes them into a new contact too', () => {
    const item = (property: string, value: string): DraftItem => ({ property, parts: [[value]], label: { types: [], custom: undefined }, preferred: false, origin: undefined });
    const made = (version: '3.0' | '4.0', value: string) => lines(newContact([item('FN', 'Lise'), item('BDAY', value)], { ...WRITE, version, uid: '1' })).filter((line) => line.startsWith('BDAY'));
    expect(made('3.0', '--04-12')).toEqual(['BDAY;X-APPLE-OMIT-YEAR=1604:1604-04-12']);
    expect(made('4.0', '--0412')).toEqual(['BDAY:--0412']);
    expect(made('4.0', 'circa 1800')).toEqual(['BDAY;VALUE=text:circa 1800']);
  });

  it('leaves a date that was not changed as it is, however it is written', () => {
    for (const line of ['BDAY;X-APPLE-OMIT-YEAR=1604:1604-04-12', 'BDAY:16040412', 'BDAY;VALUE=text:circa 1800', 'BDAY:04/12/1960']) {
      const base = card(text('3.0', line));
      expect(editOperations(draftItems(base), draftItems(base))).toEqual([]);
    }
  });
});
