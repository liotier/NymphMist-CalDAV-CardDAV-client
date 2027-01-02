// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * An event as an editor shows it (R-DATA-28), and an edit as the list of
 * what it changed (R-UX-1). A draft holds the values of the editable fields
 * only; whatever else the event holds is not in it, hence never lost by an
 * edit: the operations are applied to the event itself (`edit.ts`).
 */

import type { Component } from '../model/content-line.js';
import { findComponents, findProperties, firstProperty, parameterValues } from '../model/edit.js';
import { decodeText } from '../model/text.js';
import { DAY_SECONDS, dateTimeToWall, wallToDateTime } from './civil.js';
import type { EventAlarm } from './alarms.js';
import { readDetails } from './details.js';
import { readPattern, type RepeatPattern } from './pattern.js';
import { ownAttendee, readPeople, sameAddress, UNANSWERED, type DraftPerson } from './people.js';
import { parseRule } from './rule.js';
import { readCategories } from './series.js';
import { readDuration, readTime, type TimeValue } from './values.js';
import { UTC, type ObjectZones, type Zone, type ZoneNames } from './zones.js';

/** What the times of an event refer to: a zone, by its TZID as written; UTC; or whatever zone the reader is in. */
export type DraftZone = { readonly type: 'floating' | 'utc' } | { readonly type: 'zoned'; readonly tzid: string };

/** When an event takes place, in its own zone or zones. */
export interface DraftTime {
  readonly allDay: boolean;
  /** For an all-day event, midnight on its first day. */
  readonly start: Temporal.PlainDateTime;
  /** Excluded; for an all-day event, midnight after its last day. */
  readonly end: Temporal.PlainDateTime;
  readonly startZone: DraftZone;
  readonly endZone: DraftZone;
}

/** How an event repeats. */
export type Repeat =
  | { readonly type: 'none' }
  | { readonly type: 'pattern'; readonly pattern: RepeatPattern }
  /** Rules that the editor does not offer, and lists of dates; `text` as written (R-DATA-26). */
  | { readonly type: 'custom'; readonly text: string };

export interface DraftAlarm {
  /** Its position among the alarms of the event; `undefined` for one that the edit adds. */
  readonly origin: number | undefined;
  /** ACTION: DISPLAY for a new one. */
  readonly action: string;
  readonly trigger: EventAlarm['trigger'];
}

export interface EventDraft {
  readonly summary: string;
  readonly location: string;
  readonly description: string;
  readonly url: string;
  /** The first conference (RFC 7986 section 5.11). */
  readonly conference: string;
  /** A CSS colour name; empty for that of the calendar. */
  readonly color: string;
  /** CLASS: PUBLIC, PRIVATE, CONFIDENTIAL or another. */
  readonly classification: string;
  /** Does not make its owner busy (TRANSP). */
  readonly transparent: boolean;
  /** STATUS, empty when the event has none. */
  readonly status: string;
  /** The user's own answer (PARTSTAT), `undefined` when they are not invited (R-DATA-29). */
  readonly participation: string | undefined;
  readonly time: DraftTime;
  /** Always `none` for one occurrence. */
  readonly repeat: Repeat;
  readonly categories: readonly string[];
  /** Those invited besides the user (R-DATA-29). */
  readonly people: readonly DraftPerson[];
  readonly alarms: readonly DraftAlarm[];
}

/** The fields that hold one value, replaced as a whole. The time is one: a start and an end changed apart would not fit. */
export const SINGLE_FIELDS = [
  'summary',
  'location',
  'description',
  'url',
  'conference',
  'color',
  'classification',
  'transparent',
  'status',
  'participation',
  'time',
  'repeat',
] as const satisfies readonly (keyof EventDraft)[];
export type SingleField = (typeof SINGLE_FIELDS)[number];

type SetOperation = {
  [Field in SingleField]: { readonly kind: 'set'; readonly field: Field; readonly before: EventDraft[Field]; readonly after: EventDraft[Field] };
}[SingleField];

