// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Time zones: which rules a TZID stands for (R-DATA-30, ADR 0009), and the
// conversion of wall times to instants under them. Instants are seconds
// since 1970-01-01T00:00:00Z; wall times are those of civil.ts.
//
// A wall time that a clock change skips is read with the offset before the
// change, and one that occurs twice is the first of the two (RFC 5545
// section 3.3.5); Temporal calls this "compatible".

import type { Component } from '../model/content-line.js';
import { findComponents, findProperties, firstProperty } from '../model/edit.js';
import { decodeText } from '../model/text.js';
import { DAY_SECONDS, dayOf, wallOf, wallToDate } from './civil.js';
import { expandRule } from './expand.js';
import { parseRule, type RecurrenceRule } from './rule.js';
import { readOffset, readTime, type TimeValue } from './values.js';
import { WINDOWS_ZONES } from './windows-zones.js';

export interface Zone {
  /** The IANA name, when the platform's database gives the rules; `undefined` for a zone defined in the object. */
  readonly id: string | undefined;
  toInstant(wall: number): number;
  toWall(instant: number): number;
}

export const UTC: Zone = { id: 'UTC', toInstant: (wall) => wall, toWall: (instant) => instant };

/** The time between two changes of a zone's offset, in instants. */
interface Period {
  readonly from: number;
  /** Excluded. */
  readonly to: number;
  readonly offset: number;
}

/**
 * A zone of the platform's database, by a name it knows. A view converts
 * thousands of times that fall between the same few changes of offset: each
 * such period is asked of Temporal once.
 *
 * @throws RangeError when the platform does not know the zone
 */
