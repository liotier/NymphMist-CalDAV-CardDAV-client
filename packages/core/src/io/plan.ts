// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * What importing a file into a collection would do (R-DATA-43, R-DATA-44):
 * the items it already holds, and then, from the user's choices, the objects
 * to write.
 */

import { ownAttendee, roleOf } from '../calendar/draft.js';
import { isForeign } from '../calendar/edit.js';
import { memberUri } from '../contacts/groups.js';
import { newUid as uidProperty } from '../contacts/edit.js';
import { memberKey } from '../contacts/vcard.js';
import { parseComponent, sameName, serialise, type Component, type Property } from '../model/content-line.js';
import { findComponents, firstProperty, parameterValues, withParameter, withValue } from '../model/edit.js';
import type { StoredObject } from '../sync/store.js';
import { compareVersions, recurrenceKey } from './calendar-file.js';
import { contentKey } from './compare.js';
import type { ImportFile, ImportItem } from './item.js';
import { pacer } from './pause.js';

/** What to do with an item whose UID the collection already holds. */
export type DuplicatePolicy = 'skip' | 'update' | 'copy';

/** An object of the collection that stands for the same event or contact as an item of the file. */
export interface Duplicate {
  readonly object: StoredObject;
  /** Both say the same: there is nothing to import. */
  readonly same: boolean;
  /** The file holds an earlier version than the collection. */
  readonly older: boolean;
  /** The object also holds a task or a journal entry, or cannot be read: it is never written over (R-DATA-22). */
  readonly kept: boolean;
}

export interface ImportPlan {
  /** The key of the collection. */
  readonly collection: string;
  /** The vCard version of new contacts there (R-DATA-10). */
  readonly version: '3.0' | '4.0';
  /** For each item of the file, in order; `undefined` for a new one. */
  readonly duplicates: readonly (Duplicate | undefined)[];
}

export interface ImportChoices {
  readonly policy: DuplicatePolicy;
  /** Whether the server may tell the people concerned (R-DATA-47). */
  readonly notify: boolean;
}

/** One object to write. */
export interface ImportStep {
  /** The item of the file. */
  readonly index: number;
  readonly text: string;
  /** The version it takes the place of. */
  readonly over: StoredObject | undefined;
}

/** The UID of an object, without parsing it: thousands are looked at to compare a few. */
export function uidIn(text: string): string | undefined {
  const [, value] = /^UID(?:;[^:\r\n]*)?:([^\r\n]*(?:\r?\n[ \t][^\r\n]*)*)/imu.exec(text) ?? [];
  return value?.replace(/\r?\n[ \t]/gu, '').trim();
}

function textOf(item: ImportItem, version: '3.0' | '4.0'): string {
  return version === '4.0' ? (item.text4 ?? item.text) : item.text;
}

function parsed(text: string): Component | undefined {
  try {
    return parseComponent(text);
  } catch {
    return undefined;
  }
}

const master = (calendar: Component): Component | undefined => findComponents(calendar, 'VEVENT').find((event) => firstProperty(event, 'RECURRENCE-ID') === undefined);

/** Whether the item is an earlier version than the object (RFC 5546 section 2.1.5 for events, REV for contacts). */
function isOlder(item: Component, object: Component): boolean {
  if (sameName(item.name, 'VCARD')) {
    const rev = (card: Component): string => (firstProperty(card, 'REV')?.value ?? '').replace(/[^\dT]/gu, '');
    return rev(item) !== '' && rev(item) < rev(object);
  }
  const [mine, theirs] = [master(item), master(object)];
  return mine !== undefined && theirs !== undefined && compareVersions(mine, theirs) < 0;
}

