// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The events of a session's shown calendars, as calendar views need them
 * (5.1, R-ARCH-9): one light entry per resource, from which the occurrences
 * of a range of days are computed on demand. An event opened by the user is
 * read again from the cache, in full.
 *
 * Only VEVENT components become occurrences: tasks and journal entries are
 * counted, never shown (R-DATA-21).
 *
 * Changes arrive as the cache's changes (`replace`, `apply`, `drop`), and
 * every change increments `version`.
 */

import { hrefKey } from '../dav/href.js';
import { parseComponent, sameName } from '../model/content-line.js';
import type { StoreChange, StoredObject } from '../sync/store.js';
import { dayOf, dayOfWall, wallOf, wallToDateTime } from './civil.js';
import { isForeign } from './edit.js';
import { isRecurring, occurrencesOf, readEvents, type EventIssue, type EventSeries, type EventSummary } from './series.js';
import { platformZone, ZoneNames } from './zones.js';

/** What a calendar object holds. */
export interface EventEntry {
  /** The `hrefKey` of the resource. */
  readonly id: string;
  /** The `hrefKey` of its calendar. */
  readonly collection: string;
  readonly etag: string;
  readonly series: readonly EventSeries[];
  /** It holds components other than events: never edited, moved or deleted (R-DATA-22, R-DATA-23). */
  readonly foreign: boolean;
  /** It should hold an event, but none could be read. */
  readonly unreadable: boolean;
}

/** An occurrence of an event, in the zone of the display. */
export interface Occurrence extends EventSummary {
  /** Unique among the occurrences of the directory, and stable while the event does not change. */
  readonly id: string;
  /** The `hrefKey` of the resource. */
  readonly resource: string;
  readonly collection: string;
  readonly etag: string;
  /** Which VEVENT of the resource gives it: the master or an override. */
  readonly index: number;
  /** The event within the resource. */
  readonly uid: string;
  /** The start that the event gives this occurrence in its own zone, moved or not: what an edit names it by (`EventTarget`). */
  readonly original: number;
  readonly allDay: boolean;
  /** For an all-day event, midnight on its first day. */
  readonly start: Temporal.PlainDateTime;
  /** Excluded; for an all-day event, midnight after its last day. */
  readonly end: Temporal.PlainDateTime;
  /** The instants, in milliseconds since 1970. An all-day event starts when its first day does in the zone of the display. */
  readonly startsAt: number;
  readonly endsAt: number;
  readonly recurring: boolean;
  readonly issues: ReadonlySet<EventIssue>;
}

export interface EventQuery {
  readonly from: Temporal.PlainDate;
  /** Excluded. */
  readonly to: Temporal.PlainDate;
  /** The IANA name of the zone of the display (R-DATA-32). */
  readonly timeZone: string;
}

const COMPONENTS_BESIDE_EVENTS: readonly string[] = ['VTODO', 'VJOURNAL', 'VFREEBUSY', 'VAVAILABILITY', 'VPOLL'];

export function eventEntryOf(collection: string, object: StoredObject, names: ZoneNames): EventEntry {
  const base = { id: hrefKey(object.url), collection, etag: object.etag };
  try {
    const calendar = parseComponent(object.text);
    const children = calendar.children.filter((child) => child.kind === 'component');
    const foreign = isForeign(calendar);
    const series = readEvents(calendar, names);
    const onlyOther = children.length > 0 && children.every(({ name }) => sameName(name, 'VTIMEZONE') || COMPONENTS_BESIDE_EVENTS.some((other) => sameName(name, other)));
    return { ...base, series, foreign, unreadable: series.length === 0 && !onlyOther };
  } catch {
    return { ...base, series: [], foreign: false, unreadable: true };
  }
}

/** An occurrence with the day it starts on, to be sorted. */
interface Placed {
  readonly day: number;
  readonly occurrence: Occurrence;
}

/** Earlier first; all-day events before those of the same day, longer before shorter. */
function byTime(a: Placed, b: Placed): number {
  if (a.day !== b.day) return a.day - b.day;
  const [one, other] = [a.occurrence, b.occurrence];
  if (one.allDay !== other.allDay) return one.allDay ? -1 : 1;
  return one.startsAt - other.startsAt || other.endsAt - one.endsAt || (one.summary < other.summary ? -1 : one.summary > other.summary ? 1 : one.id < other.id ? -1 : 1);
}

export class EventDirectory {
  readonly #collections = new Map<string, Map<string, EventEntry>>();
  readonly #names = new ZoneNames();
  #version = 0;
  #listing: { readonly key: string; readonly occurrences: readonly Occurrence[] } | undefined;

  /** Grows at every change. */
  get version(): number {
    return this.#version;
  }

