// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Time zones: which rules a TZID stands for (R-DATA-30, ADR 0009), and the
// conversion of wall times to instants under them. Instants are seconds
// since 1970-01-01T00:00:00Z; wall times are those of civil.ts.
//
// A wall time that a clock change skips is read with the offset before the
// change, and one that occurs twice is the first of the two (RFC 5545
// section 3.3.5); Temporal calls this "compatible".

import { firstIndex } from '../lists.js';
import type { Component } from '../model/content-line.js';
import { findComponents, findProperties, firstProperty } from '../model/edit.js';
import { decodeText } from '../model/text.js';
import { civilOf, DAY_SECONDS, dayOf, dayOfWall, wallOf } from './civil.js';
import { expandRule, type Expansion } from './expand.js';
import { parseRule, type RecurrenceRule } from './rule.js';
import { readOffset, readTime, type TimeValue } from './values.js';
import { WINDOWS_ZONES } from './windows-zones.js';
import { MAX_WORK, Work } from './work.js';

/**
 * The clocks of a place. Both conversions hold for any time, however far: an
 * event never fails for the date it names. Changes of the clocks that have to
 * be looked up for one count in `work`, if it is given (R-SEC-24).
 */
export interface Zone {
  /** The IANA name, when the platform's database gives the rules; `undefined` for a zone defined in the object. */
  readonly id: string | undefined;
  /** The definition asks for more changes of the clocks than are computed: times may be wrong (R-SEC-24). */
  readonly doubtful?: boolean;
  toInstant(wall: number, work?: Work): number;
  toWall(instant: number, work?: Work): number;
}

export const UTC: Zone = { id: 'UTC', toInstant: (wall) => wall, toWall: (instant) => instant };

/** The time between two changes of a zone's offset, in instants. */
interface Period {
  readonly from: number;
  /** Excluded. */
  readonly to: number;
  readonly offset: number;
}

/** Temporal knows instants up to 100 million days from 1970 on either side; a day less leaves room for the offset. */
const TEMPORAL_REACH = (100_000_000 - 1) * DAY_SECONDS;
/** What asking Temporal for a period counts for. */
const PERIOD_WORK = 50;

/**
 * A zone of the platform's database, by a name it knows. A view converts
 * thousands of times that fall between the same few changes of offset: each
 * such period is asked of Temporal once.
 *
 * @throws RangeError when the platform does not know the zone
 */
export function platformZone(id: string): Zone {
  const at = (instant: number): Temporal.ZonedDateTime => Temporal.Instant.fromEpochMilliseconds(instant * 1000).toZonedDateTimeISO(id);
  const offsetAt = (instant: number): number => at(instant).offsetNanoseconds / 1e9;
  /** Those asked for so far, in order: an event may have a date in each year until 9999. */
  const periods: Period[] = [];
  const holds = (period: Period, instant: number): boolean => instant >= period.from && instant < period.to;

  const read = (instant: number): Period => {
    // Beyond what Temporal knows, clocks keep the offset that they have there.
    if (instant < -TEMPORAL_REACH) return { from: Number.NEGATIVE_INFINITY, to: -TEMPORAL_REACH, offset: offsetAt(-TEMPORAL_REACH) };
    if (instant >= TEMPORAL_REACH) return { from: TEMPORAL_REACH, to: Number.POSITIVE_INFINITY, offset: offsetAt(TEMPORAL_REACH) };
    const next = at(instant).getTimeZoneTransition('next');
    // Strictly before the given time: a change at `instant` itself opens its period.
    const previous = at(instant + 1).getTimeZoneTransition('previous');
    return {
      from: previous === null ? -TEMPORAL_REACH : previous.epochMilliseconds / 1000,
      to: next === null ? TEMPORAL_REACH : next.epochMilliseconds / 1000,
      offset: offsetAt(instant),
    };
  };

  const periodAt = (instant: number, work?: Work): Period => {
    const index = firstIndex(periods, ({ to }) => to > instant);
    const known = periods[index];
    if (known !== undefined && holds(known, instant)) return known;
    work?.spend(PERIOD_WORK);
    const period = read(instant);
    periods.splice(index, 0, period);
    return period;
  };
  // Checks the name.
  let last = periodAt(0);

  return {
    id,
    toInstant(wall, work) {
      // No offset reaches a day: the instant is this one or a later one.
      let period = holds(last, wall - DAY_SECONDS) ? last : periodAt(wall - DAY_SECONDS, work);
      for (;;) {
        last = period;
        const instant = wall - period.offset;
        // The first of two equal times is in the earlier period. Nothing comes after the last one.
        if (instant < period.to || period.to === Number.POSITIVE_INFINITY) return instant;
        const next = periodAt(period.to, work);
        // Skipped by the change: read with the offset before it.
        if (wall - next.offset < next.from) return instant;
        period = next;
      }
    },
    toWall(instant, work) {
      if (!holds(last, instant)) last = periodAt(instant, work);
      return instant + last.offset;
    },
  };
}

