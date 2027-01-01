// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The contact directory (5.2): naming and sorting, grouping by company,
// search over all fields and categories, groups in the three models of
// R-DATA-12, and incremental changes from the cache.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ContactDirectory,
  DEFAULT_CONTACT_PREFERENCES,
  displayName,
  hrefKey,
  nationalDigits,
  parseComponents,
  readContactPreferences,
  searchTerms,
  serialise,
  type ContactPreferences,
  type ContactRow,
  type StoredObject,
} from '../../src/index.js';

const BOOK = 'https://dav.example.org/dav/alice/book/';
const WORK = 'https://dav.example.org/dav/alice/work/';
const FIXTURES = new URL('../../../../test/fixtures/', import.meta.url);

function card(collection: string, name: string, lines: readonly string[], etag = '"1"'): StoredObject {
  return { url: `${collection}${name}.vcf`, etag, text: ['BEGIN:VCARD', 'VERSION:3.0', ...lines, 'END:VCARD', ''].join('\r\n') };
}

function fixture(collection: string, file: string): StoredObject {
  return { url: `${collection}${file}`, etag: '"f"', text: readFileSync(new URL(`corpus/${file}`, FIXTURES), 'utf8') };
}

function objects(...items: StoredObject[]): Map<string, StoredObject> {
  return new Map(items.map((item) => [hrefKey(item.url), item]));
}

function names(rows: readonly ContactRow[]): string[] {
  return rows.map((row) => (row.kind === 'heading' ? `# ${row.organization ?? '-'}` : (row.name ?? '?')));
}

const PEOPLE = [
  card(BOOK, 'curie', ['FN:Marie Curie', 'N:Curie;Marie;Salomea;;', 'ORG:Institut du Radium']),
  card(BOOK, 'noether', ['FN:Emmy Noether', 'N:Noether;Emmy;;;']),
  card(BOOK, 'chatelet', ['FN:Émilie du Châtelet', 'N:du Châtelet;Émilie;;;', 'ORG:Cirey', 'TEL:+33 1 00 00 00 06']),
  card(BOOK, 'germain', ['FN:Sophie Germain', 'N:Germain;Sophie;;;', 'CATEGORIES:Mathématiques', 'EMAIL:sophie@example.org']),
  card(BOOK, 'acme', ['FN:Acme', 'ORG:Acme SA', 'X-ABShowAs:COMPANY']),
  card(BOOK, 'onlyfn', ['FN:Zoé']),
  card(BOOK, 'nameless', ['EMAIL:anonymous@example.org']),
];

function directory(...items: StoredObject[]): ContactDirectory {
  const created = new ContactDirectory();
  created.replace(hrefKey(BOOK), objects(...items));
  return created;
}

function list(d: ContactDirectory, preferences: Partial<ContactPreferences> = {}, extra: { search?: string; group?: string } = {}) {
  return d.list({ preferences: { ...DEFAULT_CONTACT_PREFERENCES, ...preferences }, locale: 'fr', ...extra });
}