/** What an edit did to one field, or to one item of a list (R-UX-1). */
export type EventOperation =
  | SetOperation
  | { readonly kind: 'category'; readonly field: 'categories'; readonly value: string; readonly present: boolean }
  | {
      readonly kind: 'person';
      readonly field: 'people';
      /** `undefined` for someone whom the edit invites. */
      readonly before: DraftPerson | undefined;
      /** `undefined` for someone no longer invited. */
      readonly after: DraftPerson | undefined;
    }
  | {
      readonly kind: 'alarm';
      readonly field: 'alarms';
      /** The alarm's position in the base; `undefined` for a new one. */
      readonly ordinal: number | undefined;
      readonly before: DraftAlarm | undefined;
      /** `undefined` for an alarm removed. */
      readonly after: DraftAlarm | undefined;
    };

/** Whether two values of drafts are the same: texts, numbers, dates, and lists and records of them. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (a instanceof Temporal.PlainDateTime) return b instanceof Temporal.PlainDateTime && a.equals(b);
  if (a instanceof Temporal.PlainDate) return b instanceof Temporal.PlainDate && a.equals(b);
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => sameValue(item, b[i]));
  }
  const other = new Map(Object.entries(b));
  const entries = Object.entries(a);
  return entries.length === other.size && entries.every(([key, value]) => other.has(key) && sameValue(value, other.get(key)));
}

/** Whether two alarms ring alike, wherever they stand. */
export function sameAlarm(a: DraftAlarm, b: DraftAlarm): boolean {
  return a.action === b.action && sameValue(a.trigger, b.trigger);
}

/** An empty event at a given time. */
export function emptyDraft(time: DraftTime): EventDraft {
  return {
    summary: '',
    location: '',
    description: '',
    url: '',
    conference: '',
    color: '',
    classification: 'PUBLIC',
    transparent: false,
    status: '',
    participation: undefined,
    time,
    repeat: { type: 'none' },
    categories: [],
    people: [],
    alarms: [],
  };
}

function zoneOf(value: TimeValue): DraftZone {
  if (value.type === 'zoned' && value.tzid !== undefined) return { type: 'zoned', tzid: value.tzid };
  return { type: value.type === 'utc' ? 'utc' : 'floating' };
}

/** The TimeValue of one end of a DraftTime. */
export function timeValue(time: DraftTime, end: 'start' | 'end'): TimeValue {
  const wall = dateTimeToWall(time[end]);
  const zone = end === 'start' ? time.startZone : time.endZone;
  if (time.allDay) return { type: 'date', wall, tzid: undefined };
  return zone.type === 'zoned' ? { type: 'zoned', wall, tzid: zone.tzid } : { type: zone.type, wall, tzid: undefined };
}

/**
 * Whether an event ends before it starts, or, for whole days, on the day it
 * starts at the latest: what a form asks before it saves, and what is
 * refused when the event is written. Instants are compared, within one zone
 * too: a time that its clocks skip comes after some that read later.
 */
export function endsTooEarly(time: DraftTime, zones: Pick<ZoneNames, 'find'>): boolean {
  const [start, end] = [timeValue(time, 'start'), timeValue(time, 'end')];
  if (time.allDay) return end.wall <= start.wall;
  const zone = zoneIn(zones, start) ?? UTC;
  return (zoneIn(zones, end) ?? zone).toInstant(end.wall) < zone.toInstant(start.wall);
}

/** The zone that a time is written in; `undefined` for a floating time and for a zone that is not known. */
function zoneIn(zones: Pick<ZoneNames, 'find'>, { type, tzid }: TimeValue): Zone | undefined {
  if (type === 'utc') return UTC;
  return tzid === undefined ? undefined : zones.find(tzid);
}

/**
 * The start and end on the wall clock of another zone, to show a user what
 * they mean there; `undefined` for whole days and floating times, which are
 * the same everywhere, and for zones that the platform does not know.
 */
export function wallClockIn(time: DraftTime, timeZone: string, names: ZoneNames): { readonly start: Temporal.PlainDateTime; readonly end: Temporal.PlainDateTime } | undefined {
  const there = names.find(timeZone);
  const convert = (end: 'start' | 'end'): Temporal.PlainDateTime | undefined => {
    const value = timeValue(time, end);
    const zone = zoneIn(names, value);
    return zone === undefined || there === undefined ? undefined : wallToDateTime(there.toWall(zone.toInstant(value.wall)));
  };
  const [start, end] = [convert('start'), convert('end')];
  return start === undefined || end === undefined ? undefined : { start, end };
}

/** The start of an event, `undefined` when it has none that can be read. */
export function readStart(event: Component): TimeValue | undefined {
  const start = firstProperty(event, 'DTSTART');
  return start === undefined ? undefined : readTime(start.value, parameterValues(start, 'TZID')[0]);
}

