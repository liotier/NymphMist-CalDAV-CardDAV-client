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
import { formatTime, readDuration } from '../calendar/values.js';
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

/** A duration that is one and goes forward, in seconds. */
function secondsOf(value: string | undefined): number | undefined {
  const duration = value === undefined ? undefined : readDuration(value);
  const seconds = duration === undefined ? 0 : duration.days * DAY_SECONDS + duration.seconds;
  return seconds > 0 ? seconds : undefined;
}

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

/**
 * Reads the text of a .ics file. Nothing in it is refused for the fault of
 * something else: what cannot be imported is listed with the reason.
 *
 * @throws ImportError when it holds no calendar, or more events than the limit
 */
export function readCalendarFile(content: string, options: ImportOptions): ImportFile {
  const calendars = cutCalendars(content);
  if (calendars.length === 0) throw new ImportError('nothing', 'The file holds no calendar');
  const { items: limit } = options.limits ?? DEFAULT_IMPORT_LIMITS;
  let ranked = 0;
  const byRank = (): string => `nymphmist-${String((ranked += 1))}`;
  const newUid = options.uid ?? (options.published === true ? byRank : () => crypto.randomUUID());
  const names = new ZoneNames();
  const made = new MadeDefinitions(names, options.now);
  const skipped: SkippedItem[] = [];
  const skip = (reason: SkipReason, block: Block): void => {
    skipped.push({ reason, title: titleOf(block), line: block.line });
  };
  let name: string | undefined;
  let color: string | undefined;
  let refreshSeconds: number | undefined;

  /** The events by UID, in the order of the file. */
  const groups = new Map<string, { readonly named: boolean; readonly found: Found[] }>();
  for (const { head: lines, blocks } of calendars) {
    const head = headOf(lines);
    name ??= text(head, 'NAME') ?? text(head, 'X-WR-CALNAME');
    color ??= /^#[\da-f]{6}/iu.exec(text(head, 'X-APPLE-CALENDAR-COLOR') ?? '')?.[0];
    refreshSeconds ??= secondsOf(text(head, 'REFRESH-INTERVAL') ?? text(head, 'X-PUBLISHED-TTL'));
    const old = text(head, 'VERSION') === '1.0';
    const message = !WITH_EVENTS.has(text(head, 'METHOD')?.toUpperCase() ?? '');
    const zones = blocks.filter((block) => block.name === 'VTIMEZONE').flatMap((block) => (block.closed ? (read(block) ?? []) : []));
    for (const block of blocks) {
      if (block.name === 'VTIMEZONE') continue;
      if (old) skip('old-format', block);
      else if (block.name !== 'VEVENT') skip(REASONS.get(block.name) ?? 'other', block);
      else if (message) skip('message', block);
      else {
        const event = block.closed ? read(block) : undefined;
        if (event === undefined) {
          skip('unreadable', block);
          continue;
        }
        if (readStart(event) === undefined) {
          skip('incomplete', block);
          continue;
        }
        const given = firstProperty(event, 'UID')?.value.trim() ?? '';
        const uid = given === '' ? newUid() : given;
        let group = groups.get(uid);
        if (group === undefined) {
          if (groups.size >= limit) throw new ImportError('too-many', `The file holds more than ${String(limit)} events`);
          group = { named: given !== '', found: [] };
          groups.set(uid, group);
        }
        const found: Found = { event: completed(event, uid, options.now), line: block.line, zones, scale: firstProperty(head, 'CALSCALE') };
        const key = recurrenceKey(event);
        const same = group.found.findIndex((other) => recurrenceKey(other.event) === key);
        const other = group.found[same];
        if (other === undefined) {
          group.found.push(found);
          continue;
        }
        const later = compareVersions(event, other.event) >= 0;
        const dropped = later ? other : found;
        skipped.push({ reason: 'repeated', title: text(dropped.event, 'SUMMARY'), line: dropped.line });
        if (later) group.found[same] = found;
      }
    }
  }

  const items: ImportItem[] = [];
  for (const [uid, { named, found }] of groups) {
    const events = found.map(({ event }) => event);
    const scale = found.find((item) => item.scale !== undefined)?.scale;
    const calendar = component('VCALENDAR', [
      property('VERSION', '2.0'),
      property('PRODID', encodeText(options.product)),
      ...(scale === undefined ? [] : [scale]),
      ...definitionsFor(found, made),
      ...events,
    ]);
    const [series] = readEvents(calendar, names);
    const shown = series?.master ?? series?.overrides[0];
    if (series === undefined || shown === undefined) {
      skipped.push({ reason: 'incomplete', title: text(events[0], 'SUMMARY'), line: found[0]?.line ?? 1 });
      continue;
    }
    const notified = notifiedAtCreation(events, options.me);
    items.push({
      uid,
      named,
      text: serialise(calendar),
      title: shown.summary.summary,
      time: timeOf(shown, series.rules.length > 0 || series.dates.length > 0),
      ...(series.issues.size === 0 ? {} : { issues: [...series.issues] }),
      ...(notified === undefined ? {} : { notified }),
    });
  }
  return {
    kind: 'calendar',
    name,
    ...(color === undefined ? {} : { color }),
    ...(refreshSeconds === undefined ? {} : { refreshSeconds }),
    items,
    skipped: skipped.sort((a, b) => a.line - b.line),
  };
}

/** Tells an occurrence of the event from the others; the same for every master. */
export function recurrenceKey(event: Component): string {
  const recurrence = firstProperty(event, 'RECURRENCE-ID');
  return recurrence === undefined ? '' : `${recurrence.value.trim()} ${parameterValues(recurrence, 'TZID')[0]?.trim() ?? ''}`;
}
