// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Editing an event (M6, R-DATA-25). An edit is about one event of an object,
 * and for one that repeats, about one of its occurrences, that one and those
 * that follow, or all of them:
 *
 * - *this*: the override of the occurrence, or one made from the master;
 * - *all*: the master, and with it the overrides wherever they say the same;
 * - *following*: the series is split in two, and the second half edited
 *   whole, as a series of its own.
 *
 * Each scope opens a VEVENT whose draft (`draft.ts`) the user edits.
 * Replayed on the base, the operations give the edited object; replayed on a
 * newer version from the server, they merge the edit into it or report the
 * conflicts (R-UX-2). Lines that no operation touches stay as received
 * (R-DATA-3).
 */

import { sameName, serialise, type Component, type Property } from '../model/content-line.js';
import { component, findComponents, findProperties, firstProperty, parameterValues, property as newProperty, withParameter, withValue } from '../model/edit.js';
import { matchItems } from '../model/match.js';
import { encodeText } from '../model/text.js';
import type { WriteStamp } from '../product.js';
import { addAlarm, changeAlarm, followStart, placedAlarms, putProperty, removeAlarm, setCategory, setField } from './apply.js';
import { DAY_SECONDS, dateTimeToWall, wallToDateTime } from './civil.js';
import { zoneDefinition } from './definition.js';
import {
  emptyDraft,
  eventOperations,
  readDraft,
  readStart,
  sameAlarm,
  sameValue,
  timeValue,
  type DraftAlarm,
  type DraftTime,
  type EventDraft,
  type EventOperation,
  type SingleField,
} from './draft.js';
import { withRuleEnd } from './pattern.js';
import { nameOrganizer, roleOf, sameAddress, setPerson, UNANSWERED, type CalendarUser, type DraftPerson } from './people.js';
import { isRecurring, readEvents, RecurrenceSet, type EventSeries, type EventVersion, type Span } from './series.js';
import { formatTime, readPeriod, readTime, type TimeValue } from './values.js';
import { UTC, zoneName, type ObjectZones, type ZoneNames } from './zones.js';

export type EditScope = 'this' | 'following' | 'all';

/** What an edit is about. */
export interface EventTarget {
  readonly uid: string;
  /** The start that the series gives the occurrence, `Occurrence.original`; `undefined` for the event as a whole. */
  readonly original: number | undefined;
  readonly scope: EditScope;
}

/** What reading an event takes. */
export interface EventContext {
  readonly names: ZoneNames;
  /** The user's own calendar addresses (R-DATA-29). */
  readonly me: readonly string[];
  /** Whom the events to which the user invites someone name as their organiser; `undefined` when nothing says it. */
  readonly organizer?: CalendarUser | undefined;
}

/** What writing an event takes. */
export interface EventWrite extends EventContext, WriteStamp {}

type FieldValues = { readonly [Field in SingleField]: EventDraft[Field] } & { readonly alarms: DraftAlarm; readonly people: DraftPerson };

/** An operation that the other version contradicts (R-UX-2). */
export type EventConflict = {
  [Field in keyof FieldValues]: {
    /** The operation's index in the list replayed. */
    readonly operation: number;
    readonly field: Field;
    /** `undefined` for an alarm or a person that the edit added. */
    readonly base: FieldValues[Field] | undefined;
    /** The edit's value; `undefined` for an alarm or a person that it removed. */
    readonly mine: FieldValues[Field] | undefined;
    /** The other version's value; `undefined` for an alarm or a person that it removed. */
    readonly theirs: FieldValues[Field] | undefined;
    /** Whether "keep both" applies. */
    readonly several: boolean;
  };
}[keyof FieldValues];

/** How the user settles a conflict (R-UX-4). */
export type EventChoice = 'mine' | 'theirs' | 'both';

export type ReplayedEvent =
  /** The event, or its occurrence, is no longer in this version. */
  | { readonly status: 'gone' }
  | {
      readonly status: 'replayed';
      readonly calendar: Component;
      /** The new object that holds the second half of a series that was split. */
      readonly created: Component | undefined;
      /** Conflicts without a choice; their operations were not applied. */
      readonly conflicts: readonly EventConflict[];
      /** Whether the object differs from the version replayed on. */
      readonly changed: boolean;
      /** Occurrences changed on their own that no longer fit the repetition, and went. */
      readonly dropped: number;
    };

/** One event of an object, found again after each change. */
interface Found {
  readonly calendar: Component;
  readonly series: EventSeries;
  readonly set: RecurrenceSet;
  /** All VEVENT components, which `EventVersion.index` counts. */
  readonly events: readonly Component[];
}

function find(calendar: Component, uid: string, names: ZoneNames): Found | undefined {
  const series = readEvents(calendar, names).find((item) => item.uid === uid);
  return series === undefined ? undefined : { calendar, series, set: new RecurrenceSet(series), events: findComponents(calendar, 'VEVENT') };
}

function overrideAt({ series, set }: Found, original: number): EventVersion | undefined {
  return series.overrides.find(({ recurrenceId }) => recurrenceId !== undefined && set.wallOf(recurrenceId) === original);
}

/** Replaces events of an object, or removes them (`undefined`), and adds others after them. */
function withEvents(calendar: Component, changes: ReadonlyMap<Component, Component | undefined>, added: readonly Component[] = []): Component {
  const last = calendar.children.findLastIndex((child) => child.kind === 'component' && sameName(child.name, 'VEVENT'));
  return {
    ...calendar,
    children: calendar.children.flatMap((child, index) => {
      const kept = child.kind === 'component' && changes.has(child) ? (changes.get(child) ?? []) : child;
      return [kept, index === last ? added : []].flat();
    }),
  };
}

/** A time as the series writes its own: RECURRENCE-ID, EXDATE and RDATE have the type and zone of DTSTART. */
function like(start: TimeValue, wall: number): TimeValue {
  return { ...start, wall };
}

