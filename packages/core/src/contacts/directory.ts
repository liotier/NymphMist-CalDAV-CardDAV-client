// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The contacts of a session's shown address books, as a list view needs
 * them (5.2): one light entry per contact, sorted, searchable and grouped,
 * kept in step with the local cache. Entries hold what listing, sorting,
 * searching and grouping need; the full contact is read again from the
 * cache when it is displayed, so that photos and long notes of thousands of
 * contacts are not held in memory.
 *
 * Groups come in the three models of R-DATA-12: vCard 4.0 `KIND:group` with
 * `MEMBER`, Apple's `X-ADDRESSBOOKSERVER-KIND:group` with
 * `X-ADDRESSBOOKSERVER-MEMBER`, and `CATEGORIES`. A group card's members are
 * matched by UID among the contacts of its own address book. Groups and
 * categories of the same name, ignoring case and accents, are listed as one
 * group: a DAVx5 user sees the same groups whichever method DAVx5 uses.
 *
 * Changes arrive as the cache's changes (`replace`, `apply`, `drop`), and
 * every change increments `version`. Listings are computed on demand and
 * kept until the next change.
 */

import { addressKey, mailAddress, mailKey, type CalendarUser } from '../calendar/people.js';
import { hrefKey } from '../dav/href.js';
import { parseComponent } from '../model/content-line.js';
import type { StoreChange, StoredObject } from '../sync/store.js';
import { displayName, sortKeys, type ContactListPreferences, type Naming } from './names.js';
import { celebrations, dayOfBirth, type Birthday, type DayOfBirth } from './birthdays.js';
import { type DistinctPair, type DuplicatePair, findDuplicates } from './duplicates.js';
import { groupKey } from './groups.js';
import { beginsWords, foldText, matchesTerms, nationalDigits, phoneDigits, searchTerms } from './search.js';
import { memberKey, readContact, type Contact } from './vcard.js';

/** A contact as listed. */
export interface ContactEntry extends Naming {
  /** The `hrefKey` of the resource. */
  readonly id: string;
  /** The `hrefKey` of its address book. */
  readonly collection: string;
  readonly etag: string;
  /** The UID as a member key (`memberKey`), to match group members. */
  readonly uid: string | undefined;
  /** Its e-mail addresses, the preferred one first. */
  readonly emails: readonly string[];
  /** Its telephone numbers, as written. */
  readonly phones: readonly string[];
  readonly categories: readonly string[];
  /** The day and the month of its birthday, if both are known (R-DATA-72). */
  readonly birthday: DayOfBirth | undefined;
  /** For a group, its members as member keys. */
  readonly members: readonly string[];
  /** Everything searchable, folded (5.2: "search over all fields and categories"). */
  readonly search: string;
  /** The resource is not a vCard that could be read; it is listed so that it is not silently lost. */
  readonly unreadable: boolean;
}

export type ContactRow =
  | { readonly kind: 'contact'; readonly entry: ContactEntry; readonly name: string | undefined }
  | { readonly kind: 'heading'; readonly organization: string | undefined };

export interface ContactQuery {
  readonly preferences: ContactListPreferences;
  /** The locale of the collation. */
  readonly locale: string;
  readonly search?: string;
  /** A group's `id`. */
  readonly group?: string;
}

export interface ContactListing {
  readonly rows: readonly ContactRow[];
  /** Contacts in the directory, groups excluded. */
  readonly total: number;
  /** Contacts listed. */
  readonly count: number;
}

/** Someone whom a search found to write to, or a group of people (R-DATA-29). */
export interface Correspondent {
  readonly kind: 'contact' | 'group';
  /** What the group or the contact is called; empty for a contact who only has an address. */
  readonly name: string;
  /** The contact, at one of their addresses; the members of the group, each at the first of theirs. */
  readonly people: readonly CalendarUser[];
}

/** A contact, under the name that the list gives it. */
export interface NamedContact {
  readonly entry: ContactEntry;
  readonly name: string | undefined;
}

export interface ContactGroup {
  readonly id: string;
  readonly name: string;
  /** Contacts of the directory that belong to it. */
  readonly size: number;
  /** Members named by group cards that no contact of their address book matches. */
  readonly missing: number;
  /** The `id` of each group card that defines it. */
  readonly cards: readonly string[];
  /** Whether contacts carry it as a category. */
  readonly category: boolean;
}

