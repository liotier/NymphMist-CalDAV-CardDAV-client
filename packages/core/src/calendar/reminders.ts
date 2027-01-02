// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// When the alarms of an event ring for its occurrences (5.1).

import type { ShownAlarm } from './alarms.js';
import { DAY_SECONDS } from './civil.js';
import { nearestOccurrences } from './search.js';
import { ownAnswer } from './people.js';
import { extentOf, occurrencesOf, type EventSeries, type EventVersion, type SeriesOccurrence, type SeriesRange } from './series.js';
import type { DurationValue, TimeValue } from './values.js';
import { OutOfWork, Work } from './work.js';
import type { Zone } from './zones.js';

/** An alarm of an occurrence, and the instant when it rings, in seconds. */
export interface OccurrenceAlarm {
  readonly at: number;
  readonly occurrence: SeriesOccurrence;
}

/** When an alarm set by a duration rings: days on the clocks of the event, then exact seconds (RFC 5545 section 3.3.6). */
function ringsAt({ version, allDay, start, end }: SeriesOccurrence, to: 'start' | 'end', { days, seconds }: DurationValue, display: Zone, work: Work): number {
  const from = to === 'start' ? start : end;
  // Midnight of an all-day event is that of the user's clock (RFC 5545 section 3.8.6.3).
  if (allDay) return display.toInstant(from + days * DAY_SECONDS, work) + seconds;
  const zone = version.zone ?? display;
  return (days === 0 ? from : zone.toInstant(zone.toWall(from, work) + days * DAY_SECONDS, work)) + seconds;
}

/**
 * Where to look for the occurrences whose alarms may ring in a range: as far
 * from it as each alarm is from its event, and not in all that lies between
 * two alarms, which may be centuries (R-SEC-24). Ranges that meet are one.
 */
function rangesAround({ from, to }: Pick<SeriesRange, 'from' | 'to'>, versions: readonly EventVersion[]): { readonly from: number; readonly to: number }[] {
  const offsets = new Set(versions.flatMap(({ alarms }) => alarms.flatMap(({ trigger }) => (trigger.kind === 'relative' ? [extentOf(trigger.offset)] : []))));
  const ranges: { from: number; to: number }[] = [];
  // Clocks differ by less than a day between zones and seasons.
  for (const offset of [...offsets].sort((a, b) => b - a)) {
    const last = ranges.at(-1);
    const next = { from: from - offset - DAY_SECONDS, to: to - offset + DAY_SECONDS };
    if (last !== undefined && next.from <= last.to) last.to = next.to;
    else ranges.push(next);
  }
  return ranges;
}

/**
 * The alarms of a series that ring in a range of instants and that the user
 * has not seen. Those of a cancelled event do not ring, nor those of one
 * that the user, whose addresses are `me`, declined. A repetition (REPEAT)
 * is not a second alarm: what is shown stays until the user answers. All of
 * it draws on `work`: when it is spent, those found until then ring
 * (R-SEC-24).
 */
export function alarmsOf(series: EventSeries, range: SeriesRange, me: readonly string[] = [], work = new Work()): OccurrenceAlarm[] {
  const versions = [...(series.master === undefined ? [] : [series.master]), ...series.overrides].filter(
    ({ alarms, summary, answers }) => alarms.length > 0 && summary.status !== 'cancelled' && ownAnswer(answers, me) !== 'DECLINED',
  );
  const found: OccurrenceAlarm[] = [];
  try {
    if (versions.length > 0) collectAlarms(series, versions, range, work, found);
  } catch (error) {
    if (!(error instanceof OutOfWork)) throw error;
  }
  return found;
}

/** @throws OutOfWork when more is asked than is computed */
function collectAlarms(series: EventSeries, versions: readonly EventVersion[], { from, to, display }: SeriesRange, work: Work, found: OccurrenceAlarm[]): void {
  const add = (at: number, occurrence: SeriesOccurrence, { acknowledged }: ShownAlarm): void => {
    if (at >= from && at < to && (acknowledged === undefined || acknowledged < at)) found.push({ at, occurrence });
  };

  const own = new Set(versions);
  // A long event may be in two of the ranges.
  const seen = new Set<number>();
  for (const range of rangesAround({ from, to }, versions)) {
    for (const occurrence of occurrencesOf(series, { ...range, display }, work).occurrences) {
      if (!own.has(occurrence.version) || seen.has(occurrence.key)) continue;
      seen.add(occurrence.key);
      for (const alarm of occurrence.version.alarms) {
        work.spend();
        if (alarm.trigger.kind === 'relative') add(ringsAt(occurrence, alarm.trigger.to, alarm.trigger.offset, display, work), occurrence, alarm);
      }
    }
  }

  // An instant rings once, for the occurrence that comes next.
  for (const version of versions) {
    for (const alarm of version.alarms) {
      if (alarm.trigger.kind !== 'absolute') continue;
      const at = instantOf(alarm.trigger.at, display);
      if (at < from || at >= to) continue;
      work.spend();
      const { coming, past } = nearestOccurrences(series, at, display, (other) => other === version, work);
      const occurrence = coming[0] ?? past[0];
      if (occurrence !== undefined) add(at, occurrence, alarm);
    }
  }
}

/** RFC 5545 wants the instant of an alarm in UTC; another time is taken on the user's clock. */
function instantOf(value: TimeValue, display: Zone): number {
  return value.type === 'utc' ? value.wall : display.toInstant(value.wall);
}