function named(name: string, value: TimeValue): Property {
  const parameters = value.type === 'date' ? [{ name: 'VALUE', values: ['DATE'] }] : value.tzid === undefined ? [] : [{ name: 'TZID', values: [value.tzid] }];
  return newProperty(name, formatTime(value), { parameters });
}

function removeProperties(event: Component, names: readonly string[]): Component {
  return { ...event, children: event.children.filter((child) => child.kind !== 'property' || !names.some((name) => sameName(child.name, name))) };
}

/** What an override does not take from its master. */
const SERIES_PROPERTIES = ['RRULE', 'EXRULE', 'RDATE', 'EXDATE', 'RECURRENCE-ID'];

/** The event moved in time without any other change: its ends keep their form and their distance. */
function placedAt(event: Component, zones: ObjectZones, wall: number): Component {
  const start = readStart(event);
  if (start === undefined) return event;
  const result = putProperty(event, withValue(firstProperty(event, 'DTSTART') ?? newProperty('DTSTART', ''), formatTime(like(start, wall))));
  const written = firstProperty(event, 'DTEND');
  const end = written === undefined ? undefined : readTime(written.value, parameterValues(written, 'TZID')[0]);
  if (written === undefined || end === undefined) return result;
  // DTEND gives every occurrence the same exact duration (R-DATA-25).
  const zone = zones.of(start) ?? UTC;
  const endZone = zones.of(end) ?? zone;
  const shifted = start.type === 'date' || end.type === 'date' ? end.wall + wall - start.wall : endZone.toWall(endZone.toInstant(end.wall) - zone.toInstant(start.wall) + zone.toInstant(wall));
  return putProperty(result, withValue(written, formatTime(like(end, shifted))));
}

/** The event with the end that a span gives it. */
function lasting(event: Component, zones: ObjectZones, { days, seconds }: Span): Component {
  const start = readStart(event);
  if (start === undefined) return event;
  const zone = zones.of(start) ?? UTC;
  const end = zone.toWall(zone.toInstant(start.wall + days * DAY_SECONDS) + seconds);
  return putProperty(removeProperties(event, ['DTEND', 'DURATION']), named('DTEND', like(start, end)), 'DTSTART');
}

/** An override for an occurrence that has none, saying what its master says of it. */
function deriveOverride({ series, set, events }: Found, original: number): Component | undefined {
  const { master, zones } = series;
  if (master === undefined || !set.holds(original) || set.excludes(original)) return undefined;
  // A change of "this and future" occurrences, written by another client, holds here too.
  const future = series.overrides
    .filter((version) => version.andFuture && version.recurrenceId !== undefined && set.wallOf(version.recurrenceId) < original)
    .sort((a, b) => (a.recurrenceId?.wall ?? 0) - (b.recurrenceId?.wall ?? 0))
    .at(-1);
  const version = future ?? master;
  const event = events[version.index];
  if (event === undefined) return undefined;
  const shift = future?.recurrenceId === undefined ? 0 : future.start.wall - set.wallOf(future.recurrenceId);
  const placed = placedAt(removeProperties(event, SERIES_PROPERTIES), zones, original + shift);
  // A date given with a period has its own length (RFC 5545 section 3.8.5.2), where no rule gives it too.
  const own = future !== undefined || master.start.type === 'date' || set.byRule(original) ? undefined : series.dates.find(({ start }) => set.wallOf(start) === original)?.span;
  return insertBefore(own === undefined ? placed : lasting(placed, zones, own), 'DTSTART', named('RECURRENCE-ID', like(master.start, original)));
}

function insertBefore(event: Component, name: string, property: Property): Component {
  const at = event.children.findIndex((child) => child.kind === 'property' && sameName(child.name, name));
  return { ...event, children: event.children.toSpliced(Math.max(at, 0), 0, property) };
}

/**
 * The scopes that an edit of an occurrence may have. "Following" needs a
 * single rule that gives the occurrence, one that is not the first: before
 * it, there must be something to leave. There is none for an occurrence that
 * the event no longer has.
 */
export function editScopes(calendar: Component, uid: string, original: number | undefined, names: ZoneNames): readonly EditScope[] {
  const found = find(calendar, uid, names);
  if (found === undefined) return [];
  const { series, set } = found;
  if (series.master === undefined) return ['this'];
  if (!isRecurring(series) || original === undefined) return ['all'];
  if (set.excludes(original) || (overrideAt(found, original) === undefined && !set.holds(original))) return [];
  const [rule, ...others] = series.rules;
  const splits =
    rule !== undefined &&
    others.length === 0 &&
    series.issues.size === 0 &&
    !series.overrides.some(({ andFuture }) => andFuture) &&
    original > series.master.start.wall &&
    set.byRule(original) &&
    (rule.count === undefined || set.countBefore(original) !== undefined);
  return splits ? ['this', 'following', 'all'] : ['this', 'all'];
}

/** Whether an object holds something else than events and zones: it is then never written (R-DATA-22, R-DATA-23). */
export function isForeign(calendar: Component): boolean {
  return calendar.children.some((child) => child.kind === 'component' && !sameName(child.name, 'VEVENT') && !sameName(child.name, 'VTIMEZONE'));
}

/** Whether an object holds an event all of whose occurrences are before `original`, as the first half of a split does. */
export function endsBefore(calendar: Component, uid: string, original: number, names: ZoneNames): boolean {
  return find(calendar, uid, names)?.set.endsBefore(original) ?? false;
}

/** Keeps the values of the lists of dates of an event that pass; a list left as it was keeps its line. */
function filterDates(event: Component, name: 'EXDATE' | 'RDATE', keep: (value: TimeValue) => boolean): Component {
  return {
    ...event,
    children: event.children.flatMap((child) => {
      if (child.kind !== 'property' || !sameName(child.name, name)) return [child];
      const tzid = parameterValues(child, 'TZID')[0];
      const values = child.value.split(',');
      const kept = values.filter((text) => {
        const value = readPeriod(text, tzid)?.start ?? readTime(text, tzid);
        return value === undefined || keep(value);
      });
      return kept.length === values.length ? [child] : kept.length === 0 ? [] : [withValue(child, kept.join(','))];
    }),
  };
}