describe('naming and sorting (5.2)', () => {
  it('sorts by family name by default, showing names as written', () => {
    const listing = list(directory(...PEOPLE));
    expect(names(listing.rows)).toEqual([
      'Acme SA',
      'anonymous@example.org',
      'Marie Curie',
      'Émilie du Châtelet',
      'Sophie Germain',
      'Emmy Noether',
      'Zoé',
    ]);
    expect(listing.total).toBe(7);
    expect(listing.count).toBe(7);
  });

  it('sorts by given name, or by the displayed name', () => {
    expect(names(list(directory(...PEOPLE), { sortBy: 'given' }).rows)).toEqual([
      'Acme SA',
      'anonymous@example.org',
      'Émilie du Châtelet',
      'Emmy Noether',
      'Marie Curie',
      'Sophie Germain',
      'Zoé',
    ]);
    expect(names(list(directory(...PEOPLE), { sortBy: 'display', nameOrder: 'family-first' }).rows)).toEqual([
      'Acme SA',
      'anonymous@example.org',
      'Curie, Marie Salomea',
      'du Châtelet, Émilie',
      'Germain, Sophie',
      'Noether, Emmy',
      'Zoé',
    ]);
  });

  it('builds names from their parts when asked', () => {
    const base = { kind: 'individual' as const, nickname: undefined, organization: undefined, email: undefined, phone: undefined };
    const name = { family: ['King'], given: ['Martin'], additional: ['Luther'], prefixes: ['Dr.'], suffixes: ['Jr.'] };
    expect(displayName({ ...base, formattedName: 'MLK', name }, 'formatted')).toBe('MLK');
    expect(displayName({ ...base, formattedName: 'MLK', name }, 'given-first')).toBe('Dr. Martin Luther King Jr.');
    expect(displayName({ ...base, formattedName: 'MLK', name }, 'family-first')).toBe('King, Martin Luther, Jr.');
    expect(displayName({ ...base, formattedName: undefined, name: undefined }, 'formatted')).toBeUndefined();
  });

  it('lists a contact without any name last, and keeps it listed', () => {
    const listing = list(directory(card(BOOK, 'empty', []), card(BOOK, 'ann', ['FN:Ann'])));
    expect(listing.rows.map((row) => row.kind === 'contact' && row.name)).toEqual(['Ann', undefined]);
  });

  it('groups contacts by company on request, those without one last', () => {
    const extra = card(BOOK, 'pierre', ['FN:Pierre Curie', 'N:Curie;Pierre;;;', 'ORG:INSTITUT DU RADIUM']);
    expect(names(list(directory(...PEOPLE, extra), { groupByCompany: true }).rows)).toEqual([
      '# Acme SA',
      'Acme SA',
      '# Cirey',
      'Émilie du Châtelet',
      '# Institut du Radium',
      'Marie Curie',
      'Pierre Curie',
      '# -',
      'anonymous@example.org',
      'Sophie Germain',
      'Emmy Noether',
      'Zoé',
    ]);
  });

  it('falls back to the default for preferences it does not know', () => {
    expect(readContactPreferences({ nameOrder: 'given-first', sortBy: 'shoe size', groupByCompany: 'yes' })).toEqual({
      nameOrder: 'given-first',
      sortBy: 'family',
      groupByCompany: false,
      distinct: [],
    });
    expect(readContactPreferences(null)).toEqual(DEFAULT_CONTACT_PREFERENCES);
  });
});

describe('search over all fields and categories (5.2)', () => {
  it('ignores case and accents, and needs every term', () => {
    const d = directory(...PEOPLE);
    expect(names(list(d, {}, { search: 'EMILIE chatelet' }).rows)).toEqual(['Émilie du Châtelet']);
    expect(names(list(d, {}, { search: 'emilie noether' }).rows)).toEqual([]);
    expect(list(d, {}, { search: 'emilie noether' }).total).toBe(7);
  });

  it('finds categories, organisations, e-mail addresses and telephone digits', () => {
    const d = directory(...PEOPLE);
    expect(names(list(d, {}, { search: 'mathematiques' }).rows)).toEqual(['Sophie Germain']);
    expect(names(list(d, {}, { search: 'radium' }).rows)).toEqual(['Marie Curie']);
    expect(names(list(d, {}, { search: 'sophie@example' }).rows)).toEqual(['Sophie Germain']);
    for (const number of ['0100000006', '01 00 00 00 06', '+33 1 00 00 00 06', '+33100000006', '00 06']) {
      expect(names(list(d, {}, { search: number }).rows), number).toEqual(['Émilie du Châtelet']);
    }
  });

  it('derives the national form of a number only where the country code is written apart', () => {
    expect(nationalDigits('+33 1 00 00 00 06')).toBe('0100000006');
    expect(nationalDigits('+1-418-555-0102')).toBe('04185550102');
    expect(nationalDigits('+33612345678')).toBeUndefined();
    expect(nationalDigits('01 00 00 00 06')).toBeUndefined();
    expect(searchTerms('Marie 06')).toEqual(['marie', '06']);
    expect(searchTerms('(01) 00-00')).toEqual(['010000']);
  });

  it('finds every field of the Evolution fixture, including its relations', () => {
    const d = directory(fixture(BOOK, 'evolution-contact.vcf'));
    for (const term of ['voltaire', 'cirey', 'principia', 'example.org/blog', 'florent-claude']) {
      expect(list(d, {}, { search: term }).count, term).toBe(1);
    }
  });
});

