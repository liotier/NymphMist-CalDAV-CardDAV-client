// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Two cards of one person made into one (R-DATA-74): the card kept takes
 * what the other has besides. Where only one of two values can stay, or be
 * the first, the user is asked, and the card kept is proposed; what cannot be
 * taken over at all is named. Nothing of the other card goes without being in
 * the result, in a question or in that list, but for what says of a card
 * which card it is.
 *
 * Between cards of one version, a property is taken as it was written, with
 * its parameters. Between versions, the properties that an editor knows are
 * written in the form of the card kept.
 */

import { type Component, type Property } from '../model/content-line.js';
import { firstProperty, parameterValues, withParameter } from '../model/edit.js';
import { dateValue, type EditableItem, editableItems, forVersion, type ItemParts, type ItemValue, nameFromParts, type Operation, replay } from './edit.js';
import { samePhone } from './phone.js';
import { parsePartialDate } from './values.js';

/** Whose value stays; "both" puts that of the card kept first. */
export type MergeChoice = 'kept' | 'other' | 'both';

/** Two values between which only the user can choose. */
export interface MergeQuestion {
  /** The property, upper-cased; `N` for the name with all that belongs to it. */
  readonly property: string;
  /** What is compared of each; for a name, as shown (`FN`), or its parts (`N`) when it is shown alike. */
  readonly compared: string;
  readonly kept: ItemValue;
  readonly other: ItemValue;
  /** Whether both may stay. */
  readonly several: boolean;
}

/** The user's choices, by the `property` of the question. */
export type MergeChoices = ReadonlyMap<string, MergeChoice>;

export interface MergedCards {
  /** The card kept with what it takes over; not stamped yet (`stamp`). */
  readonly card: Component;
  /** Whether it differs from the card kept. */
  readonly changed: boolean;
  /** Every question, those with a choice included; without a choice, the value of the card kept stays. */
  readonly questions: readonly MergeQuestion[];
  /** The properties of the other card that cannot be taken over, by name. */
  readonly lost: readonly string[];
}

/** What says of a card which card it is, or how it was written: the card kept has its own. */
const OF_THE_CARD: ReadonlySet<string> = new Set(['VERSION', 'PRODID', 'UID', 'REV', 'KIND', 'SOURCE', 'CLIENTPIDMAP', 'CREATED', 'X-ADDRESSBOOKSERVER-KIND', 'X-ABSHOWAS', 'X-ABUID']);

/** The name, and what is made from it. */
const NAME: ReadonlySet<string> = new Set([
  'FN',
  'N',
  'X-PHONETIC-FIRST-NAME',
  'X-PHONETIC-MIDDLE-NAME',
  'X-PHONETIC-LAST-NAME',
  'SORT-STRING',
  'X-EVOLUTION-FILE-AS',
]);

/** A card has one of each. */
const ONE: ReadonlySet<string> = new Set(['BDAY', 'ANNIVERSARY', 'GENDER', 'PHOTO', 'X-PHONETIC-ORG']);

/** A card may have several, of which programs show the first. */
const FIRST_SHOWN: ReadonlySet<string> = new Set(['ORG', 'TITLE', 'ROLE']);

const DATES: ReadonlySet<string> = new Set(['BDAY', 'ANNIVERSARY', 'X-ABDATE']);

/** Several values in one property. */
const LISTS: ReadonlySet<string> = new Set(['NICKNAME', 'CATEGORIES']);

/** The properties that no editor offers and of which a card may have several (RFC 6350, 6715, 8605, 9554; RFC 2426 for `LABEL`). */
const SEVERAL: ReadonlySet<string> = new Set([
  'TZ',
  'GEO',
  'LANG',
  'LABEL',
  'LOGO',
  'SOUND',
  'KEY',
  'FBURL',
  'CALADRURI',
  'CALURI',
  'EXPERTISE',
  'HOBBY',
  'INTEREST',
  'ORG-DIRECTORY',
  'CONTACT-URI',
  'SOCIALPROFILE',
  'PRONOUNS',
  'GRAMGENDER',
  'XML',
  // What an editor knows, where it is encoded in a way that no editor offers.
  'TEL',
  'EMAIL',
  'ADR',
  'URL',
  'IMPP',
  'RELATED',
  'NOTE',
  'ORG',
  'TITLE',
  'ROLE',
  'NICKNAME',
  'CATEGORIES',
]);