/** The master of a split series, with the dates and the rule of one side of the split. */
function half(master: Component, set: RecurrenceSet, side: (wall: number) => boolean, end: string | undefined): Component {
  let result = master;
  for (const name of ['RDATE', 'EXDATE'] as const) result = filterDates(result, name, (value) => side(set.wallOf(value)));
  const rule = firstProperty(result, 'RRULE');
  return rule === undefined || end === undefined ? result : putProperty(result, withValue(rule, withRuleEnd(rule.value, end)));
}

/** Events that an edit changed, each with what it was; `undefined` for a new one. */
type Origins = ReadonlyMap<Component, Component | undefined>;

interface Split {
  /** The series up to the split, in its own object. */
  readonly head: Component;
  /** The master in it, and what it was. */
  readonly headOrigin: Origins;
  /** The series from the split on, an object of its own with another UID. */
  readonly tail: Component;
}

function split(found: Found, original: number, uid: string): Split | undefined {
  const { calendar, series, set, events } = found;
  const { master, zones } = series;
  const [rule] = series.rules;
  const event = master === undefined ? undefined : events[master.index];
  if (master === undefined || event === undefined || rule === undefined || !set.byRule(original)) return undefined;
  const before = (wall: number): boolean => wall < original;
  const after = (wall: number): boolean => wall >= original;

  let headEnd: string;
  let tailEnd: string | undefined;
  if (rule.count === undefined) {
    // A second before the first occurrence that goes; UTC when the start has a zone (RFC 5545 section 3.3.10).
    const last = original - 1;
    const until: TimeValue =
      master.start.type === 'date'
        ? { type: 'date', wall: original - DAY_SECONDS, tzid: undefined }
        : master.start.type === 'floating'
          ? { type: 'floating', wall: last, tzid: undefined }
          : { type: 'utc', wall: (zones.of(master.start) ?? UTC).toInstant(original) - 1, tzid: undefined };
    headEnd = `UNTIL=${formatTime(until)}`;
  } else {
    const count = set.countBefore(original);
    if (count === undefined) return undefined;
    headEnd = `COUNT=${String(count)}`;
    tailEnd = `COUNT=${String(rule.count - count)}`;
  }

  const uidProperty = (item: Component): Component => putProperty(item, withValue(firstProperty(item, 'UID') ?? newProperty('UID', ''), encodeText(uid)));
  const headMaster = half(event, set, before, headEnd);
  const headChanges = new Map<Component, Component | undefined>([[event, headMaster]]);
  const tailEvents = [uidProperty(removeProperties(placedAt(half(event, set, after, tailEnd), zones, original), ['SEQUENCE']))];
  for (const version of series.overrides) {
    const override = events[version.index];
    if (override === undefined || version.recurrenceId === undefined || before(set.wallOf(version.recurrenceId))) continue;
    headChanges.set(override, undefined);
    tailEvents.push(uidProperty(removeProperties(override, ['SEQUENCE'])));
  }
  const others = calendar.children.filter((child) => child.kind === 'property' || sameName(child.name, 'VTIMEZONE'));
  return { head: withEvents(calendar, headChanges), headOrigin: new Map([[headMaster, event]]), tail: { ...calendar, children: [...others, ...tailEvents] } };
}

/** An event opened in a scope: the VEVENT to edit, and what the user sees of it. */
interface Opened {
  readonly found: Found;
  readonly event: Component;
  /** `event` was derived and is not in the object yet. */
  readonly derived: boolean;
  readonly draft: EventDraft;
  /** The series split in two, when the scope splits it. */
  readonly halves: Split | undefined;
}

function open(calendar: Component, target: EventTarget, splitUid: string, context: EventContext): Opened | undefined {
  const found = find(calendar, target.uid, context.names);
  if (found === undefined) return undefined;
  const { series, events, set } = found;
  const opened = (within: Found, event: Component | undefined, options: { derived?: boolean; halves?: Split } = {}): Opened | undefined => {
    const draft = event === undefined ? undefined : readDraft(event, within.series.zones, context.me);
    return event === undefined || draft === undefined ? undefined : { found: within, event, draft, derived: options.derived ?? false, halves: options.halves };
  };
  const { original, scope } = target;
  if (scope === 'all' || original === undefined) return series.master === undefined ? undefined : opened(found, events[series.master.index]);
  if (scope === 'this') {
    const override = overrideAt(found, original);
    // A deleted occurrence may have left its override behind.
    if (override !== undefined && !set.excludes(original)) {
      const event = events[override.index];
      const draft = opened(found, event);
      return draft === undefined ? undefined : { ...draft, draft: { ...draft.draft, repeat: { type: 'none' } } };
    }
    return opened(found, deriveOverride(found, original), { derived: true });
  }
  if (set.excludes(original)) return undefined;
  const halves = split(found, original, splitUid);
  const tail = halves === undefined ? undefined : find(halves.tail, splitUid, context.names);
  return halves === undefined || tail?.series.master === undefined ? undefined : opened(tail, tail.events[tail.series.master.index], { halves });
}

/** What an editor starts from, `undefined` when the event or the occurrence is not there. */
export function openDraft(calendar: Component, target: EventTarget, context: EventContext): EventDraft | undefined {
  return open(calendar, target, 'split', context)?.draft;
}

/** Whether an operation changes when an event takes place. */
function isTimed({ field }: EventOperation): boolean {
  return field === 'time' || field === 'repeat';
}

/** The operations to apply to a version, and the conflicts that stop some (R-UX-2). */
class Resolution {
  readonly #operations: readonly EventOperation[];
  readonly #base: EventDraft;
  readonly #theirs: EventDraft;
  /** The alarms of the other version, by the position of the same one in the base. */
  readonly #alarms: readonly (number | undefined)[];
  readonly resolved: EventOperation[] = [];
  readonly conflicts: EventConflict[] = [];

