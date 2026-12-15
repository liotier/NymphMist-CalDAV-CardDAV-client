// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * What the contact editor shows and takes (M4, R-DATA-13 to R-DATA-16):
 * the sections of the form, the labels offered for each kind of item, and
 * the conversions between an item's parts and the fields of the form. The
 * core records what changed (R-UX-1); nothing here writes vCard text.
 */

import { dateValue, parsePartialDate, type DraftItem, type ItemParts, type Label } from '@nymphmist/core';
import type { MessageKey } from './i18n/en.js';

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

/**
 * A date value as an `<input type="date">` holds it (`YYYY-MM-DD`), when it
 * is a full date with a year; `undefined` otherwise (a date without a year,
 * a time, text), which the editor shows as written.
 */
export function dateInput(value: string): string | undefined {
  if (value.trim() === '') return '';
  const date = parsePartialDate(value);
  if (date?.year === undefined || date.month === undefined || date.day === undefined) return undefined;
  if (/t/iu.test(value)) return undefined;
  const pad = (n: number, size: number) => String(n).padStart(size, '0');
  return `${pad(date.year, 4)}-${pad(date.month, 2)}-${pad(date.day, 2)}`;
}

/** The value of a date typed in an `<input type="date">`, in the vCard's version; empty for an empty input. */
export function dateFromInput(input: string, version: '3.0' | '4.0'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(input);
  if (match === null) return '';
  return dateValue(version, Number(match[1]), Number(match[2]), Number(match[3]));
}

/** An item the editor adds. */
export function newItem(property: string, parts: ItemParts, label: Label = NO_LABEL): DraftItem {
  return { property, parts, label, preferred: false, origin: undefined };
}

/** The property that holds a related person's name: RELATED in vCard 4.0, Apple's X-ABRELATEDNAMES in 3.0 (R-DATA-13). */
export function relatedProperty(version: '3.0' | '4.0'): string {
  return version === '4.0' ? 'RELATED' : 'X-ABRELATEDNAMES';
}

const DATES: ReadonlySet<string> = new Set(['BDAY', 'ANNIVERSARY', 'X-ABDATE']);

/**
 * An item of a new contact in the version of the address book it is now to
 * be created in, when the user chooses another one (R-DATA-10, R-DATA-13): a
 * related person takes that version's property, a full date its form, and
 * an anniversary becomes Apple's labelled X-ABDATE in 3.0, which has no
 * ANNIVERSARY. Other items, and dates the editor shows as written, are kept.
 */
export function forVersion(item: DraftItem, version: '3.0' | '4.0'): DraftItem {
  let { property, label, parts } = item;
  if (property === 'RELATED' || property === 'X-ABRELATEDNAMES') property = relatedProperty(version);
  if (property === 'ANNIVERSARY' && version === '3.0') {
    property = 'X-ABDATE';
    label = { types: ['anniversary'], custom: undefined };
  }
  if (DATES.has(property)) {
    const input = dateInput(partText(parts, 0, ''));
    if (input !== undefined && input !== '') parts = [[dateFromInput(input, version)]];
  }
  return property === item.property && label === item.label && parts === item.parts ? item : { ...item, property, label, parts };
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
