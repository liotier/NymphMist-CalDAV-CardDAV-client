// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Group membership (R-DATA-12): what joining or leaving a group changes in
 * a contact's categories and in a group card's members, and new group cards
 * in the model of their address book. Changes are made on the items an
 * editor sees, so that they are saved, merged and stamped as any edit is
 * (R-UX-1, R-DATA-9); matching follows the reading side (`memberKey` for
 * members, `foldText` for names).
 */

import type { Component } from '../model/content-line.js';
import { component, firstProperty, property as newProperty } from '../model/edit.js';
import { encodeText } from '../model/text.js';
import type { WriteStamp } from '../product.js';
import { newUid, stamp, type DraftItem } from './edit.js';
import { foldText } from './search.js';
import { memberKey } from './vcard.js';

/** The two models of group cards: vCard 4.0 `KIND:group` with `MEMBER`, and Apple's `X-ADDRESSBOOKSERVER-*` dialect. */
export type GroupModel = 'kind' | 'apple';

const MEMBER_PROPERTY: Readonly<Record<GroupModel, string>> = { kind: 'MEMBER', apple: 'X-ADDRESSBOOKSERVER-MEMBER' };
const NO_LABEL = { types: [], custom: undefined } as const;

/** The key of a group: its name folded, as the directory groups names (R-DATA-12). */
export function groupKey(name: string): string {
  return `group:${foldText(name).trim()}`;
}

/**
 * The URI that names a contact in a group card: its UID when that is a URI
 * already, else `urn:uuid:` and the UID, as vCard 4.0 clients, Apple and
 * DAVx5 write it ([RFC 6350 section 6.6.5](https://www.rfc-editor.org/rfc/rfc6350#section-6.6.5)).
 */
export function memberUri(uid: string): string {
  const trimmed = uid.trim();
  return /^[a-z][a-z0-9+.-]*:/iu.test(trimmed) ? trimmed : `urn:uuid:${trimmed}`;
}

/**
 * The models a group card is written in: those of its kind markers and
 * member properties, so that each client reading it finds a new member
 * where it looks; `KIND:group` alone for a card that shows neither.
 */
export function cardModels(card: Component): GroupModel[] {
  const has = (name: string) => firstProperty(card, name) !== undefined;
  const kind = firstProperty(card, 'KIND')?.value.trim().toLowerCase() === 'group' || has('MEMBER');
  const apple = firstProperty(card, 'X-ADDRESSBOOKSERVER-KIND')?.value.trim().toLowerCase() === 'group' || has('X-ADDRESSBOOKSERVER-MEMBER');
  const models: GroupModel[] = [];
  if (kind) models.push('kind');
  if (apple) models.push('apple');
  return models.length === 0 ? ['kind'] : models;
}

/**
 * A contact's items with the category `name` added (to its first
 * CATEGORIES item, or in a new one) or removed (from every item, an item
 * left empty going with it); `undefined` when they already are as wanted.
 */
export function withCategory(items: readonly DraftItem[], name: string, present: boolean): DraftItem[] | undefined {
  const key = groupKey(name);
  const holds = (text: string) => groupKey(text) === key;
  const isCategories = (item: DraftItem) => item.property.toUpperCase() === 'CATEGORIES';
  if (present) {
    if (items.some((item) => isCategories(item) && (item.parts[0] ?? []).some(holds))) return undefined;
    const first = items.findIndex(isCategories);
    if (first === -1) return [...items, { property: 'CATEGORIES', parts: [[name.trim()]], label: NO_LABEL, preferred: false, origin: undefined }];
    return items.map((item, index) => (index === first ? { ...item, parts: [[...(item.parts[0] ?? []), name.trim()]] } : item));
  }
  if (!items.some((item) => isCategories(item) && (item.parts[0] ?? []).some(holds))) return undefined;
  return items.flatMap((item) => {
    if (!isCategories(item)) return [item];
    const texts = item.parts[0] ?? [];
    const kept = texts.filter((text) => !holds(text));
    if (kept.length === texts.length) return [item];
    return kept.length === 0 ? [] : [{ ...item, parts: [kept] }];
  });
}

/**
 * A group card's items with the contact of `uid` added, in each model the
 * card is written in, or removed, wherever it is listed; `undefined` when
 * they already are as wanted.
 */
export function withMember(items: readonly DraftItem[], uid: string, present: boolean, models: readonly GroupModel[]): DraftItem[] | undefined {
  const key = memberKey(uid);
  const lists = (item: DraftItem, property?: string) =>
    (property === undefined ? Object.values(MEMBER_PROPERTY) : [property]).includes(item.property.toUpperCase()) && memberKey(item.parts[0]?.[0] ?? '') === key;
  if (present) {
    const missing = models.filter((model) => !items.some((item) => lists(item, MEMBER_PROPERTY[model])));
    if (missing.length === 0) return undefined;
    return [
      ...items,
      ...missing.map((model) => ({ property: MEMBER_PROPERTY[model], parts: [[memberUri(uid)]], label: NO_LABEL, preferred: false, origin: undefined })),
    ];
  }
  const next = items.filter((item) => !lists(item));
  return next.length === items.length ? undefined : next;
}

/**
 * A group card's items with one contact named in place of another, in each
 * model that names the latter; `undefined` when none does. A contact that is
 * a member already is named once.
 */
export function withMemberReplaced(items: readonly DraftItem[], former: string, uid: string): DraftItem[] | undefined {
  const models = (Object.keys(MEMBER_PROPERTY) as GroupModel[]).filter((model) =>
    items.some((item) => item.property.toUpperCase() === MEMBER_PROPERTY[model] && memberKey(item.parts[0]?.[0] ?? '') === memberKey(former)),
  );
  if (models.length === 0) return undefined;
  const joined = withMember(items, uid, true, models) ?? items;
  return memberKey(former) === memberKey(uid) ? undefined : withMember(joined, former, false, models);
}

export interface NewGroupOptions extends WriteStamp {
  readonly version: '3.0' | '4.0';
  /** `kind` needs vCard 4.0, which defines KIND and MEMBER. */
  readonly model: GroupModel;
  /** A UUID for the card (R-DATA-5). */
  readonly uid: string;
}

/**
 * A new group card named `name` listing the contacts of `members` (UIDs):
 * `KIND:group` with `MEMBER` (RFC 6350 sections 6.1.4 and 6.6.5), or
 * Apple's dialect, with an N that vCard 3.0 requires (R-DATA-12).
 */
export function newGroupCard(name: string, members: readonly string[], options: NewGroupOptions): Component {
  const v4 = options.version === '4.0';
  if (options.model === 'kind' && !v4) throw new RangeError('KIND:group needs vCard 4.0');
  const text = encodeText(name.trim());
  const children = [
    newProperty('VERSION', options.version),
    newProperty('PRODID', encodeText(options.product)),
    newUid(options.version, options.uid),
    ...(options.model === 'kind' ? [newProperty('KIND', 'group')] : []),
    newProperty('FN', text),
    ...(v4 ? [] : [newProperty('N', `${text};;;;`)]),
    ...(options.model === 'apple' ? [newProperty('X-ADDRESSBOOKSERVER-KIND', 'group')] : []),
    ...members.map((uid) => newProperty(MEMBER_PROPERTY[options.model], memberUri(uid))),
  ];
  return stamp(component('VCARD', children), options);
}