  constructor(operations: readonly EventOperation[], base: EventDraft, theirs: EventDraft, choices: ReadonlyMap<number, EventChoice>) {
    this.#operations = operations;
    this.#base = base;
    this.#theirs = theirs;
    this.#alarms = matchItems(base.alarms, theirs.alarms, sameAlarm);
    for (const [n, operation] of operations.entries()) {
      const choice = choices.get(n);
      // Given up, whatever the other version says by now.
      if (choice === 'theirs') continue;
      if (operation.kind === 'category') this.resolved.push(operation);
      else if (operation.kind === 'person') this.#person(operation, n, choice);
      else if (operation.kind === 'set') this.#field(operation, n, choice);
      else this.#alarm(operation, n, choice);
    }
  }

  #person(operation: EventOperation & { kind: 'person' }, n: number, choice: EventChoice | undefined): void {
    const { before, after } = operation;
    const current = this.#theirs.people.find(({ address }) => sameAddress(address, (before ?? after)?.address ?? ''));
    if (before === undefined || after === undefined) {
      // Invited on both sides, or on neither: nothing is left to do.
      if ((current === undefined) === (before === undefined)) this.resolved.push({ ...operation, before: current });
      return;
    }
    if (choice !== 'mine' && (current === undefined || this.#clash(before, after, current))) {
      this.conflicts.push({ operation: n, field: 'people', base: before, mine: after, theirs: current, several: false });
      return;
    }
    // What each side says of a person is compared apart: one may change the role while the other records an answer.
    const merged = current && { ...current, role: before.role === after.role ? current.role : after.role, answer: before.answer === after.answer ? current.answer : after.answer };
    this.resolved.push({ ...operation, before: current, after: merged ?? after });
  }

  #clash(before: DraftPerson, after: DraftPerson, current: DraftPerson): boolean {
    const clashing = (base: string, mine: string, other: string): boolean => mine !== base && other !== base && other !== mine;
    // Who is asked again is so whatever they answered meanwhile, to the former time.
    const asks = after.answer === UNANSWERED && this.#operations.some(isTimed);
    return clashing(before.role, after.role, current.role) || (clashing(before.answer, after.answer, current.answer) && !asks);
  }

  #field(operation: EventOperation & { kind: 'set' }, n: number, choice: EventChoice | undefined): void {
    const { field, before, after } = operation;
    const current = this.#theirs[field];
    if (sameValue(current, after)) return;
    if (sameValue(current, before) || choice === 'mine') {
      this.resolved.push({ ...operation, before: current } as EventOperation);
    } else if (choice === undefined) {
      // The value and its field go together, which the compiler does not see.
      this.conflicts.push({ operation: n, field, base: before, mine: after, theirs: current, several: false } as EventConflict);
    }
  }

  #alarm(operation: EventOperation & { kind: 'alarm' }, n: number, choice: EventChoice | undefined): void {
    const { ordinal, before, after } = operation;
    const among = (alarms: EventDraft['alarms'], sought: DraftAlarm): boolean => alarms.some((alarm) => sameAlarm(alarm, sought));
    if (ordinal === undefined) {
      // The same alarm added on both sides is added once.
      const added = after !== undefined && among(this.#theirs.alarms, after) && !among(this.#base.alarms, after);
      if (!added) this.resolved.push(operation);
      return;
    }
    const pair = this.#alarms[this.#base.alarms.findIndex(({ origin }) => origin === ordinal)];
    const current = pair === undefined ? undefined : this.#theirs.alarms[pair];
    const same = (a: DraftAlarm | undefined, b: DraftAlarm | undefined): boolean => (a === undefined || b === undefined ? a === b : sameAlarm(a, b));
    if (same(current, after)) return;
    const add: EventOperation = { ...operation, ordinal: undefined, before: undefined };
    if (choice === 'mine' || (current !== undefined && same(current, before))) {
      this.resolved.push(current === undefined ? add : { ...operation, ordinal: current.origin, before: current });
    } else if (choice !== 'both') {
      this.conflicts.push({ operation: n, field: 'alarms', base: before, mine: after, theirs: current, several: true });
    } else if (after !== undefined) {
      this.resolved.push(add);
    }
  }
}

/** Applies operations to one VEVENT, whose draft says what it holds. */
function applyTo(event: Component, draft: EventDraft, operations: readonly EventOperation[], zones: ObjectZones, { me, organizer }: EventContext): Component {
  // Alarms are found by their component, which other changes leave alone.
  const placed = placedAlarms(event, draft.alarms);
  let result = event;
  for (const operation of operations) {
    if (operation.kind === 'set') {
      result = setField(result, operation.field, operation.after, { before: draft[operation.field], zones, me });
    } else if (operation.kind === 'category') {
      result = setCategory(result, operation.value, operation.present);
    } else if (operation.kind === 'person') {
      result = setPerson(result, operation.before, operation.after, organizer);
    } else {
      const alarm = placed.find((item) => item.draft.origin === operation.ordinal);
      if (operation.ordinal === undefined && operation.after !== undefined) result = addAlarm(result, operation.after);
      else if (alarm !== undefined) result = operation.after === undefined ? removeAlarm(result, alarm) : changeAlarm(result, alarm, operation.after);
    }
  }
  return result;
}

