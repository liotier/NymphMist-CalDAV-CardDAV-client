// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Reads a .vcf file into the cards to import (R-DATA-41). Those of vCard 3.0
// and 4.0 keep their version (R-DATA-10) and their lines: only what the
// version requires and the file lacks is added. Those of 2.1 are converted.

import { nameFromParts, newUid as uidProperty, stamp } from '../contacts/edit.js';
import { readContact } from '../contacts/vcard.js';
import { parseComponent, serialise, type Component } from '../model/content-line.js';
import { firstProperty, insertChild, property } from '../model/edit.js';
import { decodeText, encodeText, splitValue } from '../model/text.js';
import { cutCards, refold, type Block } from './blocks.js';
import { DEFAULT_IMPORT_LIMITS, ImportError, type ImportFile, type ImportItem, type ImportOptions, type SkippedItem } from './item.js';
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
  const has = (property: string): boolean => (firstProperty(card, property)?.value.trim() ?? '') !== '';
  const without = (target: Component, name: string): Component => ({ ...target, children: target.children.filter((child) => child !== firstProperty(target, name)) });
  let result = card;
  let at = 1;
  if (!has('VERSION')) result = insertChild(without(result, 'VERSION'), 0, property('VERSION', version));
  if (!has('UID')) result = insertChild(without(result, 'UID'), at++, uidProperty(version, uid));
  if (!has('FN')) result = insertChild(without(result, 'FN'), at++, property('FN', encodeText(name)));
  if (version === '3.0' && firstProperty(card, 'N') === undefined) result = insertChild(result, at, property('N', ';;;;'));
  return result;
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
  const items = new Map<string, { readonly item: ImportItem; readonly rev: string; readonly line: number }>();

  for (const block of cards) {
    const skip = (reason: SkippedItem['reason']): void => {
      skipped.push({ reason, title: titleOf(block), line: block.line });
    };
    if (!block.closed) {
      skip('unreadable');
      continue;
    }
    const version = versionOf(block);
    const fresh = newUid();
    let card: Component;
    let text4: string | undefined;
    if (version === '2.1') {
      const { card: converted, name } = convert21(block.lines, '3.0');
      if (name === '' && firstProperty(converted, 'FN') === undefined) {
        skip('incomplete');
        continue;
      }
      const finish = (target: Component, to: '3.0' | '4.0'): Component => stamp(insertChild(completed(target, to, fresh, name), 1, property('PRODID', encodeText(options.product))), options);
      card = finish(converted, '3.0');
      text4 = serialise(finish(convert21(block.lines, '4.0').card, '4.0'));
    } else {
      try {
        card = parseComponent(refold(block.lines).join('\n'));
      } catch {
        skip('unreadable');
        continue;
      }
      // Without a version, or with one that does not exist, it is read as the most common.
      const known = version === '4.0' ? '4.0' : '3.0';
      if (version !== undefined && version !== known) {
        skip('unreadable');
        continue;
      }
      const name = nameIn(card);
      if (name === '' && (firstProperty(card, 'FN')?.value.trim() ?? '') === '') {
        skip('incomplete');
        continue;
      }
      card = completed(card, known, fresh, name);
    }
    const contact = readContact(card);
    const uid = firstProperty(card, 'UID')?.value.trim() ?? fresh;
    const item: ImportItem = {
      uid,
      named: uid !== fresh,
      text: serialise(card),
      ...(text4 === undefined ? {} : { text4 }),
      title: contact.formattedName?.trim() ?? '',
      ...(contact.kind === 'group' ? { group: true } : {}),
    };
    // A date in either format, as digits.
    const rev = (firstProperty(card, 'REV')?.value ?? '').replace(/[^\dT]/gu, '');
    const other = items.get(uid);
    if (other !== undefined) {
      const later = rev >= other.rev;
      const dropped = later ? other : { item, line: block.line };
      skipped.push({ reason: 'repeated', title: dropped.item.title, line: dropped.line });
      if (!later) continue;
    }
    items.set(uid, { item, rev, line: block.line });
  }
  return { kind: 'addressbook', name: undefined, items: [...items.values()].map(({ item }) => item), skipped: skipped.sort((a, b) => a.line - b.line) };
}