/**
 * The end that an event has without DTEND: after its DURATION, else a day
 * later for a date and at once for a time (RFC 5545 section 3.6.1).
 */
export function impliedEnd(event: Component, start: TimeValue, zones: ObjectZones): TimeValue {
  const written = firstProperty(event, 'DURATION');
  const duration = (written === undefined ? undefined : readDuration(written.value)) ?? { days: 0, seconds: 0 };
  if (start.type === 'date') {
    const days = Math.max(1, duration.days + Math.ceil(duration.seconds / DAY_SECONDS));
    return { ...start, wall: start.wall + days * DAY_SECONDS };
  }
  const zone = zones.of(start) ?? UTC;
  const wall = zone.toWall(zone.toInstant(start.wall + duration.days * DAY_SECONDS) + duration.seconds);
  return { ...start, wall: Math.max(wall, start.wall) };
}

/** When an event takes place, `undefined` when it has no start. */
export function readDraftTime(event: Component, zones: ObjectZones): DraftTime | undefined {
  const start = readStart(event);
  if (start === undefined) return undefined;
  const allDay = start.type === 'date';
  const written = firstProperty(event, 'DTEND');
  let end = written === undefined ? undefined : readTime(written.value, parameterValues(written, 'TZID')[0]);
  // An end of the other type, or before the start, says nothing.
  if (end !== undefined && ((end.type === 'date') !== allDay || (allDay && end.wall <= start.wall))) end = undefined;
  if (end !== undefined && !allDay && (zones.of(end) ?? UTC).toInstant(end.wall) < (zones.of(start) ?? UTC).toInstant(start.wall)) end = undefined;
  end ??= impliedEnd(event, start, zones);
  return { allDay, start: wallToDateTime(start.wall), end: wallToDateTime(end.wall), startZone: zoneOf(start), endZone: zoneOf(end) };
}

const REPEAT_PROPERTIES = ['RRULE', 'EXRULE', 'RDATE'] as const;

/** How a master repeats. */
export function readRepeat(event: Component, zones: ObjectZones): Repeat {
  const written = REPEAT_PROPERTIES.flatMap((name) => findProperties(event, name).map((property) => ({ name, value: property.value.trim() })));
  const [first] = written;
  if (first === undefined) return { type: 'none' };
  const start = readStart(event);
  if (written.length === 1 && first.name === 'RRULE' && start !== undefined) {
    try {
      const pattern = readPattern(parseRule(first.value), start, zones.of(start));
      if (pattern !== undefined) return { type: 'pattern', pattern };
    } catch {
      // A rule that cannot be read is kept like a custom one.
    }
  }
  return { type: 'custom', text: written.map(({ name, value }) => `${name}:${value}`).join('\n') };
}

/** The editable fields of an event, `undefined` when it has no start. */
export function readDraft(event: Component, zones: ObjectZones, me: readonly string[]): EventDraft | undefined {
  const time = readDraftTime(event, zones);
  if (time === undefined) return undefined;
  const text = (name: string): string => decodeText(firstProperty(event, name)?.value ?? '');
  const uri = (name: string): string => firstProperty(event, name)?.value.trim() ?? '';
  const own = findProperties(event, 'ATTENDEE')[ownAttendee(event, me)];
  return {
    summary: text('SUMMARY'),
    location: text('LOCATION'),
    description: text('DESCRIPTION'),
    url: uri('URL'),
    conference: uri('CONFERENCE'),
    color: uri('COLOR'),
    classification: uri('CLASS').toUpperCase() || 'PUBLIC',
    transparent: uri('TRANSP').toUpperCase() === 'TRANSPARENT',
    status: uri('STATUS').toUpperCase(),
    participation: own === undefined ? undefined : (parameterValues(own, 'PARTSTAT')[0]?.trim().toUpperCase() ?? 'NEEDS-ACTION'),
    time,
    repeat: readRepeat(event, zones),
    categories: readCategories(event),
    people: readPeople(event, me),
    alarms: readAlarms(event),
  };
}

/** The alarms that can be read, each with its position among all of them. */
function readAlarms(event: Component): DraftAlarm[] {
  return findComponents(event, 'VALARM').flatMap((alarm, origin) => {
    const [read] = readDetails({ ...event, children: [alarm] }).alarms;
    return read === undefined ? [] : [{ origin, action: read.action, trigger: read.trigger }];
  });
}