/** The operations that hold for an override too: those on fields where it says what its master says. */
function inherited(operations: readonly EventOperation[], master: EventDraft, override: EventDraft): EventOperation[] {
  const sameAlarms = master.alarms.length === override.alarms.length && master.alarms.every((alarm, i) => override.alarms[i] !== undefined && sameAlarm(alarm, override.alarms[i]));
  const sameCategories = sameValue([...master.categories].sort(), [...override.categories].sort());
  return operations.flatMap((operation): EventOperation[] => {
    if (operation.kind === 'category') return operation.present ? (sameCategories ? [operation] : []) : [operation];
    if (operation.kind === 'person') {
      // Whoever is invited to all occurrences, or to none any more, is so to those changed on their own too.
      const { before, after } = operation;
      if (before === undefined || after === undefined) return [operation];
      const said = override.people.find(({ address }) => sameAddress(address, before.address));
      return said !== undefined && sameValue(said, before) ? [operation] : [];
    }
    if (operation.kind === 'alarm') {
      if (!sameAlarms) return [];
      const position = master.alarms.findIndex(({ origin }) => origin === operation.ordinal);
      return [operation.ordinal === undefined ? operation : { ...operation, ordinal: override.alarms[position]?.origin }];
    }
    if (operation.field === 'time' || operation.field === 'repeat') return [];
    return sameValue(master[operation.field], override[operation.field]) ? [operation] : [];
  });
}

function lengthOf(time: DraftTime): number {
  return dateTimeToWall(time.end) - dateTimeToWall(time.start);
}

/** A change of a series, as its occurrences changed on their own see it. */
interface SeriesChange {
  readonly operations: readonly EventOperation[];
  readonly context: EventContext;
  readonly set: RecurrenceSet;
  readonly zones: ObjectZones;
  /** What the master said, and what it says. */
  readonly before: EventDraft;
  readonly after: EventDraft;
  /** By how many seconds of wall time the start moved. */
  readonly shift: number;
}

/** The time of an occurrence that follows its series to `start`: with the length of its own, if it has one and can keep it. */
function timeAlong(own: DraftTime, before: DraftTime, after: DraftTime, start: number): DraftTime {
  const length = lengthOf(own) === lengthOf(before) ? lengthOf(after) : lengthOf(own);
  // A day has no hours.
  const fits = !after.allDay || (length > 0 && length % DAY_SECONDS === 0);
  return { ...after, start: wallToDateTime(start), end: wallToDateTime(start + (fits ? length : lengthOf(after))) };
}

/** An occurrence changed on its own once its series changed: the operations hold wherever it says what the master said. */
function alongSeries(override: Component, own: EventDraft, original: number, { operations, context, set, zones, before, after, shift }: SeriesChange): Component {
  const follows = own.time.allDay === before.time.allDay && set.wallOf(timeValue(own.time, 'start')) === original;
  // Those who are asked again answered to the time of the series, not to that of an occurrence which has its own.
  const stays = !follows && operations.some(isTimed);
  const theirs = inherited(operations, before, own).filter((operation) => !stays || operation.kind !== 'person' || operation.before === undefined || operation.after?.answer !== UNANSWERED);
  const result = applyTo(override, own, theirs, zones, context);
  if (!follows || sameValue(before.time, after.time)) return result;
  return setField(result, 'time', timeAlong(own.time, before.time, after.time, original + shift), { before: own.time, zones, me: context.me });
}

/** The overrides of occurrences that the new repetition does not give, and that the former one gave. */
function ungiven({ series, events, set }: Found, former: RecurrenceSet, shift: number, repeat: EventDraft['repeat']): Component[] {
  return series.overrides.flatMap(({ index, recurrenceId }) => {
    const override = events[index];
    if (override === undefined || recurrenceId === undefined) return [];
    const wall = set.wallOf(recurrenceId);
    return repeat.type === 'none' || (former.holds(wall - shift) && set.lacks(wall)) ? [override] : [];
  });
}

/** A master without the exceptions to occurrences that it does not give. */
function withoutIdleExceptions(master: Component, set: RecurrenceSet): Component {
  const kept = filterDates(master, 'EXDATE', (value) => !set.lacks(set.wallOf(value)));
  const same = kept.children.length === master.children.length && kept.children.every((child, i) => child === master.children[i]);
  return same ? master : kept;
}

/**
 * Applies operations to a whole series: to its master, and to the overrides
 * wherever they say what the master said, so that a title changed for all
 * occurrences also changes on the one that was only moved. When the start
 * moves, everything that names an occurrence by its start moves along:
 * RECURRENCE-ID, EXDATE and RDATE (R-DATA-25).
 */
function applyToSeries(
  { found, event, draft }: Opened,
  operations: readonly EventOperation[],
  context: EventContext,
): { readonly calendar: Component; readonly origins: Origins; readonly dropped: number } {
  const { calendar, series, set, events } = found;
  const { zones } = series;
  let master = applyTo(event, draft, operations, zones, context);
  const oldStart = readStart(event);
  const newStart = readStart(master);
  const newDraft = readDraft(master, zones, context.me);
  if (oldStart === undefined || newStart === undefined || newDraft === undefined) return { calendar, origins: new Map(), dropped: 0 };
  const moved = !sameValue(oldStart, newStart);
  const repeats = operations.some((operation) => operation.field === 'repeat');
  const shift = newStart.wall - oldStart.wall;
  if (moved) master = datesAlong(repeats ? master : followStart(master, oldStart, newStart, zones), set, oldStart, newStart);

  const changes = new Map<Component, Component | undefined>();
  const change: SeriesChange = { operations, context, set, zones, before: draft, after: newDraft, shift };
  for (const { index, recurrenceId } of series.overrides) {
    const override = events[index];
    const own = override === undefined ? undefined : readDraft(override, zones, context.me);
    if (override === undefined || own === undefined || recurrenceId === undefined) continue;
    const original = set.wallOf(recurrenceId);
    const along = alongSeries(override, own, original, change);
    const result = moved ? replaceNamed(along, 'RECURRENCE-ID', like(newStart, original + shift)) : along;
    if (result !== override) changes.set(override, result);
  }
  if (master !== event) changes.set(event, master);
  const edited = withEvents(calendar, changes);
  const origins = new Map([...changes].flatMap(([before, after]) => (after === undefined ? [] : [[after, before] as const])));

  // Occurrences that the new repetition does not give.
  const after = repeats || moved ? find(edited, series.uid, context.names) : undefined;
  if (after === undefined) return { calendar: edited, origins, dropped: 0 };
  const lost = ungiven(after, set, shift, newDraft.repeat);
  for (const override of lost) origins.delete(override);
  const replaced = new Map<Component, Component | undefined>(lost.map((override) => [override, undefined]));
  const current = after.series.master === undefined ? undefined : after.events[after.series.master.index];
  const kept = repeats && current !== undefined ? withoutIdleExceptions(current, after.set) : current;
  if (current !== undefined && kept !== undefined && kept !== current) {
    replaced.set(current, kept);
    origins.delete(current);
    origins.set(kept, event);
  }
  return { calendar: replaced.size === 0 ? edited : withEvents(edited, replaced), origins, dropped: lost.length };
}

