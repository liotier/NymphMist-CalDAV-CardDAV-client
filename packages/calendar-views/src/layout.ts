// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Where entries go, without a DOM: the lanes of a week, and the columns of
// a day of the time grid.

import { epochDay } from './dates.js';
import type { CalendarEntry, CalendarPlacement } from './model.js';

const MINUTES = 1440;

/** The first and last day an entry touches, as `epochDay` counts them. */
export function daysTouched(entry: CalendarPlacement): { readonly first: number; readonly last: number } {
  const { start, end } = entry;
  const first = epochDay(start);
  const atMidnight = entry.allDay || (end.hour === 0 && end.minute === 0 && end.second === 0 && end.millisecond === 0);
  // Never before the first: an entry without a length, or one whose wall
  // clock runs backwards when summer time ends.
  return { first, last: Math.max(first, epochDay(end) - (atMidnight ? 1 : 0)) };
}

/** Whether an entry goes above the time grid: whole days, or 24 hours and more. */
export function isLong(entry: CalendarPlacement): boolean {
  if (entry.allDay) return true;
  const days = epochDay(entry.end) - epochDay(entry.start);
  return days > 1 || (days === 1 && minuteOf(entry.end) >= minuteOf(entry.start));
}

export function minuteOf(time: Temporal.PlainDateTime): number {
  return time.hour * 60 + time.minute;
}

/** Whole days first, then by start, then the longest first: the order in which a day is read. */
export function compareEntries(a: CalendarEntry, b: CalendarEntry): number {
  return (
    epochDay(a.start) - epochDay(b.start) ||
    Number(b.allDay) - Number(a.allDay) ||
    minuteOf(a.start) - minuteOf(b.start) ||
    epochDay(b.end) - epochDay(a.end) ||
    minuteOf(b.end) - minuteOf(a.end)
  );
}

/** An entry in one row of days. */
export interface Segment {
  readonly entry: CalendarEntry;
  /** The first and last column it takes, included, from 0. */
  readonly from: number;
  readonly to: number;
  /** Its line in all these columns, from 0. */
  readonly lane: number;
  /** It started before the row, or goes on after it. */
  readonly before: boolean;
  readonly after: boolean;
  /** Drawn as a bar: whole days, or several. */
  readonly bar: boolean;
}

/**
 * Gives each entry that touches a row of days a lane, the same in all its
 * days: bars first, the longest above, in the first lane free over all
 * their days; then the entries of a single day, by time, in what is left.
 * Those of the background come after all others, in the same order.
 */
export function layOutRow(entries: readonly CalendarEntry[], firstDay: number, days: number): Segment[] {
  const bars: Omit<Segment, 'lane'>[] = [];
  const single: Omit<Segment, 'lane'>[] = [];
  for (const entry of entries) {
    const { first, last } = daysTouched(entry);
    if (last < firstDay || first >= firstDay + days) continue;
    const bar = entry.allDay || first !== last;
    (bar ? bars : single).push({
      entry,
      from: Math.max(first - firstDay, 0),
      to: Math.min(last - firstDay, days - 1),
      before: first < firstDay,
      after: last >= firstDay + days,
      bar,
    });
  }
  bars.sort((a, b) => a.from - b.from || b.to - a.to || compareEntries(a.entry, b.entry));
  single.sort((a, b) => a.from - b.from || compareEntries(a.entry, b.entry));
  // The lanes taken in each column; all those before `free` are, so that thousands of entries in a day do not look for a place from the first lane on.
  const taken = Array.from({ length: days }, () => ({ lanes: new Set<number>(), free: 0 }));
  const inOrder = [...bars, ...single];
  const behind = ({ entry }: Omit<Segment, 'lane'>): boolean => entry.background === true;
  return [...inOrder.filter((segment) => !behind(segment)), ...inOrder.filter(behind)].map((segment) => {
    const columns = taken.slice(segment.from, segment.to + 1);
    let lane = columns.reduce((most, { free }) => Math.max(most, free), 0);
    while (columns.some(({ lanes }) => lanes.has(lane))) lane++;
    for (const column of columns) {
      column.lanes.add(lane);
      while (column.lanes.has(column.free)) column.free++;
    }
    return { ...segment, lane };
  });
}

/** A row that has room for some lanes only. */
export interface FittedRow {
  readonly shown: readonly Segment[];
  /** For each day, how many entries are left out; the last lane then says so. */
  readonly hidden: readonly number[];
}

/**
 * Keeps the segments that fit in `room` lanes. In a day that has more, the
 * last lane is given up to say how many are left out, so a bar in that lane
 * is left out too, and counted in each of its days.
 */
export function fitRow(segments: readonly Segment[], days: number, room: number): FittedRow {
  const lanes = new Array<number>(days).fill(0);
  for (const segment of segments) {
    for (let day = segment.from; day <= segment.to; day++) lanes[day] = Math.max(lanes[day] ?? 0, segment.lane + 1);
  }
  const hidden = new Array<number>(days).fill(0);
  const shown = segments.filter((segment) => {
    const crowded = lanes.slice(segment.from, segment.to + 1).some((count) => count > room);
    if (segment.lane < (crowded ? room - 1 : room)) return true;
    for (let day = segment.from; day <= segment.to; day++) hidden[day] = (hidden[day] ?? 0) + 1;
    return false;
  });
  return { shown, hidden };
}

/** An entry in one day of the time grid. */
export interface Block {
  readonly entry: CalendarEntry;
  /** Minutes since midnight, from 0 to 1440. */
  readonly top: number;
  readonly bottom: number;
  /** It started the day before, or goes on the day after. */
  readonly before: boolean;
  readonly after: boolean;
  /** The first of the `of` equal columns it takes, and how many. */
  readonly column: number;
  readonly span: number;
  readonly of: number;
}

/**
 * The entries of one day of the time grid. Those that overlap share the
 * width: each takes the first column free at its start, then widens over
 * the columns to its right that stay free. A block is never drawn shorter
 * than `shortest` minutes, and counts as that long.
 */
export function layOutDay(entries: readonly CalendarEntry[], day: number, shortest: number): Block[] {
  const items: { entry: CalendarEntry; top: number; bottom: number; before: boolean; after: boolean }[] = [];
  for (const entry of entries) {
    const { first, last } = daysTouched(entry);
    if (first > day || last < day || isLong(entry)) continue;
    const top = Math.min(first < day ? 0 : minuteOf(entry.start), MINUTES - shortest);
    const end = last > day || epochDay(entry.end) > day ? MINUTES : minuteOf(entry.end);
    items.push({ entry, top, bottom: Math.max(end, top + shortest), before: first < day, after: last > day });
  }
  items.sort((a, b) => a.top - b.top || b.bottom - a.bottom || compareEntries(a.entry, b.entry));

  const blocks: Block[] = [];
  let cluster: ((typeof items)[number] & { column: number })[] = [];
  // The end of the last block of each column of the cluster.
  let ends: number[] = [];
  const close = (): void => {
    for (const item of cluster) {
      const next = cluster.reduce(
        (nearest, other) => (other.column > item.column && other.top < item.bottom && other.bottom > item.top ? Math.min(nearest, other.column) : nearest),
        ends.length,
      );
      blocks.push({ ...item, span: next - item.column, of: ends.length });
    }
    cluster = [];
    ends = [];
  };
  for (const item of items) {
    if (ends.every((end) => end <= item.top)) close();
    const free = ends.findIndex((end) => end <= item.top);
    const column = free === -1 ? ends.length : free;
    ends[column] = item.bottom;
    cluster.push({ ...item, column });
  }
  close();
  return blocks;
}
