// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * What is to be written when several contacts join groups or leave them
 * (R-DATA-12, R-PROTO-45): each address book keeps the model of groups that
 * it uses already, categories of its contacts or cards of their own.
 */

import type { ContactDirectory, ContactEntry } from './directory.js';
import { groupKey } from './groups.js';

/** What is to become of one group for several contacts at once. */
export interface GroupChange {
  readonly name: string;
  /** Whether they are to be in it. */
  readonly member: boolean;
}

/** A contact that joins groups or leaves them. */
export interface GroupMover {
  readonly id: string;
  /** The `hrefKey` of its address book. */
  readonly collection: string;
  readonly entry: ContactEntry;
  /** Its UID as written; empty when it has none, and then no card can name it. */
  readonly uid: string;
}

/** A group card that some join or leave, or one to be made for those who join. */
export type GroupWrite<Mover extends GroupMover> =
  | { readonly collection: string; readonly card: ContactEntry; readonly member: boolean; readonly who: readonly Mover[] }
  /** `sample`: a card of the address book, whose model the new one follows. */
  | { readonly collection: string; readonly card: undefined; readonly name: string; readonly who: readonly Mover[]; readonly sample: ContactEntry | undefined };

export interface GroupPlan<Mover extends GroupMover> {
  /** Those who carry their groups as categories, each once whatever the number of groups. */
  readonly carriers: readonly (Mover & { readonly categories: readonly GroupChange[] })[];
  /** The cards to change, then those to make. */
  readonly cards: readonly GroupWrite<Mover>[];
}

/** One change within one address book. */
function planChange<Mover extends GroupMover>(directory: ContactDirectory, collection: string, here: readonly Mover[], { name, member }: GroupChange) {
  const held = directory.groupsIn(collection);
  const key = groupKey(name);
  const ids = directory.groups('und').find((group) => group.id === key)?.cards ?? [];
  const own = held.cards.filter((card) => ids.includes(card.id));
  // The model that the address book uses already; without a UID, no card can name the contact.
  const asCategory = held.categories.has(key) || (held.cards.length === 0 && held.categories.size > 0);
  const named = here.filter(({ uid }) => uid !== '');
  const founded = member && own.length === 0 && !asCategory && named.length > 0;
  return {
    carriers: here.filter(({ entry, uid }) => {
      const carries = entry.categories.some((text) => groupKey(text) === key);
      return carries !== member && (!member || asCategory || uid === '');
    }),
    changed: own
      .map((card) => ({ collection, card, member, who: named.filter(({ entry }) => entry.uid !== undefined && card.members.includes(entry.uid) !== member) }))
      .filter(({ who }) => who.length > 0),
    created: founded ? [{ collection, card: undefined, name, who: named, sample: held.cards[0] }] : [],
  };
}

export function planGroups<Mover extends GroupMover>(directory: ContactDirectory, movers: readonly Mover[], changes: readonly GroupChange[]): GroupPlan<Mover> {
  const books = [...Map.groupBy(movers, ({ collection }) => collection)];
  const plans = books.flatMap(([collection, here]) => changes.map((change) => ({ change, ...planChange(directory, collection, here, change) })));
  const categories = new Map<Mover, GroupChange[]>(movers.map((mover) => [mover, []]));
  for (const { change, carriers } of plans) for (const mover of carriers) categories.get(mover)?.push(change);
  return {
    carriers: [...categories].filter(([, own]) => own.length > 0).map(([mover, own]) => ({ ...mover, categories: own })),
    cards: [...plans.flatMap(({ changed }) => changed), ...plans.flatMap(({ created }) => created)],
  };
}