describe('groups in the three models (R-DATA-12)', () => {
  const marie = fixture(BOOK, 'apple-contact.vcf');
  const appleGroup = fixture(BOOK, 'apple-group.vcf');
  const sophie = fixture(BOOK, 'davx5-contact.vcf');

  it("resolves Apple's group members by UID, whatever their case, and counts those missing", () => {
    const d = directory(marie, appleGroup, sophie);
    const [famille, laboratoire, mathematiques] = d.groups('fr');
    expect(laboratoire).toMatchObject({ name: 'Laboratoire', size: 1, missing: 1, category: false, cards: [hrefKey(appleGroup.url)] });
    expect(famille).toMatchObject({ name: 'Famille', size: 1, category: true, cards: [] });
    expect(mathematiques?.name).toBe('Mathématiques');
    expect(names(list(d, {}, { group: laboratoire?.id ?? '' }).rows)).toEqual(['Marie Curie']);
    // Group cards are not contacts.
    expect(list(d).total).toBe(2);
  });

  it('resolves KIND:group members given as URNs', () => {
    const member = card(BOOK, 'm', ['UID:3e7b1c9a-2d4f-4a6e-8b0c-1f5d7a9e3b05', 'FN:Membre']);
    const d = directory(fixture(BOOK, 'vcard4-group.vcf'), member);
    expect(d.groups('fr')).toEqual([expect.objectContaining({ name: 'Comité de rédaction', size: 1, missing: 1 })]);
  });

  it('lists a group card and a category of the same name as one group', () => {
    const group = card(BOOK, 'g', ['KIND:group', 'FN:famille', 'X-ADDRESSBOOKSERVER-KIND:group', `X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:ann`]);
    const ann = card(BOOK, 'ann', ['UID:ANN', 'FN:Ann']);
    const bob = card(BOOK, 'bob', ['FN:Bob', 'CATEGORIES:Famille']);
    const d = directory(group, ann, bob);
    const groups = d.groups('fr');
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ size: 2, category: true, cards: [hrefKey(group.url)] });
    expect(names(list(d, {}, { group: groups[0]?.id ?? '' }).rows)).toEqual(['Ann', 'Bob']);
  });

  it('matches group members within the group card\'s own address book only', () => {
    const d = new ContactDirectory();
    d.replace(hrefKey(BOOK), objects(card(BOOK, 'g', ['KIND:group', 'FN:G', 'MEMBER:urn:uuid:ann'])));
    d.replace(hrefKey(WORK), objects(card(WORK, 'ann', ['UID:ann', 'FN:Ann'])));
    expect(d.groups('fr')[0]).toMatchObject({ size: 0, missing: 1 });
  });

  it('names the groups a contact leaves when it moves: those of group cards of its own address book, unless it carries the category (R-PROTO-34)', () => {
    const famille = card(BOOK, 'famille', ['FN:Famille', 'X-ADDRESSBOOKSERVER-KIND:group', 'X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:ann']);
    const labo = card(BOOK, 'labo', ['FN:Labo', 'X-ADDRESSBOOKSERVER-KIND:group', 'X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:ann']);
    const elsewhere = card(WORK, 'club', ['KIND:group', 'FN:Club', 'MEMBER:urn:uuid:ann']);
    const ann = card(BOOK, 'ann', ['UID:ann', 'FN:Ann', 'CATEGORIES:famille']);
    const bob = card(BOOK, 'bob', ['FN:Bob']);
    const d = new ContactDirectory();
    d.replace(hrefKey(BOOK), objects(famille, labo, ann, bob));
    d.replace(hrefKey(WORK), objects(elsewhere, card(WORK, 'ann2', ['UID:ann', 'FN:Ann'])));
    expect(d.cardGroupsOf(hrefKey(ann.url), 'fr').map((group) => group.name)).toEqual(['Labo']);
    expect(d.cardGroupsOf(hrefKey(bob.url), 'fr')).toEqual([]);
    expect(d.cardGroupsOf('https://dav.example.org/unknown.vcf', 'fr')).toEqual([]);
  });

  it('lists nothing for an unknown group', () => {
    expect(list(directory(...PEOPLE), {}, { group: 'group:nobody' }).count).toBe(0);
  });
});