/** Apple's lines that only say something of the others of their group (R-DATA-13). */
const OF_A_GROUP: ReadonlySet<string> = new Set(['X-ABLABEL', 'X-ABADR']);

const NO_LABEL = { types: [], custom: undefined } as const;
const NO_NAME: ItemParts = [[''], [''], [''], [''], ['']];

const upper = (text: string): string => text.toUpperCase();

/** A text without what nobody would call a difference: case and white space. */
function plain(text: string): string {
  return text.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

function textOf(value: ItemValue): string {
  return value.parts[0]?.[0] ?? '';
}

function plainParts(value: ItemValue): string[] {
  const parts = value.parts.map((part) => part.map(plain).filter((text) => text !== '').join(','));
  while (parts.at(-1) === '') parts.pop();
  return parts;
}

function isEmpty(value: ItemValue): boolean {
  return plainParts(value).length === 0;
}

function address(text: string): string {
  try {
    return new URL(text.trim()).href.toLowerCase();
  } catch {
    return plain(text);
  }
}

/** A date in the form of a card of `version`, as an editor gives it (R-DATA-17); what is more than a day, or less, as written. */
function dateIn(version: '3.0' | '4.0', text: string): string {
  const { year, month, day } = parsePartialDate(text) ?? {};
  if (month === undefined || day === undefined || /t/iu.test(text)) return text;
  return year === undefined ? `${version === '4.0' ? '--' : '-'}${dateValue(version, 0, month, day).slice(4)}` : dateValue(version, year, month, day);
}

/** How two values compare: the same, one of them saying more, or two things. */
type Comparison = 'same' | 'kept-says-more' | 'other-says-more' | 'different';

function compareDates(kept: string, other: string): Comparison {
  const [a, b] = [parsePartialDate(kept), parsePartialDate(other)];
  if (a === undefined || b === undefined) return plain(kept) === plain(other) ? 'same' : 'different';
  const fields = ['year', 'month', 'day'] as const;
  if (fields.some((field) => a[field] !== undefined && b[field] !== undefined && a[field] !== b[field])) return 'different';
  const [mine, theirs] = [a, b].map((date) => fields.filter((field) => date[field] !== undefined).length);
  const both = fields.filter((field) => a[field] !== undefined && b[field] !== undefined).length;
  if (both === theirs) return mine === theirs ? 'same' : 'kept-says-more';
  return both === mine ? 'other-says-more' : 'different';
}

function compare(property: string, kept: ItemValue, other: ItemValue): Comparison {
  const same = (yes: boolean): Comparison => (yes ? 'same' : 'different');
  switch (property) {
    case 'TEL':
      return same(samePhone(textOf(kept), textOf(other)) || plain(textOf(kept)) === plain(textOf(other)));
    case 'URL':
    case 'IMPP':
    case 'SOCIALPROFILE':
    case 'X-SOCIALPROFILE':
      return same(address(textOf(kept)) === address(textOf(other)));
    case 'PHOTO':
      return same(textOf(kept) === textOf(other));
    case 'BDAY':
    case 'ANNIVERSARY':
      return compareDates(textOf(kept), textOf(other));
    case 'X-ABDATE': {
      // Two dates of one label say more or less of the same day; under two labels they are two days.
      const labels = [kept, other].map(({ label }) => plain(label.custom ?? label.types.join(' ')));
      return labels[0] === labels[1] ? compareDates(textOf(kept), textOf(other)) : 'different';
    }
    case 'ADR':
      return same(plainParts(kept).filter(Boolean).join(' ') === plainParts(other).filter(Boolean).join(' '));
    case 'ORG': {
      const [a, b] = [plainParts(kept), plainParts(other)];
      if (b.every((part, at) => part === a[at])) return a.length === b.length ? 'same' : 'kept-says-more';
      return a.every((part, at) => part === b[at]) ? 'other-says-more' : 'different';
    }
    default:
      return same(plainParts(kept).join(';') === plainParts(other).join(';'));
  }
}

function unlabelled({ label }: ItemValue): boolean {
  return label.custom === undefined && label.types.every((type) => type === 'voice');
}

function versionOf(card: Component): '3.0' | '4.0' {
  return firstProperty(card, 'VERSION')?.value.trim() === '4.0' ? '4.0' : '3.0';
}

function properties(card: Component): Property[] {
  return card.children.filter((child) => child.kind === 'property');
}

/** A property that is not preferred: it joins a card that prefers another. */
function notPreferred(property: Property): Property {
  let result = parameterValues(property, 'PREF').length > 0 ? withParameter(property, 'PREF', undefined) : property;
  const types = parameterValues(property, 'TYPE').flatMap((value) => value.split(','));
  const others = types.filter((type) => type.trim().toLowerCase() !== 'pref');
  if (others.length < types.length) result = withParameter(result, 'TYPE', others.length > 0 ? others : undefined);
  return result;
}

/** The properties of the other card that join the card kept, in the names that it has free. */
class Guests {
  readonly #kept: Component;
  readonly #groups = new Map<string, string>();
  readonly #alternatives = new Map<string, string>();
  readonly #taken: Property[] = [];
  #nextGroup: number;
  #nextAlternative: number;

  constructor(kept: Component) {
    this.#kept = kept;
    const highest = (numbers: readonly (string | undefined)[]) => numbers.reduce((most, number) => (number !== undefined && /^\d{1,9}$/u.test(number) ? Math.max(most, Number(number)) : most), 0);
    const lines = properties(kept);
    this.#nextGroup = highest(lines.map(({ group }) => /^item(\d+)$/iu.exec(group ?? '')?.[1])) + 1;
    this.#nextAlternative = highest(lines.flatMap((line) => [...parameterValues(line, 'ALTID')])) + 1;
  }

  get taken(): readonly Property[] {
    return this.#taken;
  }

  take(property: Property, preferred: boolean): void {
    let guest = preferred ? property : notPreferred(property);
    if (property.group !== undefined) {
      const group = property.group.toLowerCase();
      const name = this.#groups.get(group) ?? `item${String(this.#nextGroup++)}`;
      this.#groups.set(group, name);
      guest = { ...guest, group: name, raw: undefined };
    }
    // Two versions of one thing, such as a name in two scripts, share a number (RFC 6350 section 5.4), which the card kept may use for others.
    const [alternative] = parameterValues(property, 'ALTID');
    if (alternative !== undefined) {
      const key = `${upper(property.name)}\n${alternative}`;
      const number = this.#alternatives.get(key) ?? String(this.#nextAlternative++);
      this.#alternatives.set(key, number);
      guest = withParameter(guest, 'ALTID', [number]);
    }
    // It refers to a list of programs that stays with the other card (section 7.1).
    if (parameterValues(property, 'PID').length > 0) guest = withParameter(guest, 'PID', undefined);
    this.#taken.push(guest);
  }

  /** The labels of the groups that were taken, from the other card. */
  bringLabels(other: Component): void {
    for (const line of properties(other)) {
      const group = line.group === undefined ? undefined : this.#groups.get(line.group.toLowerCase());
      if (group !== undefined && OF_A_GROUP.has(upper(line.name))) this.#taken.push({ ...line, group, raw: undefined });
    }
  }

  join(card: Component): Component {
    return this.#taken.length === 0 ? card : { ...this.#kept, children: [...card.children, ...this.#taken] };
  }
}

/** What stands for a name where there is none: nothing, or an address or a number of the contact. */
function isNameless(items: readonly EditableItem[]): boolean {
  const parts = items.find(({ property }) => property === 'N');
  if (parts !== undefined && !isEmpty(parts.value)) return false;
  const shown = items.find(({ property }) => property === 'FN');
  if (shown === undefined || isEmpty(shown.value)) return true;
  const name = textOf(shown.value);
  return items.some(({ property, value }) => (property === 'EMAIL' && plain(textOf(value)) === plain(name)) || (property === 'TEL' && samePhone(textOf(value), name)));
}

const of = (items: readonly EditableItem[], property: string): EditableItem[] => items.filter((item) => item.property === property);

/** What a card offers to another of this version: its items that are not empty, as that version writes them. */
function offeredTo(version: '3.0' | '4.0', alike: boolean, items: readonly EditableItem[]): readonly EditableItem[] {
  return items.flatMap((item) => {
    if (isEmpty(item.value)) return [];
    if (alike) return [item];
    const parts = DATES.has(item.property) ? [[dateIn(version, textOf(item.value))]] : item.value.parts;
    const { property, ...value } = forVersion({ ...item.value, parts, property: item.property, origin: undefined }, version);
    return [{ ...item, property, value }];
  });
}

/** A merge while it is done: property by property, what is changed in the card kept, what comes from the other, what is asked and what is lost. */
class Merge {
  readonly #kept: Component;
  readonly #other: Component;
  readonly #choices: MergeChoices;
  /** Whether both cards have the same version: lines then pass as they are. */
  readonly #alike: boolean;
  readonly #mine: readonly EditableItem[];
  /** All the items of the other card, and those that are worth something here. */
  readonly #offered: readonly EditableItem[];
  readonly #theirs: readonly EditableItem[];
  readonly #guests: Guests;
  readonly #operations: Operation[] = [];
  readonly #removed = new Set<Property>();
  readonly #questions: MergeQuestion[] = [];
  readonly #lost = new Set<string>();

  constructor(kept: Component, other: Component, choices: MergeChoices) {
    const version = versionOf(kept);
    this.#kept = kept;
    this.#other = other;
    this.#choices = choices;
    this.#alike = version === versionOf(other);
    this.#mine = editableItems(kept);
    this.#offered = editableItems(other);
    this.#theirs = offeredTo(version, this.#alike, this.#offered);
    this.#guests = new Guests(kept);
  }

  done(): MergedCards {
    this.#mergeNames();
    for (const property of new Set(this.#theirs.map((item) => item.property))) if (!NAME.has(property)) this.#mergeProperty(property);
    this.#mergeUnknown();
    this.#guests.bringLabels(this.#other);

    const replayed = replay(this.#kept, this.#kept, this.#operations);
    const children = this.#removed.size === 0 ? replayed.card.children : replayed.card.children.filter((child) => child.kind !== 'property' || !this.#removed.has(child));
    const changed = replayed.changed || this.#guests.taken.length > 0 || children.length !== replayed.card.children.length;
    return { card: changed ? this.#guests.join({ ...replayed.card, children }) : this.#kept, changed, questions: this.#questions, lost: [...this.#lost] };
  }

  #change(item: EditableItem, after: ItemValue): void {
    this.#operations.push({ kind: 'change', property: item.property, ordinal: item.origin, before: item.value, after });
  }

  #remove(item: EditableItem): void {
    this.#operations.push({ kind: 'remove', property: item.property, ordinal: item.origin, before: item.value });
  }

  #add(item: EditableItem, preferred = item.value.preferred && !of(this.#mine, item.property).some(({ value }) => value.preferred)): void {
    if (this.#alike) this.#guests.take(item.source, preferred);
    else this.#operations.push({ kind: 'add', property: item.property, after: { ...item.value, preferred } });
  }

  /** The item of the card kept gives way to the other's. */
  #replace(item: EditableItem, by: EditableItem): void {
    if (this.#alike) {
      this.#remove(item);
      this.#add(by, item.value.preferred);
    } else {
      this.#change(item, { ...by.value, preferred: item.value.preferred });
    }
  }

  #ask(question: MergeQuestion): MergeChoice {
    this.#questions.push(question);
    const choice = this.#choices.get(question.property) ?? 'kept';
    return choice === 'both' && !question.several ? 'kept' : choice;
  }

  // The name, with all that belongs to it.

  #mergeNames(): void {
    if (isNameless(this.#theirs)) return;
    if (isNameless(this.#mine)) {
      this.#takeName();
      return;
    }
    const byName = this.#differentNames('FN');
    const compared = byName ?? this.#differentNames('N');
    if (compared === undefined) this.#fillName();
    else if (this.#ask({ property: 'N', compared: byName === undefined ? 'N' : 'FN', kept: compared[0], other: compared[1], several: false }) === 'other') this.#takeName();
  }

  /** The names of both cards, as shown or in parts, when both have one and they differ. */
  #differentNames(property: 'FN' | 'N'): readonly [ItemValue, ItemValue] | undefined {
    const [kept, other] = [this.#mine, this.#theirs].map((items) => of(items, property)[0]?.value).filter((value) => value !== undefined && (property === 'FN' || !isEmpty(value)));
    return kept !== undefined && other !== undefined && compare(property, kept, other) === 'different' ? [kept, other] : undefined;
  }

  #takeName(): void {
    const parts = of(this.#theirs, 'N')[0]?.value.parts ?? NO_NAME;
    for (const property of NAME) this.#takeNamePart(property, parts);
    const edited = new Set([...this.#mine, ...this.#offered].map(({ source }) => source));
    const made = (card: Component) => properties(card).filter((line) => NAME.has(upper(line.name)) && !edited.has(line));
    for (const line of made(this.#kept)) this.#removed.add(line);
    for (const line of made(this.#other)) this.#guests.take(line, true);
  }

  #takeNamePart(property: string, name: ItemParts): void {
    const [held] = of(this.#mine, property);
    const [guest] = of(this.#theirs, property);
    if (this.#alike && guest !== undefined) {
      if (held !== undefined) this.#remove(held);
      this.#guests.take(guest.source, true);
      return;
    }
    // Every card has a name as shown, and one of version 3.0 its parts.
    let made: ItemParts | undefined;
    if (property === 'FN') made = [[nameFromParts(name)]];
    else if (property === 'N' && held !== undefined) made = NO_NAME;
    const value = guest?.value ?? (made && { parts: made, label: NO_LABEL, preferred: false });
    if (held === undefined) {
      if (value !== undefined) this.#operations.push({ kind: 'add', property, after: value });
    } else if (value === undefined) {
      this.#remove(held);
    } else {
      this.#change(held, value);
    }
  }

  #fillName(): void {
    for (const item of this.#theirs) {
      if (!NAME.has(item.property)) continue;
      const [held] = of(this.#mine, item.property);
      if (held === undefined) this.#add(item);
      else if (isEmpty(held.value)) this.#replace(held, item);
    }
  }

  // Everything else that an editor knows.

  #mergeProperty(property: string): void {
    const held = of(this.#mine, property).filter(({ value }) => !isEmpty(value));
    const offered = of(this.#theirs, property);
    const [first] = held;
    const [guest] = offered;
    if (guest === undefined) return;
    // A second photo, or birthday: a card has one.
    if (ONE.has(property) && offered.some(({ value }) => compare(property, guest.value, value) === 'different')) this.#lost.add(property);
    if (first === undefined) this.#mergeIntoNothing(property, offered);
    else if (LISTS.has(property)) this.#mergeList(first, held, offered);
    else if (property === 'NOTE') this.#mergeNote(first, held.slice(1), offered);
    else if (ONE.has(property)) this.#mergeOne(first, guest);
    else if (FIRST_SHOWN.has(property)) this.#mergeFirstShown(first, held, offered);
    else this.#mergeSeveral(held, offered);
  }

  #mergeIntoNothing(property: string, offered: readonly EditableItem[]): void {
    const empty = of(this.#mine, property)[0];
    for (const [at, item] of offered.entries()) {
      if (at === 0 && empty !== undefined) this.#replace(empty, item);
      else if (at === 0 || !ONE.has(property)) this.#add(item);
    }
  }

  #mergeList(first: EditableItem, held: readonly EditableItem[], offered: readonly EditableItem[]): void {
    const known = new Set(held.flatMap(({ value }) => value.parts.flat().map(plain)));
    const more = offered.flatMap(({ value }) => value.parts.flat()).filter((text) => plain(text) !== '' && !known.has(plain(text)) && known.add(plain(text)));
    if (more.length > 0) this.#change(first, { ...first.value, parts: [[...(first.value.parts[0] ?? []), ...more]] });
  }

  #mergeNote(first: EditableItem, further: readonly EditableItem[], offered: readonly EditableItem[]): void {
    let note = textOf(first.value);
    const others = further.map(({ value }) => plain(textOf(value)));
    for (const { value } of offered) {
      const text = textOf(value);
      if ([plain(note), ...others].some((known) => known.includes(plain(text)))) continue;
      note = plain(text).includes(plain(note)) ? text : `${note.trimEnd()}\n\n${text}`;
    }
    if (note !== textOf(first.value)) this.#change(first, { ...first.value, parts: [[note]] });
  }

  #mergeOne(first: EditableItem, guest: EditableItem): void {
    const { property } = first;
    const comparison = compare(property, first.value, guest.value);
    const replaced =
      comparison === 'other-says-more' || (comparison === 'different' && this.#ask({ property, compared: property, kept: first.value, other: guest.value, several: false }) === 'other');
    if (replaced) this.#replace(first, guest);
  }

  #mergeFirstShown(first: EditableItem, held: readonly EditableItem[], offered: readonly EditableItem[]): void {
    const { property } = first;
    const fresh: EditableItem[] = [];
    for (const item of offered) {
      const comparisons = held.map(({ value }) => compare(property, value, item.value));
      const lesser = held[comparisons.indexOf('other-says-more')];
      if (comparisons.some((comparison) => comparison === 'same' || comparison === 'kept-says-more')) continue;
      if (lesser === undefined) fresh.push(item);
      else this.#replace(lesser, item);
    }
    const [newcomer] = fresh;
    if (newcomer === undefined) return;
    const choice = this.#ask({ property, compared: property, kept: first.value, other: newcomer.value, several: true });
    const given = choice === 'other' ? held.filter((item) => offered.every(({ value }) => compare(property, item.value, value) === 'different')) : [];
    for (const item of given) this.#remove(item);
    if (choice !== 'kept') for (const item of fresh) this.#add(item);
  }

  #mergeSeveral(held: readonly EditableItem[], offered: readonly EditableItem[]): void {
    const matched = new Set<EditableItem>();
    for (const item of offered) {
      const twin = held.find(({ value }) => compare(item.property, value, item.value) !== 'different');
      if (twin === undefined) {
        this.#add(item);
      } else if (!matched.has(twin)) {
        matched.add(twin);
        if (compare(item.property, twin.value, item.value) === 'other-says-more') this.#replace(twin, item);
        else if (unlabelled(twin.value) && !unlabelled(item.value)) this.#change(twin, { ...twin.value, label: item.value.label });
      }
    }
  }

  /** What no editor knows (R-DATA-1). */
  #mergeUnknown(): void {
    const known = new Set(this.#offered.map(({ source }) => source));
    const own = new Map([...Map.groupBy(properties(this.#kept), ({ name }) => upper(name))].map(([name, lines]) => [name, new Set(lines.map(({ value }) => value))]));
    for (const line of properties(this.#other)) {
      const name = upper(line.name);
      if (known.has(line) || line.value.trim() === '' || OF_THE_CARD.has(name) || NAME.has(name) || OF_A_GROUP.has(name)) continue;
      const namesakes = own.get(name);
      if (namesakes?.has(line.value) === true) continue;
      const encoded = parameterValues(line, 'ENCODING').length > 0;
      if ((!this.#alike && encoded) || (namesakes !== undefined && !SEVERAL.has(name))) this.#lost.add(name);
      else this.#guests.take(line, true);
    }
    for (const child of this.#other.children) if (child.kind === 'component') this.#lost.add(upper(child.name));
  }
}

/**
 * The card kept with what the other one has besides (R-DATA-74). Merging
 * what was merged already changes nothing.
 *
 * @param kept a vCard 3.0 or 4.0 of a person or a company, as `other`; not a group
 */
export function mergeCards(kept: Component, other: Component, choices: MergeChoices = new Map()): MergedCards {
  return new Merge(kept, other, choices).done();
}

/** How much a card holds: of two, the one that holds more is kept (R-DATA-74). */
export function weightOf(card: Component): number {
  return properties(card).filter(({ name, value }) => !OF_THE_CARD.has(upper(name)) && !OF_A_GROUP.has(upper(name)) && value.replace(/[;,\s]/gu, '') !== '').length;
}