/**
 * The name that a VTIMEZONE defines, as the times that use it give it. It is
 * a TEXT, whose commas some producers escape, while a parameter escapes
 * nothing (RFC 5545 sections 3.8.3.1 and 3.2.19).
 */
export function zoneName(definition: Component): string {
  return decodeText(firstProperty(definition, 'TZID')?.value ?? '').trim();
}

/** STANDARD or DAYLIGHT: from each onset on, clocks change from one offset to another. */
interface Observance {
  /** The first onset, a wall time under `from`. */
  readonly start: number;
  readonly from: number;
  readonly to: number;
  readonly rules: readonly RecurrenceRule[];
  readonly dates: readonly number[];
}

interface Transition {
  /** In wall time under `from`. */
  readonly onset: number;
  readonly from: number;
  readonly to: number;
}

function readObservance(target: Component): Observance | undefined {
  const start = readTime(firstProperty(target, 'DTSTART')?.value ?? '', undefined);
  const from = readOffset(firstProperty(target, 'TZOFFSETFROM')?.value ?? '');
  const to = readOffset(firstProperty(target, 'TZOFFSETTO')?.value ?? '');
  if (start === undefined || from === undefined || to === undefined) return undefined;
  const rules: RecurrenceRule[] = [];
  for (const property of findProperties(target, 'RRULE')) {
    try {
      rules.push(parseRule(property.value));
    } catch {
      // The first onset still holds.
    }
  }
  const dates = findProperties(target, 'RDATE').flatMap((property) =>
    property.value.split(',').flatMap((text) => readTime(text, undefined)?.wall ?? []),
  );
  return { start: start.wall, from, to, rules, dates };
}

/** What a year of a zone may cost (R-SEC-24): an ordinary one costs some hundreds. */
const YEAR_WORK = MAX_WORK / 10;
/** More than any place ever changed its clocks, since there are any: a definition that lists more is none. */
const MAX_CHANGES = 2_000;
/** And within one year: what comes after is left out. */
const MAX_CHANGES_A_YEAR = 100;

/**
 * A zone defined by a VTIMEZONE (RFC 5545 section 3.6.5); `undefined` when no
 * observance in it can be read, or too many.
 *
 * @param own what counts the years asked for by who gives no count: when it is spent, they have the first offset of the zone
 */