/**
 * The operations that turn one draft into another (R-UX-1); fields left as
 * they were give none.
 *
 * @throws RangeError if an alarm's origin names none of the base's, or one twice
 */
export function eventOperations(base: EventDraft, edited: EventDraft): EventOperation[] {
  const operations: EventOperation[] = [];
  for (const field of SINGLE_FIELDS) {
    const [before, after] = [base[field], edited[field]];
    // The compiler does not follow the field through the union.
    if (!sameValue(before, after)) operations.push({ kind: 'set', field, before, after } as SetOperation);
  }
  const wanted = [...new Set(edited.categories.map((category) => category.trim()))].filter((category) => category !== '');
  for (const value of base.categories) if (!wanted.includes(value)) operations.push({ kind: 'category', field: 'categories', value, present: false });
  for (const value of wanted) if (!base.categories.includes(value)) operations.push({ kind: 'category', field: 'categories', value, present: true });
  for (const before of base.people) if (!edited.people.some(({ address }) => sameAddress(address, before.address))) operations.push({ kind: 'person', field: 'people', before, after: undefined });
  for (const after of edited.people) {
    const before = base.people.find(({ address }) => sameAddress(address, after.address));
    if (before === undefined || before.role !== after.role || before.answer !== after.answer) operations.push({ kind: 'person', field: 'people', before, after });
  }
  const named = new Set<number>();
  for (const alarm of edited.alarms) {
    if (alarm.origin === undefined) {
      operations.push({ kind: 'alarm', field: 'alarms', ordinal: undefined, before: undefined, after: alarm });
      continue;
    }
    const before = base.alarms.find(({ origin }) => origin === alarm.origin);
    if (before === undefined || named.has(alarm.origin)) throw new RangeError(`The edit names alarm ${String(alarm.origin)}, which the event has not, or twice`);
    named.add(alarm.origin);
    if (!sameAlarm(before, alarm)) operations.push({ kind: 'alarm', field: 'alarms', ordinal: alarm.origin, before, after: alarm });
  }
  for (const before of base.alarms) {
    if (before.origin !== undefined && !named.has(before.origin)) operations.push({ kind: 'alarm', field: 'alarms', ordinal: before.origin, before, after: undefined });
  }
  return operations;
}

// ----- Answers and times (R-DATA-29) -----

/** Whether the later of two repetitions gives no date that the earlier did not: it only ends sooner. */
function endsSooner(before: Repeat, after: Repeat): boolean {
  if (before.type === 'none' || after.type === 'none') return after.type === 'none';
  if (before.type === 'custom' || after.type === 'custom') return false;
  const [one, other] = [before.pattern, after.pattern];
  if (!sameValue({ ...one, end: undefined }, { ...other, end: undefined })) return false;
  if (one.end.type === 'never') return true;
  if (one.end.type === 'count' && other.end.type === 'count') return other.end.count <= one.end.count;
  return one.end.type === 'until' && other.end.type === 'until' && Temporal.PlainDate.compare(other.end.day, one.end.day) <= 0;
}

/** Whether an edit gives an event other times, or more of them: what people answered was for those of `base`. */
export function isRescheduled(base: EventDraft, edited: EventDraft): boolean {
  return !sameValue(base.time, edited.time) || (!sameValue(base.repeat, edited.repeat) && !endsSooner(base.repeat, edited.repeat));
}

/**
 * An edited draft that asks people again once it is rescheduled, as a server
 * that schedules does (RFC 6638 section 3.2.8): the answers of `base` fall,
 * and come back should the edit return to its times. An answer that the user
 * notes afterwards stays.
 *
 * @param previous the edited draft before its last change
 */
export function askedAgain(base: EventDraft, previous: EventDraft, edited: EventDraft): EventDraft {
  const rescheduled = isRescheduled(base, edited);
  if (rescheduled === isRescheduled(base, previous)) return edited;
  const people = edited.people.map((person) => {
    const given = base.people.find(({ address }) => sameAddress(address, person.address))?.answer;
    if (given === undefined || given === UNANSWERED || person.answer !== (rescheduled ? given : UNANSWERED)) return person;
    return { ...person, answer: rescheduled ? UNANSWERED : given };
  });
  return { ...edited, people };
}