/** Rewrites a property that names an occurrence, in the type and zone of the new start. */
function replaceNamed(event: Component, name: string, value: TimeValue): Component {
  const written = firstProperty(event, name);
  if (written === undefined) return event;
  return putProperty(event, retimed(written, value, formatTime(value)));
}

function retimed(property: Property, value: TimeValue, text: string): Property {
  const type = value.type === 'date' ? ['DATE'] : undefined;
  let result = property;
  if (parameterValues(result, 'TZID')[0] !== value.tzid) result = withParameter(result, 'TZID', value.tzid === undefined ? undefined : [value.tzid]);
  if (parameterValues(result, 'VALUE')[0]?.toUpperCase() !== type?.[0]) result = withParameter(result, 'VALUE', type);
  return withValue(result, text);
}

/** Moves the lists of dates of a master with its start. */
function datesAlong(master: Component, set: RecurrenceSet, before: TimeValue, after: TimeValue): Component {
  const shift = after.wall - before.wall;
  const renamed = (value: TimeValue): TimeValue => like(after, set.wallOf(value) + shift);
  return moveDates(moveDates(master, 'EXDATE', renamed, shift), 'RDATE', renamed, shift);
}

/** Moves the values of a list of dates with the start of the series; a period keeps its length. */
function moveDates(event: Component, name: 'EXDATE' | 'RDATE', renamed: (value: TimeValue) => TimeValue, shift: number): Component {
  return {
    ...event,
    children: event.children.map((child) => {
      if (child.kind !== 'property' || !sameName(child.name, name)) return child;
      const tzid = parameterValues(child, 'TZID')[0];
      let form: TimeValue | undefined;
      const periods = child.value.includes('/');
      const values = child.value.split(',').map((text) => {
        const period = readPeriod(text, tzid);
        const value = period?.start ?? readTime(text, tzid);
        if (value === undefined) return text;
        const start = renamed(value);
        form ??= start;
        if (period === undefined || start.type === 'date') return formatTime(start);
        const rest = text.slice(text.indexOf('/') + 1);
        return `${formatTime(start)}/${period.end === undefined ? rest : formatTime(like(period.end, period.end.wall + shift))}`;
      });
      if (form === undefined) return child;
      const property = retimed(child, form, values.join(','));
      return periods && form.type !== 'date' ? withParameter(property, 'VALUE', ['PERIOD']) : property;
    }),
  };
}

/** The properties whose change makes a new revision of an event (R-DATA-9, RFC 5546 section 2.1.4). */
const REVISED = ['DTSTART', 'DTEND', 'DURATION', 'RRULE', 'RDATE', 'EXDATE', 'STATUS'];

function revisionKey(event: Component): string {
  return REVISED.flatMap((name) => findProperties(event, name).map((property) => `${name};${parameterValues(property, 'TZID').join()}:${property.value}`)).join('\n');
}

/** The properties that every write maintains in an event it changes (R-DATA-9). */
function touch(event: Component, before: Component | undefined, { now, me }: EventWrite): Component {
  const time = formatTime({ type: 'utc', wall: Math.floor(now.getTime() / 1000) });
  const set = (target: Component, name: string, value: string): Component => putProperty(target, withValue(firstProperty(target, name) ?? newProperty(name, ''), value));
  let result = set(set(event, 'DTSTAMP', time), 'LAST-MODIFIED', time);
  if (before === undefined) result = set(result, 'CREATED', time);
  else if (revisionKey(before) !== revisionKey(event) && roleOf(event, me) === 'organizer') {
    const sequence = Number(firstProperty(event, 'SEQUENCE')?.value ?? 0);
    result = set(result, 'SEQUENCE', String(Number.isSafeInteger(sequence) && sequence >= 0 ? sequence + 1 : 1));
  }
  return result;
}

export function tzidsOf(event: Component): Set<string> {
  return new Set(['DTSTART', 'DTEND', 'RECURRENCE-ID', 'EXDATE', 'RDATE'].flatMap((name) => findProperties(event, name).flatMap((property) => parameterValues(property, 'TZID'))));
}

/** How many definitions of zones one write adds (R-SEC-24): an edit brings in one or two, and making each takes some milliseconds. */
const MOST_DEFINITIONS = 100;

/**
 * Finishes an object before it is written: the maintained properties of the
 * events that changed, the definitions of the zones that the edit brought in
 * (R-DATA-31), and PRODID (R-DATA-6).
 *
 * @param origins the events of `calendar` that have changed, with what they were
 */
function finish(calendar: Component, before: Component | undefined, origins: Origins, write: EventWrite): Component {
  const touched = new Map([...origins].map(([event, origin]) => [event, touch(event, origin, write)] as const));
  let result = withEvents(calendar, touched);
  const known = new Set(before === undefined ? [] : findComponents(before, 'VEVENT').flatMap((event) => [...tzidsOf(event)]));
  const defined = new Set(findComponents(result, 'VTIMEZONE').map(zoneName));
  const events = findComponents(result, 'VEVENT');
  const needed = new Set(events.flatMap((event) => [...tzidsOf(event)]).filter((tzid) => !known.has(tzid) && !defined.has(tzid.trim())));
  const start = needed.size === 0 ? 0 : events.reduce((least, event) => Math.min(least, readStart(event)?.wall ?? least), Number.POSITIVE_INFINITY);
  const definitions = [...needed].slice(0, MOST_DEFINITIONS).flatMap((tzid) => {
    const id = write.names.find(tzid)?.id;
    // A day earlier covers every zone.
    return id === undefined ? [] : [zoneDefinition(tzid, id, start - DAY_SECONDS, Math.floor(write.now.getTime() / 1000))];
  });
  const first = result.children.findIndex((child) => child.kind === 'component' && sameName(child.name, 'VEVENT'));
  if (definitions.length > 0) result = { ...result, children: [...result.children.slice(0, first), ...definitions, ...result.children.slice(first)] };
  const product = firstProperty(result, 'PRODID');
  return product === undefined ? insertBefore(result, 'VERSION', newProperty('PRODID', encodeText(write.product))) : putProperty(result, withValue(product, encodeText(write.product)));
}

