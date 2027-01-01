// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Events of a calendar object, and their occurrences over a range
// (R-DATA-24 to R-DATA-26). An object holds a master event, whose rules and
// dates give the recurrence set, and overrides, each of which replaces the
// occurrence its RECURRENCE-ID names (RFC 5545 section 3.8.4.4); an
// invitation to one occurrence may hold an override alone.

import type { Component, Property } from '../model/content-line.js';
import { findComponents, findProperties, firstProperty, parameterValues } from '../model/edit.js';
import { decodeText, splitValue } from '../model/text.js';
import { readShownAlarms, type ShownAlarm } from './alarms.js';
import { DAY_SECONDS, dayOfWall } from './civil.js';
import { expandRule } from './expand.js';
import { readAnswers } from './people.js';
import { parseRule, type RecurrenceRule } from './rule.js';
import { readDuration, readPeriod, readTime, type TimeValue } from './values.js';
import { ObjectZones, UTC, type Zone, type ZoneNames } from './zones.js';

/** What the user has to be told about an event's times, since they may be wrong or incomplete. */
export type EventIssue =
  /** A TZID that nothing defines: the time is shown as floating (R-DATA-30). */
  | 'unknown-zone'
  /** A recurrence rule that could not be read or expanded: only the first occurrence is shown. */
  | 'rule'
  /** More occurrences than are computed (R-SEC-24). */
  | 'incomplete';

/** How long an event lasts: `days` on the calendar, then exact seconds. */
export interface Span {
  readonly days: number;
  readonly seconds: number;
}

export type EventStatus = 'confirmed' | 'tentative' | 'cancelled';

/** What a calendar view shows of an event (R-ARCH-9); the rest is read when the event is opened. */
export interface EventSummary {
  readonly summary: string;
  readonly location: string;
  /** A CSS colour name (RFC 7986 section 5.9) or `#RRGGBB`. */
  readonly color: string | undefined;
  readonly status: EventStatus | undefined;
  /** TRANSP:TRANSPARENT: the event does not make its owner busy. */
  readonly transparent: boolean;
}

/** One VEVENT: a master, or an override. */
export interface EventVersion {
  /** Its position among the VEVENT components of the object. */
  readonly index: number;
  readonly summary: EventSummary;
  /** CATEGORIES, which a view does not show but an editor suggests (R-DATA-28). */
  readonly categories: readonly string[];
  readonly start: TimeValue;
  /** `undefined` for dates and floating times, which take the zone of the display (R-DATA-24). */
  readonly zone: Zone | undefined;
  readonly span: Span;
  /** The occurrence it replaces, for an override. */
  readonly recurrenceId: TimeValue | undefined;
  /** RANGE=THISANDFUTURE: the occurrences after it change with it. */
  readonly andFuture: boolean;
  /** Those to show the user when their time comes (5.1). */
  readonly alarms: readonly ShownAlarm[];
  /** What those invited answered, as `readAnswers` gives it. */
  readonly answers: ReadonlyMap<string, string>;
}

interface ExtraDate {
  readonly start: TimeValue;
  /** From a PERIOD; the master's otherwise. */
  readonly span: Span | undefined;
}

export interface EventSeries {
  readonly uid: string;
  readonly master: EventVersion | undefined;
  readonly overrides: readonly EventVersion[];
  readonly rules: readonly RecurrenceRule[];
  readonly dates: readonly ExtraDate[];
  readonly excluded: readonly TimeValue[];
  readonly issues: ReadonlySet<EventIssue>;
  readonly zones: ObjectZones;
}

/** An occurrence, in seconds: instants, or for an all-day event the wall times of midnight on its days. */
export interface SeriesOccurrence {
  /** Names the occurrence within its series: the start it has by the rule, in seconds. */
  readonly key: number;
  /** The same start as a wall time in the event's own zone: what RECURRENCE-ID and EXDATE name, whatever the zone of the display. */
  readonly original: number;
  readonly version: EventVersion;
  readonly allDay: boolean;
  readonly start: number;
  /** Excluded. */
  readonly end: number;
}

