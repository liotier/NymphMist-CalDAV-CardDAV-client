// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The address book of the account "many": 10,000 generated contacts, the
// size of the performance budget (specification 9.4, M3). Writing them
// through the proxy would take minutes, so they are written into Radicale's
// file system storage; Baïkal does not get them. Radicale then parses each
// file once, at the first request that lists them (about 30 s), a cost that
// contacts written through PUT never pay: provideManyContacts() pays it
// before any measurement, and only in the test files that need the account.
//
// The contacts are deterministic (a seeded generator), invented, and shaped
// like a real address book: vCard 3.0 and 4.0, one to three telephone
// numbers, e-mail addresses, organisations, some addresses, birthdays,
// notes, categories and photos, and one group of 200 members.

import { access, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { basicAuthorization } from './dav.js';
import type { DavServer } from './stack.js';

export const MANY_CONTACTS = 10_000;
export const MANY_ADDRESS_BOOK = { name: 'contacts', displayName: 'Many contacts' } as const;
/** Members of the generated group (R-DATA-12). */
export const MANY_GROUP = { name: 'Cercle', size: 200 } as const;

const GIVEN = [
  'Adèle', 'Albert', 'Alice', 'Amina', 'André', 'Anne', 'Antoine', 'Béatrice', 'Benoît', 'Camille', 'Céline', 'Charles', 'Chloé', 'Claire',
  'Clément', 'Daniel', 'Denise', 'Élise', 'Émile', 'Fatou', 'François', 'Gabriel', 'Hélène', 'Hugo', 'Inès', 'Jacques', 'Jeanne', 'Joseph',
  'Julie', 'Karim', 'Léa', 'Léon', 'Lucie', 'Louis', 'Manon', 'Marc', 'Marie', 'Mathilde', 'Nadia', 'Nicolas', 'Noémie', 'Olivier', 'Paul',
  'Pauline', 'Pierre', 'Rose', 'Samuel', 'Sophie', 'Thomas', 'Yasmine', 'Zoé', 'Ørjan', 'Øystein', 'Jürgen', 'Małgorzata', 'Søren', 'Ŝtefan',
];
const FAMILY = [
  'Arnaud', 'Barbier', 'Benoit', 'Bertrand', 'Blanc', 'Bonnet', 'Brun', 'Chevalier', 'Clément', 'Colin', 'Da Silva', 'David', 'Dubois',
  'Dumont', 'Dupont', 'Durand', 'Fabre', 'Faure', 'Fontaine', 'Fournier', 'François', 'Gaillard', 'Garnier', 'Gauthier', 'Gérard', 'Girard',
  'Guerin', 'Henry', 'Joly', 'Lambert', 'Laurent', 'Le Gall', 'Lefèvre', 'Legrand', 'Lemaire', 'Leroy', 'Lucas', 'Martin', 'Masson', 'Mathieu',
  'Mercier', 'Meyer', 'Michel', 'Moreau', 'Morel', 'Muller', 'Nicolas', "N'Diaye", 'Perrin', 'Petit', 'Picard', 'Renard', 'Robert', 'Roche',
  'Rousseau', 'Roux', 'Simon', 'Vidal', 'Vincent', 'Ødegård', 'Østergaard', 'Ångström', 'Şahin', 'Żukowski',
];
const ORGANISATIONS = [
  'Atelier du Nord', 'Bureau des Longitudes', 'Coopérative Lumière', 'Éditions du Marais', 'Fonderie Martin', 'Institut Pasteur fictif',
  'Laboratoire Volta', 'Mairie de Exempleville', 'Observatoire des Cimes', 'Orchestre de Chambre', 'Société des Ponts', 'Transports Bleus',
];
const TITLES = ['Directrice', 'Ingénieur', 'Comptable', 'Chercheuse', 'Archiviste', 'Conducteur de travaux', 'Traductrice'];
const TOWNS: readonly (readonly [string, string])[] = [
  ['75005', 'Paris'],
  ['69002', 'Lyon'],
  ['13001', 'Marseille'],
  ['54000', 'Nancy'],
  ['33000', 'Bordeaux'],
  ['35000', 'Rennes'],
];
const CATEGORIES = ['Famille', 'Amis', 'Travail', 'Voisins', 'Club'];

/** mulberry32: a small deterministic generator, so that every run sees the same contacts. */
function generator(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(random: () => number, values: readonly T[]): T {
  const value = values[Math.floor(random() * values.length)];
  if (value === undefined) throw new Error('Empty choice.');
  return value;
}

/** A PNG of 48 by 48 pixels of noise, about 7 KB, so that photos weigh what small photos weigh. */
function photo(random: () => number): Buffer {
  const size = 48;
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let i = 0; i < raw.length; i++) raw[i] = i % (size * 3 + 1) === 0 ? 0 : Math.floor(random() * 256);
  const chunk = (type: string, data: Buffer): Buffer => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.writeUInt8(8, 8); // bit depth
  header.writeUInt8(2, 9); // true colour
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Folds a content line at 75 octets (RFC 6350 section 3.2), never inside a UTF-8 sequence. */
function fold(line: string): string {
  const bytes = Buffer.from(line, 'utf8');
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let start = 0;
  let limit = 75;
  while (start < bytes.length) {
    let end = Math.min(bytes.length, start + limit);
    while (end < bytes.length && ((bytes[end] ?? 0) & 0xc0) === 0x80) end -= 1;
    parts.push(bytes.subarray(start, end).toString('utf8'));
    start = end;
    limit = 74;
  }
  return parts.join('\r\n ');
}

function escapeText(text: string): string {
  return text.replaceAll('\\', '\\\\').replaceAll(',', '\\,').replaceAll(';', '\\;');
}

/** A UUID per contact, so that a group can name its members as RFC 6350 asks: `urn:uuid:`. */
function uuid(index: number): string {
  return `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

/** The generated address book: resource names and vCards, CRLF-terminated. */
export function manyContacts(count: number = MANY_CONTACTS): { readonly name: string; readonly text: string }[] {
  const random = generator(0x5eed);
  const image = photo(random).toString('base64');
  const cards: { name: string; text: string }[] = [];
  for (let index = 0; index < count; index++) {
    const v4 = random() < 0.3;
    const given = pick(random, GIVEN);
    const family = pick(random, FAMILY);
    const lines = ['BEGIN:VCARD', `VERSION:${v4 ? '4.0' : '3.0'}`, 'PRODID:-//NymphMist//test generator//EN', `UID:${v4 ? 'urn:uuid:' : ''}${uuid(index)}`];
    lines.push(`N:${escapeText(family)};${escapeText(given)};;;`, `FN:${escapeText(`${given} ${family}`)}`);
    const organisation = random() < 0.5 ? pick(random, ORGANISATIONS) : undefined;
    if (organisation !== undefined) {
      lines.push(`ORG:${escapeText(organisation)}`);
      if (random() < 0.6) lines.push(`TITLE:${escapeText(pick(random, TITLES))}`);
    }
    const phones = 1 + Math.floor(random() * 3);
    for (let p = 0; p < phones; p++) {
      const number = `+33 6 00 ${String(Math.floor(random() * 100)).padStart(2, '0')} ${String(Math.floor(random() * 100)).padStart(2, '0')} ${String(Math.floor(random() * 100)).padStart(2, '0')}`;
      const type = pick(random, ['cell', 'home', 'work']);
      lines.push(v4 ? `TEL;VALUE=uri;TYPE=${type}:tel:${number.replaceAll(' ', '-')}` : `TEL;TYPE=${type.toUpperCase()},VOICE:${number}`);
    }
    const mailbox = `${given}.${family}`.normalize('NFKD').replaceAll(/[^A-Za-z.]/gu, '').toLowerCase();
    lines.push(`EMAIL;TYPE=${v4 ? 'home' : 'INTERNET,HOME'}:${mailbox}.${String(index)}@example.org`);
    if (organisation !== undefined && random() < 0.7) lines.push(`EMAIL;TYPE=${v4 ? 'work' : 'INTERNET,WORK'}:${mailbox}@work.example`);
    if (random() < 0.4) {
      const [postalCode, town] = pick(random, TOWNS);
      lines.push(`ADR;TYPE=${v4 ? 'home' : 'HOME'}:;;${String(1 + Math.floor(random() * 120))} rue de l'Exemple;${town};;${postalCode};France`);
    }
    if (random() < 0.2) {
      const month = String(1 + Math.floor(random() * 12)).padStart(2, '0');
      const day = String(1 + Math.floor(random() * 28)).padStart(2, '0');
      lines.push(`BDAY:${String(1940 + Math.floor(random() * 65))}-${month}-${day}`);
    }
    if (random() < 0.1) lines.push(`NOTE:${escapeText(`Rencontré au congrès numéro ${String(index % 40)}; à rappeler.`)}`);
    if (random() < 0.2) lines.push(`CATEGORIES:${escapeText(pick(random, CATEGORIES))}`);
    if (random() < 0.05) lines.push(v4 ? `PHOTO:data:image/png;base64,${image}` : `PHOTO;ENCODING=b;TYPE=PNG:${image}`);
    lines.push('END:VCARD');
    cards.push({ name: `${uuid(index)}.vcf`, text: `${lines.map(fold).join('\r\n')}\r\n` });
  }
  const members: string[] = [];
  for (let index = 0; index < MANY_GROUP.size; index++) members.push(`MEMBER:urn:uuid:${uuid(index * 7)}`);
  const group = ['BEGIN:VCARD', 'VERSION:4.0', 'KIND:group', `FN:${MANY_GROUP.name}`, 'UID:urn:uuid:00000000-0000-4000-8000-ffffffffffff', ...members, 'END:VCARD'];
  cards.push({ name: 'group.vcf', text: `${group.join('\r\n')}\r\n` });
  return cards;
}

