// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Where an entry goes when the user moves it or one of its ends, and what a
// new one drawn on free time takes, without a DOM. All of it is on the wall
// clock of the view: an entry keeps the length that it shows.

import { epochDay } from './dates.js';
import { daysTouched, minuteOf } from './layout.js';
import type { CalendarPlacement } from './model.js';

const MINUTES = 1440;
/** Times go to the quarters of an hour. */
export const STEP = 15;
/** What an entry lasts among the hours when nothing says how long. */
const HOUR = 60;
const HALF_HOUR = 30;

/** What the user holds of an entry: all of it, or one of its ends. */
export type Grip = 'whole' | 'start' | 'end';

/** A place of a view: a day, as `epochDay` counts them, and a time of that day where the view has hours. */
export interface Place {
  readonly day: number;
  /** Minutes since midnight. */
  readonly minute: number | undefined;
}

/** A step of the keyboard: a number of days, or one quarter of an hour earlier or later. */
export type Step = { readonly days: number } | { readonly minutes: 1 | -1 };

function midnight(day: number): Temporal.PlainDateTime {
  return new Temporal.PlainDate(1970, 1, 1).add({ days: day }).toPlainDateTime();
}

export function samePlacement(a: CalendarPlacement, b: CalendarPlacement): boolean {
  return a.allDay === b.allDay && a.start.equals(b.start) && a.end.equals(b.end);
}

function placementOf({ start, end, allDay }: CalendarPlacement): CalendarPlacement {
  return { start, end, allDay };
}

/** On the wall clock, every day has 1440 minutes; and Temporal takes no days forward with minutes backward. */
function later(time: Temporal.PlainDateTime, days: number, minutes = 0): Temporal.PlainDateTime {
  return time.add({ minutes: days * MINUTES + minutes });
}

function shift({ start, end, allDay }: CalendarPlacement, days: number, minutes = 0): CalendarPlacement {
  return { start: later(start, days, minutes), end: later(end, days, minutes), allDay };
}

/**
 * A time moved by some minutes, to a quarter of an hour; as it was when it
 * hardly moved, so that 09:10 stays 09:10 on another day.
 */
function snap(minute: number, by: number): number {
  return Math.abs(by) < STEP / 2 ? minute : Math.round((minute + by) / STEP) * STEP;
}

/** One end moved by whole days, as far as the other end lets it. */
function endByDays(entry: CalendarPlacement, grip: 'start' | 'end', days: number): CalendarPlacement {
  const { start, end, allDay } = entry;
  const length = epochDay(end) - epochDay(start);
  // How many days it can lose and still end after it starts.
  const spare = minuteOf(start) < minuteOf(end) ? length : length - 1;
  if (grip === 'end') return { start, end: later(end, Math.max(days, -spare)), allDay };
  return { start: later(start, Math.min(days, spare)), end, allDay };
}

/** One end moved by some minutes, up to a quarter of an hour from the other, or as near as it was. */
function endByMinutes({ start, end, allDay }: CalendarPlacement, grip: 'start' | 'end', minutes: number): CalendarPlacement {
  const length = start.until(end).total({ unit: 'minutes' });
  const spare = Math.max(length - STEP, 0);
  if (grip === 'end') return { start, end: later(end, 0, Math.max(minutes, -spare)), allDay };
  return { start: later(start, 0, Math.min(minutes, spare)), end, allDay };
}

/**
 * Where an entry goes when the user takes it at one place and drags it to
 * another. Between days, it keeps its times. Dragged from the hours to the
 * row of whole days, it takes the whole of the days it touched; the other
 * way, an entry of whole days lasts an hour.
 */
export function dragged(entry: CalendarPlacement, grip: Grip, from: Place, to: Place): CalendarPlacement {
  const days = to.day - from.day;
  if (grip !== 'whole') {
    if (from.minute === undefined || entry.allDay) return endByDays(entry, grip, days);
    const minute = minuteOf(entry[grip]);
    // Above the hours, it is still the day that counts.
    return endByMinutes(entry, grip, days * MINUTES + snap(minute, (to.minute ?? 0) - from.minute) - minute);
  }
  if (from.minute === undefined) {
    if (to.minute === undefined || !entry.allDay) return shift(entry, days);
    const start = midnight(to.day).add({ minutes: Math.min(Math.floor(to.minute / STEP) * STEP, MINUTES - HOUR) });
    return { start, end: start.add({ minutes: HOUR }), allDay: false };
  }
  if (to.minute === undefined) {
    const { first, last } = daysTouched(entry);
    return { start: midnight(first + days), end: midnight(last + days + 1), allDay: true };
  }
  const minute = minuteOf(entry.start);
  // It starts on the day under the pointer, not on the one before.
  const start = Math.min(Math.max(snap(minute, to.minute - from.minute), 0), MINUTES - STEP);
  return shift(entry, days, start - minute);
}

/** Where a new entry starts when the user only points at a place: at the half hour that holds it. */
export function halfHour({ day, minute }: Place): Place {
  return { day, minute: minute === undefined ? undefined : Math.min(Math.floor(minute / HALF_HOUR) * HALF_HOUR, MINUTES - HOUR) };
}

/** What a new entry takes when the user only points at a place: an hour, or the day where the place has no hours. */
export function pointed(place: Place): CalendarPlacement {
  const { day, minute } = halfHour(place);
  if (minute === undefined) return { start: midnight(day), end: midnight(day + 1), allDay: true };
  const start = midnight(day).add({ minutes: minute });
  return { start, end: start.add({ minutes: HOUR }), allDay: false };
}

/**
 * What a new entry takes when the user draws it from one place to another,
 * later or earlier: a quarter of an hour at least; whole days where one of
 * the places has no hours.
 */
export function drawn(from: Place, to: Place): CalendarPlacement {
  const first = Math.min(from.day, to.day);
  if (from.minute === undefined || to.minute === undefined) {
    return { start: midnight(first), end: midnight(Math.max(from.day, to.day) + 1), allDay: true };
  }
  const [one, other] = [from, to].map(({ day, minute = 0 }) => day * MINUTES + Math.round(minute / STEP) * STEP) as [number, number];
  // The end of a day is the start of the next one, on which nothing was drawn.
  const start = Math.min(one, other, (first + 1) * MINUTES - STEP);
  const end = Math.max(one, other, start + STEP);
  return { start: later(midnight(0), 0, start), end: later(midnight(0), 0, end), allDay: false };
}

/** Where a step of the keyboard takes an entry, or its end. Entries of whole days have no quarters of an hour. */
export function stepped(entry: CalendarPlacement, grip: 'whole' | 'end', step: Step): CalendarPlacement {
  if ('days' in step) return grip === 'end' ? endByDays(entry, grip, step.days) : shift(entry, step.days);
  if (entry.allDay) return placementOf(entry);
  const minute = minuteOf(grip === 'end' ? entry.end : entry.start);
  const quarter = step.minutes > 0 ? Math.floor(minute / STEP) + 1 : Math.ceil(minute / STEP) - 1;
  const minutes = quarter * STEP - minute;
  return grip === 'end' ? endByMinutes(entry, grip, minutes) : shift(entry, 0, minutes);
}