/** The text a contact can be found by. */
export function searchText(contact: Contact): string {
  const { formattedName, name, phonetic, nicknames, organization, titles, roles, categories, fields } = contact;
  const parts = [
    formattedName,
    ...(name === undefined ? [] : [name.prefixes, name.given, name.additional, name.family, name.suffixes].flat()),
    ...(phonetic === undefined ? [] : [phonetic.given, phonetic.middle, phonetic.family, phonetic.organization]),
    ...nicknames,
    organization?.name,
    ...(organization?.units ?? []),
    ...titles,
    ...roles,
    ...categories,
    ...fields.flatMap(({ kind, text, label }) => (kind === 'phone' ? [text, label.custom, phoneDigits(text), nationalDigits(text)] : [text, label.custom])),
  ];
  // Each once: a label may be that of every line of a card, and as long as all of them.
  return foldText([...new Set(parts)].filter((part) => part !== undefined && part !== '').join('\n'));
}

function first<T>(items: readonly T[], preferred: (item: T) => boolean): T | undefined {
  return items.find(preferred) ?? items[0];
}

/** What an entry says of a contact, whatever object holds it. */
type Listed = Omit<ContactEntry, 'id' | 'collection' | 'etag'>;

const UNREADABLE: Listed = {
  kind: 'individual',
  formattedName: undefined,
  name: undefined,
  nickname: undefined,
  organization: undefined,
  email: undefined,
  phone: undefined,
  uid: undefined,
  emails: [],
  phones: [],
  categories: [],
  birthday: undefined,
  members: [],
  search: '',
  unreadable: true,
};

function listed(contact: Contact): Listed {
  const emails = contact.fields.filter((field) => field.kind === 'email' && field.text !== '');
  const phones = contact.fields.filter((field) => field.kind === 'phone' && field.text !== '');
  const email = first(emails, (field) => field.preferred)?.text;
  return {
    kind: contact.kind,
    formattedName: contact.formattedName,
    name: contact.name,
    nickname: contact.nicknames[0],
    organization: contact.organization?.name === '' ? undefined : contact.organization?.name,
    email,
    phone: first(phones, (field) => field.preferred)?.text,
    uid: contact.uid === undefined ? undefined : memberKey(contact.uid),
    emails: email === undefined ? [] : [...new Set([email, ...emails.map((field) => field.text)])],
    phones: phones.map((field) => field.text),
    categories: contact.categories,
    birthday: contact.kind === 'group' ? undefined : dayOfBirth(contact),
    members: contact.kind === 'group' ? [...new Set(contact.members.map(memberKey))] : [],
    search: searchText(contact),
    unreadable: false,
  };
}

/**
 * The entry of a stored object. One that is no vCard, or that cannot be read
 * for any other reason, gives an unreadable entry, and keeps none of the
 * others out of the list (R-SEC-24).
 */
export function entryOf(collection: string, object: StoredObject): ContactEntry {
  const origin = { id: hrefKey(object.url), collection, etag: object.etag };
  try {
    return { ...origin, ...listed(readContact(parseComponent(object.text))) };
  } catch {
    return { ...origin, ...UNREADABLE };
  }
}

/** A contact, with what it is sorted by. */
interface SortedItem {
  readonly entry: ContactEntry;
  readonly name: string | undefined;
  readonly keys: readonly string[];
}

/** The contacts in the order of `key`, as they were at `version`. */
interface Sorted {
  readonly key: string;
  readonly version: number;
  readonly rows: readonly SortedItem[];
}

/** Two sorted lists as one. */
function merged(left: readonly SortedItem[], right: readonly SortedItem[], compare: (a: SortedItem, b: SortedItem) => number): readonly SortedItem[] {
  if (left.length === 0) return right;
  const rows: SortedItem[] = [];
  let next = 0;
  for (const item of right) {
    for (let other = left[next]; other !== undefined && compare(other, item) < 0; other = left[++next]) rows.push(other);
    rows.push(item);
  }
  for (; next < left.length; next++) rows.push(left[next] as SortedItem);
  return rows;
}

interface Grouping {
  readonly version: number;
  readonly locale: string;
  readonly groups: readonly ContactGroup[];
  readonly members: ReadonlyMap<string, ReadonlySet<string>>;
}

