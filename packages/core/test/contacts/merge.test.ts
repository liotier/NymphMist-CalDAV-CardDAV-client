// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Two cards of one person made into one (R-DATA-74): what is taken over and
// how, what is asked, what is named as lost; and, for every pair of the
// fixture corpus, that nothing goes without a word, that merging again changes
// nothing, and that the result is a card that can be read.

import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mergeCards, parseComponent, parseComponents, readContact, serialise, weightOf, type Component, type MergeChoice, type MergedCards } from '../../src/index.js';

function text(version: '3.0' | '4.0', lines: readonly string[]): string {
  return ['BEGIN:VCARD', `VERSION:${version}`, ...lines, 'END:VCARD', ''].join('\r\n');
}

const v3 = (...lines: string[]): Component => parseComponent(text('3.0', ['UID:three', ...lines]));
const v4 = (...lines: string[]): Component => parseComponent(text('4.0', ['UID:four', ...lines]));

/** The lines of a merged card but those that open and close it, its version and its UID. */
function lines({ card }: MergedCards): string[] {
  return serialise(card)
    .replaceAll('\r\n ', '')
    .split('\r\n')
    .filter((line) => line !== '' && !/^(?:BEGIN|END|VERSION|UID):/u.test(line));
}

const chosen = (...choices: (readonly [string, MergeChoice])[]) => new Map(choices);

