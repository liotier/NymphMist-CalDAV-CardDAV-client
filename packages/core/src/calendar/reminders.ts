// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// When the alarms of an event ring for its occurrences (5.1).

import type { ShownAlarm } from './alarms.js';
import { DAY_SECONDS } from './civil.js';
import { nearestOccurrences } from './search.js';
import { ownAnswer } from './people.js';
import { occurrencesOf, type EventSeries, type EventVersion, type SeriesOccurrence, type SeriesRange } from './series.js';
import type { DurationValue, TimeValue } from './values.js';
import type { Zone } from './zones.js';

/** An alarm of an occurrence, and the instant when it rings, in seconds. */
export interface OccurrenceAlarm {
  readonly at: number;
  readonly occurrence: SeriesOccurrence;
}

/** When an alarm set by a duration rings: days on the clocks of the event, then exact seconds (RFC 5545 section 3.3.6). */
function ringsAt({ version, allDay, start, end }: SeriesOccurrence, to: 'start' | 'end', { days, seconds }: DurationValue, display: Zone): number {
  const from = to === 'start' ? start : end;
  // Midnight of an all-day event is that of the user's clock (RFC 5545 section 3.8.6.3).
  if (allDay) return display.toInstant(from + days * DAY_SECONDS) + seconds;
  const zone = version.zone ?? display;
  return (days === 0 ? from : zone.toInstant(zone.toWall(from) + days * DAY_SECONDS)) + seconds;
}

/**
 * The alarms of a series that ring in a range of instants and that the user
 * has not seen. Those of a cancelled event do not ring, nor those of one
 * that the user, whose addresses are `me`, declined. A repetition (REPEAT)
 * is not a second alarm: what is shown stays until the user answers.
 */
export function alarmsOf(series: EventSeries, { from, to, display }: SeriesRange, me: readonly string[] = []): OccurrenceAlarm[] {
  const versions = [...(series.master === undefined ? [] : [series.master]), ...series.overrides].filter(
    ({ alarms, summary, answers }) => alarms.length > 0 && summary.status !== 'cancelled' && ownAnswer(answers, me) !== 'DECLINED',
  );
  if (versions.length === 0) return [];
  const found: OccurrenceAlarm[] = [];
  const add = (at: number, occurrence: SeriesOccurrence, { acknowledged }: ShownAlarm): void => {
    if (at >= from && at < to && (acknowledged === undefined || acknowledged < at)) found.push({ at, occurrence });
  };

  const offsets = versions.flatMap(({ alarms }) => alarms.flatMap(({ trigger }) => (trigger.kind === 'relative' ? [trigger.offset.days * DAY_SECONDS + trigger.offset.seconds] : [])));
  if (offsets.length > 0) {
    // Clocks differ by less than a day between zones and seasons.
    const range = { from: from - Math.max(...offsets) - DAY_SECONDS, to: to - Math.min(...offsets) + DAY_SECONDS, display };
    for (const occurrence of occurrencesOf(series, range).occurrences) {
      if (!versions.includes(occurrence.version)) continue;
      for (const alarm of occurrence.version.alarms) {
        if (alarm.trigger.kind === 'relative') add(ringsAt(occurrence, alarm.trigger.to, alarm.trigger.offset, display), occurrence, alarm);
      }
    }
  }

  // An instant rings once, for the occurrence that comes next.
  for (const version of versions) {
    for (const alarm of version.alarms) {
      if (alarm.trigger.kind !== 'absolute') continue;
      const at = instantOf(alarm.trigger.at, display);
      if (at < from || at >= to) continue;
      const { coming, past } = nearestOccurrences(series, at, display, (other: EventVersion) => other === version);
      const occurrence = coming[0] ?? past[0];
      if (occurrence !== undefined) add(at, occurrence, alarm);
    }
  }
  return found;
}

/** RFC 5545 wants the instant of an alarm in UTC; another time is taken on the user's clock. */
function instantOf(value: TimeValue, display: Zone): number {
  return value.type === 'utc' ? value.wall : display.toInstant(value.wall);
}
