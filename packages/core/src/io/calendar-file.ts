// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Reads a .ics file into the objects to import (R-DATA-40): one for each UID,
// with its overrides and the time zones it names. The lines of the events
// stay as the file has them; the import adds what a stored object must have
// and the file lacks (UID, DTSTAMP, the definition of a zone), and leaves out
// what one must not have (METHOD).

import { civilOf, DAY_SECONDS, dayOf, dayOfWall, wallOf } from '../calendar/civil.js';
import { zoneDefinition } from '../calendar/definition.js';
import { readStart } from '../calendar/draft.js';
import { tzidsOf } from '../calendar/edit.js';
import { ownAttendee } from '../calendar/people.js';
import { notifiedOf } from '../calendar/scheduling.js';
import { readEvents, type EventVersion } from '../calendar/series.js';
import { formatTime } from '../calendar/values.js';
import { ZoneNames, zoneName } from '../calendar/zones.js';
import { MAX_DEPTH, parseComponent, sameName, serialise, type Component, type Property } from '../model/content-line.js';
import { component, findProperties, firstProperty, insertChild, parameterValues, property } from '../model/edit.js';
import { decodeText, encodeText } from '../model/text.js';
import { cutCalendars, refold, type Block } from './blocks.js';
import { DEFAULT_IMPORT_LIMITS, guarded, ImportError, type ImportedTime, type ImportFile, type ImportItem, type ImportOptions, type SkippedItem, type SkipReason } from './item.js';

/** The messages that carry whole events (RFC 5546 section 1.4). The others answer, cancel or refuse one. */
const WITH_EVENTS: ReadonlySet<string> = new Set(['', 'PUBLISH', 'REQUEST']);
const REASONS: ReadonlyMap<string, SkipReason> = new Map([
  ['VTODO', 'task'],
  ['VJOURNAL', 'journal'],
]);

/** What a calendar of the file says of all that it holds. */
interface Surroundings {
  /** Why none of it is an event to import, whatever the event says. */
  readonly refused: SkipReason | undefined;
  readonly scale: Property | undefined;
  /** The zones that it defines, by name. */
  readonly zones: ReadonlyMap<string, Component>;
}

/** An event of the file, and the calendar that it is in. */
interface Found {
  readonly event: Component;
  readonly line: number;
  readonly calendar: Surroundings;
}

/** A component to be put in a calendar, which is then no deeper than a stored object may be; `undefined` when it cannot be read. */
function read({ lines, closed }: Block): Component | undefined {
  try {
    return closed ? parseComponent(refold(lines).join('\n'), { maxDepth: MAX_DEPTH - 1 }) : undefined;
  } catch {
    return undefined;
  }
}

/** The properties of the calendar itself, those that can be read. */
function headOf(lines: readonly string[]): Component {
  try {
    return parseComponent(refold(['BEGIN:VCALENDAR', ...lines, 'END:VCALENDAR']).join('\n'));
  } catch {
    return component('VCALENDAR');
  }
}

function surroundingsOf(head: Component, blocks: readonly Block[]): Surroundings {
  const zones = new Map<string, Component>();
  for (const block of blocks) {
    const zone = block.name === 'VTIMEZONE' ? read(block) : undefined;
    // Of two definitions of one name, the first counts.
    if (zone !== undefined && !zones.has(zoneName(zone))) zones.set(zoneName(zone), zone);
  }
  const isMessage = !WITH_EVENTS.has(text(head, 'METHOD')?.toUpperCase() ?? '');
  return { refused: text(head, 'VERSION') === '1.0' ? 'old-format' : isMessage ? 'message' : undefined, scale: firstProperty(head, 'CALSCALE'), zones };
}

const text = (target: Component | undefined, name: string): string | undefined => {
  const value = target === undefined ? undefined : firstProperty(target, name)?.value;
  return value === undefined ? undefined : decodeText(value).trim();
};

/** The title of a block that may not even be readable. */
function titleOf(block: Block): string | undefined {
  const line = block.lines.find((candidate) => /^SUMMARY[;:]/iu.test(candidate));
  return line === undefined ? undefined : decodeText(line.slice(line.indexOf(':') + 1)).trim();
}

/** Which of two versions of one event is the later: by SEQUENCE, then by DTSTAMP (RFC 5546 section 2.1.5); 0 when nothing tells. */
export function compareVersions(a: Component, b: Component): number {
  const sequence = (event: Component): number => Number.parseInt(firstProperty(event, 'SEQUENCE')?.value ?? '0', 10) || 0;
  const difference = sequence(a) - sequence(b);
  if (difference !== 0) return difference;
  const stamp = (event: Component): string => firstProperty(event, 'DTSTAMP')?.value.trim() ?? '';
  return stamp(a) < stamp(b) ? -1 : stamp(a) > stamp(b) ? 1 : 0;
}