describe('mergeCards (R-DATA-74)', () => {
  it('takes what only the other card has, as it was written, and keeps the card it was', () => {
    const merged = mergeCards(
      v3('FN:Marie Curie', 'N:Curie;Marie;;;', 'REV:2026-01-01T00:00:00Z'),
      parseComponent(text('3.0', ['UID:other', 'PRODID:-//Other//EN', 'REV:2020-01-01T00:00:00Z', 'FN:Marie Curie', 'N:Curie;Marie;;;', 'TEL;TYPE=WORK;X-ORIGIN=sim:01 00 00 00 06', 'X-GENERATION:9'])),
    );
    expect(lines(merged)).toEqual(['FN:Marie Curie', 'N:Curie;Marie;;;', 'REV:2026-01-01T00:00:00Z', 'TEL;TYPE=WORK;X-ORIGIN=sim:01 00 00 00 06', 'X-GENERATION:9']);
    expect(serialise(merged.card)).toContain('UID:three');
    expect(merged).toMatchObject({ changed: true, questions: [], lost: [] });
  });

  it('holds an item once: numbers, addresses and texts that say the same', () => {
    const kept = v3('FN:Marie', 'TEL:+33 1 00 00 00 06', 'EMAIL:Marie@example.org', 'URL:https://example.org', 'ADR:;;1 rue Pierre et  Marie Curie;Paris;;75005;France', 'TITLE:Professor');
    const other = v3('FN:marie', 'TEL:01 00 00 00 06', 'EMAIL:marie@example.org', 'URL:https://example.org/', 'ADR:;;1 Rue Pierre et Marie Curie;Paris;;75005;France', 'TITLE:professor');
    expect(mergeCards(kept, other)).toEqual({ card: kept, changed: false, questions: [], lost: [] });
  });

  it('gives an item without a label the one that the other card has for it', () => {
    const merged = mergeCards(v3('FN:Marie', 'TEL:01 00 00 00 06'), v3('FN:Marie', 'TEL;TYPE=WORK:+33 1 00 00 00 06'));
    expect(lines(merged)).toEqual(['FN:Marie', 'TEL;TYPE=work:01 00 00 00 06']);
  });

  it("brings Apple's label along, in a group that the card kept has free (R-DATA-13)", () => {
    const merged = mergeCards(
      v3('FN:Marie', 'item1.TEL:0100000001', 'item1.X-ABLabel:Laboratory'),
      v3('FN:Marie', 'item1.TEL:0100000002', 'item1.X-ABLabel:Cottage', 'item2.ADR:;;;Sceaux;;;', 'item2.X-ABADR:fr', 'item3.X-ABLabel:Nothing'),
    );
    expect(lines(merged)).toEqual(['FN:Marie', 'item1.TEL:0100000001', 'item1.X-ABLabel:Laboratory', 'item2.TEL:0100000002', 'item3.ADR:;;;Sceaux;;;', 'item2.X-ABLabel:Cottage', 'item3.X-ABADR:fr']);
    expect(readContact(merged.card).fields.map(({ text: value, label }) => [value, label.custom])).toEqual(expect.arrayContaining([['0100000002', 'Cottage']]));
  });

  it('prefers what the card kept prefers', () => {
    const merged = mergeCards(v3('FN:Marie', 'EMAIL;TYPE=pref:a@example.org'), v3('FN:Marie', 'EMAIL;TYPE=INTERNET,pref:b@example.org', 'TEL;TYPE=pref:0100000006'));
    expect(lines(merged)).toEqual(['FN:Marie', 'EMAIL;TYPE=pref:a@example.org', 'EMAIL;TYPE=INTERNET:b@example.org', 'TEL;TYPE=pref:0100000006']);
    expect(lines(mergeCards(v4('FN:Marie', 'EMAIL;PREF=1:a@example.org'), v4('FN:Marie', 'EMAIL;PREF=1:b@example.org')))).toContain('EMAIL:b@example.org');
  });

  it('unites categories and nicknames, and puts notes one after the other', () => {
    const merged = mergeCards(v3('FN:Marie', 'CATEGORIES:Friends,Science', 'NICKNAME:Mania', 'NOTE:Radium'), v3('FN:Marie', 'CATEGORIES:science,Paris', 'NICKNAME:Manya', 'NOTE:Polonium\\, too'));
    expect(lines(merged)).toEqual(['FN:Marie', 'CATEGORIES:Friends,Science,Paris', 'NICKNAME:Mania,Manya', 'NOTE:Radium\\n\\nPolonium\\, too']);
    // A note that contains the other says it all.
    expect(lines(mergeCards(v3('FN:Marie', 'NOTE:Radium'), v3('FN:Marie', 'NOTE:Found radium in 1898')))).toContain('NOTE:Found radium in 1898');
    expect(mergeCards(v3('FN:Marie', 'NOTE:Found radium in 1898'), v3('FN:Marie', 'NOTE:radium')).changed).toBe(false);
  });

  it('keeps the value that says more, of a date and of an organisation', () => {
    const merged = mergeCards(
      v3('FN:Marie', 'BDAY;X-APPLE-OMIT-YEAR=1604:1604-11-07', 'ORG:Sorbonne'),
      v3('FN:Marie', 'BDAY:1867-11-07', 'ORG:Sorbonne;Physics'),
    );
    expect(merged.questions).toEqual([]);
    expect(lines(merged)).toEqual(['FN:Marie', 'BDAY:1867-11-07', 'ORG:Sorbonne;Physics']);
    expect(mergeCards(v3('FN:Marie', 'BDAY:1867-11-07', 'ORG:Sorbonne;Physics'), v3('FN:Marie', 'BDAY:18671107', 'ORG:Sorbonne')).changed).toBe(false);
  });

  it('asks where only one value can stay, and keeps that of the card kept until told otherwise', () => {
    const kept = v3('FN:Marie Curie', 'N:Curie;Marie;;;', 'BDAY:1867-11-07', 'X-PHONETIC-LAST-NAME:Kuri');
    const other = v3('FN:Maria Skłodowska', 'N:Skłodowska;Maria;;;', 'SORT-STRING:Sklodowska', 'BDAY:1867-11-08');
    const silent = mergeCards(kept, other);
    expect(silent.changed).toBe(false);
    expect(silent.questions.map(({ property, compared, kept: mine, other: theirs, several }) => [property, compared, mine.parts[0]?.[0], theirs.parts[0]?.[0], several])).toEqual([
      ['N', 'FN', 'Marie Curie', 'Maria Skłodowska', false],
      ['BDAY', 'BDAY', '1867-11-07', '1867-11-08', false],
    ]);
    // The name goes with all that belongs to it.
    expect(lines(mergeCards(kept, other, chosen(['N', 'other'], ['BDAY', 'other'])))).toEqual(['FN:Maria Skłodowska', 'N:Skłodowska;Maria;;;', 'SORT-STRING:Sklodowska', 'BDAY:1867-11-08']);
    // "Both" is no answer there.
    expect(mergeCards(kept, other, chosen(['BDAY', 'both'])).changed).toBe(false);
  });

  it('shows the parts of two names that are shown alike', () => {
    const { questions } = mergeCards(v3('FN:Marie Curie', 'N:Curie;Marie;;;'), v3('FN:Marie Curie', 'N:Marie;Curie;;;'));
    expect(questions).toMatchObject([{ property: 'N', compared: 'N', kept: { parts: [['Curie'], ['Marie'], [''], [''], ['']] } }]);
  });

  it('takes a name where the card kept has none, or its e-mail address in its place', () => {
    const other = v3('FN:Marie Curie', 'N:Curie;Marie;;;', 'EMAIL:marie@example.org');
    for (const kept of [v3('FN:', 'N:;;;;', 'EMAIL:marie@example.org'), v3('FN:marie@example.org', 'N:;;;;', 'EMAIL:marie@example.org')]) {
      const merged = mergeCards(kept, other);
      expect(merged.questions).toEqual([]);
      expect(lines(merged)).toEqual(['EMAIL:marie@example.org', 'FN:Marie Curie', 'N:Curie;Marie;;;']);
      expect(mergeCards(other, kept).changed).toBe(false);
    }
    // Shown alike, it only lacked its parts.
    expect(lines(mergeCards(v3('FN:Marie Curie', 'N:;;;;'), other))).toEqual(['FN:Marie Curie', 'N:Curie;Marie;;;', 'EMAIL:marie@example.org']);
  });

  it('asks which organisation, title or role comes first, or stays alone', () => {
    const [kept, other] = [v3('FN:Marie', 'ORG:Sorbonne', 'TITLE:Professor'), v3('FN:Marie', 'ORG:Institut du radium')];
    expect(mergeCards(kept, other).questions).toMatchObject([{ property: 'ORG', several: true }]);
    expect(lines(mergeCards(kept, other))).toEqual(['FN:Marie', 'ORG:Sorbonne', 'TITLE:Professor']);
    expect(lines(mergeCards(kept, other, chosen(['ORG', 'other'])))).toEqual(['FN:Marie', 'TITLE:Professor', 'ORG:Institut du radium']);
    expect(lines(mergeCards(kept, other, chosen(['ORG', 'both'])))).toEqual(['FN:Marie', 'ORG:Sorbonne', 'TITLE:Professor', 'ORG:Institut du radium']);
  });

  it('takes over what NymphMist does not know, and names what it cannot (R-DATA-1)', () => {
    const merged = mergeCards(
      v4('FN:Marie', 'X-COLOUR:green', 'DEATHDATE:19340704', 'KEY:https://example.org/a.asc', 'TITLE;ALTID=1;LANGUAGE=en:Professor'),
      v4('FN:Marie', 'X-COLOUR:blue', 'X-GAME:whist', 'KEY;PID=1.1:https://example.org/b.asc', 'CLIENTPIDMAP:1;urn:uuid:53e374d9-337e-4727-8803-a1e9c14e0556', 'NICKNAME;ALTID=1;LANGUAGE=pl:Mania', 'NICKNAME;ALTID=1;LANGUAGE=fr:Manette', 'DEATHDATE:19340704'),
    );
    expect(merged.lost).toEqual(['X-COLOUR']);
    expect(lines(merged)).toEqual([
      'FN:Marie',
      'X-COLOUR:green',
      'DEATHDATE:19340704',
      'KEY:https://example.org/a.asc',
      'TITLE;ALTID=1;LANGUAGE=en:Professor',
      'NICKNAME;ALTID=2;LANGUAGE=pl:Mania',
      'NICKNAME;ALTID=2;LANGUAGE=fr:Manette',
      'X-GAME:whist',
      'KEY:https://example.org/b.asc',
    ]);
  });

  it('writes the items of a card of the other version in the form of the one kept (R-DATA-10, R-DATA-13, R-DATA-14)', () => {
    const three = v3('FN:Marie Curie', 'N:Curie;Marie;;;', 'TEL;TYPE=CELL,pref:0600000006', 'X-ABRELATEDNAMES;TYPE=SPOUSE:Pierre', 'BDAY:1867-11-07', 'PHOTO;ENCODING=b;TYPE=PNG:iVBORw0KGgo=', 'KEY;ENCODING=b;TYPE=PGP:AAAA', 'X-GAME:whist');
    const four = v4('FN:Marie Curie', 'ANNIVERSARY:18950726');
    const onto4 = mergeCards(four, three);
    expect(onto4.lost).toEqual(['KEY']);
    expect(lines(onto4)).toEqual(['FN:Marie Curie', 'ANNIVERSARY:18950726', 'N:Curie;Marie;;;', 'TEL;TYPE=cell;PREF=1:0600000006', 'RELATED;VALUE=text;TYPE=spouse:Pierre', 'BDAY:18671107', 'PHOTO:data:image/png;base64,iVBORw0KGgo=', 'X-GAME:whist']);
    const onto3 = mergeCards(v3('FN:Marie Curie', 'N:Curie;Marie;;;'), four);
    expect(lines(onto3)).toEqual(['FN:Marie Curie', 'N:Curie;Marie;;;', 'item1.X-ABDATE:1895-07-26', 'item1.X-ABLabel:_$!<Anniversary>!$_']);
  });

  it('writes a birthday without its year as each version does (R-DATA-17)', () => {
    const [three, four] = [v3('FN:Marie', 'BDAY;X-APPLE-OMIT-YEAR=1604:1604-11-07'), v4('FN:Marie', 'BDAY:--1107')];
    expect(lines(mergeCards(v4('FN:Marie'), three))).toEqual(['FN:Marie', 'BDAY:--1107']);
    expect(lines(mergeCards(v3('FN:Marie'), four))).toEqual(['FN:Marie', 'BDAY;X-APPLE-OMIT-YEAR=1604:1604-11-07']);
    expect(mergeCards(three, four)).toMatchObject({ changed: false, questions: [] });
  });

  it('gives a vCard 3.0 the parts of a name that it requires, whatever name it takes', () => {
    const merged = mergeCards(v3('FN:M. C.', 'N:C.;M.;;;'), v4('FN:Marie Curie'), chosen(['N', 'other']));
    expect(lines(merged)).toEqual(['FN:Marie Curie', 'N:;;;;']);
  });
});