export function embeddedZone(definition: Component, own = new Work()): Zone | undefined {
  const observances = [...findComponents(definition, 'STANDARD'), ...findComponents(definition, 'DAYLIGHT')].flatMap(
    (child) => readObservance(child) ?? [],
  );
  const listed = observances.reduce((count, { rules, dates }) => count + 1 + rules.length + dates.length, 0);
  if (observances.length === 0 || listed > MAX_CHANGES) return undefined;
  const years = new Map<number, readonly Transition[]>();
  /** The last onset of each rule that has ended, which every later year asks for. */
  const lasts = new Map<RecurrenceRule, number>();
  let doubtful = false;

  /** The last onset of an observance before a wall time, and those from there on until another. */
  const onsets = (observance: Observance, from: number, to: number, work: Work): Iterable<number> => {
    const within = new Set<number>();
    let before = Number.NEGATIVE_INFINITY;
    const add = (walls: Iterable<number>): void => {
      for (const wall of walls) {
        if (wall < from) before = Math.max(before, wall);
        else if (wall < to) within.add(wall);
      }
    };
    add([observance.start]);
    add(observance.dates);
    for (const rule of observance.rules) {
      // UNTIL is in UTC (RFC 5545 section 3.3.10).
      const until = rule.until === undefined ? undefined : rule.until.wall + (rule.until.type === 'utc' ? observance.from : 0);
      const expand = (start: number, end: number): Expansion => {
        const expansion = expandRule(rule, observance.start, { from: start, to: end, allDay: false, until, work });
        doubtful ||= expansion.incomplete;
        return expansion;
      };
      if (until !== undefined && until < from) {
        let last = lasts.get(rule);
        if (last === undefined) {
          const { walls, incomplete } = expand(observance.start, from);
          last = walls.reduce((a, b) => Math.max(a, b), Number.NEGATIVE_INFINITY);
          if (!incomplete) lasts.set(rule, last);
        }
        add([last]);
      } else {
        // Onsets recur every year in practice.
        const near = expand(from - 2 * 366 * DAY_SECONDS, to).walls;
        add(near.length > 0 ? near : expand(observance.start, from).walls);
      }
    }
    if (before !== Number.NEGATIVE_INFINITY) within.add(before);
    return within;
  };

  /** The transitions that matter for a year: those in it, and the last before it. */
  const transitions = (year: number, work: Work | undefined): readonly Transition[] => {
    const known = years.get(year);
    if (known !== undefined) return known;
    work?.spend(listed);
    if (work === undefined && !own.allows(listed)) {
      doubtful = true;
      return [];
    }
    const from = wallOf(dayOf(year, 1, 1)) - 2 * DAY_SECONDS;
    const to = wallOf(dayOf(year + 1, 1, 1)) + 2 * DAY_SECONDS;
    const allowed = new Work(YEAR_WORK);
    const all = observances
      .flatMap((observance) => [...onsets(observance, from, to, allowed)].map((onset) => ({ onset, from: observance.from, to: observance.to })))
      .sort((a, b) => a.onset - a.from - (b.onset - b.from));
    // Each has the last word until the next.
    const first = Math.max(0, all.findLastIndex(({ onset }) => onset < from));
    const list = all.slice(first, first + MAX_CHANGES_A_YEAR);
    doubtful ||= first + list.length < all.length;
    years.set(year, list);
    // Once it is known, it is given: who has no work left is told for the next one.
    (work ?? own).allows(allowed.spent);
    return list;
  };

  /** The offset before every onset: the "from" of the first. */
  const initial = observances.reduce((first, other) => (other.start < first.start ? other : first)).from;
  const yearOf = (time: number): number => civilOf(dayOfWall(time)).year;
  return {
    id: undefined,
    get doubtful() {
      return doubtful;
    },
    toInstant(wall, work) {
      let offset = initial;
      for (const { onset, from, to } of transitions(yearOf(wall), work)) {
        // Within the hour that a change forward skips, the offset before the change still applies.
        if (wall >= onset + Math.max(0, to - from)) offset = to;
        else if (wall >= onset) offset = from;
      }
      return wall - offset;
    },
    toWall(instant, work) {
      let offset = initial;
      for (const { onset, from, to } of transitions(yearOf(instant), work)) if (instant >= onset - from) offset = to;
      return instant + offset;
    },
  };
}