describe('changes from the cache', () => {
  it('reads again only the objects whose ETag changed, and counts each change once', () => {
    const d = directory(card(BOOK, 'ann', ['FN:Ann']), card(BOOK, 'bob', ['FN:Bob']));
    const version = d.version;
    const ann = d.get(hrefKey(`${BOOK}ann.vcf`));
    expect(d.replace(hrefKey(BOOK), objects(card(BOOK, 'ann', ['FN:Ann']), card(BOOK, 'bob', ['FN:Bob'])))).toBe(false);
    expect(d.version).toBe(version);
    expect(d.replace(hrefKey(BOOK), objects(card(BOOK, 'ann', ['FN:Ann']), card(BOOK, 'bob', ['FN:Robert'], '"2"')))).toBe(true);
    expect(d.get(hrefKey(`${BOOK}ann.vcf`))).toBe(ann);
    expect(names(list(d).rows)).toEqual(['Ann', 'Robert']);
    expect(d.version).toBe(version + 1);
  });

  it('reads an object of unknown ETag each time: nothing says that it is the same', () => {
    const d = directory(card(BOOK, 'ann', ['FN:Ann'], ''));
    expect(d.replace(hrefKey(BOOK), objects(card(BOOK, 'ann', ['FN:Anna'], '')))).toBe(true);
    expect(d.apply(hrefKey(BOOK), { upserts: [card(BOOK, 'ann', ['FN:Annette'], '')] })).toBe(true);
    expect(names(list(d).rows)).toEqual(['Annette']);
  });

  it('applies upserts and removals, and forgets an address book', () => {
    const d = new ContactDirectory();
    expect(d.apply(hrefKey(BOOK), { upserts: [card(BOOK, 'ann', ['FN:Ann'])] })).toBe(true);
    expect(d.apply(hrefKey(WORK), { upserts: [card(WORK, 'bob', ['FN:Bob'])] })).toBe(true);
    expect(d.apply(hrefKey(BOOK), { removals: [hrefKey(`${BOOK}nobody.vcf`)] })).toBe(false);
    expect(names(list(d).rows)).toEqual(['Ann', 'Bob']);
    expect(d.apply(hrefKey(BOOK), { removals: [hrefKey(`${BOOK}ann.vcf`)] })).toBe(true);
    expect(d.drop(hrefKey(WORK))).toBe(true);
    expect(d.drop(hrefKey(WORK))).toBe(false);
    expect(list(d).total).toBe(0);
    expect(d.collections()).toEqual([hrefKey(BOOK)]);
  });

  it('lists after any changes what a directory filled at once lists, whatever it sorted on the way (9.4)', () => {
    const FAMILY = ['Curie', 'curie', 'Noether', 'Éluard', 'Zoé', ''];
    const COMPANIES = ['Institut', 'institut', 'Cirey', undefined];
    // A linear congruential generator: the same changes at each run.
    let state = 7;
    const below = (n: number): number => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return Math.floor((state / 2147483648) * n);
    };
    const orders = [{}, { sortBy: 'given' }, { groupByCompany: true }] satisfies Partial<ContactPreferences>[];
    const held = new Map([BOOK, WORK].map((book) => [book, new Map<string, StoredObject>()]));
    const changing = new ContactDirectory();
    for (let step = 0; step < 300; step++) {
      const book = [BOOK, WORK][below(2)] ?? BOOK;
      const kept = held.get(book) ?? new Map<string, StoredObject>();
      const upserts = Array.from({ length: below(4) }, (_, i) => {
        const family = FAMILY[below(FAMILY.length)] ?? '';
        const company = COMPANIES[below(COMPANIES.length)];
        const kind = below(8) === 0 ? ['X-ADDRESSBOOKSERVER-KIND:group'] : [];
        return card(book, `c${String(below(30))}`, [`FN:${family}`, `N:${family};${String(below(3))};;;`, ...(company === undefined ? [] : [`ORG:${company}`]), ...kind], `"${String(step)}-${String(i)}"`);
      });
      const removals = [...kept.keys()].filter(() => below(12) === 0);
      for (const key of removals) kept.delete(key);
      const written = upserts.filter(({ url }) => !removals.includes(hrefKey(url)));
      for (const object of written) kept.set(hrefKey(object.url), object);
      const way = below(10);
      if (way === 0) {
        changing.drop(hrefKey(book));
        kept.clear();
      } else if (way < 3) changing.replace(hrefKey(book), kept);
      else changing.apply(hrefKey(book), { upserts: written, removals });

      const fresh = new ContactDirectory();
      for (const [url, all] of held) fresh.replace(hrefKey(url), all);
      // One order most of the time, so that it is built upon; another now and then.
      const order = orders[below(6)] ?? {};
      const seen = (from: ContactDirectory) => list(from, order).rows.map((row) => (row.kind === 'heading' ? `# ${row.organization ?? '-'}` : [row.entry.id, row.entry.etag, row.name]));
      expect(seen(changing), `after step ${String(step)}`).toEqual(seen(fresh));
    }
  });

  it('holds an empty address book without counting a change', () => {
    const d = new ContactDirectory();
    expect(d.replace(hrefKey(BOOK), new Map())).toBe(false);
    expect(d.has(hrefKey(BOOK))).toBe(true);
    expect(d.version).toBe(0);
  });

  it('lists a resource that is not a readable vCard, so that it is not silently lost', () => {
    const d = directory({ url: `${BOOK}broken.vcf`, etag: '"1"', text: 'BEGIN:VCARD\r\nFN:unterminated\r\n' }, card(BOOK, 'ann', ['FN:Ann']));
    const listing = list(d);
    expect(listing.total).toBe(2);
    expect(listing.rows.map((row) => row.kind === 'contact' && row.entry.unreadable)).toEqual([false, true]);
  });

  it('computes a listing once per change', () => {
    const d = directory(...PEOPLE);
    expect(list(d)).toBe(list(d));
    d.apply(hrefKey(BOOK), { upserts: [card(BOOK, 'new', ['FN:New'])] });
    expect(list(d).total).toBe(8);
  });
});