  /** Keys of the calendars held. */
  collections(): string[] {
    return [...this.#collections.keys()];
  }

  has(collection: string): boolean {
    return this.#collections.has(collection);
  }

  get(collection: string, id: string): EventEntry | undefined {
    return this.#collections.get(collection)?.get(id);
  }

  /** The resources of a calendar that should hold an event and cannot be read, so that they are not silently lost. */
  unreadable(collection: string): readonly EventEntry[] {
    return [...(this.#collections.get(collection)?.values() ?? [])].filter((entry) => entry.unreadable);
  }

  /** The categories of the events of a calendar, the most used first, to be suggested (R-DATA-28). */
  categories(collection: string): readonly string[] {
    const uses = new Map<string, number>();
    for (const { series } of this.#collections.get(collection)?.values() ?? []) {
      const names = new Set(series.flatMap(({ master, overrides }) => [...(master === undefined ? [] : [master]), ...overrides].flatMap(({ categories }) => categories)));
      for (const name of names) uses.set(name, (uses.get(name) ?? 0) + 1);
    }
    return [...uses].sort(([a, m], [b, n]) => n - m || (a < b ? -1 : 1)).map(([name]) => name);
  }

  /**
   * Replaces a calendar's entries with its objects as the cache holds them
   * (keyed by `hrefKey`); only objects whose ETag changed are read again.
   * Returns whether anything changed.
   */
  replace(collection: string, objects: ReadonlyMap<string, StoredObject>): boolean {
    const known = this.#collections.get(collection);
    const next = new Map<string, EventEntry>();
    let changed = false;
    for (const [key, object] of objects) {
      const previous = known?.get(key);
      if (previous?.etag === object.etag) {
        next.set(key, previous);
      } else {
        next.set(key, eventEntryOf(collection, object, this.#names));
        changed = true;
      }
    }
    for (const key of known?.keys() ?? []) if (!next.has(key)) changed = true;
    this.#collections.set(collection, next);
    if (changed) this.#changed();
    return changed;
  }

  /** Applies a change of the cache (upserts and removals); returns whether anything changed. */
  apply(collection: string, change: StoreChange): boolean {
    let entries = this.#collections.get(collection);
    if (entries === undefined) {
      entries = new Map();
      this.#collections.set(collection, entries);
    }
    let changed = false;
    for (const object of change.upserts ?? []) {
      const key = hrefKey(object.url);
      const previous = entries.get(key);
      if (previous?.etag === object.etag && previous.etag !== '') continue;
      entries.set(key, eventEntryOf(collection, object, this.#names));
      changed = true;
    }
    for (const key of change.removals ?? []) changed = entries.delete(key) || changed;
    if (changed) this.#changed();
    return changed;
  }

  /** Forgets a calendar; returns whether it held anything. */
  drop(collection: string): boolean {
    const size = this.#collections.get(collection)?.size ?? 0;
    this.#collections.delete(collection);
    if (size === 0) return false;
    this.#changed();
    return true;
  }

  /**
   * The occurrences that touch a range of days, in the zone of the display,
   * sorted by time.
   *
   * @throws RangeError when the platform does not know the zone
   */
  occurrences(query: EventQuery): readonly Occurrence[] {
    const { from, to, timeZone } = query;
    const key = `${String(this.#version)} ${from.toString()} ${to.toString()} ${timeZone}`;
    if (this.#listing?.key === key) return this.#listing.occurrences;
    const display = platformZone(timeZone);
    const midnight = (day: Temporal.PlainDate): number => display.toInstant(wallOf(dayOf(day.year, day.month, day.day)));
    const range = { from: midnight(from), to: midnight(to), display };
    const placed: Placed[] = [];
    for (const entries of this.#collections.values()) {
      for (const entry of entries.values()) {
        for (const [position, series] of entry.series.entries()) {
          const found = occurrencesOf(series, range);
          const recurring = isRecurring(series);
          for (const { key: name, original, version, allDay, start, end } of found.occurrences) {
            const from = allDay ? start : display.toWall(start);
            placed.push({
              day: dayOfWall(from),
              occurrence: {
                ...version.summary,
                id: `${entry.id}#${String(position)}.${String(name)}`,
                resource: entry.id,
                collection: entry.collection,
                etag: entry.etag,
                index: version.index,
                uid: series.uid,
                original,
                allDay,
                start: wallToDateTime(from),
                end: wallToDateTime(allDay ? end : display.toWall(end)),
                startsAt: (allDay ? display.toInstant(start) : start) * 1000,
                endsAt: (allDay ? display.toInstant(end) : end) * 1000,
                recurring,
                issues: found.issues,
              },
            });
          }
        }
      }
    }
    const occurrences = placed.sort(byTime).map(({ occurrence }) => occurrence);
    this.#listing = { key, occurrences };
    return occurrences;
  }

  #changed(): void {
    this.#version += 1;
    this.#listing = undefined;
  }
}
