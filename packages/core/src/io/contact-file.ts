// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Reads a .vcf file into the cards to import (R-DATA-41). Those of vCard 3.0
// and 4.0 keep their version (R-DATA-10) and their lines: only what the
// version requires and the file lacks is added. Those of 2.1 are converted.

import { nameFromParts, newUid as uidProperty, stamp } from '../contacts/edit.js';
import { readContact } from '../contacts/vcard.js';
import { parseComponent, serialise, type Component, type Property } from '../model/content-line.js';
import { firstProperty, insertChild, property } from '../model/edit.js';
import { decodeText, encodeText, splitValue } from '../model/text.js';
import { cutCards, refold, type Block } from './blocks.js';
import { DEFAULT_IMPORT_LIMITS, guarded, ImportError, type ImportFile, type ImportItem, type ImportOptions, type SkippedItem, type SkipReason } from './item.js';
import { convert21 } from './vcard21.js';

function versionOf(block: Block): string | undefined {
  const line = block.lines.find((candidate) => /^VERSION[;:]/iu.test(candidate));
  return line?.slice(line.indexOf(':') + 1).trim();
}

/** What a broken card can still be called by. */
function titleOf(block: Block): string | undefined {
  const line = block.lines.find((candidate) => /^(?:\w+\.)?FN[;:]/iu.test(candidate)) ?? block.lines.find((candidate) => /^(?:\w+\.)?N[;:]/iu.test(candidate));
  const title = line === undefined ? '' : decodeText(line.slice(line.indexOf(':') + 1)).replaceAll(';', ' ').trim();
  return title === '' ? undefined : title;
}

/** The text of the first of these properties that says something. */
function nameIn(card: Component): string {
  const n = splitValue(firstProperty(card, 'N')?.value ?? '', ';').map((part) => splitValue(part, ',').map(decodeText));
  const parts = nameFromParts(n);
  if (parts !== '') return parts;
  for (const name of ['ORG', 'NICKNAME', 'EMAIL', 'TEL']) {
    const value = decodeText(splitValue(firstProperty(card, name)?.value ?? '', ';')[0] ?? '').trim();
    if (value !== '') return value;
  }
  return '';
}

/** The card with what its version requires (RFC 2426 section 4, RFC 6350 section 6): VERSION, UID, FN, and in 3.0 N. */
function completed(card: Component, version: '3.0' | '4.0', uid: string, name: string): Component {
  let result = card;
  /** Puts a property at `at`, in place of one without a value; `false` when the card has one. */
  const complete = (at: number, missing: Property): boolean => {
    const found = firstProperty(card, missing.name);
    if (found !== undefined && found.value.trim() !== '') return false;
    result = insertChild(found === undefined ? result : { ...result, children: result.children.filter((child) => child !== found) }, at, missing);
    return true;
  };
  let at = 1;
  complete(0, property('VERSION', version));
  if (complete(at, uidProperty(version, uid))) at++;
  if (complete(at, property('FN', encodeText(name)))) at++;
  if (version === '3.0' && firstProperty(card, 'N') === undefined) result = insertChild(result, at, property('N', ';;;;'));
  return result;
}

/** A card as it will be created, in version 4.0 too when it comes from 2.1. */
interface ReadCard {
  readonly card: Component;
  readonly text4?: string;
}

/** Converts a card of version 2.1, or says why not. */
function readCard21({ lines }: Block, uid: string, options: ImportOptions): ReadCard | SkipReason {
  const { card, name } = convert21(lines, '3.0');
  if (name === '' && firstProperty(card, 'FN') === undefined) return 'incomplete';
  const finish = (target: Component, to: '3.0' | '4.0'): Component => stamp(insertChild(completed(target, to, uid, name), 1, property('PRODID', encodeText(options.product))), options);
  return { card: finish(card, '3.0'), text4: serialise(finish(convert21(lines, '4.0').card, '4.0')) };
}

/** Reads a card of another version, or says why not. */
function readCard({ lines }: Block, version: string | undefined, uid: string): ReadCard | SkipReason {
  // Without a version, it is read as the most common; with one that does not exist, it is not.
  const known = version === '4.0' ? '4.0' : '3.0';
  if (version !== undefined && version !== known) return 'unreadable';
  let card: Component;
  try {
    card = parseComponent(refold(lines).join('\n'));
  } catch {
    return 'unreadable';
  }
  const name = nameIn(card);
  if (name === '' && (firstProperty(card, 'FN')?.value.trim() ?? '') === '') return 'incomplete';
  return { card: completed(card, known, uid, name) };
}

/** What is imported of a card, which was given the UID `fresh` if it had none. */
function itemOf({ card, text4 }: ReadCard, fresh: string): ImportItem {
  const contact = readContact(card);
  const uid = firstProperty(card, 'UID')?.value.trim() ?? fresh;
  return {
    uid,
    named: uid !== fresh,
    text: serialise(card),
    ...(text4 === undefined ? {} : { text4 }),
    title: contact.formattedName?.trim() ?? '',
    ...(contact.kind === 'group' ? { group: true } : {}),
  };
}

/** A card of the file as it is imported. */
interface Found {
  readonly item: ImportItem;
  /** When it was last changed: a date in either format, as digits. */
  readonly rev: string;
  readonly line: number;
}

/** Reads a card, which is given the UID `fresh` if it has none, or says why not. */
function readBlock(block: Block, fresh: string, options: ImportOptions): Found | SkipReason {
  const version = versionOf(block);
  const read = version === '2.1' ? readCard21(block, fresh, options) : readCard(block, version, fresh);
  if (typeof read === 'string') return read;
  return { item: itemOf(read, fresh), rev: (firstProperty(read.card, 'REV')?.value ?? '').replace(/[^\dT]/gu, ''), line: block.line };
}

/**
 * Reads the text of a .vcf file, as `readCalendarFile` does for a calendar.
 *
 * @throws ImportError when it holds no card, or more than the limit
 */
export function readContactFile(content: string, options: ImportOptions): ImportFile {
  const cards = cutCards(content);
  if (cards.length === 0) throw new ImportError('nothing', 'The file holds no contact');
  const { items: limit } = options.limits ?? DEFAULT_IMPORT_LIMITS;
  if (cards.length > limit) throw new ImportError('too-many', `The file holds more than ${String(limit)} contacts`);
  const newUid = options.uid ?? (() => crypto.randomUUID());
  const skipped: SkippedItem[] = [];
  const kept = new Map<string, Found>();

  for (const block of cards) {
    const found = block.closed ? guarded(() => readBlock(block, newUid(), options)) : 'unreadable';
    if (typeof found === 'string') {
      skipped.push({ reason: found, title: titleOf(block), line: block.line });
      continue;
    }
    const other = kept.get(found.item.uid);
    const later = other === undefined || found.rev >= other.rev;
    const dropped = later ? other : found;
    if (dropped !== undefined) skipped.push({ reason: 'repeated', title: dropped.item.title, line: dropped.line });
    if (later) kept.set(found.item.uid, found);
  }
  return { kind: 'addressbook', name: undefined, items: [...kept.values()].map(({ item }) => item), skipped: skipped.sort((a, b) => a.line - b.line) };
}