export interface SeriesRange {
  /** Instants. */
  readonly from: number;
  readonly to: number;
  /** The zone of the display: dates and floating times are read in it. */
  readonly display: Zone;
}

function timeOf(property: Property | undefined): TimeValue | undefined {
  return property === undefined ? undefined : readTime(property.value, parameterValues(property, 'TZID')[0]);
}

/** The span between two times, or `undefined` when the second precedes the first or cannot be compared. */
function spanBetween(start: TimeValue, end: TimeValue, zones: ObjectZones): Span | undefined {
  if (start.type === 'date' || end.type === 'date') {
    // A date and a time in one event: the days they touch (RFC 5545 wants the same type).
    if (start.type !== 'date') return { days: Math.max(0, dayOfWall(end.wall) - dayOfWall(start.wall)), seconds: 0 };
    return { days: Math.ceil((end.wall - start.wall) / DAY_SECONDS), seconds: 0 };
  }
  const startZone = zones.of(start) ?? UTC;
  // Without a zone of its own, the end is in that of the start.
  const endZone = zones.of(end) ?? startZone;
  return { days: 0, seconds: endZone.toInstant(end.wall) - startZone.toInstant(start.wall) };
}

/**
 * How long an event lasts. DTEND gives an exact duration and DURATION a
 * nominal one, the same for every occurrence (RFC 5545 section 3.8.5.3).
 * Without either, a date lasts a day and a time no time at all (section
 * 3.6.1); so does an event that would end before it starts.
 */
function readSpan(event: Component, start: TimeValue, zones: ObjectZones): Span {
  const end = timeOf(firstProperty(event, 'DTEND'));
  const duration = firstProperty(event, 'DURATION');
  let span: Span | undefined;
  if (end !== undefined) span = spanBetween(start, end, zones);
  else if (duration !== undefined) span = readDuration(duration.value);
  if (start.type === 'date') return { days: Math.max(1, (span?.days ?? 0) + Math.ceil((span?.seconds ?? 0) / DAY_SECONDS)), seconds: 0 };
  if (span === undefined || span.days * DAY_SECONDS + span.seconds < 0) return { days: 0, seconds: 0 };
  return span;
}

