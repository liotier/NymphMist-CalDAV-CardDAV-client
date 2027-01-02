// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// How contacts are named and sorted (5.2): the name as the contact writes
// it (FN) or built from its parts (N), sorted by family name, given name or
// displayed name. Companies are named and sorted by their organisation.

import type { DistinctPair } from './duplicates.js';
import type { ContactKind, StructuredName } from './vcard.js';

export type NameOrder = 'formatted' | 'given-first' | 'family-first';
export type SortOrder = 'family' | 'given' | 'display';

/** How the user wants contacts named and sorted (5.2). */
export interface ContactListPreferences {
  /** FN as written, "Marie Salomea Curie", or "Curie, Marie Salomea". */
  readonly nameOrder: NameOrder;
  readonly sortBy: SortOrder;
  /** Lists contacts under the name of their organisation. */
  readonly groupByCompany: boolean;
}

/** The user's choices for the contacts (5.2), which the server keeps with the other preferences (R-PROTO-50). */
export interface ContactPreferences extends ContactListPreferences {
  /** The pairs that look like one person and are two (R-DATA-75). */
  readonly distinct: readonly DistinctPair[];
}

/** The local preference that holds the contact preferences. */
export const CONTACT_PREFERENCES = 'contact-preferences';

export const DEFAULT_CONTACT_PREFERENCES: ContactPreferences = Object.freeze({
  nameOrder: 'formatted',
  sortBy: 'family',
  groupByCompany: false,
  distinct: Object.freeze([]),
});

/** The most pairs kept, the latest: a property of the server is no place for more. */
const MOST_DISTINCT = 1000;

function readDistinct(value: unknown): readonly DistinctPair[] {
  if (!Array.isArray(value)) return DEFAULT_CONTACT_PREFERENCES.distinct;
  const pairs = value.filter((pair): pair is DistinctPair => Array.isArray(pair) && pair.length === 2 && pair.every((one) => typeof one === 'string' && one !== ''));
  return pairs.length === 0 ? DEFAULT_CONTACT_PREFERENCES.distinct : pairs.slice(-MOST_DISTINCT);
}

const NAME_ORDERS: readonly string[] = ['formatted', 'given-first', 'family-first'];
const SORT_ORDERS: readonly string[] = ['family', 'given', 'display'];

/** Reads stored preferences, falling back to the default for anything missing or unknown. */
export function readContactPreferences(value: unknown): ContactPreferences {
  if (typeof value !== 'object' || value === null) return DEFAULT_CONTACT_PREFERENCES;
  const record = value as Record<string, unknown>;
  const nameOrder = record['nameOrder'];
  const sortBy = record['sortBy'];
  const groupByCompany = record['groupByCompany'];
  const distinct = record['distinct'];
  return {
    nameOrder: typeof nameOrder === 'string' && NAME_ORDERS.includes(nameOrder) ? (nameOrder as NameOrder) : DEFAULT_CONTACT_PREFERENCES.nameOrder,
    sortBy: typeof sortBy === 'string' && SORT_ORDERS.includes(sortBy) ? (sortBy as SortOrder) : DEFAULT_CONTACT_PREFERENCES.sortBy,
    groupByCompany: typeof groupByCompany === 'boolean' ? groupByCompany : DEFAULT_CONTACT_PREFERENCES.groupByCompany,
    distinct: readDistinct(distinct),
  };
}

/** What naming a contact takes: shared by the read model and the entries of the directory. */
export interface Naming {
  readonly kind: ContactKind;
  readonly formattedName: string | undefined;
  readonly name: StructuredName | undefined;
  readonly nickname: string | undefined;
  readonly organization: string | undefined;
  readonly email: string | undefined;
  readonly phone: string | undefined;
}

function words(...parts: (readonly string[])[]): string {
  return parts
    .flat()
    .filter((part) => part !== '')
    .join(' ');
}

function givenFirst(name: StructuredName | undefined): string | undefined {
  if (name === undefined) return undefined;
  const core = words(name.given, name.additional, name.family);
  return core === '' ? undefined : words(name.prefixes, [core], name.suffixes);
}

function familyFirst(name: StructuredName | undefined): string | undefined {
  if (name === undefined) return undefined;
  const family = words(name.family);
  const given = words(name.given, name.additional);
  const suffixes = words(name.suffixes);
  const core = family === '' ? given : given === '' ? family : `${family}, ${given}`;
  if (core === '') return undefined;
  return suffixes === '' ? core : `${core}, ${suffixes}`;
}

/**
 * The name under which a contact is listed, or `undefined` when it has
 * nothing to be named by (the interface then says so). A company is named
 * by its organisation; a contact without any name by its nickname, e-mail
 * address or telephone number.
 */
export function displayName(contact: Naming, order: NameOrder): string | undefined {
  const fallback = contact.nickname ?? contact.organization ?? contact.email ?? contact.phone;
  if (contact.kind === 'org') return contact.organization ?? contact.formattedName ?? fallback;
  const formatted = contact.formattedName;
  switch (order) {
    case 'formatted':
      return formatted ?? givenFirst(contact.name) ?? fallback;
    case 'given-first':
      return givenFirst(contact.name) ?? formatted ?? fallback;
    case 'family-first':
      return familyFirst(contact.name) ?? formatted ?? fallback;
  }
}

/**
 * The keys a contact is sorted by, compared one after the other. A contact
 * whose name has no part for the chosen order is sorted by its displayed
 * name; an empty first key sorts last.
 */
export function sortKeys(contact: Naming, sortBy: SortOrder, order: NameOrder): readonly string[] {
  const shown = displayName(contact, order) ?? '';
  const name = contact.kind === 'org' ? undefined : contact.name;
  if (sortBy === 'family' && name !== undefined && words(name.family) !== '') {
    return [words(name.family), words(name.given), words(name.additional), shown];
  }
  if (sortBy === 'given' && name !== undefined && words(name.given) !== '') {
    return [words(name.given), words(name.additional), words(name.family), shown];
  }
  return [shown];
}
