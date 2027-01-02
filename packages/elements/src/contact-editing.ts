// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * What the contact editor shows and takes (M4, R-DATA-13 to R-DATA-17):
 * the sections of the form, the labels offered for each kind of item, and
 * the conversions between an item's parts and the fields of the form. The
 * core records what changed (R-UX-1); nothing here writes vCard text.
 */

import { dateValue, nameFromParts, parsePartialDate, type DraftItem, type ItemParts, type Label } from '@nymphmist/core';
import type { MessageKey } from './i18n/en.js';
import type { NewContact } from './requests.js';

/** A label offered for an item: its TYPE values. */
export interface LabelChoice {
  readonly types: readonly string[];
  readonly message: MessageKey;
}

const choice = (message: MessageKey, ...types: string[]): LabelChoice => ({ types, message });

const HOME_WORK_OTHER: readonly LabelChoice[] = [choice('label.home', 'home'), choice('label.work', 'work'), choice('label.other', 'other')];

const RELATED_CHOICES: readonly LabelChoice[] = [
  choice('label.spouse', 'spouse'),
  choice('label.partner', 'partner'),
  choice('label.child', 'child'),
  choice('label.parent', 'parent'),
  choice('label.mother', 'mother'),
  choice('label.father', 'father'),
  choice('label.sibling', 'sibling'),
  choice('label.brother', 'brother'),
  choice('label.sister', 'sister'),
  choice('label.friend', 'friend'),
  choice('label.colleague', 'colleague'),
  choice('label.assistant', 'assistant'),
  choice('label.manager', 'manager'),
  choice('label.emergency', 'emergency'),
];

/** The labels offered, by property; a property absent here takes no label. */
export const LABEL_CHOICES: Readonly<Record<string, readonly LabelChoice[]>> = {
  TEL: [
    choice('label.mobile', 'cell'),
    choice('label.home', 'home'),
    choice('label.work', 'work'),
    choice('label.main', 'main'),
    choice('label.home-fax', 'home', 'fax'),
    choice('label.work-fax', 'work', 'fax'),
    choice('label.pager', 'pager'),
    choice('label.other', 'other'),
  ],
  EMAIL: HOME_WORK_OTHER,
  ADR: HOME_WORK_OTHER,
  IMPP: HOME_WORK_OTHER,
  URL: [choice('label.homepage', 'homepage'), choice('label.home', 'home'), choice('label.work', 'work'), choice('label.other', 'other')],
  RELATED: RELATED_CHOICES,
  'X-ABRELATEDNAMES': RELATED_CHOICES,
  'X-ABDATE': [choice('label.anniversary', 'anniversary'), choice('label.other', 'other')],
};

/** Types that name the same label: Apple's "mobile" is vCard's "cell", "voice" says nothing beside another type. */
function normalised(types: readonly string[]): string[] {
  let list = types.map((type) => (type.toLowerCase() === 'mobile' ? 'cell' : type.toLowerCase()));
  if (list.length > 1) list = list.filter((type) => type !== 'voice');
  return [...new Set(list)].sort();
}

/**
 * The position of the choice that a label is, among `choices`; `undefined`
 * for a custom label, no label, or types that no choice offers, which the
 * editor shows as written.
 */
export function choiceOf(label: Label, choices: readonly LabelChoice[]): number | undefined {
  if (label.custom !== undefined || label.types.length === 0) return undefined;
  const wanted = normalised(label.types).join(',');
  const index = choices.findIndex((c) => normalised(c.types).join(',') === wanted);
  return index === -1 ? undefined : index;
}

/** A label of no type and no custom text. */
export const NO_LABEL: Label = { types: [], custom: undefined };

/** A component of a value as one line of a form: its texts joined. */
export function partText(parts: ItemParts, index: number, separator = ', '): string {
  return (parts[index] ?? []).join(separator);
}

/** The parts with one component replaced; components before it are added empty. */
export function withPart(parts: ItemParts, index: number, texts: readonly string[]): ItemParts {
  const next = parts.map((part) => [...part]);
  while (next.length <= index) next.push([]);
  next[index] = [...texts];
  return next;
}

/** A list typed as text (nicknames, categories): split at commas, trimmed, empty entries left out. */
export function listFromText(text: string): string[] {
  return text
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
}

/** Lines typed in a text area (the street of an address): one text each, trailing empty lines left out. */
export function linesFromText(text: string): string[] {
  const lines = text.split(/\r\n|\r|\n/u);
  while (lines.length > 0 && lines.at(-1)?.trim() === '') lines.pop();
  return lines;
}

/** A date as the three fields of the form hold it: what is typed, and the number of the month. */
export interface DateFields {
  readonly day: string;
  readonly month: string;
  readonly year: string;
}

export const NO_DATE: DateFields = { day: '', month: '', year: '' };

/** What the fields say: a value to write, empty for no date, or the field that keeps them from being one. */
export type DateReading = { readonly value: string } | { readonly problem: 'incomplete' | 'impossible'; readonly field: keyof DateFields };

