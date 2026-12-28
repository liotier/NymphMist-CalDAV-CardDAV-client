// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Contacts that may be the same person (R-DATA-73). What is alike is looked
 * up, not compared pair by pair, so that thousands of contacts are read once.
 * Whether two cards are one person is for the user to say: the reasons for
 * asking come with each pair, and are narrow on purpose.
 */

import type { ContactEntry } from './directory.js';
import { dialled, samePhone, TELLING_DIGITS } from './phone.js';
import { foldText } from './search.js';

export interface DuplicateReason {
  /** `card`: the same UID, hence a copy of one card. */
  readonly kind: 'card' | 'name' | 'email' | 'phone';
  /** What they share, as the first of them writes it; empty for a card. */
  readonly text: string;
}

export interface DuplicatePair {
  /** The `id`s of the two contacts, in the order of the list. */
  readonly ids: readonly [string, string];
  readonly reasons: readonly DuplicateReason[];
}

/** Two contacts who are not the same person (R-DATA-75), each by what names it (`identityOf`), in alphabetical order. */
export type DistinctPair = readonly [string, string];

/** What names a contact whatever its address: its UID, or its address when it has none. */
export function identityOf({ uid, id }: Pick<ContactEntry, 'uid' | 'id'>): string {
  return uid ?? id;
}

export function distinctPair(a: Pick<ContactEntry, 'uid' | 'id'>, b: Pick<ContactEntry, 'uid' | 'id'>): DistinctPair {
  const [one, other] = [identityOf(a), identityOf(b)];
  return one < other ? [one, other] : [other, one];
}

/** Of what this many contacts share, such as the address of an office, only so many are paired: the others follow once these are settled. */
const MOST_ALIKE = 20;

function words(texts: readonly string[]): string[] {
  const found = foldText(texts.join(' ')).split(/[^\p{L}\p{N}]+/u);
  return [...new Set(found)].filter((word) => word !== '').sort();
}

/** The words that name a contact; none when it only has what stands for a name, such as its e-mail address. */
function nameWords(entry: ContactEntry): readonly string[] {
  const parts = entry.name === undefined ? [] : words([...entry.name.given, ...entry.name.family]);
  if (parts.length > 0) return parts;
  const name = entry.formattedName?.trim() ?? '';
  if (entry.emails.some((mail) => mail.toLowerCase() === name.toLowerCase()) || entry.phones.some((phone) => samePhone(phone, name))) return [];
  return words([name]);
}

function within(some: readonly string[], all: readonly string[]): boolean {
  const alike = (a: string, b: string) => a === b || (a.length === 1 && b.startsWith(a)) || (b.length === 1 && a.startsWith(b));
  return some.every((word) => all.some((other) => alike(word, other)));
}

/** Whether every word of one name is in the other, or its initial is; no name contradicts none. */
function agree(a: readonly string[], b: readonly string[]): boolean {
  return within(a, b) || within(b, a);
}

function bornApart({ birthday: a }: ContactEntry, { birthday: b }: ContactEntry): boolean {
  if (a === undefined || b === undefined) return false;
  return a.month !== b.month || a.day !== b.day || (a.year !== undefined && b.year !== undefined && a.year !== b.year);
}

/** Contacts by what they may share. */
class Index {
  readonly #held = new Map<string, number[]>();

  add(key: string, contact: number): void {
    const held = this.#held.get(key);
    if (held === undefined) this.#held.set(key, [contact]);
    else if (held.at(-1) !== contact && held.length < MOST_ALIKE) held.push(contact);
  }

  *pairs(): Generator<readonly [number, number]> {
    for (const held of this.#held.values()) {
      for (const [at, one] of held.entries()) for (const other of held.slice(at + 1)) yield [one, other];
    }
  }
}

/**
 * The pairs of contacts that may be the same person: copies of one card
 * first, then those with the most in common, each in the order of the list.
 *
 * @param entries contacts that may all be written, in the order of the list; groups and what is no readable card are passed over
 * @param distinct those of whom the user said that they are two people
 */
export function findDuplicates(entries: readonly ContactEntry[], distinct: readonly DistinctPair[] = []): DuplicatePair[] {
  const known = new Set(distinct.map((pair) => pair.join('\n')));
  const contacts = entries.filter((entry) => entry.kind !== 'group' && !entry.unreadable);
  const names = contacts.map(nameWords);
  const cards = new Index();
  const named = new Index();
  const mails = new Index();
  const phones = new Index();
  for (const [at, entry] of contacts.entries()) {
    if (entry.uid !== undefined && entry.uid !== '') cards.add(entry.uid, at);
    const name = names[at] ?? [];
    if (name.length > 0) named.add(name.join(' '), at);
    for (const mail of entry.emails) mails.add(mail.trim().toLowerCase(), at);
    for (const phone of entry.phones) {
      const { digits } = dialled(phone);
      if (digits.length >= TELLING_DIGITS) phones.add(digits.slice(-TELLING_DIGITS), at);
    }
  }

  const found = new Map<string, { readonly pair: readonly [number, number]; readonly reasons: DuplicateReason[] }>();
  const look = (index: Index, reason: (a: ContactEntry, b: ContactEntry, names: readonly [readonly string[], readonly string[]]) => DuplicateReason | undefined): void => {
    for (const pair of index.pairs()) {
      const [a, b] = [contacts[pair[0]], contacts[pair[1]]];
      if (a === undefined || b === undefined) continue;
      const why = reason(a, b, [names[pair[0]] ?? [], names[pair[1]] ?? []]);
      if (why === undefined) continue;
      const key = pair.join(' ');
      const reasons = found.get(key)?.reasons;
      if (reasons === undefined) found.set(key, { pair, reasons: [why] });
      else if (!reasons.some(({ kind }) => kind === why.kind)) reasons.push(why);
    }
  };
  look(cards, () => ({ kind: 'card', text: '' }));
  look(named, (a, b) => (bornApart(a, b) ? undefined : { kind: 'name', text: a.formattedName ?? '' }));
  look(mails, (a, b, [one, other]) => {
    if (!agree(one, other) && !one.some((word) => word.length > 1 && other.includes(word))) return undefined;
    const theirs = new Set(b.emails.map((mail) => mail.trim().toLowerCase()));
    return { kind: 'email', text: a.emails.find((mail) => theirs.has(mail.trim().toLowerCase())) ?? '' };
  });
  look(phones, (a, b, [one, other]) => {
    const shared = agree(one, other) ? a.phones.find((phone) => dialled(phone).digits.length >= TELLING_DIGITS && b.phones.some((theirs) => samePhone(phone, theirs))) : undefined;
    return shared === undefined ? undefined : { kind: 'phone', text: shared };
  });

  const weight = (reasons: readonly DuplicateReason[]) => (reasons.some(({ kind }) => kind === 'card') ? 10 : 0) + reasons.length;
  return [...found.values()]
    .sort((a, b) => weight(b.reasons) - weight(a.reasons) || a.pair[0] - b.pair[0] || a.pair[1] - b.pair[1])
    .flatMap(({ pair: [one, other], reasons }) => {
      const [a, b] = [contacts[one], contacts[other]];
      return a === undefined || b === undefined || known.has(distinctPair(a, b).join('\n')) ? [] : [{ ids: [a.id, b.id] as const, reasons }];
    });
}