/** The event with the properties that RFC 5545 section 3.6.1 requires and the file does not give. */
function completed(event: Component, uid: string, now: Date): Component {
  let result = event;
  if (text(event, 'UID') === undefined || text(event, 'UID') === '') {
    result = insertChild({ ...event, children: event.children.filter((child) => child.kind === 'component' || !sameName(child.name, 'UID')) }, 0, property('UID', uid));
  }
  if (firstProperty(result, 'DTSTAMP') === undefined) {
    result = insertChild(result, 1, property('DTSTAMP', formatTime({ type: 'utc', wall: Math.floor(now.getTime() / 1000) })));
  }
  return result;
}

/** How many definitions are made for one file: thirty years in thirty zones need fewer, and each takes some milliseconds (R-SEC-24). */
const MOST_DEFINITIONS = 1_000;

/** Definitions of zones made from the platform's database (R-DATA-31); the events of one year share one, since making it takes longer than reading them. */
class MadeDefinitions {
  readonly #names: ZoneNames;
  readonly #now: number;
  readonly #made = new Map<string, Component>();

  constructor(names: ZoneNames, now: Date) {
    this.#names = names;
    this.#now = Math.floor(now.getTime() / 1000);
  }

  /** `undefined` for a name that the platform does not know, and once enough are made: the event then keeps the name alone, as the file has it. */
  find(tzid: string, start: number): Component | undefined {
    const id = this.#names.find(tzid)?.id;
    if (id === undefined) return undefined;
    const { year } = civilOf(dayOfWall(start));
    const key = `${String(year)} ${tzid}`;
    let definition = this.#made.get(key);
    if (definition === undefined && this.#made.size < MOST_DEFINITIONS) {
      // A day earlier covers every zone.
      definition = zoneDefinition(tzid, id, wallOf(dayOf(year, 1, 1)) - DAY_SECONDS, this.#now);
      this.#made.set(key, definition);
    }
    return definition;
  }
}

/** The definitions of the zones that events name: those of their calendars, else made. */
function definitionsFor(events: readonly Found[], made: MadeDefinitions): Component[] {
  const named = new Map<string, Component | undefined>();
  let start = Number.POSITIVE_INFINITY;
  for (const { event, calendar } of events) {
    start = Math.min(start, readStart(event)?.wall ?? start);
    for (const tzid of tzidsOf(event)) named.set(tzid, named.get(tzid) ?? calendar.zones.get(tzid.trim()));
  }
  return [...named].flatMap(([tzid, definition]) => definition ?? made.find(tzid, start) ?? []);
}

function timeOf(version: EventVersion, recurring: boolean): ImportedTime {
  const { start, zone, span } = version;
  const end = start.wall + span.days * DAY_SECONDS;
  const at = (wall: number): number => (start.type === 'utc' || zone === undefined ? wall : zone.toInstant(wall));
  return {
    start: at(start.wall) * 1000,
    end: (at(end) + span.seconds) * 1000,
    kind: start.type === 'date' ? 'date' : start.type === 'utc' || zone !== undefined ? 'instant' : 'floating',
    recurring,
  };
}

/** Whom a server that schedules would write to if the event were created (RFC 6638 sections 3.2.1.1 and 3.2.2.2). */
function notifiedAtCreation(events: readonly Component[], me: readonly string[]): ImportItem['notified'] {
  for (const event of events) {
    const notified = notifiedOf(event, me);
    if (notified?.as === 'organizer') return 'attendees';
    if (notified === undefined) continue;
    const own = findProperties(event, 'ATTENDEE')[ownAttendee(event, me)];
    const answer = own === undefined ? undefined : parameterValues(own, 'PARTSTAT')[0]?.trim().toUpperCase();
    // Without an answer yet, there is nothing to tell the organiser.
    if (answer !== undefined && answer !== 'NEEDS-ACTION') return 'organizer';
  }
  return undefined;
}

/** Why an event or another component is left out whatever it says; none for an event to read. */
function reasonFor({ name }: Block, { refused }: Surroundings): SkipReason | undefined {
  return name === 'VEVENT' || refused === 'old-format' ? refused : (REASONS.get(name) ?? 'other');
}

/** An event with its occurrences changed on their own, which share its UID. */
interface FoundGroup {
  /** Whether the file gave the UID. */
  readonly named: boolean;
  /** By what tells an occurrence from the others, in the order of the file. */
  readonly found: Map<string, Found>;
}

/** A file of calendars while it is read, one calendar after the other. */
class CalendarReader {
  readonly #options: ImportOptions;
  readonly #limit: number;
  readonly #newUid: () => string;
  readonly #names = new ZoneNames();
  readonly #made: MadeDefinitions;
  readonly #skipped: SkippedItem[] = [];
  /** The events by UID, in the order of the file. */
  readonly #groups = new Map<string, FoundGroup>();
  /** How many they are, each occurrence changed on its own being one. */
  #count = 0;
  #name: string | undefined;