/** A COLOR: a CSS colour name, as the RFC wants, or the hexadecimal form some producers write. */
function readColor(value: string | undefined): string | undefined {
  const text = value?.trim().toLowerCase() ?? '';
  return /^(?:#[0-9a-f]{6}|[a-z]{3,24})$/u.test(text) ? text : undefined;
}

export function readSummary(event: Component): EventSummary {
  const text = (name: string): string => decodeText(firstProperty(event, name)?.value ?? '').trim();
  const status = text('STATUS').toLowerCase();
  return {
    summary: text('SUMMARY'),
    location: text('LOCATION'),
    color: readColor(firstProperty(event, 'COLOR')?.value),
    status: status === 'confirmed' || status === 'tentative' || status === 'cancelled' ? status : undefined,
    transparent: text('TRANSP').toUpperCase() === 'TRANSPARENT',
  };
}

/** The categories of an event, once each. */
export function readCategories(event: Component): readonly string[] {
  const names = findProperties(event, 'CATEGORIES').flatMap((property) => splitValue(property.value, ',').map((value) => decodeText(value).trim()));
  return [...new Set(names)].filter((name) => name !== '');
}

function readVersion(event: Component, index: number, zones: ObjectZones, issues: Set<EventIssue>): EventVersion | undefined {
  const start = timeOf(firstProperty(event, 'DTSTART'));
  if (start === undefined) return undefined;
  const zone = zones.of(start);
  if (zone === undefined && start.type === 'zoned') issues.add('unknown-zone');
  const identifier = firstProperty(event, 'RECURRENCE-ID');
  return {
    index,
    summary: readSummary(event),
    categories: readCategories(event),
    start,
    zone,
    span: readSpan(event, start, zones),
    recurrenceId: timeOf(identifier),
    andFuture: identifier !== undefined && parameterValues(identifier, 'RANGE').some((range) => range.toUpperCase() === 'THISANDFUTURE'),
    alarms: readShownAlarms(event),
    answers: readAnswers(event),
  };
}

/** The values of a list of dates, each with the zone that its property names. */
function datesIn(event: Component, name: 'RDATE' | 'EXDATE'): { readonly text: string; readonly tzid: string | undefined }[] {
  return findProperties(event, name).flatMap((property) => {
    const tzid = parameterValues(property, 'TZID')[0];
    return property.value.split(',').map((text) => ({ text, tzid }));
  });
}

function readRules(event: Component, issues: Set<EventIssue>): RecurrenceRule[] {
  return findProperties(event, 'RRULE').flatMap(({ value }) => {
    try {
      return [parseRule(value)];
    } catch {
      issues.add('rule');
      return [];
    }
  });
}

/** The dates added to a series: times, or periods with a length of their own. */
function readExtraDates(event: Component, zones: ObjectZones): ExtraDate[] {
  return datesIn(event, 'RDATE').flatMap(({ text, tzid }) => {
    const period = readPeriod(text, tzid);
    const start = period?.start ?? readTime(text, tzid);
    if (start === undefined) return [];
    return [{ start, span: period?.duration ?? (period?.end === undefined ? undefined : spanBetween(start, period.end, zones)) }];
  });
}

function readSeries(uid: string, events: readonly { readonly event: Component; readonly index: number }[], zones: ObjectZones): EventSeries | undefined {
  const issues = new Set<EventIssue>();
  const versions = events.flatMap(({ event, index }) => {
    const version = readVersion(event, index, zones, issues);
    return version === undefined ? [] : [{ event, version }];
  });
  const first = versions.find(({ version }) => version.recurrenceId === undefined);
  const overrides = versions.map(({ version }) => version).filter(({ recurrenceId }) => recurrenceId !== undefined);
  if (first === undefined) return overrides.length === 0 ? undefined : { uid, master: undefined, overrides, rules: [], dates: [], excluded: [], issues, zones };
  const { event, version: master } = first;
  return {
    uid,
    master,
    overrides,
    rules: readRules(event, issues),
    dates: readExtraDates(event, zones),
    excluded: datesIn(event, 'EXDATE').flatMap(({ text, tzid }) => readTime(text, tzid) ?? []),
    issues,
    zones,
  };
}

/**
 * The events of a calendar object, by UID: one series in an object resource
 * (RFC 4791 section 4.1), several in a feed. Events without a start that can
 * be read are left out.
 */
export function readEvents(calendar: Component, names: ZoneNames): EventSeries[] {
  const zones = new ObjectZones(names, calendar);
  const byUid = new Map<string, { event: Component; index: number }[]>();
  for (const [index, event] of findComponents(calendar, 'VEVENT').entries()) {
    const uid = firstProperty(event, 'UID')?.value.trim() ?? '';
    const events = byUid.get(uid);
    if (events === undefined) byUid.set(uid, [{ event, index }]);
    else events.push({ event, index });
  }
  return [...byUid].flatMap(([uid, events]) => readSeries(uid, events, zones) ?? []);
}

/** Whether the series has, or may have, more than one occurrence. */
export function isRecurring(series: EventSeries): boolean {
  return series.rules.length > 0 || series.dates.length > 0 || series.overrides.length > 0;
}

/** The end of a rule as a wall time of the event's zone, included. */
function untilWall({ until }: RecurrenceRule, dated: boolean, zone: Zone): number | undefined {
  if (until?.type === 'utc') return dated ? until.wall : zone.toWall(until.wall);
  // A date as the end of a series of times: that day is still in it.
  if (until?.type === 'date') return until.wall + (dated ? 0 : DAY_SECONDS - 1);
  return until?.wall;
}

/**
 * The recurrence set of a series, asked about the wall times of its own zone
 * (a floating series is its own): what an edit needs, which has no display.
 */
export class RecurrenceSet {
  readonly #series: EventSeries;
  readonly #zone: Zone;
  readonly #dated: boolean;
  readonly #start: number | undefined;

  constructor(series: EventSeries) {
    const reference = series.master ?? series.overrides[0];
    this.#series = series;
    this.#zone = reference?.zone ?? UTC;
    this.#dated = reference?.start.type === 'date';
    this.#start = series.master?.start.wall;
  }

  /** The start that a RECURRENCE-ID, an EXDATE or an RDATE names. */
  wallOf(value: TimeValue): number {
    if (this.#dated) return dayOfWall(value.wall) * DAY_SECONDS;
    if (value.type === 'floating') return value.wall;
    return this.#zone.toWall((this.#series.zones.of(value) ?? this.#zone).toInstant(value.wall));
  }

  #expand(from: number, to: number): { readonly walls: readonly number[]; readonly incomplete: boolean } {
    const start = this.#start;
    if (start === undefined) return { walls: [], incomplete: false };
    const walls = new Set<number>(this.#series.rules.length === 0 && start >= from && start < to ? [start] : []);
    let incomplete = false;
    for (const rule of this.#series.rules) {
      try {
        const found = expandRule(rule, start, { from, to, allDay: this.#dated, until: untilWall(rule, this.#dated, this.#zone) });
        for (const wall of found.walls) walls.add(wall);
        incomplete ||= found.incomplete;
      } catch {
        incomplete = true;
      }
    }
    return { walls: [...walls], incomplete };
  }

  /** Whether a rule, or the start of the event, gives an occurrence at `wall`. */
  byRule(wall: number): boolean {
    return this.#expand(wall, wall + 1).walls.length > 0;
  }

  /** Whether the set holds `wall`, before EXDATE. */
  holds(wall: number): boolean {
    return this.byRule(wall) || this.#series.dates.some(({ start }) => this.wallOf(start) === wall);
  }

  excludes(wall: number): boolean {
    return this.#series.excluded.some((value) => (value.type === 'date' && !this.#dated ? dayOfWall(value.wall) === dayOfWall(wall) : this.wallOf(value) === wall));
  }

  /** How many occurrences the rules give before `wall`, `undefined` when there are too many to count. */
  countBefore(wall: number): number | undefined {
    const { walls, incomplete } = this.#expand(this.#start ?? wall, wall);
    return incomplete ? undefined : walls.length;
  }

  /** Whether nothing of the set is at or after `wall`. */
  endsBefore(wall: number): boolean {
    const { overrides, dates } = this.#series;
    const { walls, incomplete } = this.#expand(wall, Number.MAX_SAFE_INTEGER);
    const named = [...dates.map(({ start }) => start), ...overrides.flatMap(({ recurrenceId }) => recurrenceId ?? [])];
    return walls.length === 0 && !incomplete && named.every((value) => this.wallOf(value) < wall);
  }

  /** Whether something is left to show once EXDATE has its way; `true` when it cannot be told. */
  remains(): boolean {
    const { overrides, rules, dates } = this.#series;
    if (overrides.some(({ recurrenceId }) => recurrenceId !== undefined && !this.excludes(this.wallOf(recurrenceId)))) return true;
    if (rules.some((rule) => rule.count === undefined && rule.until === undefined)) return true;
    const { walls, incomplete } = this.#expand(this.#start ?? 0, Number.MAX_SAFE_INTEGER);
    return incomplete || [...walls, ...dates.map(({ start }) => this.wallOf(start))].some((wall) => !this.excludes(wall));
  }
}

/** The end of an occurrence that starts at `start`, a wall time in `zone`. */
function endOf(start: number, span: Span, zone: Zone): number {
  return (span.days === 0 ? zone.toInstant(start) : zone.toInstant(start + span.days * DAY_SECONDS)) + span.seconds;
}

/** Whether an event is certainly out of a range, as most are: wall times and instants differ by less than a day. */
function isFar({ start, span }: EventVersion, repeats: boolean, range: SeriesRange): boolean {
  const last = start.wall + (span.days + 2) * DAY_SECONDS + span.seconds;
  return start.wall - 2 * DAY_SECONDS > range.to || (!repeats && last < range.from);
}

/**
 * The occurrences of a series that overlap a range, in no particular order,
 * and what the user has to be told about them.
 */
export function occurrencesOf(series: EventSeries, range: SeriesRange): { readonly occurrences: SeriesOccurrence[]; readonly issues: ReadonlySet<EventIssue> } {
  const { master, overrides } = series;
  const { display } = range;
  const issues = new Set(series.issues);
  const occurrences: SeriesOccurrence[] = [];
  const reference = master ?? overrides[0];
  if (reference === undefined) return { occurrences, issues };
  if (overrides.length === 0 && series.dates.length === 0 && isFar(reference, series.rules.length > 0, range)) return { occurrences, issues };
  const dated = reference.start.type === 'date';
  // The wall time of midnight stands for a date.
  const zoneOf = (version: EventVersion): Zone => (version.start.type === 'date' ? UTC : (version.zone ?? display));
  const zone = zoneOf(reference);
  const days = { from: display.toWall(range.from), to: display.toWall(range.to) };

  const add = (key: number, version: EventVersion, start: number, end: number): void => {
    const allDay = version.start.type === 'date';
    const { from, to } = allDay ? days : range;
    // An event without duration is in the range that holds its start.
    if (start < to && (end > from || (end === start && start >= from))) occurrences.push({ key, original: dated ? key : zone.toWall(key), version, allDay, start, end });
  };

  /** A time that names an occurrence, in the terms of the master's own starts. */
  const keyOf = (value: TimeValue): number => {
    if (dated) return dayOfWall(value.wall) * DAY_SECONDS;
    // A floating time in a series with a zone is taken in that zone.
    return (series.zones.of(value) ?? zone).toInstant(value.wall);
  };

  const replaced = new Set<number>();
  const futures: { readonly key: number; readonly version: EventVersion; readonly shift: number }[] = [];
  const excluded = new Set<number>();
  /** Days excluded whole, by an EXDATE that is a date in a series of times, which some producers write. */
  const excludedDays = new Set<number>();
  for (const value of series.excluded) {
    if (value.type === 'date' && !dated) excludedDays.add(dayOfWall(value.wall));
    else excluded.add(keyOf(value));
  }
  for (const version of overrides) {
    if (version.recurrenceId === undefined) continue;
    const key = keyOf(version.recurrenceId);
    if (excluded.has(key)) continue;
    replaced.add(key);
    const own = zoneOf(version);
    add(key, version, own.toInstant(version.start.wall), endOf(version.start.wall, version.span, own));
    if (version.andFuture) futures.push({ key, version, shift: own.toWall(own.toInstant(version.start.wall)) - own.toWall(key) });
  }
  if (master === undefined) return { occurrences, issues };
  futures.sort((a, b) => a.key - b.key);

  const emit = (wall: number, span: Span): void => {
    const start = zone.toInstant(wall);
    if (replaced.has(start) || excluded.has(start) || excludedDays.has(dayOfWall(wall))) return;
    replaced.add(start);
    const future = futures.findLast((item) => item.key < start);
    if (future === undefined) {
      add(start, master, start, endOf(wall, span, zone));
    } else {
      const own = zoneOf(future.version);
      const moved = own.toWall(start) + future.shift;
      add(start, future.version, own.toInstant(moved), endOf(moved, future.version.span, own));
    }
  };

  const extent = (span: Span): number => span.days * DAY_SECONDS + span.seconds;
  // Clocks differ by less than a day between zones and seasons, taken twice.
  const margin = 2 * DAY_SECONDS + Math.max(extent(master.span), 0, ...futures.map(({ version, shift }) => Math.abs(shift) + extent(version.span)));
  const bounds = { from: zone.toWall(range.from) - margin, to: zone.toWall(range.to) + margin, allDay: dated };
  if (series.rules.length === 0) emit(master.start.wall, master.span);
  for (const rule of series.rules) {
    try {
      const { walls, incomplete } = expandRule(rule, master.start.wall, { ...bounds, until: untilWall(rule, dated, zone) });
      if (incomplete) issues.add('incomplete');
      for (const wall of walls) emit(wall, master.span);
    } catch {
      issues.add('rule');
      emit(master.start.wall, master.span);
    }
  }
  for (const { start, span } of series.dates) emit(dated ? dayOfWall(start.wall) * DAY_SECONDS : zone.toWall(keyOf(start)), span ?? master.span);
  return { occurrences, issues };
}