export function platformZone(id: string): Zone {
  const at = (instant: number): Temporal.ZonedDateTime => Temporal.Instant.fromEpochMilliseconds(instant * 1000).toZonedDateTimeISO(id);
  const periods: Period[] = [];
  const holds = (period: Period, instant: number): boolean => instant >= period.from && instant < period.to;

  const periodAt = (instant: number): Period => {
    let period = periods.find((known) => holds(known, instant));
    if (period === undefined) {
      const next = at(instant).getTimeZoneTransition('next');
      // Strictly before the given time: a change at `instant` itself opens its period.
      const previous = at(instant + 1).getTimeZoneTransition('previous');
      period = {
        from: previous === null ? Number.NEGATIVE_INFINITY : previous.epochMilliseconds / 1000,
        to: next === null ? Number.POSITIVE_INFINITY : next.epochMilliseconds / 1000,
        offset: at(instant).offsetNanoseconds / 1e9,
      };
      periods.push(period);
    }
    return period;
  };
  // Checks the name.
  let last = periodAt(0);

  return {
    id,
    toInstant(wall) {
      // No offset reaches a day: the instant is this one or a later one.
      let period = holds(last, wall - DAY_SECONDS) ? last : periodAt(wall - DAY_SECONDS);
      for (;;) {
        last = period;
        const instant = wall - period.offset;
        // The first of two equal times is in the earlier period.
        if (instant < period.to) return instant;
        const next = periodAt(period.to);
        // Skipped by the change: read with the offset before it.
        if (wall - next.offset < next.from) return instant;
        period = next;
      }
    },
    toWall(instant) {
      if (!holds(last, instant)) last = periodAt(instant);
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

/** A zone defined by a VTIMEZONE (RFC 5545 section 3.6.5); `undefined` when no observance in it can be read. */
export function embeddedZone(definition: Component): Zone | undefined {
  const observances = [...findComponents(definition, 'STANDARD'), ...findComponents(definition, 'DAYLIGHT')].flatMap(
    (child) => readObservance(child) ?? [],
  );
  if (observances.length === 0) return undefined;
  const years = new Map<number, readonly Transition[]>();

  /** The last onset of an observance before a wall time, and those from there on until another. */
  const onsets = (observance: Observance, from: number, to: number): number[] => {
    const all = [observance.start, ...observance.dates];
    for (const rule of observance.rules) {
      // UNTIL is in UTC (RFC 5545 section 3.3.10).
      const until = rule.until === undefined ? undefined : rule.until.wall + (rule.until.type === 'utc' ? observance.from : 0);
      const within = (start: number, end: number): readonly number[] =>
        expandRule(rule, observance.start, { from: start, to: end, allDay: false, until }).walls;
      // Onsets recur every year in practice; a rule that ended is read whole.
      const near = within(from - 2 * 366 * DAY_SECONDS, to);
      all.push(...(near.length > 0 ? near : within(observance.start, from)));
    }
    const before = Math.max(...all.filter((wall) => wall < from), Number.NEGATIVE_INFINITY);
    return [...new Set(all)].filter((wall) => wall < to && wall >= before);
  };

  /** The transitions that matter for a year: those in it, and the last before it. */
  const transitions = (year: number): readonly Transition[] => {
    let list = years.get(year);
    if (list === undefined) {
      const from = wallOf(dayOf(year, 1, 1)) - 2 * DAY_SECONDS;
      const to = wallOf(dayOf(year + 1, 1, 1)) + 2 * DAY_SECONDS;
      list = observances
        .flatMap((observance) => onsets(observance, from, to).map((onset) => ({ onset, from: observance.from, to: observance.to })))
        .sort((a, b) => a.onset - a.from - (b.onset - b.from));
      years.set(year, list);
    }
    return list;
  };

  /** The offset before every onset: the "from" of the first. */
  const initial = [...observances].sort((a, b) => a.start - b.start)[0]?.from ?? 0;
  return {
    id: undefined,
    toInstant(wall) {
      let offset = initial;
      for (const { onset, from, to } of transitions(wallToDate(wall).year)) {
        // Within the hour that a change forward skips, the offset before the change still applies.
        if (wall >= onset + Math.max(0, to - from)) offset = to;
        else if (wall >= onset) offset = from;
      }
      return wall - offset;
    },
    toWall(instant) {
      let offset = initial;
      for (const { onset, from, to } of transitions(wallToDate(instant).year)) if (instant >= onset - from) offset = to;
      return instant + offset;
    },
  };
}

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
    this.#known.set(name, zone);
    return zone;
  }

  #resolve(name: string): Zone | undefined {
    const direct = this.#platform(name) ?? this.#platform(this.#windows.get(name.toLowerCase()) ?? '');
    if (direct !== undefined) return direct;
    // "/mozilla.org/20050126_1/Europe/Paris", "/freeassociation.sourceforge.net/Tzfile/Europe/Paris",
    // "tzone://Microsoft/Utc": the longest end that is a name.
    if (!name.startsWith('/') && !name.includes('://')) return undefined;
    const segments = name.split('/').slice(0, 12);
    for (let i = 1; i < segments.length; i++) {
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
  readonly #embedded = new Map<string, Zone | undefined>();

  constructor(names: ZoneNames, calendar: Component) {
    this.#names = names;
    this.#definitions = findComponents(calendar, 'VTIMEZONE');
  }

  /** The zone of a TZID, `undefined` when nothing defines it. */
  find(tzid: string): Zone | undefined {
    const zone = this.#names.find(tzid);
    if (zone !== undefined) return zone;
    if (!this.#embedded.has(tzid)) {
      const definition = this.#definitions.find((item) => zoneName(item) === tzid.trim());
      this.#embedded.set(tzid, definition === undefined ? undefined : embeddedZone(definition));
    }
    return this.#embedded.get(tzid);
  }

  /** The zone a value is written in; `undefined` for a date, a floating time, or a TZID that nothing defines. */
  of(value: TimeValue): Zone | undefined {
    if (value.type === 'utc') return UTC;
    return value.tzid === undefined ? undefined : this.find(value.tzid);
  }
}
