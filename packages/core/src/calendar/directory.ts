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

import { foldText, matchesTerms } from '../contacts/search.js';
import { hrefKey } from '../dav/href.js';
import { parseComponent, sameName } from '../model/content-line.js';
import { findComponents } from '../model/edit.js';
import type { StoreChange, StoredObject } from '../sync/store.js';
import { dayOf, dayOfWall, wallOf, wallToDateTime } from './civil.js';
import { isForeign } from './edit.js';
import { takesTime, type WallSpan } from './free-busy.js';
import { mailKey, ownAnswer, readInvolved } from './people.js';
import { alarmsOf } from './reminders.js';
import { eventSearchText, eventTerms, NEAREST_WORK, nearestOccurrences } from './search.js';
import { isRecurring, occurrencesOf, readEvents, type EventIssue, type EventSeries, type EventSummary, type SeriesOccurrence } from './series.js';
import { OutOfWork, SharedWork, type Work } from './work.js';
import { platformZone, ZoneNames, type Zone } from './zones.js';

/**
 * How many occurrences of one event a view shows in one day: one every ten
 * minutes, on the day when clocks go back. More could not be told apart; a
 * browser takes seconds to draw those of an event that recurs every second,
 * and they would bury the others (R-SEC-24).
 */
export const MAX_A_DAY = 150;

/** How many answers of `occurrences` are kept. */
const LISTINGS = 4;

/** What a calendar object holds. */
export interface EventEntry {
  /** The `hrefKey` of the resource. */
  readonly id: string;
  /** The `hrefKey` of its calendar. */
  readonly collection: string;
  readonly etag: string;
  readonly series: readonly EventSeries[];
  /** What a search looks through, for each VEVENT of the resource in its order. */
  readonly texts: readonly string[];
  /** Who has to do with each of them, as `readInvolved` gives it. */
  readonly involved: readonly ReadonlyMap<string, string>[];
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
  /** What the user answered to the invitation, a PARTSTAT in upper case; `undefined` for an event of their own, or of someone who did not invite them (R-DATA-29). */
  readonly answer: string | undefined;
  readonly issues: ReadonlySet<EventIssue>;
}

export interface EventQuery {
  readonly from: Temporal.PlainDate;
  /** Excluded. */
  readonly to: Temporal.PlainDate;
  /** The IANA name of the zone of the display (R-DATA-32). */
  readonly timeZone: string;
}

export interface EventSearch {
  /** What the user typed: each of its words must be in the event, whatever the case and the accents. */
  readonly text: string;
  readonly timeZone: string;
  /** The instant that parts what is to come from the past, in milliseconds since 1970. */
  readonly now: number;
}

/**
 * The events that a search finds. One that repeats is there once in each
 * list, by its next occurrence and by its last; occurrences changed on
 * their own, when only they match, are there each.
 */
export interface EventsFound {
  /** What is not over yet, the soonest first. */
  readonly coming: readonly Occurrence[];
  /** What is over, the latest first. */
  readonly past: readonly Occurrence[];
  /** How many events these are, each with all its occurrences. */
  readonly events: number;
}

export interface PersonQuery {
  /** The e-mail addresses of one person. */
  readonly addresses: readonly string[];
  readonly timeZone: string;
  /** The instant that parts what is to come from the past, in milliseconds since 1970. */
  readonly now: number;
  /** How many events to give in each list. */
  readonly limit: number;
}

/** An event that somebody organises or is invited to. */
export interface Meeting {
  readonly occurrence: Occurrence;
  /** They said that they would not come. */
  readonly declined: boolean;
}

/** The events of one person (R-DATA-77), each once: at its next occurrence, else at its last. */
export interface Meetings {
  /** The soonest first. */
  readonly coming: readonly Meeting[];
  /** The latest first. */
  readonly past: readonly Meeting[];
  /** How many there are, beyond those given. */
  readonly events: number;
  /** The address that names them in most of these, by which a search finds them. */
  readonly address: string | undefined;
}

export interface ReminderQuery {
  /** The instants between which the alarms ring, in milliseconds since 1970; the second excluded. */
  readonly from: number;
  readonly to: number;
  readonly timeZone: string;
  /** Calendars whose alarms do not ring, by `hrefKey`. */
  readonly except?: ReadonlySet<string>;
}

