// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The user's own time (R-DATA-70): what takes place while an event would,
// and the times that remain free, as text for a message.

import type { Formats } from '@nymphmist/calendar-views';
import { type CollectionInfo, type EventDirectory, freeSpans, hrefKey, type Occurrence, type WallSpan } from '@nymphmist/core';
import { collectionName } from './collection-format.js';
import { titleOf } from './calendar-format.js';
import type { Messages } from './i18n/messages.js';

/** Whether the events of a calendar take the user's time: not those published for everybody (4.8), nor those of someone else who tells no more than that they are busy (R-DATA-71). */
export function takesOwnTime({ eventCalendar, source, busyOnly }: Pick<CollectionInfo, 'eventCalendar' | 'source' | 'busyOnly'>): boolean {
  return eventCalendar && source === undefined && !busyOnly;
}

/** Longer than this, an event is not a time that one could be busy at. */
const LONGEST_DAYS = 31;

/**
 * What takes time during a span in the calendars shown, those of other
 * people who share their busy times included: whoever plans a meeting looks
 * for them too. Published calendars are left out.
 */
export function clashesWith(events: EventDirectory, collections: readonly CollectionInfo[], span: WallSpan, timeZone: string): readonly Occurrence[] {
  if (Temporal.PlainDateTime.compare(span.end, span.start.add({ days: LONGEST_DAYS })) > 0) return [];
  const published = new Set(collections.filter(({ source }) => source !== undefined).map(({ url }) => hrefKey(url)));
  return events.taking(span, timeZone).filter(({ collection }) => !published.has(collection));
}

/** An event beside another, in short: "Dentist (09:00 - 10:00)"; with its calendar when it has no title of its own. */
export function clashText(occurrence: Occurrence, calendar: CollectionInfo | undefined, t: Messages, formats: Formats): string {
  const when = occurrence.allDay ? t.format('calendar.all-day') : formats.times(occurrence);
  return `${titleOf(occurrence.summary, calendar, t)} (${formats.list([when, calendar?.busyOnly === true ? collectionName(calendar) : undefined])})`;
}

export interface AvailabilityQuery {
  readonly from: Temporal.PlainDate;
  /** How many days; those of a weekend left out are not counted. */
  readonly days: number;
  readonly weekends: boolean;
  /** Hours of the day, from 0 to 24. */
  readonly hours: { readonly from: number; readonly to: number };
  /** In minutes: shorter rests are left out. */
  readonly least: number;
}

export interface FreeDay {
  readonly day: Temporal.PlainDate;
  readonly free: readonly WallSpan[];
}

/** What events leave free on each of the days asked about; of the present day, what is to come. */
export function freeDays({ from, days, weekends, hours, least }: AvailabilityQuery, taken: (span: WallSpan) => readonly WallSpan[], weekend: readonly number[], now: Temporal.PlainDateTime): readonly FreeDay[] {
  const kept: Temporal.PlainDate[] = [];
  // Without a weekday, there would be no end to it.
  const all = weekends || weekend.length >= 7;
  for (let day = from; kept.length < days; day = day.add({ days: 1 })) if (all || !weekend.includes(day.dayOfWeek)) kept.push(day);
  const at = (day: Temporal.PlainDate, hour: number): Temporal.PlainDateTime => day.toPlainDateTime().add({ hours: hour });
  const last = kept.at(-1) ?? from;
  const busy = taken({ start: at(from, hours.from), end: at(last, hours.to) });
  // Nobody proposes 14:07.
  const soonest = now.round({ smallestUnit: 'minute', roundingIncrement: 15, roundingMode: 'ceil' });
  return kept.map((day) => {
    const opens = at(day, hours.from);
    const start = Temporal.PlainDateTime.compare(opens, soonest) < 0 ? soonest : opens;
    return { day, free: freeSpans({ start, end: at(day, hours.to) }, busy, least) };
  });
}

/** Free times as a message says them, a line for each day. */
export function availabilityText(days: readonly FreeDay[], t: Messages, formats: Formats, timeZone: string): string {
  const lines = days.map(({ day, free }) => {
    const times = formats.list(free.map((span) => formats.times({ ...span, allDay: false })));
    return t.format(free.length === 0 ? 'availability.line.none' : 'availability.line', { day: formats.day(day), ...(free.length === 0 ? {} : { times }) });
  });
  // The marks around the values serve the screen, not a message.
  return [...lines, t.format('availability.zone', { zone: timeZone })].join('\n').replaceAll(/\p{Bidi_Control}/gu, '');
}