/** Compares the items of a file with the objects of the collection. */
export async function planImport(
  file: ImportFile,
  objects: Iterable<StoredObject>,
  target: Pick<ImportPlan, 'collection' | 'version'>,
  signal?: AbortSignal,
): Promise<ImportPlan> {
  const stored = [...objects];
  const step = pacer(signal);
  const byUid = new Map<string, StoredObject>();
  for (const object of stored) {
    const uid = uidIn(object.text);
    if (uid !== undefined) byUid.set(uid, object);
  }
  // Only a file that gives no UID needs every object read.
  const byContent = new Map<string, StoredObject>();
  if (file.items.some((item) => !item.named)) {
    for (const object of stored) {
      await step();
      const read = parsed(object.text);
      if (read !== undefined) byContent.set(contentKey(read, { ignoreUid: true }), object);
    }
  }
  const duplicates: (Duplicate | undefined)[] = [];
  for (const item of file.items) {
    await step();
    const mine = parseComponent(textOf(item, target.version));
    if (!item.named) {
      const object = byContent.get(contentKey(mine, { ignoreUid: true }));
      duplicates.push(object === undefined ? undefined : { object, same: true, older: false, kept: false });
      continue;
    }
    const object = byUid.get(item.uid);
    if (object === undefined) {
      duplicates.push(undefined);
      continue;
    }
    const theirs = parsed(object.text);
    const same = theirs !== undefined && contentKey(mine) === contentKey(theirs);
    duplicates.push({
      object,
      same,
      older: !same && theirs !== undefined && isOlder(mine, theirs),
      kept: theirs === undefined || (file.kind === 'calendar' && isForeign(theirs)),
    });
  }
  return { ...target, duplicates };
}

export interface PlanCounts {
  readonly added: number;
  readonly same: number;
  /** Already there, and different: what the policy decides. */
  readonly differing: number;
  /** Of these, older in the file than in the collection. */
  readonly older: number;
  /** Of these, never written over. */
  readonly kept: number;
}

export function countPlan({ duplicates }: ImportPlan): PlanCounts {
  const added = duplicates.filter((duplicate) => duplicate === undefined).length;
  const differing = duplicates.filter((duplicate) => duplicate?.same === false);
  return {
    added,
    same: duplicates.length - differing.length - added,
    differing: differing.length,
    older: differing.filter((duplicate) => duplicate?.older === true).length,
    kept: differing.filter((duplicate) => duplicate?.kept === true).length,
  };
}

/** The indexes of the items that these choices write. */
export function chosenItems(plan: ImportPlan, policy: DuplicatePolicy): number[] {
  return plan.duplicates.flatMap((duplicate, index) => {
    if (duplicate === undefined) return [index];
    if (duplicate.same || policy === 'skip') return [];
    return policy === 'update' && duplicate.kept ? [] : [index];
  });
}

function mapEvents(calendar: Component, change: (event: Component) => Component): Component {
  return { ...calendar, children: calendar.children.map((child) => (child.kind === 'component' && sameName(child.name, 'VEVENT') ? change(child) : child)) };
}

function mapProperties(target: Component, name: string, change: (property: Property, index: number) => Property): Component {
  let index = 0;
  return { ...target, children: target.children.map((child) => (child.kind === 'property' && sameName(child.name, name) ? change(child, index++) : child)) };
}

/** Another event, or another contact, that says the same. */
function renamed(object: Component, uid: string): Component {
  if (!sameName(object.name, 'VCARD')) return mapEvents(object, (event) => mapProperties(event, 'UID', (property) => withValue(property, uid)));
  const version = firstProperty(object, 'VERSION')?.value.trim() === '4.0' ? '4.0' : '3.0';
  return mapProperties(object, 'UID', () => uidProperty(version, uid));
}

/** A group whose members are now the copies of those that the file names. */
function withMembers(card: Component, copies: ReadonlyMap<string, string>): Component {
  const change = (property: Property): Property => {
    const uid = copies.get(memberKey(property.value));
    return uid === undefined ? property : withValue(property, memberUri(uid));
  };
  return mapProperties(mapProperties(card, 'MEMBER', change), 'X-ADDRESSBOOKSERVER-MEMBER', change);
}

/**
 * The event marked so that the server tells nobody of it, now or later: the
 * attendees of a meeting that the user organises, else its organiser
 * (R-DATA-47, RFC 6638 section 7.1). The mark is CLIENT, not NONE: both
 * forbid the server to write, but SabreDAV, hence Baïkal, does so for NONE.
 * For the same reason a NONE of the file becomes CLIENT. When the server
 * would tell nobody anyway (`told` false), nothing else is marked: a user who
 * has not answered an invitation yet wants the answer to be sent.
 */