/** An alarm that rings for an occurrence of an event (5.1). */
export interface Reminder {
  /** Names the alarm of the occurrence, as long as neither moves. */
  readonly id: string;
  /** When it rings, in milliseconds since 1970. */
  readonly at: number;
  readonly occurrence: Occurrence;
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
    const events = findComponents(calendar, 'VEVENT');
    return { ...base, series, texts: events.map(eventSearchText), involved: events.map(readInvolved), foreign, unreadable: series.length === 0 && !onlyOther };
  } catch {
    return { ...base, series: [], texts: [], involved: [], foreign: false, unreadable: true };
  }
}

/** The occurrences of a range of days. */
interface Listing {
  readonly occurrences: readonly Occurrence[];
  /** The resources with an event that could not be computed for these days: nothing of it is there. */
  readonly missing: ReadonlySet<EventEntry>;
}

/**
 * Computes something of each event of a resource, within what the query may
 * cost (R-SEC-24). One that fails does not take the others with it.
 *
 * @returns whether none failed
 */
function computeEach(entry: EventEntry, shared: SharedWork, compute: (series: EventSeries, position: number, work: Work) => void, most?: number): boolean {
  let computed = true;
  for (const [position, series] of entry.series.entries()) {
    try {
      shared.forEvent((work) => {
        compute(series, position, work);
      }, most);
    } catch {
      computed = false;
    }
  }
  return computed;
}