/** Which event of an object this is, and which of its occurrences. */
function placeOf(event: Component): string {
  const occurrence = firstProperty(event, 'RECURRENCE-ID');
  return [firstProperty(event, 'UID')?.value.trim(), occurrence?.value, ...(occurrence === undefined ? [] : parameterValues(occurrence, 'TZID'))].join('\n');
}

/**
 * An earlier version of an object, in the place of `later`, which is gone
 * when undefined (R-UX-8). It is one more revision: whoever has seen the
 * change sees it taken back (R-DATA-9, RFC 5546 section 2.1.4).
 */
export function putBack(earlier: Component, later: Component | undefined, write: EventWrite): Component {
  const uidOf = (event: Component) => firstProperty(event, 'UID')?.value.trim();
  const sequence = (event: Component) => Number(firstProperty(event, 'SEQUENCE')?.value ?? 0);
  const events = findComponents(earlier, 'VEVENT');
  const places = new Set(events.map(placeOf));
  const left = later === undefined ? [] : findComponents(later, 'VEVENT');
  const replaced = new Map(left.map((event) => [placeOf(event), event] as const));
  // The occurrences that have had a version of their own only since: their series takes them back.
  const since = left.filter((event) => !places.has(placeOf(event)));
  const counted = new Map<Component, Component>();
  const origins = new Map<Component, Component>();
  for (const event of events) {
    const other = replaced.get(placeOf(event));
    const returned = firstProperty(event, 'RECURRENCE-ID') === undefined ? since.filter((version) => uidOf(version) === uidOf(event)) : [];
    if (other !== undefined && returned.length === 0 && serialise(other) === serialise(event)) continue;
    // Counted on from the last revision of them all.
    const last = [...returned, ...(other === undefined ? [] : [other])].reduce((latest, version) => (sequence(version) > sequence(latest) ? version : latest), event);
    const reached = last === event ? undefined : firstProperty(last, 'SEQUENCE');
    const revised = reached === undefined ? event : putProperty(event, reached);
    counted.set(event, revised);
    origins.set(revised, other === undefined || returned.length > 0 ? { ...event, children: [] } : other);
  }
  return finish(withEvents(earlier, counted), earlier, origins, write);
}

/** An edited object in which the organiser is named where they must be; `origins` as for `finish`. */
function organized(calendar: Component, uid: string, origins: Origins): { readonly calendar: Component; readonly origins: Origins } {
  const named = nameOrganizer(findComponents(calendar, 'VEVENT').filter((event) => firstProperty(event, 'UID')?.value.trim() === uid));
  if (named.size === 0) return { calendar, origins };
  const all = new Map(origins);
  for (const [event, result] of named) {
    all.set(result, all.get(event) ?? event);
    all.delete(event);
  }
  return { calendar: withEvents(calendar, named), origins: all };
}

/**
 * Replays an edit on `target` (R-UX-2): the base itself for a plain edit, or
 * the server's newer version after a failed precondition. An operation
 * applies when the other version left its field as the base had it; it is a
 * no-op when the other version made the same change; otherwise it is a
 * conflict, settled by `choices` (by operation index) or reported.
 *
 * @param splitUid the UID of the second half when the scope splits the series
 * @throws RangeError when the edit makes no event, such as one that ends before it starts
 */
export function replayEvent(
  base: Component,
  target: Component,
  edit: { readonly target: EventTarget; readonly operations: readonly EventOperation[]; readonly splitUid: string },
  write: EventWrite,
  choices: ReadonlyMap<number, EventChoice> = new Map(),
): ReplayedEvent {
  const theirs = open(target, edit.target, edit.splitUid, write);
  const from = base === target ? theirs : open(base, edit.target, edit.splitUid, write);
  if (theirs === undefined || from === undefined) return { status: 'gone' };
  const { resolved, conflicts } = new Resolution(edit.operations, from.draft, theirs.draft, choices);
  const unchanged = { status: 'replayed', calendar: target, created: undefined, conflicts, changed: false, dropped: 0 } as const;
  if (resolved.length === 0) return unchanged;
  const people = resolved.some(({ kind }) => kind === 'person');
  const invites = (calendar: Component, origins: Origins) => (people ? organized(calendar, theirs.found.series.uid, origins) : { calendar, origins });

  if (edit.target.scope === 'this' && edit.target.original !== undefined) {
    const { found, event, draft, derived } = theirs;
    const edited = applyTo(event, draft, resolved, found.series.zones, write);
    if (edited === event) return unchanged;
    const { calendar, origins } = invites(derived ? withEvents(target, new Map(), [edited]) : withEvents(target, new Map([[event, edited]])), new Map([[edited, event]]));
    return { ...unchanged, calendar: finish(calendar, target, origins, write), changed: true };
  }

  const applied = applyToSeries(theirs, resolved, write);
  const { dropped } = applied;
  if (applied.origins.size === 0 && dropped === 0) return unchanged;
  const { calendar, origins } = invites(applied.calendar, applied.origins);
  if (theirs.halves === undefined) return { ...unchanged, calendar: finish(calendar, target, origins, write), changed: true, dropped };
  const events = new Map(findComponents(calendar, 'VEVENT').map((event) => [event, undefined]));
  return {
    ...unchanged,
    calendar: finish(theirs.halves.head, target, theirs.halves.headOrigin, write),
    created: finish(calendar, target, events, write),
    changed: true,
    dropped,
  };
}