describe('the address books of the manual M4 acceptance (test/manual/m4, R-DATA-12)', () => {
  // A wrong file would waste a tester's time: each holds one group of one member, read as such.
  it.each([
    ['groups-as-cards.vcf', 'Team', 'Ada Lovelace', true, false],
    ['groups-as-categories.vcf', 'Family', 'Émilie du Châtelet', false, true],
    ['vcard4-groups.vcf', 'Lab', 'Marie Curie', true, false],
  ])('%s: the group %s holds %s', (file, group, member, byCard, byCategory) => {
    const text = readFileSync(new URL(`../../../../test/manual/m4/${file}`, import.meta.url), 'utf8');
    const cards = parseComponents(text).map((component, n) => ({ url: `${BOOK}${String(n)}.vcf`, etag: '"m"', text: serialise(component) }));
    const d = directory(...cards);
    const groups = d.groups('en');
    expect(groups.map((g) => [g.name, g.size, g.missing, g.cards.length > 0, g.category])).toEqual([[group, 1, 0, byCard, byCategory]]);
    const id = groups[0]?.id ?? '';
    expect(names(list(d, {}, { group: id }).rows)).toEqual([member]);
    expect(list(d).total).toBe(3);
  });
});

describe('whom to write to (R-DATA-29)', () => {
  const contacts = directory(
    ...PEOPLE,
    card(BOOK, 'meitner', ['FN:Lise Meitner', 'N:Meitner;Lise;;;', 'ORG:Kaiser-Wilhelm-Institut', 'EMAIL;TYPE=HOME:lise@home.example', 'EMAIL;TYPE=WORK,PREF:lise@work.example', 'CATEGORIES:Physicists', 'NOTE:Knows Sophie']),
    card(BOOK, 'hahn', ['FN:Otto Hahn', 'N:Hahn;Otto;;;', 'EMAIL:otto@example.org', 'CATEGORIES:Physicists']),
    card(BOOK, 'selim', ['FN:Selim Aslan', 'N:Aslan;Selim;;;', 'EMAIL:selim@example.org', 'EMAIL:not an address']),
    card(BOOK, 'bohr', ['FN:Niels Bohr', 'N:Bohr;Niels;;;', 'CATEGORIES:Physicists']),
  );
  const ask = (search: string, options: { readonly limit?: number; readonly except?: readonly string[] } = {}) => {
    const { found, total } = contacts.correspondents({ preferences: DEFAULT_CONTACT_PREFERENCES, locale: 'en', search, limit: 10, ...options });
    return { total, found: found.map(({ kind, name, people }) => `${kind} ${name}: ${people.map(({ address }) => address.replace('mailto:', '')).join(' ')}`) };
  };

  it('are the contacts who have an address, once for each that answers the search', () => {
    expect(ask('meitner').found).toEqual(['contact Lise Meitner: lise@work.example', 'contact Lise Meitner: lise@home.example']);
    expect(ask('lise home').found).toEqual(['contact Lise Meitner: lise@home.example']);
    expect(ask('niels').found).toEqual([]);
    expect(ask('anonymous').found).toEqual(['contact : anonymous@example.org']);
    expect(ask('  ').found).toEqual([]);
  });

  it('are found by what they are called, not by what is noted about them', () => {
    expect(ask('sophie').found).toEqual(['contact Sophie Germain: sophie@example.org']);
    expect(ask('wilhelm').found).toHaveLength(2);
  });

  it('come first when a word begins as typed', () => {
    expect(ask('lis').found.map((text) => text.split(':')[0])).toEqual(['contact Lise Meitner', 'contact Lise Meitner']);
    expect(ask('li').found.map((text) => text.split(':')[0])).toEqual(['contact Lise Meitner', 'contact Lise Meitner', 'contact Selim Aslan']);
  });

  it('are groups too, with those of their members who have an address', () => {
    expect(ask('physi').found).toEqual(['group Physicists: otto@example.org lise@work.example']);
    expect(ask('physi', { except: ['MAILTO:Otto@example.org'] }).found).toEqual(['group Physicists: lise@work.example']);
  });

  it('are counted beyond those given', () => {
    expect(ask('example', { limit: 2 })).toMatchObject({ total: 6, found: { length: 2 } });
    expect(ask('example', { except: ['mailto:otto@example.org'] }).total).toBe(5);
  });
});