/** The order of the list: by company if asked, those without one last, then by name, those without one last. */
function inOrder(collator: Intl.Collator, byCompany: boolean): (a: SortedItem, b: SortedItem) => number {
  const missingLast = (a: boolean, b: boolean): number => Number(a) - Number(b);
  const compareCompanies = ({ entry: { organization: a } }: SortedItem, { entry: { organization: b } }: SortedItem): number =>
    a === undefined || b === undefined ? missingLast(a === undefined, b === undefined) : collator.compare(a, b);
  const compareKeys = (a: readonly string[], b: readonly string[]): number => {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const order = collator.compare(a[i] ?? '', b[i] ?? '');
      if (order !== 0) return order;
    }
    return 0;
  };
  const compareIds = (a: string, b: string): number => Number(a > b) - Number(a < b);
  return (a, b) => (byCompany ? compareCompanies(a, b) : 0) || missingLast(a.keys[0] === '', b.keys[0] === '') || compareKeys(a.keys, b.keys) || compareIds(a.entry.id, b.entry.id);
}

/** A group while its members are gathered, from cards of groups and from categories alike. */
interface Building {
  readonly name: string;
  readonly cards: string[];
  category: boolean;
  readonly members: Set<string>;
  missing: number;
}

/** Adds the groups of one address book, whose cards of groups name members of that book alone. */
function gatherGroups(entries: readonly ContactEntry[], building: Map<string, Building>): void {
  const groupOf = (name: string): Building => {
    const id = groupKey(name);
    const group = building.get(id) ?? { name, cards: [], category: false, members: new Set(), missing: 0 };
    building.set(id, group);
    return group;
  };
  const byUid = Map.groupBy(
    entries.filter(({ kind }) => kind !== 'group'),
    ({ uid }) => uid,
  );
  const addMembers = (entry: ContactEntry): void => {
    const name = entry.formattedName ?? entry.name?.family.join(' ') ?? '';
    if (name.trim() === '') return;
    const group = groupOf(name);
    group.cards.push(entry.id);
    for (const member of entry.members) {
      const found = byUid.get(member);
      if (found === undefined) group.missing += 1;
      else for (const { id } of found) group.members.add(id);
    }
  };
  for (const entry of entries) {
    if (entry.kind === 'group') {
      addMembers(entry);
      continue;
    }
    for (const category of entry.categories) {
      const group = groupOf(category);
      group.category = true;
      group.members.add(entry.id);
    }
  }
}

/** What a contact is called, in one text, and each of its e-mail addresses; folded for the search. */
interface AddressTexts {
  readonly names: string;
  readonly mails: readonly string[];
}

/** What the order of the contacts depends on. */
function orderKey({ preferences: { nameOrder, sortBy, groupByCompany }, locale }: Pick<ContactQuery, 'preferences' | 'locale'>): string {
  return JSON.stringify([nameOrder, sortBy, groupByCompany, locale]);
}

export class ContactDirectory {
  readonly #collections = new Map<string, Map<string, ContactEntry>>();
  readonly #entries = new Map<string, ContactEntry>();
  readonly #collators = new Map<string, { readonly sort: Intl.Collator; readonly base: Intl.Collator }>();
  #version = 0;
  #sorted: Sorted | undefined;
  readonly #addressed = new WeakMap<ContactEntry, AddressTexts>();
  #listing: { readonly key: string; readonly listing: ContactListing } | undefined;
  #birthdays: { readonly key: string; readonly found: readonly Birthday[] } | undefined;
  #duplicates: { readonly key: string; readonly distinct: readonly DistinctPair[]; readonly found: readonly DuplicatePair[] } | undefined;
  #grouping: Grouping | undefined;
  /** The contacts by their e-mail addresses (`mailKey`), made when first asked for. */
  #byMail: ReadonlyMap<string, readonly ContactEntry[]> | undefined;

  /** Grows at every change. */
  get version(): number {
    return this.#version;
  }