function unannounced(event: Component, me: readonly string[], told: boolean): Component {
  if (firstProperty(event, 'ORGANIZER') === undefined) return event;
  const mark = (property: Property): Property => {
    const agent = parameterValues(property, 'SCHEDULE-AGENT')[0]?.trim().toUpperCase() ?? 'SERVER';
    return agent === 'CLIENT' || (agent === 'SERVER' && !told) ? property : withParameter(property, 'SCHEDULE-AGENT', ['CLIENT']);
  };
  const own = ownAttendee(event, me);
  if (roleOf(event, me) !== 'organizer') return mapProperties(event, 'ORGANIZER', mark);
  return mapProperties(event, 'ATTENDEE', (property, index) => (index === own ? property : mark(property)));
}

/**
 * The stored event with what the file brings. A file that holds the event
 * itself takes its place, overrides included; one that holds only some of its
 * occurrences, as an invitation to a single one does, changes only these.
 */
function updated(object: Component, item: Component): Component {
  if (!sameName(item.name, 'VCALENDAR') || master(item) !== undefined || master(object) === undefined) return item;
  const occurrences = new Map(findComponents(item, 'VEVENT').map((event) => [recurrenceKey(event), event]));
  const zones = new Set(findComponents(object, 'VTIMEZONE').map((zone) => firstProperty(zone, 'TZID')?.value.trim()));
  const replaced = mapEvents(object, (event) => {
    const key = recurrenceKey(event);
    const newer = occurrences.get(key);
    occurrences.delete(key);
    return newer ?? event;
  });
  const missing = findComponents(item, 'VTIMEZONE').filter((zone) => !zones.has(firstProperty(zone, 'TZID')?.value.trim()));
  const first = replaced.children.findIndex((child) => child.kind === 'component');
  return { ...replaced, children: [...replaced.children.slice(0, first), ...missing, ...replaced.children.slice(first), ...occurrences.values()] };
}

export interface StepOptions {
  /** The user's addresses. */
  readonly me: readonly string[];
  readonly uid?: () => string;
}

/** The objects to write, one after the other: each is made when its turn comes. Groups follow the contacts they name. */
export function* importSteps(file: ImportFile, plan: ImportPlan, choices: ImportChoices, options: StepOptions): Generator<ImportStep> {
  const newUid = options.uid ?? (() => crypto.randomUUID());
  const chosen = chosenItems(plan, choices.policy);
  /** The new UIDs of what is copied, by the UID of the file. */
  const copies = new Map<string, string>();
  if (choices.policy === 'copy') {
    for (const index of chosen) if (plan.duplicates[index] !== undefined) copies.set(memberKey(file.items[index]?.uid ?? ''), newUid());
  }
  const ordered = [...chosen.filter((index) => file.items[index]?.group !== true), ...chosen.filter((index) => file.items[index]?.group === true)];
  for (const index of ordered) {
    const item = file.items[index];
    if (item === undefined) continue;
    const duplicate = plan.duplicates[index];
    const text = textOf(item, plan.version);
    const silent = !choices.notify && /^ORGANIZER[;:]/imu.test(text);
    const copy = duplicate === undefined ? undefined : copies.get(memberKey(item.uid));
    const over = duplicate !== undefined && choices.policy === 'update' ? duplicate.object : undefined;
    if (!silent && copy === undefined && over === undefined && !(item.group === true && copies.size > 0)) {
      yield { index, text, over: undefined };
      continue;
    }
    let object = parseComponent(text);
    if (over !== undefined) object = updated(parseComponent(over.text), object);
    if (copy !== undefined) object = renamed(object, copy);
    if (item.group === true) object = withMembers(object, copies);
    if (silent) object = mapEvents(object, (event) => unannounced(event, options.me, item.notified !== undefined));
    yield { index, text: serialise(object), over };
  }
}