  constructor(options: ImportOptions) {
    this.#options = options;
    this.#limit = (options.limits ?? DEFAULT_IMPORT_LIMITS).items;
    this.#newUid = options.uid ?? (() => crypto.randomUUID());
    this.#made = new MadeDefinitions(this.#names, options.now);
  }

  read({ head: lines, blocks }: ReturnType<typeof cutCalendars>[number]): void {
    const head = headOf(lines);
    this.#name ??= text(head, 'NAME') ?? text(head, 'X-WR-CALNAME');
    const calendar = surroundingsOf(head, blocks);
    for (const block of blocks) {
      if (block.name === 'VTIMEZONE') continue;
      const reason = reasonFor(block, calendar) ?? guarded(() => this.#readEvent(block, calendar));
      if (reason !== undefined) this.#skipped.push({ reason, title: titleOf(block), line: block.line });
    }
  }

  /** Keeps an event, or says why not. */
  #readEvent(block: Block, calendar: Surroundings): SkipReason | undefined {
    const event = read(block);
    if (event === undefined) return 'unreadable';
    if (readStart(event) === undefined) return 'incomplete';
    const given = firstProperty(event, 'UID')?.value.trim() ?? '';
    const uid = given === '' ? this.#newUid() : given;
    this.#keep(this.#groupOf(uid, given !== ''), event, { event: completed(event, uid, this.#options.now), line: block.line, calendar });
    return undefined;
  }

  #groupOf(uid: string, named: boolean): FoundGroup {
    let group = this.#groups.get(uid);
    if (group === undefined) this.#groups.set(uid, (group = { named, found: new Map() }));
    return group;
  }

  /** Of two versions of one occurrence, the later one stays; `event` is the candidate as it is in the file. */
  #keep({ found }: FoundGroup, event: Component, candidate: Found): void {
    const key = recurrenceKey(event);
    const other = found.get(key);
    if (other === undefined && ++this.#count > this.#limit) throw new ImportError('too-many', `The file holds more than ${String(this.#limit)} events`);
    const later = other === undefined || compareVersions(event, other.event) >= 0;
    const dropped = later ? other : candidate;
    if (dropped !== undefined) this.#skipped.push({ reason: 'repeated', title: text(dropped.event, 'SUMMARY'), line: dropped.line });
    if (later) found.set(key, candidate);
  }

  /** An object to create for each UID. */
  done(): ImportFile {
    const items: ImportItem[] = [];
    for (const [uid, { named, found }] of this.#groups) {
      const events = [...found.values()];
      const item = guarded(() => this.#itemOf(uid, named, events));
      if (typeof item === 'object') items.push(item);
      else this.#skipped.push({ reason: item, title: text(events[0]?.event, 'SUMMARY'), line: events[0]?.line ?? 1 });
    }
    return { kind: 'calendar', name: this.#name, items, skipped: this.#skipped.sort((a, b) => a.line - b.line) };
  }

  #itemOf(uid: string, named: boolean, found: readonly Found[]): ImportItem | SkipReason {
    const events = found.map(({ event }) => event);
    const scale = found.find(({ calendar }) => calendar.scale !== undefined)?.calendar.scale;
    const calendar = component('VCALENDAR', [
      property('VERSION', '2.0'),
      property('PRODID', encodeText(this.#options.product)),
      ...(scale === undefined ? [] : [scale]),
      ...definitionsFor(found, this.#made),
      ...events,
    ]);
    const [series] = readEvents(calendar, this.#names);
    const shown = series?.master ?? series?.overrides[0];
    if (series === undefined || shown === undefined) return 'incomplete';
    const notified = notifiedAtCreation(events, this.#options.me);
    return {
      uid,
      named,
      text: serialise(calendar),
      title: shown.summary.summary,
      time: timeOf(shown, series.rules.length > 0 || series.dates.length > 0),
      ...(series.issues.size === 0 ? {} : { issues: [...series.issues] }),
      ...(notified === undefined ? {} : { notified }),
    };
  }
}

/**
 * Reads the text of a .ics file. Nothing in it is refused for the fault of
 * something else: what cannot be imported is listed with the reason.
 *
 * @throws ImportError when it holds no calendar, or more events than the limit
 */
export function readCalendarFile(content: string, options: ImportOptions): ImportFile {
  const calendars = cutCalendars(content);
  if (calendars.length === 0) throw new ImportError('nothing', 'The file holds no calendar');
  const reader = new CalendarReader(options);
  for (const calendar of calendars) reader.read(calendar);
  return reader.done();
}

/** Tells an occurrence of the event from the others; the same for every master. */
export function recurrenceKey(event: Component): string {
  const recurrence = firstProperty(event, 'RECURRENCE-ID');
  return recurrence === undefined ? '' : `${recurrence.value.trim()} ${parameterValues(recurrence, 'TZID')[0]?.trim() ?? ''}`;
}