const corpus = ['corpus', 'seed', 'import', 'thunderbird'].flatMap((directory) => {
  const folder = new URL(`../../../../test/fixtures/${directory}/`, import.meta.url);
  return readdirSync(folder)
    .filter((file) => file.endsWith('.vcf') && !file.includes('21') && !file.includes('broken') && !file.includes('1252'))
    .flatMap((file) =>
      parseComponents(readFileSync(new URL(file, folder), 'utf8'))
        .filter((card) => !/KIND:group/iu.test(serialise(card)))
        .map((card, at) => ({ name: `${file} ${String(at + 1)}`, card })),
    );
});

/** What a card says, value by value, without what would make the same value look different. */
function said(card: Component): { readonly name: string; readonly value: string }[] {
  return card.children.flatMap((child) => (child.kind === 'property' ? [{ name: child.name.toUpperCase(), value: child.value }] : []));
}

describe('mergeCards, for every pair of the corpus', () => {
  const pairs = corpus.flatMap((kept) => corpus.filter((other) => other !== kept).map((other) => ({ kept, other })));
  const OF_THE_CARD = new Set(['VERSION', 'PRODID', 'UID', 'REV', 'KIND', 'SOURCE', 'CLIENTPIDMAP', 'CREATED', 'X-ABUID', 'X-ABSHOWAS', 'X-ABLABEL', 'X-ABADR']);
  const NAMES = new Set(['FN', 'N', 'X-PHONETIC-FIRST-NAME', 'X-PHONETIC-MIDDLE-NAME', 'X-PHONETIC-LAST-NAME', 'SORT-STRING', 'X-EVOLUTION-FILE-AS']);

  it('has something to merge', () => {
    expect(corpus.length).toBeGreaterThan(5);
  });

  it.each(pairs.map(({ kept, other }) => [other.name, kept.name, kept.card, other.card] as const))('%s into %s', (_, __, kept, other) => {
    const merged = mergeCards(kept, other);
    // Whatever the card kept says stays, but for a list or a note that grew,
    // an organisation of which the other says more, and what stood for a name.
    const result = said(merged.card);
    const grown = new Set(['CATEGORIES', 'NICKNAME', 'NOTE']);
    const nameless = readContact(kept).fields.some(({ text }) => text === said(kept).find(({ name }) => name === 'FN')?.value);
    for (const { name, value } of said(kept)) {
      if (grown.has(name) || (nameless && NAMES.has(name))) continue;
      if (name === 'ORG') expect(result.some((one) => one.name === name && one.value.startsWith(value)), 'the organisation of the card kept').toBe(true);
      else expect(result, `${name} of the card kept`).toContainEqual({ name, value });
    }
    // Whatever the other says is there, asked about, or named.
    const contact = readContact(merged.card);
    const everything = [contact.fields.map((field) => field.text), contact.categories, contact.nicknames, contact.titles, contact.roles, contact.organization?.name ?? '', contact.organization?.units ?? []].flat().join('\n').replaceAll('\\', '').toLowerCase();
    const asked = new Set(merged.questions.flatMap(({ property }) => (property === 'N' ? [...NAMES] : [property])));
    const values = new Set(result.map(({ value }) => value));
    for (const { name, value } of said(other)) {
      if (OF_THE_CARD.has(name) || asked.has(name) || merged.lost.includes(name) || values.has(value) || value.replace(/[;,\s]/gu, '') === '') continue;
      const pieces = value.split(/(?<!\\)[;,]/u).map((piece) => piece.replace(/^(?:tel|mailto):/iu, '').replaceAll('\\n', '\n').replaceAll('\\', '').trim().toLowerCase());
      const found = pieces.filter((piece) => piece !== '' && !everything.includes(piece));
      // Dates change their form with the version, and an inline photo its envelope.
      if (!['BDAY', 'ANNIVERSARY', 'X-ABDATE', 'PHOTO', 'TEL'].includes(name) && !NAMES.has(name)) expect(found, `${name} of the other card`).toEqual([]);
      else if (!NAMES.has(name)) expect(result.map((one) => one.name.replace('X-ABDATE', 'ANNIVERSARY'))).toContain(name.replace('X-ABDATE', 'ANNIVERSARY'));
    }
    // Merging again adds nothing, once the questions are answered likewise.
    expect(mergeCards(merged.card, other).changed).toBe(false);
    // And all of it can be read again.
    expect(serialise(parseComponent(serialise(merged.card)))).toBe(serialise(merged.card));
    expect(weightOf(merged.card)).toBeGreaterThanOrEqual(weightOf(kept));
  });
});
