// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Contacts made to stop the application, each beside an ordinary one
// (R-SEC-24): whatever it holds, the other is listed and found, and nobody
// waits. They are as long as a server would let them be, hence made here and
// not stored (9.3).

import { describe, expect, it } from 'vitest';
import { ContactDirectory, DEFAULT_CONTACT_PREFERENCES, draftItems, editContact, editOperations, hrefKey, mergeCards, parseComponent, readContact, serialise, type StoredObject } from '../../src/index.js';
import { contentKey } from '../../src/io/compare.js';

const BOOK = 'https://dav.example/dav/alice/book/';
const WRITE = { now: new Date('2027-01-02T12:00:00Z'), product: '-//NymphMist//test//EN' };
const QUERY = { preferences: DEFAULT_CONTACT_PREFERENCES, locale: 'en' };
/** Generous, since test machines are slow: most take some milliseconds. */
const LIMIT_MS = 2_000;

const card = (...lines: readonly string[]): string => ['BEGIN:VCARD', 'VERSION:3.0', ...lines, 'END:VCARD', ''].join('\r\n');
const object = (name: string, text: string): StoredObject => ({ url: `${BOOK}${name}.vcf`, etag: '"1"', text });
const many = (count: number, make: (i: number) => string): string[] => Array.from({ length: count }, (_, i) => make(i));
const DENTIST = object('dentist', card('UID:dentist', 'FN:The Dentist', 'N:Dentist;The;;;', 'EMAIL:dentist@example.org', 'CATEGORIES:Health'));

const CASES: readonly (readonly [what: string, text: string])[] = [
  ['nicknames by the hundred thousand', card('FN:Endless', ...many(2, () => `NICKNAME:${many(70_000, (i) => `n${String(i)}`).join(',')}`))],
  ['a line folded a hundred thousand times', card('FN:Endless', `NOTE:${many(130_000, () => 'note').join('\r\n ')}`)],
  ['categories by the ten thousand', card('FN:Endless', `CATEGORIES:${many(50_000, (i) => `c${String(i)}`).join(',')}`)],
  ['addresses, and as many copies of others', card('FN:Endless', ...many(20_000, (i) => `ADR:;;${String(i)} Street`), ...many(20_000, (i) => `X-SAMSUNGADR:;;${String(i)} Road`))],
  ['numbers that share an endless label', card('FN:Endless', `item1.X-ABLabel:${'label '.repeat(100_000)}`, ...many(10_000, (i) => `item1.TEL:${String(i)}`))],
  ['an endless name at ten thousand addresses', card('FN:Endless', `N:${'name '.repeat(100_000)};;;;`, `NICKNAME:${'name '.repeat(100_000)}`, ...many(10_000, (i) => `EMAIL:endless${String(i)}@example.org`))],
  ['a property with a hundred thousand parameters', card('FN:Endless', `TEL${many(100_000, (i) => `;X-${String(i)}=1`).join('')}:1`)],
  ['a list with endless parameters', card('FN:Endless', `CATEGORIES;X-A=${'a'.repeat(1_000_000)}:${many(10_000, (i) => `c${String(i)}`).join(',')}`)],
  ['a group that names one member without end', card('FN:Endless', 'X-ADDRESSBOOKSERVER-KIND:group', ...many(100_000, () => 'X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:dentist'))],
  ['lines that nobody knows', card('FN:Endless', ...many(50_000, (i) => `X-A:${String(i)}`))],
];

function inTime<T>(compute: () => T): T {
  const began = performance.now();
  const result = compute();
  expect(performance.now() - began).toBeLessThan(LIMIT_MS);
  return result;
}

describe('a contact made to stop the application, beside an ordinary one (R-SEC-24)', () => {
  it.each(CASES)('%s', (_what, text) => {
    const contacts = new ContactDirectory();
    const book = hrefKey(BOOK);
    const objects = new Map([object('endless', text), DENTIST].map((one) => [hrefKey(one.url), one]));
    inTime(() => contacts.replace(book, objects));
    expect([...objects.keys()].map((id) => contacts.get(id)?.unreadable)).toEqual([false, false]);

    expect(inTime(() => contacts.list(QUERY)).rows.map((row) => (row.kind === 'contact' ? row.entry.formattedName : ''))).toContain('The Dentist');
    expect(inTime(() => contacts.list({ ...QUERY, search: 'dentist' })).count).toBe(1);
    expect(inTime(() => contacts.groups('en')).map(({ name }) => name)).toContain('Health');
    expect(inTime(() => contacts.correspondents({ ...QUERY, search: 'e', limit: 10 })).found.map(({ name }) => name)).toContain('The Dentist');
    expect(inTime(() => contacts.who('dentist@example.org', QUERY))).toHaveLength(1);
    inTime(() => contacts.duplicates({ ...QUERY, among: new Set([book]), distinct: [] }));
  });

  it.each(CASES)('%s, read, edited, compared and written all the same', (_what, text) => {
    const component = inTime(() => parseComponent(text));
    expect(inTime(() => serialise(component))).toBe(text);
    expect(inTime(() => readContact(component)).formattedName).toBe('Endless');

    const items = inTime(() => draftItems(component));
    const renamed = items.map((item) => (item.property === 'FN' ? { ...item, parts: [['Ended']] } : item));
    const edited = inTime(() => editContact(component, editOperations(items, renamed), WRITE));
    expect(readContact(edited).formattedName).toBe('Ended');

    expect(inTime(() => contentKey(component))).not.toBe(inTime(() => contentKey(edited)));
    // Groups are not merged.
    if (readContact(component).kind !== 'group') inTime(() => mergeCards(parseComponent(DENTIST.text), component));
  });

  it('reads, edits and lists an address that another application copied, as often as it likes', () => {
    const component = parseComponent(card('FN:Endless', ...many(20_000, (i) => `ADR:;;${String(i)} Street`), ...many(20_000, (i) => `X-SAMSUNGADR:;;${String(i)} Street`)));
    const items = draftItems(component);
    const moved = items.map((item) => (item.property === 'ADR' && item.origin === 7 ? { ...item, parts: [[''], [''], ['1 Road']] } : item));
    const edited = inTime(() => editContact(component, editOperations(items, moved), WRITE));
    // The copy of the address corrected goes, and no other (R-DATA-15).
    expect(edited.children.filter((child) => child.name === 'X-SAMSUNGADR')).toHaveLength(19_999);
  });

  it('lists a contact that cannot be read for any reason, and the others', () => {
    const contacts = new ContactDirectory();
    const nested = card('FN:Endless', ...many(20, () => 'BEGIN:X'), ...many(20, () => 'END:X'));
    contacts.replace(hrefKey(BOOK), new Map([object('endless', nested), DENTIST].map((one) => [hrefKey(one.url), one])));
    expect(contacts.list(QUERY).rows.map((row) => row.kind === 'contact' && row.entry.unreadable)).toEqual([false, true]);
  });
});