/** The first occurrences of each day on the clock of the display, `most` at most; the same list when it has no more. */
function firstOfDays(occurrences: readonly SeriesOccurrence[], most: number, display: Zone): readonly SeriesOccurrence[] {
  if (occurrences.length <= most) return occurrences;
  const counts = new Map<number, number>();
  const first = occurrences
    .toSorted((a, b) => a.start - b.start)
    .filter(({ allDay, start }) => {
      const day = dayOfWall(allDay ? start : display.toWall(start));
      const count = (counts.get(day) ?? 0) + 1;
      counts.set(day, count);
      return count <= most;
    });
  return first.length === occurrences.length ? occurrences : first;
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

function placedOf(entry: EventEntry, position: number, series: EventSeries, found: SeriesOccurrence, issues: ReadonlySet<EventIssue>, display: Zone, me: readonly string[]): Placed {
  const { key, original, version, allDay, start, end } = found;
  const from = allDay ? start : display.toWall(start);
  return {
    day: dayOfWall(from),
    occurrence: {
      ...version.summary,
      id: `${entry.id}#${String(position)}.${String(key)}`,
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
      recurring: isRecurring(series),
      answer: ownAnswer(version.answers, me),
      issues,
    },
  };
}

export class EventDirectory {
  readonly #collections = new Map<string, Map<string, EventEntry>>();
  readonly #names = new ZoneNames();
  #version = 0;
  #me: readonly string[] = [];
  /** The last answers of `occurrences`, the oldest first: a view asks for the same range again and again, and a form for another beside it. */
  readonly #listings = new Map<string, Listing>();
  /** The texts folded for comparison, at the first search: folding all of them would double the time to load a calendar. */
  readonly #folded = new WeakMap<EventEntry, readonly string[]>();
  #found: { readonly key: string; readonly found: EventsFound } | undefined;

  /** Grows at every change. */
  get version(): number {
    return this.#version;
  }

  /** Says which calendar addresses are the user's: their answers to invitations are known by them (R-DATA-29). */
  knowUser(addresses: readonly string[]): void {
    if (addresses.length === this.#me.length && addresses.every((address, i) => address === this.#me[i])) return;
    this.#me = [...addresses];
    this.#changed();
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

  /**
   * The resources of a calendar that should hold an event and cannot be read,
   * and those with an event that cannot be computed for the days of a query
   * (R-SEC-24), so that they are not silently lost.
   */
  unreadable(collection: string, query?: EventQuery): readonly EventEntry[] {
    const missing = query === undefined ? undefined : this.#listing(query, MAX_A_DAY).missing;
    return [...(this.#collections.get(collection)?.values() ?? [])].filter((entry) => entry.unreadable || missing?.has(entry) === true);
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
      // An unknown tag says nothing of the text.
      if (previous?.etag === object.etag && previous.etag !== '') {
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
   * sorted by time: what a view shows, hence at most `MAX_A_DAY` of an event
   * in a day.
   *
   * @throws RangeError when the platform does not know the zone
   */
  occurrences(query: EventQuery): readonly Occurrence[] {
    return this.#listing(query, MAX_A_DAY).occurrences;
  }

  #listing({ from, to, timeZone }: EventQuery, mostADay: number): Listing {
    const key = `${String(this.#version)} ${from.toString()} ${to.toString()} ${timeZone} ${String(mostADay)}`;
    const known = this.#listings.get(key);
    if (known !== undefined) return known;
    const display = platformZone(timeZone);
    const midnight = (day: Temporal.PlainDate): number => display.toInstant(wallOf(dayOf(day.year, day.month, day.day)));
    const range = { from: midnight(from), to: midnight(to), display };
    const placed: Placed[] = [];
    const missing = new Set<EventEntry>();
    const shared = new SharedWork();
    for (const entries of this.#collections.values()) {
      for (const entry of entries.values()) {
        const computed = computeEach(entry, shared, (series, position, work) => {
          const found = occurrencesOf(series, range, work);
          if (found.occurrences.length === 0 && found.issues.has('incomplete')) throw new OutOfWork();
          const occurrences = firstOfDays(found.occurrences, mostADay, display);
          const issues = occurrences === found.occurrences ? found.issues : new Set<EventIssue>([...found.issues, 'incomplete']);
          for (const occurrence of occurrences) placed.push(placedOf(entry, position, series, occurrence, issues, display, this.#me));
        });
        if (!computed) missing.add(entry);
      }
    }
    const listing = { occurrences: placed.sort(byTime).map(({ occurrence }) => occurrence), missing };
    if (this.#listings.size === LISTINGS) this.#listings.delete(this.#listings.keys().next().value ?? '');
    this.#listings.set(key, listing);
    return listing;
  }

  /**
   * The occurrences that take time during a span of the wall clock
   * (R-DATA-70, `takesTime`), sorted by time. An event without a length is
   * one instant.
   *
   * @throws RangeError when the platform does not know the zone
   */
  taking({ start, end }: WallSpan, timeZone: string): readonly Occurrence[] {
    const before = (a: Temporal.PlainDateTime, b: Temporal.PlainDateTime): boolean => Temporal.PlainDateTime.compare(a, b) < 0;
    return this.#listing({ from: start.toPlainDate(), to: end.toPlainDate().add({ days: 1 }), timeZone }, Number.POSITIVE_INFINITY).occurrences.filter(
      (one) => takesTime(one) && (one.start.equals(start) || (before(one.start, end) && before(start, one.end))),
    );
  }

  /**
   * The events of the calendars held whose text has every word of a query
   * (5.1). A query without a word finds nothing.
   *
   * @throws RangeError when the platform does not know the zone
   */
  search({ text, timeZone, now }: EventSearch): EventsFound {
    const terms = eventTerms(text);
    const key = `${String(this.#version)} ${String(now)} ${timeZone} ${terms.join(' ')}`;
    if (this.#found?.key === key) return this.#found.found;
    const display = platformZone(timeZone);
    const coming: Placed[] = [];
    const past: Placed[] = [];
    let events = 0;
    const shared = new SharedWork();
    for (const entries of this.#collections.values()) {
      for (const entry of terms.length === 0 ? [] : entries.values()) {
        const matches = this.#foldedTexts(entry).map((folded) => matchesTerms(folded, terms));
        if (!matches.includes(true)) continue;
        const find = (series: EventSeries, position: number, work: Work): void => {
          const nearest = nearestOccurrences(series, Math.floor(now / 1000), display, ({ index }) => matches[index] === true, work);
          const place = (found: SeriesOccurrence): Placed => placedOf(entry, position, series, found, nearest.issues, display, this.#me);
          for (const found of nearest.coming) coming.push(place(found));
          for (const found of nearest.past) past.push(place(found));
          if (nearest.coming.length + nearest.past.length > 0) events += 1;
        };
        computeEach(entry, shared, find, NEAREST_WORK);
      }
    }
    const listed = (placed: Placed[]): Occurrence[] => placed.sort(byTime).map(({ occurrence }) => occurrence);
    const found = { coming: listed(coming), past: listed(past).reverse(), events };
    this.#found = { key, found };
    return found;
  }

  /**
   * The events of the calendars held that somebody organises or is invited
   * to, by any of their addresses (R-DATA-76, R-DATA-77).
   *
   * @throws RangeError when the platform does not know the zone
   */
  meetings({ addresses, timeZone, now, limit }: PersonQuery): Meetings {
    const uses = new Map(addresses.flatMap((address) => mailKey(address) ?? []).map((key) => [key, 0]));
    const display = platformZone(timeZone);
    const coming: (Placed & Meeting)[] = [];
    const past: (Placed & Meeting)[] = [];
    const shared = new SharedWork();
    for (const entries of uses.size === 0 ? [] : this.#collections.values()) {
      for (const entry of entries.values()) {
        const theirs = entry.involved.map((involved) => [...uses.keys()].filter((key) => involved.has(key)));
        if (theirs.every((keys) => keys.length === 0)) continue;
        const find = (series: EventSeries, position: number, work: Work): void => {
          const nearest = nearestOccurrences(series, Math.floor(now / 1000), display, ({ index }) => (theirs[index]?.length ?? 0) > 0, work);
          const [next] = nearest.coming;
          const found = next ?? nearest.past[0];
          if (found === undefined) return;
          const { index } = found.version;
          const keys = theirs[index] ?? [];
          for (const key of keys) uses.set(key, (uses.get(key) ?? 0) + 1);
          const declined = keys.every((key) => entry.involved[index]?.get(key) === 'DECLINED');
          (next === undefined ? past : coming).push({ ...placedOf(entry, position, series, found, nearest.issues, display, this.#me), declined });
        };
        computeEach(entry, shared, find, NEAREST_WORK);
      }
    }
    const listed = (placed: (Placed & Meeting)[]): Meeting[] => placed.slice(0, limit).map(({ occurrence, declined }) => ({ occurrence, declined }));
    const [most] = [...uses].sort(([, a], [, b]) => b - a);
    return {
      coming: listed(coming.sort(byTime)),
      past: listed(past.sort(byTime).reverse()),
      events: coming.length + past.length,
      address: addresses.find((address) => mailKey(address) === most?.[0]),
    };
  }

  /**
   * The alarms that ring between two instants, in the order in which they
   * do, but for those that the user has already seen in a program that says
   * so. Two of the same occurrence at the same instant count once.
   *
   * @throws RangeError when the platform does not know the zone
   */
  reminders({ from, to, timeZone, except }: ReminderQuery): readonly Reminder[] {
    const display = platformZone(timeZone);
    const range = { from: Math.ceil(from / 1000), to: Math.ceil(to / 1000), display };
    const reminders = new Map<string, Reminder>();
    const shared = new SharedWork();
    for (const [collection, entries] of this.#collections) {
      if (except?.has(collection) === true) continue;
      for (const entry of entries.values()) {
        computeEach(entry, shared, (series, position, work) => {
          for (const { at, occurrence } of alarmsOf(series, range, this.#me, work)) {
            const id = `${entry.id}#${String(position)}.${String(occurrence.key)}@${String(at)}`;
            reminders.set(id, { id, at: at * 1000, occurrence: placedOf(entry, position, series, occurrence, series.issues, display, this.#me).occurrence });
          }
        });
      }
    }
    return [...reminders.values()].sort((a, b) => a.at - b.at || a.occurrence.startsAt - b.occurrence.startsAt || (a.id < b.id ? -1 : 1));
  }

  #foldedTexts(entry: EventEntry): readonly string[] {
    let folded = this.#folded.get(entry);
    if (folded === undefined) this.#folded.set(entry, (folded = entry.texts.map(foldText)));
    return folded;
  }

  #changed(): void {
    this.#version += 1;
    this.#listings.clear();
    this.#found = undefined;
  }
}