/**
 * Writes the address book of "many" into Radicale's storage, once per run,
 * then lists it, so that Radicale has parsed every item before a test
 * measures anything. Radicale lists its folders at each request, so the
 * running server sees the files written.
 */
export async function provideManyContacts(server: DavServer): Promise<void> {
  const account = server.accounts.find((a) => a.user === 'many');
  if (server.storage === undefined || account === undefined) throw new Error(`${server.name} cannot hold the account many.`);
  const principal = join(server.storage, 'collection-root', 'many');
  const book = join(principal, MANY_ADDRESS_BOOK.name);
  const ready = join(principal, '.nymphmist-ready');
  if (await access(ready).then(() => true, () => false)) return;
  await mkdir(book, { recursive: true });
  if (!(await access(join(principal, '.Radicale.props')).then(() => true, () => false))) await writeFile(join(principal, '.Radicale.props'), '{}');
  for (const card of manyContacts()) await writeFile(join(book, card.name), card.text);
  await writeFile(join(book, '.Radicale.props'), JSON.stringify({ tag: 'VADDRESSBOOK', 'D:displayname': MANY_ADDRESS_BOOK.displayName }));
  // What discovery and synchronisation ask for: every item's entity tag, then the collection's ctag and sync token.
  const url = new URL(`${account.addressbookHome}${MANY_ADDRESS_BOOK.name}/`, server.origin);
  const requests = [
    ['1', '<d:getetag/>'],
    ['0', '<d:sync-token/><cs:getctag/>'],
  ] as const;
  for (const [depth, properties] of requests) {
    const response = await fetch(url, {
      method: 'PROPFIND',
      headers: { Authorization: basicAuthorization(account), Depth: depth, 'Content-Type': 'application/xml; charset=utf-8' },
      body: `<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:cs="http://calendarserver.org/ns/"><d:prop>${properties}</d:prop></d:propfind>`,
      signal: AbortSignal.timeout(180_000),
    });
    const body = await response.text();
    if (response.status !== 207) throw new Error(`Listing the contacts of many: HTTP ${String(response.status)}\n${body.slice(0, 2000)}`);
  }
  await writeFile(ready, '');
}