/** What is left of an object when an event, or some of its occurrences, are deleted. */
export type EventDeletion =
  /** Not there any more: nothing to delete. */
  | { readonly status: 'gone' }
  /** Nothing would be left: the object goes. */
  | { readonly status: 'object' }
  | { readonly status: 'write'; readonly calendar: Component };

/** Deletes an event, or the occurrences that the target names (R-DATA-25). */
export function deleteEvent(calendar: Component, target: EventTarget, write: EventWrite): EventDeletion {
  const found = find(calendar, target.uid, write.names);
  if (found === undefined) return { status: 'gone' };
  const { series, set, events } = found;
  const { original, scope } = target;
  const own = [series.master, ...series.overrides].flatMap((version) => (version === undefined ? [] : (events[version.index] ?? [])));
  const rest = (left: Component, changed: Origins): EventDeletion => {
    const remaining = find(left, target.uid, write.names);
    if (remaining?.set.remains() === true) return { status: 'write', calendar: finish(left, calendar, changed, write) };
    // An object that holds other events besides is not whole, and theirs are not ours to delete (R-PROTO-37).
    if (own.length === events.length) return { status: 'object' };
    return { status: 'write', calendar: finish(withEvents(calendar, new Map(own.map((event) => [event, undefined]))), calendar, new Map(), write) };
  };
  if (scope === 'all' || original === undefined) return rest(withEvents(calendar, new Map(own.map((event) => [event, undefined]))), new Map());

  if (scope === 'following') {
    const halves = set.excludes(original) ? undefined : split(found, original, target.uid);
    return halves === undefined ? { status: 'gone' } : rest(halves.head, halves.headOrigin);
  }
  const override = overrideAt(found, original);
  if (set.excludes(original) || (override === undefined && !set.holds(original))) return { status: 'gone' };
  const changes = new Map<Component, Component | undefined>();
  const component = override === undefined ? undefined : events[override.index];
  if (component !== undefined) changes.set(component, undefined);
  const master = series.master === undefined ? undefined : events[series.master.index];
  const start = series.master?.start;
  const changed = new Map<Component, Component | undefined>();
  if (master !== undefined && start !== undefined && set.holds(original)) {
    const at = master.children.findLastIndex((child) => child.kind === 'property' && ['DTSTART', 'RRULE', 'EXDATE'].some((name) => sameName(child.name, name)));
    const excluded = { ...master, children: master.children.toSpliced(at + 1, 0, named('EXDATE', like(start, original))) };
    changes.set(master, excluded);
    changed.set(excluded, master);
  }
  return rest(withEvents(calendar, changes), changed);
}

/** What a copy of an event leaves behind: its identity, its history, and the people invited to the other one. */
const NOT_COPIED = ['RECURRENCE-ID', 'UID', 'DTSTAMP', 'CREATED', 'LAST-MODIFIED', 'SEQUENCE', 'ORGANIZER', 'ATTENDEE', 'REQUEST-STATUS'];

export interface NewEventOptions extends EventWrite {
  /** A UUID from `crypto.randomUUID()` (R-DATA-5). */
  readonly uid: string;
  /**
   * The event that this one is a copy of: what the editor does not show is
   * copied too, except the invitations, which the copy would send again. A
   * series copied whole keeps its rule and its lists of dates as they are
   * written (R-DATA-26), unless the draft repeats otherwise; occurrences
   * changed on their own stay with the original.
   */
  readonly copyOf?: { readonly calendar: Component; readonly target: EventTarget } | undefined;
}

/** An object that holds a new event (R-DATA-5, R-DATA-6, R-DATA-31). */
export function newEvent(draft: EventDraft, options: NewEventOptions): Component {
  const { uid, copyOf } = options;
  const source = copyOf === undefined ? undefined : open(copyOf.calendar, copyOf.target, uid, options);
  const shell = component('VCALENDAR', [newProperty('VERSION', '2.0'), newProperty('PRODID', encodeText(options.product))]);
  // Definitions that the platform does not have come along.
  const definitions = source === undefined ? [] : findComponents(source.found.calendar, 'VTIMEZONE');
  const start = timeValue(draft.time, 'start');
  const repeats = source !== undefined && draft.repeat.type !== 'none' && sameValue(draft.repeat, source.draft.repeat);
  const copied =
    source === undefined
      ? []
      : removeProperties(source.event, repeats ? NOT_COPIED : [...NOT_COPIED, ...SERIES_PROPERTIES]).children.filter((child) => child.kind !== 'property' || parameterValues(child, 'MANAGED-ID').length === 0);
  let event = component('VEVENT', [newProperty('UID', encodeText(uid)), ...(copied.length === 0 ? [named('DTSTART', start)] : copied)]);
  // An empty calendar tells the zones: those of the platform, and those that come along.
  const zones = find({ ...shell, children: [...shell.children, ...definitions, event] }, uid, options.names)?.series.zones;
  if (zones === undefined) throw new RangeError('The event has no start');
  const time = { ...draft.time, end: draft.time.allDay ? draft.time.start.add({ days: 1 }) : draft.time.start, endZone: draft.time.startZone };
  const base = source === undefined ? emptyDraft(time) : { ...source.draft, participation: undefined, people: [], repeat: repeats ? draft.repeat : ({ type: 'none' } as const) };
  event = applyTo(event, base, eventOperations(base, { ...draft, participation: undefined }), zones, options);
  if (repeats) {
    const before = timeValue(source.draft.time, 'start');
    if (!sameValue(before, start)) event = datesAlong(followStart(event, before, start, zones), source.found.set, before, start);
  }
  const calendar = { ...shell, children: [...shell.children, ...definitions.filter((zone) => tzidsOf(event).has(zoneName(zone))), event] };
  return finish(calendar, undefined, new Map([[event, undefined]]), options);
}
