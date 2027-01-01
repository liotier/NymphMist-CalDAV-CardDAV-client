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
import { parseComponent, sameName, serialise, type Component, type Property } from '../model/content-line.js';
import { component, findProperties, firstProperty, insertChild, parameterValues, property } from '../model/edit.js';
import { decodeText, encodeText } from '../model/text.js';
import { cutCalendars, refold, type Block } from './blocks.js';
import { DEFAULT_IMPORT_LIMITS, ImportError, type ImportedTime, type ImportFile, type ImportItem, type ImportOptions, type SkippedItem, type SkipReason } from './item.js';

/** The messages that carry whole events (RFC 5546 section 1.4). The others answer, cancel or refuse one. */
const WITH_EVENTS: ReadonlySet<string> = new Set(['', 'PUBLISH', 'REQUEST']);
const REASONS: ReadonlyMap<string, SkipReason> = new Map([
  ['VTODO', 'task'],
  ['VJOURNAL', 'journal'],
]);

/** An event of the file, and the zones defined beside it. */
interface Found {
  readonly event: Component;
  readonly line: number;
  readonly zones: readonly Component[];
  readonly scale: Property | undefined;
}

function read(block: Pick<Block, 'lines'>): Component | undefined {
  try {
    return parseComponent(refold(block.lines).join('\n'));
  } catch {
    return undefined;
  }
}

/** The properties of the calendar itself, those that can be read. */
function headOf(lines: readonly string[]): Component {
  const whole = read({ lines: ['BEGIN:VCALENDAR', ...lines, 'END:VCALENDAR'] });
  return whole ?? component('VCALENDAR');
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

/** Definitions of zones made from the platform's database (R-DATA-31); the events of one year share one, since making it takes longer than reading them. */
class MadeDefinitions {
  readonly #names: ZoneNames;
  readonly #now: number;
  readonly #made = new Map<string, Component | undefined>();

  constructor(names: ZoneNames, now: Date) {
    this.#names = names;
    this.#now = Math.floor(now.getTime() / 1000);
  }

  find(tzid: string, start: number): Component | undefined {
    const { year } = civilOf(dayOfWall(start));
    const key = `${String(year)} ${tzid}`;
    if (!this.#made.has(key)) {
      const id = this.#names.find(tzid)?.id;
      // A day earlier covers every zone.
      this.#made.set(key, id === undefined ? undefined : zoneDefinition(tzid, id, wallOf(dayOf(year, 1, 1)) - DAY_SECONDS, this.#now));
    }
    return this.#made.get(key);
  }
}

/** The definitions of the zones that events name: those of the file, else made. */
function definitionsFor(events: readonly Found[], made: MadeDefinitions): Component[] {
  const start = Math.min(...events.flatMap(({ event }) => readStart(event)?.wall ?? []));
  return [...new Set(events.flatMap(({ event }) => [...tzidsOf(event)]))].flatMap(
    (tzid) => events.flatMap(({ zones }) => zones).find((zone) => zoneName(zone) === tzid.trim()) ?? made.find(tzid, start) ?? [],
  );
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
function reasonFor(block: Block, head: Component): SkipReason | undefined {
  if (text(head, 'VERSION') === '1.0') return 'old-format';
  if (block.name !== 'VEVENT') return REASONS.get(block.name) ?? 'other';
  return WITH_EVENTS.has(text(head, 'METHOD')?.toUpperCase() ?? '') ? undefined : 'message';
}

/** An event with its occurrences changed on their own, which share its UID. */
interface FoundGroup {
  /** Whether the file gave the UID. */
  readonly named: boolean;
  readonly found: Found[];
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
    const [definitions, others] = [blocks.filter(({ name }) => name === 'VTIMEZONE'), blocks.filter(({ name }) => name !== 'VTIMEZONE')];
    const zones = definitions.flatMap((block) => (block.closed ? (read(block) ?? []) : []));
    for (const block of others) {
      const reason = reasonFor(block, head) ?? this.#readEvent(block, zones, firstProperty(head, 'CALSCALE'));
      if (reason !== undefined) this.#skipped.push({ reason, title: titleOf(block), line: block.line });
    }
  }

  /** Keeps an event, or says why not. */
  #readEvent(block: Block, zones: readonly Component[], scale: Property | undefined): SkipReason | undefined {
    const event = block.closed ? read(block) : undefined;
    if (event === undefined) return 'unreadable';
    if (readStart(event) === undefined) return 'incomplete';
    const given = firstProperty(event, 'UID')?.value.trim() ?? '';
    const uid = given === '' ? this.#newUid() : given;
    this.#keep(this.#groupOf(uid, given !== ''), event, { event: completed(event, uid, this.#options.now), line: block.line, zones, scale });
    return undefined;
  }

  #groupOf(uid: string, named: boolean): FoundGroup {
    const known = this.#groups.get(uid);
    if (known !== undefined) return known;
    if (this.#groups.size >= this.#limit) throw new ImportError('too-many', `The file holds more than ${String(this.#limit)} events`);
    const group: FoundGroup = { named, found: [] };
    this.#groups.set(uid, group);
    return group;
  }

  /** Of two versions of one occurrence, the later one stays; `event` is the candidate as it is in the file. */
  #keep({ found }: FoundGroup, event: Component, candidate: Found): void {
    const key = recurrenceKey(event);
    const at = found.findIndex((other) => recurrenceKey(other.event) === key);
    const other = found[at];
    if (other === undefined) {
      found.push(candidate);
      return;
    }
    const later = compareVersions(event, other.event) >= 0;
    const dropped = later ? other : candidate;
    this.#skipped.push({ reason: 'repeated', title: text(dropped.event, 'SUMMARY'), line: dropped.line });
    if (later) found[at] = candidate;
  }

  /** An object to create for each UID. */
  done(): ImportFile {
    const items = [...this.#groups].flatMap(([uid, group]) => this.#itemOf(uid, group) ?? []);
    return { kind: 'calendar', name: this.#name, items, skipped: this.#skipped.sort((a, b) => a.line - b.line) };
  }

  #itemOf(uid: string, { named, found }: FoundGroup): ImportItem | undefined {
    const events = found.map(({ event }) => event);
    const scale = found.find((item) => item.scale !== undefined)?.scale;
    const calendar = component('VCALENDAR', [
      property('VERSION', '2.0'),
      property('PRODID', encodeText(this.#options.product)),
      ...(scale === undefined ? [] : [scale]),
      ...definitionsFor(found, this.#made),
      ...events,
    ]);
    const [series] = readEvents(calendar, this.#names);
    const shown = series?.master ?? series?.overrides[0];
    if (series === undefined || shown === undefined) {
      this.#skipped.push({ reason: 'incomplete', title: text(events[0], 'SUMMARY'), line: found[0]?.line ?? 1 });
      return undefined;
    }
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