/** A date in the fields of the form (R-DATA-17); `undefined` for a text that is no date, which they cannot hold. */
export function dateFields(value: string): DateFields | undefined {
  if (value.trim() === '') return NO_DATE;
  const date = parsePartialDate(value);
  if (date === undefined) return undefined;
  const text = (part: number | undefined, size: number) => (part === undefined ? '' : String(part).padStart(size, '0'));
  return { day: text(date.day, 1), month: text(date.month, 1), year: text(date.year, 4) };
}

/** A text with the digits of a Persian or an Arabic keyboard turned into those of the standards (RFC 6350 has no other). */
function westernDigits(text: string): string {
  return text.replaceAll(/[\u0660-\u0669\u06F0-\u06F9]/gu, (digit) => String(digit.charCodeAt(0) & 0xf));
}

/**
 * Reads the fields, for a card of `version` (R-DATA-17). A date has a day and
 * a month at least; vCard 4.0 also has years and months without a day (RFC
 * 6350 section 4.3.1). What the date replaces, when it is one with a time,
 * gives its time and its way of writing to the new one.
 */
export function readDate(fields: DateFields, version: '3.0' | '4.0', replaced = ''): DateReading {
  const [day, month, year] = [westernDigits(fields.day.trim()), fields.month, westernDigits(fields.year.trim())];
  if (`${day}${month}${year}` === '') return { value: '' };
  if (!/^(?:\d{4})?$/u.test(year)) return { problem: 'incomplete', field: 'year' };
  if (day === '' && year !== '' && version === '4.0') return { value: month === '' ? year : `${year}-${month.padStart(2, '0')}` };
  if (!/^\d{1,2}$/u.test(day)) return { problem: 'incomplete', field: 'day' };
  if (month === '') return { problem: 'incomplete', field: 'month' };
  // Without a year, any day that some year has.
  const { daysInMonth } = Temporal.PlainYearMonth.from({ year: year === '' ? 2000 : Number(year), month: Number(month) });
  if (Number(day) < 1 || Number(day) > daysInMonth) return { problem: 'impossible', field: 'day' };
  const at = parsePartialDate(replaced) === undefined ? -1 : replaced.search(/t/iu);
  const time = at === -1 ? '' : replaced.slice(at).trim();
  const hyphens = at === -1 ? version === '3.0' : /\d-\d/u.test(replaced.slice(0, at));
  const whole = dateValue(hyphens ? '3.0' : '4.0', Number(year), Number(month), Number(day));
  return { value: `${year === '' ? `${hyphens ? '-' : '--'}${whole.slice(4)}` : whole}${time}` };
}

/** The order in which a locale writes the day, the month and the year. */
export function dateOrder(locale: string): readonly (keyof DateFields)[] {
  const isField = (type: string): type is keyof DateFields => type === 'day' || type === 'month' || type === 'year';
  return new Intl.DateTimeFormat(locale, { calendar: 'gregory', dateStyle: 'long', timeZone: 'UTC' })
    .formatToParts(0)
    .map(({ type }) => type)
    .filter(isField);
}

/** An item the editor adds. */
export function newItem(property: string, parts: ItemParts, label: Label = NO_LABEL): DraftItem {
  return { property, parts, label, preferred: false, origin: undefined };
}

/**
 * What an event tells of somebody, in the fields of a new contact: a name
 * of two words, or with a comma, in its parts, and any other as it is, since
 * nothing says where it would be cut. The user reads it before saving.
 */
export function partsOf({ name, email }: NewContact): ReadonlyMap<string, ItemParts> {
  const written = name.trim();
  const inverted = /^([^,]+),([^,]+)$/u.exec(written);
  const words = written.split(/\s+/u);
  const [family, given] = inverted !== null ? [inverted[1] ?? '', inverted[2] ?? ''] : words.length === 2 ? [words[1] ?? '', words[0] ?? ''] : ['', ''];
  const n: ItemParts = [[family.trim()], [given.trim()], [''], [''], ['']];
  return new Map([
    ['N', n],
    ['FN', [[nameFromParts(n) || written]]],
    ['EMAIL', [[email]]],
  ]);
}

/** Where each property is edited. */
export type Section = 'name' | 'work' | 'phone' | 'email' | 'address' | 'url' | 'messaging' | 'related' | 'date' | 'note';

/** The section of a property's items, or `undefined` for items the editor keeps without showing them. */
export function sectionOf(property: string): Section | undefined {
  switch (property) {
    case 'FN':
    case 'N':
    case 'NICKNAME':
    case 'X-PHONETIC-FIRST-NAME':
    case 'X-PHONETIC-LAST-NAME':
      return 'name';
    case 'ORG':
    case 'TITLE':
    case 'ROLE':
      return 'work';
    case 'TEL':
      return 'phone';
    case 'EMAIL':
      return 'email';
    case 'ADR':
      return 'address';
    case 'URL':
      return 'url';
    case 'IMPP':
      return 'messaging';
    case 'RELATED':
    case 'X-ABRELATEDNAMES':
      return 'related';
    case 'BDAY':
    case 'ANNIVERSARY':
    case 'X-ABDATE':
      return 'date';
    case 'NOTE':
    case 'CATEGORIES':
      return 'note';
    default:
      return undefined;
  }
}