/** The names of the platform have three parts at most, as "America/Argentina/Buenos_Aires" does. */
const NAME_PARTS = 3;
/** How many names are remembered, known or not: a file may make one up for each of its events. */
const MOST_NAMES = 1_000;
/** How many zones one object may name: there are not as many on Earth. */
const MOST_ZONES = 1_000;

/**
 * The names the platform knows. One instance serves many objects, so that
 * each name is tried once.
 */
export class ZoneNames {
  readonly #known = new Map<string, Zone | undefined>();
  readonly #windows = new Map(WINDOWS_ZONES.map(([name, id]) => [name.toLowerCase(), id]));

  /** The platform's zone for a TZID: an IANA name, a Windows name, or a legacy prefix before an IANA name (R-DATA-30). */
  find(tzid: string): Zone | undefined {
    const name = tzid.trim();
    const known = this.#known.get(name);
    if (known !== undefined || this.#known.has(name)) return known;
    const zone = this.#resolve(name);
    if (this.#known.size >= MOST_NAMES) this.#known.clear();
    this.#known.set(name, zone);
    return zone;
  }

  #resolve(name: string): Zone | undefined {
    const direct = this.#platform(name) ?? this.#platform(this.#windows.get(name.toLowerCase()) ?? '');
    if (direct !== undefined) return direct;
    // "/mozilla.org/20050126_1/Europe/Paris", "/freeassociation.sourceforge.net/Tzfile/Europe/Paris",
    // "tzone://Microsoft/Utc": the longest end that is a name.
    if (!name.startsWith('/') && !name.includes('://')) return undefined;
    const segments = name.split('/').slice(1).slice(-NAME_PARTS);
    for (let i = 0; i < segments.length; i++) {
      const zone = this.#platform(segments.slice(i).join('/'));
      if (zone !== undefined) return zone;
    }
    return undefined;
  }

  #platform(name: string): Zone | undefined {
    if (name === '' || name.length > 64) return undefined;
    try {
      // Temporal would also take a whole date-time with a zone in it; Intl takes names only.
      return platformZone(new Intl.DateTimeFormat('en', { timeZone: name }).resolvedOptions().timeZone === 'UTC' ? 'UTC' : name);
    } catch {
      return undefined;
    }
  }
}

/** The zones of one object: the platform's, then its own VTIMEZONE components (R-DATA-30). */
export class ObjectZones {
  readonly #names: ZoneNames;
  readonly #definitions: readonly Component[];
  /** The same by their names, made when one is first needed: the platform knows nearly all of them. */
  #named: ReadonlyMap<string, Component> | undefined;
  readonly #found = new Map<string, Zone | undefined>();
  /** What reading and editing the object may cost to all of its definitions together: some hundreds of years. */
  readonly #work = new Work();

  constructor(names: ZoneNames, calendar: Component) {
    this.#names = names;
    this.#definitions = findComponents(calendar, 'VTIMEZONE');
  }

  /** The zone of a TZID, `undefined` when nothing defines it. */
  find(tzid: string): Zone | undefined {
    const known = this.#found.get(tzid);
    if (known !== undefined || this.#found.has(tzid) || this.#found.size >= MOST_ZONES) return known;
    const zone = this.#names.find(tzid) ?? this.#defined(tzid.trim());
    this.#found.set(tzid, zone);
    return zone;
  }

  #defined(name: string): Zone | undefined {
    // Of two definitions of one name, the first counts.
    this.#named ??= new Map(this.#definitions.toReversed().map((definition) => [zoneName(definition), definition]));
    const definition = this.#named.get(name);
    return definition === undefined ? undefined : embeddedZone(definition, this.#work);
  }

  /** The zone a value is written in; `undefined` for a date, a floating time, or a TZID that nothing defines. */
  of(value: TimeValue): Zone | undefined {
    if (value.type === 'utc') return UTC;
    return value.tzid === undefined ? undefined : this.find(value.tzid);
  }
}