  /** Keys of the address books held. */
  collections(): string[] {
    return [...this.#collections.keys()];
  }

  has(collection: string): boolean {
    return this.#collections.has(collection);
  }

  get(id: string): ContactEntry | undefined {
    return this.#entries.get(id);
  }

  /**
   * Replaces an address book's entries with its objects as the cache holds
   * them (keyed by `hrefKey`); only objects whose ETag changed are read
   * again. Returns whether anything changed.
   */
  replace(collection: string, objects: ReadonlyMap<string, StoredObject>): boolean {
    const known = this.#collections.get(collection);
    const next = new Map<string, ContactEntry>();
    let changed = false;
    for (const [key, object] of objects) {
      const previous = known?.get(key);
      // An unknown tag says nothing of the text.
      if (previous?.etag === object.etag && previous.etag !== '') {
        next.set(key, previous);
      } else {
        next.set(key, entryOf(collection, object));
        changed = true;
      }
    }
    if (known !== undefined) {
      for (const key of known.keys()) {
        if (!next.has(key)) changed = true;
      }
    }
    if (!changed) {
      // An address book newly held, and empty, changes no listing.
      this.#collections.set(collection, next);
      return false;
    }
    this.#drop(collection);
    this.#collections.set(collection, next);
    for (const [key, entry] of next) this.#entries.set(key, entry);
    this.#changed();
    return true;
  }

  /** Applies a change of the cache (upserts and removals); returns whether anything changed. */
  apply(collection: string, change: StoreChange): boolean {
    let entries = this.#collections.get(collection);
    let changed = false;
    if (entries === undefined) {
      entries = new Map();
      this.#collections.set(collection, entries);
    }
    for (const object of change.upserts ?? []) {
      const key = hrefKey(object.url);
      const previous = entries.get(key);
      if (previous?.etag === object.etag && previous.etag !== '') continue;
      const entry = entryOf(collection, object);
      entries.set(key, entry);
      this.#entries.set(key, entry);
      changed = true;
    }
    for (const key of change.removals ?? []) {
      if (entries.delete(key)) {
        this.#entries.delete(key);
        changed = true;
      }
    }
    if (changed) this.#changed();
    return changed;
  }

  /** Forgets an address book; returns whether any of its contacts was listed. */
  drop(collection: string): boolean {
    const size = this.#collections.get(collection)?.size ?? 0;
    if (!this.#drop(collection) || size === 0) return false;
    this.#changed();
    return true;
  }

  /** The contacts listed for a query, groups excluded, sorted by the preferences. */
  list(query: ContactQuery): ContactListing {
    const terms = searchTerms(query.search ?? '');
    const key = JSON.stringify([this.#version, orderKey(query), terms, query.group ?? null]);
    if (this.#listing?.key === key) return this.#listing.listing;
    const sorted = this.#sort(query.preferences, query.locale);
    const members = query.group === undefined ? undefined : (this.#groupsFor(query.locale).members.get(query.group) ?? new Set<string>());
    const selected = sorted.rows.filter(
      (row) => (members === undefined || members.has(row.entry.id)) && (terms.length === 0 || matchesTerms(row.entry.search, terms)),
    );
    const rows: ContactRow[] = [];
    if (query.preferences.groupByCompany) {
      const base = this.#collator(query.locale).base;
      let heading: string | undefined;
      let started = false;
      for (const row of selected) {
        const organization = row.entry.organization;
        const same =
          started && (organization === undefined ? heading === undefined : heading !== undefined && base.compare(organization, heading) === 0);
        if (!same) {
          rows.push({ kind: 'heading', organization });
          heading = organization;
          started = true;
        }
        rows.push({ kind: 'contact', entry: row.entry, name: row.name });
      }
    } else {
      for (const row of selected) rows.push({ kind: 'contact', entry: row.entry, name: row.name });
    }
    const listing = { rows, total: sorted.rows.length, count: selected.length };
    this.#listing = { key, listing };
    return listing;
  }

  /**
   * Whom to write to, for what is typed (R-DATA-29): contacts by their names,
   * their organisation and their addresses, once for each address that
   * answers the search, then groups by their names. Those of whom a word
   * begins as typed come first.
   *
   * @returns the first of them, up to `limit`, and how many there are
   */
  correspondents(
    query: Pick<ContactQuery, 'preferences' | 'locale'> & { readonly search: string; readonly limit: number; /** Addresses not to give. */ readonly except?: readonly string[] },
  ): { readonly found: readonly Correspondent[]; readonly total: number } {
    const terms = searchTerms(query.search);
    if (terms.length === 0) return { found: [], total: 0 };
    const except = new Set(query.except?.map(addressKey));
    const user = (name: string, mail: string | undefined): CalendarUser | undefined => {
      const address = mail === undefined ? undefined : mailAddress(mail);
      if (address === undefined || except.has(addressKey(address))) return undefined;
      return { name: name === mail ? '' : name, address };
    };
    const { rows } = this.#sort(query.preferences, query.locale);
    const ranked: { readonly one: Correspondent; readonly begins: boolean }[] = [];
    for (const { entry } of rows) {
      if (entry.emails.length === 0 || !matchesTerms(entry.search, terms)) continue;
      const { names, mails } = this.#addressTexts(entry);
      const name = displayName(entry, 'formatted') ?? '';
      // What the names do not answer is for each address to answer.
      const unmatched = terms.filter((term) => !matchesTerms(names, [term]));
      const unbegun = terms.filter((term) => !beginsWords(names, [term]));
      for (const [index, mail] of entry.emails.entries()) {
        const text = mails[index] ?? '';
        const person = matchesTerms(text, unmatched) ? user(name, mail) : undefined;
        if (person !== undefined) ranked.push({ one: { kind: 'contact', name: person.name, people: [person] }, begins: beginsWords(text, unbegun) });
      }
    }
    for (const { id, name } of this.groups(query.locale)) {
      const text = foldText(name);
      if (!matchesTerms(text, terms)) continue;
      const members = this.members(id, query.locale);
      const people = rows.flatMap(({ entry }) => (members?.has(entry.id) === true ? (user(displayName(entry, 'formatted') ?? '', entry.email) ?? []) : []));
      if (people.length > 0) ranked.push({ one: { kind: 'group', name, people }, begins: beginsWords(text, terms) });
    }
    const found = [...ranked.filter(({ begins }) => begins), ...ranked.filter(({ begins }) => !begins)];
    return { found: found.slice(0, query.limit).map(({ one }) => one), total: found.length };
  }

  /**
   * Who somebody is whom an event names by an e-mail address (R-DATA-76):
   * every contact who has it, and no group, sorted by name.
   */
  who(address: string, { preferences, locale }: Pick<ContactQuery, 'preferences' | 'locale'>): readonly NamedContact[] {
    const found = this.#mails().get(mailKey(address) ?? '') ?? [];
    const { sort } = this.#collator(locale);
    return found.map((entry) => ({ entry, name: displayName(entry, preferences.nameOrder) })).sort((a, b) => sort.compare(a.name ?? '', b.name ?? '') || (a.entry.id < b.entry.id ? -1 : 1));
  }

  #mails(): ReadonlyMap<string, readonly ContactEntry[]> {
    if (this.#byMail === undefined) {
      const byMail = new Map<string, ContactEntry[]>();
      for (const entry of this.#entries.values()) {
        if (entry.kind === 'group') continue;
        for (const key of new Set(entry.emails.flatMap((mail) => mailKey(mail) ?? []))) {
          const known = byMail.get(key);
          if (known === undefined) byMail.set(key, [entry]);
          else known.push(entry);
        }
      }
      this.#byMail = byMail;
    }
    return this.#byMail;
  }

  /**
   * The birthdays from a day, included, to another, excluded (R-DATA-72), by
   * date, then in the order of the contacts; the same array until something
   * changes.
   */
  birthdays({ from, to, preferences, locale }: { readonly from: Temporal.PlainDate; readonly to: Temporal.PlainDate } & Pick<ContactQuery, 'preferences' | 'locale'>): readonly Birthday[] {
    const key = JSON.stringify([from, to, orderKey({ preferences, locale })]);
    if (this.#birthdays?.key !== key) {
      const found = this.#sort(preferences, locale).rows.flatMap(({ entry, name }) =>
        entry.birthday === undefined ? [] : [...celebrations(entry.birthday, from, to)].map((celebration) => ({ contact: entry.id, name, ...celebration })),
      );
      this.#birthdays = { key, found: found.sort((a, b) => Temporal.PlainDate.compare(a.date, b.date)) };
    }
    return this.#birthdays.found;
  }

  /**
   * The pairs of contacts that may be the same person (R-DATA-73), of the
   * address books of `among`; the same array until something changes.
   */
  duplicates({ among, distinct, preferences, locale }: { readonly among: ReadonlySet<string>; readonly distinct: readonly DistinctPair[] } & Pick<ContactQuery, 'preferences' | 'locale'>): readonly DuplicatePair[] {
    const key = JSON.stringify([orderKey({ preferences, locale }), ...among]);
    if (this.#duplicates?.key !== key || this.#duplicates.distinct !== distinct) {
      const entries = this.#sort(preferences, locale).rows.flatMap(({ entry }) => (among.has(entry.collection) ? [entry] : []));
      this.#duplicates = { key, distinct, found: findDuplicates(entries, distinct) };
    }
    return this.#duplicates.found;
  }

  /** What a search for correspondents reads of a contact, folded once and not at each key press. */
  #addressTexts(entry: ContactEntry): AddressTexts {
    let texts = this.#addressed.get(entry);
    if (texts === undefined) {
      const names = [displayName(entry, 'formatted'), displayName(entry, 'given-first'), entry.nickname, entry.organization].join('\n');
      texts = { names: foldText(names), mails: entry.emails.map(foldText) };
      this.#addressed.set(entry, texts);
    }
    return texts;
  }

  /** The groups of the directory, sorted by name. */
  groups(locale: string): readonly ContactGroup[] {
    return this.#groupsFor(locale).groups;
  }

  /**
   * The groups a contact belongs to only through group cards of its own
   * address book, which match members by UID within it (R-DATA-12): those
   * it leaves when it moves to another (R-PROTO-34). Categories move with
   * the contact.
   */
  cardGroupsOf(id: string, locale: string): readonly ContactGroup[] {
    const entry = this.#entries.get(id);
    const uid = entry?.uid;
    if (entry === undefined || uid === undefined) return [];
    const book = this.#collections.get(entry.collection);
    const categories = new Set(entry.categories.map(groupKey));
    return this.groups(locale).filter(
      (group) => !categories.has(group.id) && group.cards.some((card) => book?.get(card)?.members.includes(uid) === true),
    );
  }

  /**
   * How an address book holds groups (R-DATA-12): its group cards, and the
   * groups (by `id`) that its contacts carry as categories.
   */
  groupsIn(collection: string): { readonly cards: readonly ContactEntry[]; readonly categories: ReadonlySet<string> } {
    const cards: ContactEntry[] = [];
    const categories = new Set<string>();
    for (const entry of this.#collections.get(collection)?.values() ?? []) {
      if (entry.kind === 'group') cards.push(entry);
      else for (const category of entry.categories) categories.add(groupKey(category));
    }
    return { cards, categories };
  }

  /** The `id`s of a group's contacts, `undefined` for an unknown group. */
  members(group: string, locale: string): ReadonlySet<string> | undefined {
    return this.#groupsFor(locale).members.get(group);
  }

  #drop(collection: string): boolean {
    const entries = this.#collections.get(collection);
    if (entries === undefined) return false;
    for (const key of entries.keys()) this.#entries.delete(key);
    this.#collections.delete(collection);
    return true;
  }

  #changed(): void {
    this.#version += 1;
    this.#listing = undefined;
    this.#birthdays = undefined;
    this.#duplicates = undefined;
    this.#grouping = undefined;
    this.#byMail = undefined;
  }

  #collator(locale: string): { readonly sort: Intl.Collator; readonly base: Intl.Collator } {
    let collators = this.#collators.get(locale);
    if (collators === undefined) {
      collators = {
        sort: new Intl.Collator(locale, { numeric: true }),
        base: new Intl.Collator(locale, { sensitivity: 'base', numeric: true }),
      };
      this.#collators.set(locale, collators);
    }
    return collators;
  }