describe('who somebody is in an event (R-DATA-76)', () => {
  const contacts = directory(
    card(BOOK, 'meitner', ['FN:Lise Meitner', 'N:Meitner;Lise;;;', 'EMAIL:lise@home.example', 'EMAIL;TYPE=WORK,PREF:Lise.Meitner+kwi@Work.example']),
    card(BOOK, 'other', ['FN:Lise Meitner', 'N:Meitner;Lise;;;', 'EMAIL:another.lise@example.org']),
    card(BOOK, 'hahn', ['FN:Otto Hahn', 'N:Hahn;Otto;;;', 'EMAIL:lab@example.org', 'EMAIL:LAB@example.org']),
    card(BOOK, 'bohr', ['FN:Niels Bohr', 'N:Bohr;Niels;;;', 'EMAIL:lab@example.org', 'NOTE:secretary@example.org']),
    card(BOOK, 'nobody', ['FN:No address', 'N:;;;;', 'EMAIL:alice']),
    card(BOOK, 'group', ['FN:Everyone', 'N:;;;;', 'KIND:group', 'EMAIL:everyone@example.org']),
  );
  const who = (address: string, preferences = {}) => contacts.who(address, { preferences: { ...DEFAULT_CONTACT_PREFERENCES, ...preferences }, locale: 'en' }).map(({ name }) => name);

  it('is found among 10,000 contacts while an event opens (9.4)', () => {
    const many = directory(...Array.from({ length: 10_000 }, (_, at) => card(BOOK, `p${String(at)}`, [`FN:Person ${String(at)}`, `EMAIL:p${String(at)}@example.org`, `EMAIL:shared${String(at % 5000)}@example.org`])));
    const began = performance.now();
    const found = many.who('mailto:P9999@example.org', { preferences: DEFAULT_CONTACT_PREFERENCES, locale: 'en' });
    const first = performance.now() - began;
    for (let at = 0; at < 200; at++) many.who(`p${String(at)}@example.org`, { preferences: DEFAULT_CONTACT_PREFERENCES, locale: 'en' });
    const spent = performance.now() - began - first;
    console.log(`The card of an address among 10,000: ${first.toFixed(0)} ms the first time, ${spent.toFixed(0)} ms for 200 more`);
    expect(found.map(({ name }) => name)).toEqual(['Person 9999']);
    expect(first).toBeLessThan(1000);
    expect(spent).toBeLessThan(500);
  });

  it('is the contact who has the address, whatever the case and the way in which it is written', () => {
    expect(who('mailto:LISE@home.example')).toEqual(['Lise Meitner']);
    expect(who('lise@home.example')).toEqual(['Lise Meitner']);
    expect(who('MAILTO:lise.meitner%2Bkwi@work.example')).toEqual(['Lise Meitner']);
    expect(who('lise@home.example', { nameOrder: 'family-first' })).toEqual(['Meitner, Lise']);
  });

  it('is every contact who has it, each once', () => {
    expect(who('mailto:lab@example.org')).toEqual(['Niels Bohr', 'Otto Hahn']);
  });

  it('is nobody for a name, a note, a group, an address of another sort or one unknown', () => {
    for (const address of ['Lise Meitner', 'mailto:secretary@example.org', 'mailto:everyone@example.org', 'mailto:alice', 'alice', '/dav/principals/lise/', 'mailto:max@example.org', 'mailto:%ZZ', '']) expect(who(address)).toEqual([]);
  });

  it('follows the address books', () => {
    const d = directory(card(BOOK, 'a', ['FN:Ada', 'EMAIL:ada@example.org']));
    const ada = () => d.who('ada@example.org', { preferences: DEFAULT_CONTACT_PREFERENCES, locale: 'en' }).length;
    expect(ada()).toBe(1);
    d.drop(hrefKey(BOOK));
    expect(ada()).toBe(0);
  });
});