  #sort(preferences: ContactListPreferences, locale: string): Sorted {
    const key = orderKey({ preferences, locale });
    if (this.#sorted?.key === key && this.#sorted.version === this.#version) return this.#sorted;
    const compare = inOrder(this.#collator(locale).sort, preferences.groupByCompany);
    // What was sorted already and has not changed keeps its order: during a synchronisation, only what came since is sorted (9.4).
    const before = this.#sorted?.key === key ? this.#sorted.rows.filter(({ entry }) => this.#entries.get(entry.id) === entry) : [];
    const known = new Set(before.map(({ entry }) => entry));
    const added: SortedItem[] = [];
    for (const entry of this.#entries.values()) {
      if (entry.kind === 'group' || known.has(entry)) continue;
      added.push({ entry, name: displayName(entry, preferences.nameOrder), keys: sortKeys(entry, preferences.sortBy, preferences.nameOrder) });
    }
    this.#sorted = { key, version: this.#version, rows: merged(before, added.sort(compare), compare) };
    return this.#sorted;
  }

  #groupsFor(locale: string): Grouping {
    if (this.#grouping?.version === this.#version && this.#grouping.locale === locale) return this.#grouping;
    const building = new Map<string, Building>();
    for (const entries of this.#collections.values()) gatherGroups([...entries.values()], building);
    const collator = this.#collator(locale).sort;
    const groups = [...building]
      .map(([id, group]) => ({ id, name: group.name, size: group.members.size, missing: group.missing, cards: group.cards, category: group.category }))
      .sort((a, b) => collator.compare(a.name, b.name) || (a.id < b.id ? -1 : 1));
    const members = new Map([...building].map(([id, group]) => [id, group.members as ReadonlySet<string>]));
    this.#grouping = { version: this.#version, locale, groups, members };
    return this.#grouping;
  }
}
