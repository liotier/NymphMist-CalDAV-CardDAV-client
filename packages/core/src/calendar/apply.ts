// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Writing the values of a draft into a VEVENT: only the lines of the fields
// that change are written anew (R-DATA-1, R-DATA-3).

import { sameName, type Component, type Property } from '../model/content-line.js';
import { component, findComponents, findProperties, firstProperty, parameterValues, property as newProperty, withParameter, withValue } from '../model/edit.js';
import { decodeText, encodeText, sanitiseInput, splitValue } from '../model/text.js';
import { DAY_SECONDS, modulo } from './civil.js';
import { impliedEnd, ownAttendee, readStart, sameAlarm, timeValue, type DraftAlarm, type DraftTime, type EventDraft, type Repeat, type SingleField } from './draft.js';
import { fitPattern, movePattern, readPattern, withRuleEnd, writePattern } from './pattern.js';
import { parseRule } from './rule.js';
import { formatDuration, formatTime, type TimeValue } from './values.js';
import { UTC, type ObjectZones } from './zones.js';

/**
 * Properties by which some products repeat, in a form of their own, what a
 * standard property says. When the user changes that property, they would
 * contradict it, and their product would show the old value: they go
 * (R-DATA-28). Outlook's HTML description and all-day and busy flags,
 * Apple's place, and the coordinates of the place.
 */
const REPEATED: ReadonlyMap<string, readonly string[]> = new Map([
  ['DESCRIPTION', ['X-ALT-DESC']],
  ['LOCATION', ['X-APPLE-STRUCTURED-LOCATION', 'GEO']],
  ['TRANSP', ['X-MICROSOFT-CDO-BUSYSTATUS', 'X-MICROSOFT-CDO-INTENDEDSTATUS']],
  ['DTSTART', ['X-MICROSOFT-CDO-ALLDAYEVENT']],
]);

function without(event: Component, names: readonly string[]): Component {
  if (!event.children.some((child) => child.kind === 'property' && names.some((name) => sameName(child.name, name)))) return event;
  return { ...event, children: event.children.filter((child) => child.kind !== 'property' || !names.some((name) => sameName(child.name, name))) };
}

/** Puts a property in place of the first of its name (others stay), or after `after`, or after the last property. */
export function putProperty(event: Component, property: Property, after?: string): Component {
  const at = event.children.findIndex((child) => child.kind === 'property' && sameName(child.name, property.name));
  if (at !== -1) return { ...event, children: event.children.with(at, property) };
  let index = after === undefined ? -1 : event.children.findLastIndex((child) => child.kind === 'property' && sameName(child.name, after));
  if (index === -1) index = event.children.findLastIndex((child) => child.kind === 'property');
  return { ...event, children: event.children.toSpliced(index + 1, 0, property) };
}

/** Sets a property to an encoded value, or removes it when the value is empty. */
function setValue(event: Component, name: string, value: string, fresh: Property = newProperty(name, value)): Component {
  const cleaned = without(event, REPEATED.get(name) ?? []);
  if (value === '') return without(cleaned, [name]);
  const existing = firstProperty(cleaned, name);
  // ALTREP gives another form of the text that goes.
  return putProperty(cleaned, existing === undefined ? fresh : withValue(parameterValues(existing, 'ALTREP').length > 0 ? withParameter(existing, 'ALTREP', undefined) : existing, value));
}

function text(value: string): string {
  return encodeText(sanitiseInput(value).trim());
}

/** A URI on one line, without the characters that no URI has. */
function uri(value: string): string {
  return sanitiseInput(value).replaceAll(/\s+/gu, '');
}

/** A property holding a time; the parameters of an existing one that say nothing of its type stay. */
function timeProperty(existing: Property | undefined, name: string, value: TimeValue): Property {
  let property = existing ?? newProperty(name, '');
  if (parameterValues(property, 'TZID')[0] !== value.tzid) property = withParameter(property, 'TZID', value.tzid === undefined ? undefined : [value.tzid]);
  const dated = parameterValues(property, 'VALUE')[0]?.toUpperCase() === 'DATE';
  if (dated !== (value.type === 'date')) property = withParameter(property, 'VALUE', dated ? undefined : ['DATE']);
  return withValue(property, formatTime(value));
}

function sameTime(a: TimeValue, b: TimeValue): boolean {
  return a.type === b.type && a.wall === b.wall && a.tzid === b.tzid;
}

/**
 * Moves an event. DTEND stays DTEND and DURATION stays DURATION where they
 * can say it; an event that had neither gets a DTEND only when its new end
 * is not the one implied.
 */
export function setTime(event: Component, before: DraftTime, after: DraftTime, zones: ObjectZones): Component {
  const [start, end] = [timeValue(after, 'start'), timeValue(after, 'end')];
  const [oldStart, oldEnd] = [timeValue(before, 'start'), timeValue(before, 'end')];
  const zone = zones.of(start) ?? UTC;
  const [from, to] = [zone.toInstant(start.wall), (zones.of(end) ?? zone).toInstant(end.wall)];
  if (after.allDay ? end.wall <= start.wall : to < from) throw new RangeError('The event ends before it starts');
  let result = event;
  if (before.allDay !== after.allDay) result = without(result, REPEATED.get('DTSTART') ?? []);
  if (!sameTime(start, oldStart)) result = putProperty(result, timeProperty(firstProperty(result, 'DTSTART'), 'DTSTART', start));

  const written = firstProperty(result, 'DTEND');
  if (written !== undefined) return sameTime(end, oldEnd) ? result : putProperty(result, timeProperty(written, 'DTEND', end));
  if (sameTime(impliedEnd(result, start, zones), end)) return result;
  const duration = firstProperty(result, 'DURATION');
  if (duration !== undefined && before.allDay === after.allDay && start.tzid === end.tzid && start.type === end.type) {
    const wall = end.wall - start.wall;
    // Whole days are nominal: the same time on a later day, whatever the clocks do.
    const value = wall % DAY_SECONDS === 0 && wall > 0 ? { days: wall / DAY_SECONDS, seconds: 0 } : { days: 0, seconds: to - from };
    return putProperty(result, withValue(duration, formatDuration(value)));
  }
  return putProperty(without(result, ['DURATION']), timeProperty(undefined, 'DTEND', end), 'DTSTART');
}

/** Whether RECUR values read alike. */
function sameRule(a: string, b: string): boolean {
  const parts = (value: string): string => value.trim().toUpperCase().split(';').filter((part) => part !== '').sort().join(';');
  return parts(a) === parts(b);
}

/** Replaces the way a master repeats: its rules and its lists of dates go (R-DATA-26). */
function setRepeat(event: Component, repeat: Repeat, zones: ObjectZones): Component {
  const start = readStart(event);
  if (start === undefined || repeat.type === 'custom') throw new RangeError('A custom rule can be kept, not set');
  const rules = findProperties(event, 'RRULE');
  let result = without(event, ['EXRULE', 'RDATE']);
  if (repeat.type === 'none') return without(result, ['RRULE', 'EXDATE']);
  const value = writePattern(repeat.pattern, start, zones.of(start));
  const [first] = rules;
  if (rules.length > 1) result = without(result, ['RRULE']);
  return putProperty(result, first === undefined ? newProperty('RRULE', value) : withValue(first, value), 'DTEND');
}

/**
 * Lets the rule of a master follow its start: "every Tuesday" becomes "every
 * Wednesday" when the event moves by a day. A custom rule stays, except that
 * its end moves as the start does.
 */
export function followStart(event: Component, before: TimeValue, after: TimeValue, zones: ObjectZones): Component {
  const [property, ...others] = findProperties(event, 'RRULE');
  if (property === undefined || others.length > 0) return event;
  let rule;
  try {
    rule = parseRule(property.value);
  } catch {
    return event;
  }
  const pattern = readPattern(rule, before, zones.of(before));
  if (pattern !== undefined) {
    const moved = movePattern(pattern, before, after);
    const same = before.type === after.type && before.tzid === after.tzid && modulo(before.wall - after.wall, DAY_SECONDS) === 0;
    // Same rule, same end: the text stays as it was.
    if ((same || pattern.end.type !== 'until') && sameRule(writePattern(fitPattern(pattern, before), before, zones.of(before)), writePattern(moved, after, zones.of(after)))) return event;
    return putProperty(event, withValue(property, writePattern(moved, after, zones.of(after))));
  }
  const { until } = rule;
  if (until === undefined) return event;
  const wall = (until.type === 'utc' && before.type !== 'date' ? (zones.of(before) ?? UTC).toWall(until.wall) : until.wall) + after.wall - before.wall;
  const end: TimeValue =
    after.type === 'date'
      ? { type: 'date', wall, tzid: undefined }
      : after.type === 'floating'
        ? { type: 'floating', wall, tzid: undefined }
        : { type: 'utc', wall: (zones.of(after) ?? UTC).toInstant(wall), tzid: undefined };
  return putProperty(event, withValue(property, withRuleEnd(property.value, `UNTIL=${formatTime(end)}`)));
}

/** Answers an invitation (RFC 5545 section 3.2.12): on the user's own ATTENDEE, whose RSVP is then settled (section 3.2.17). */
function setParticipation(event: Component, answer: string | undefined, me: readonly string[]): Component {
  const property = findProperties(event, 'ATTENDEE')[ownAttendee(event, me)];
  if (property === undefined || answer === undefined) return event;
  const answered = withParameter(withParameter(property, 'PARTSTAT', [answer]), 'RSVP', undefined);
  return { ...event, children: event.children.map((child) => (child === property ? answered : child)) };
}

interface FieldContext<Field extends SingleField> {
  readonly before: EventDraft[Field];
  readonly zones: ObjectZones;
  readonly me: readonly string[];
}

/** How each field that holds one value is written. */
const WRITERS: { readonly [Field in SingleField]: (event: Component, value: EventDraft[Field], context: FieldContext<Field>) => Component } = {
  summary: (event, value) => setValue(event, 'SUMMARY', text(value.replaceAll(/[\r\n]+/gu, ' '))),
  location: (event, value) => setValue(event, 'LOCATION', text(value)),
  description: (event, value) => setValue(event, 'DESCRIPTION', text(value)),
  url: (event, value) => setValue(event, 'URL', uri(value)),
  conference: (event, value) =>
    setValue(
      event,
      'CONFERENCE',
      uri(value),
      newProperty('CONFERENCE', uri(value), {
        parameters: [
          { name: 'VALUE', values: ['URI'] },
          { name: 'FEATURE', values: ['AUDIO', 'VIDEO'] },
        ],
      }),
    ),
  color: (event, value) => setValue(event, 'COLOR', uri(value)),
  classification: (event, value) => setValue(event, 'CLASS', uri(value)),
  status: (event, value) => setValue(event, 'STATUS', uri(value)),
  transparent: (event, value) => setValue(event, 'TRANSP', value ? 'TRANSPARENT' : 'OPAQUE'),
  participation: (event, value, { me }) => setParticipation(event, value, me),
  time: (event, value, { before, zones }) => setTime(event, before, value, zones),
  repeat: (event, value, { zones }) => setRepeat(event, value, zones),
};

/** Sets one field that holds one value. */
export function setField<Field extends SingleField>(event: Component, field: Field, value: EventDraft[Field], context: FieldContext<Field>): Component {
  return WRITERS[field](event, value, context);
}

/** Adds a category, or removes it from every list that holds it. */
export function setCategory(event: Component, category: string, present: boolean): Component {
  const encoded = text(category);
  const names = (property: Property): string[] => splitValue(property.value, ',');
  const holds = (value: string): boolean => decodeText(value).trim() === category.trim();
  const lists = findProperties(event, 'CATEGORIES');
  if (!present) {
    // The same event, not a copy: what is not changed is not written (R-DATA-1).
    if (!lists.some((list) => names(list).some(holds))) return event;
    return {
      ...event,
      children: event.children.flatMap((child) => {
        if (child.kind !== 'property' || !sameName(child.name, 'CATEGORIES') || !names(child).some(holds)) return [child];
        const rest = names(child).filter((value) => !holds(value));
        return rest.length === 0 ? [] : [withValue(child, rest.join(','))];
      }),
    };
  }
  if (encoded === '' || lists.some((list) => names(list).some(holds))) return event;
  const last = lists.at(-1);
  if (last === undefined) return putProperty(event, newProperty('CATEGORIES', encoded));
  const joined = withValue(last, last.value.trim() === '' ? encoded : `${last.value},${encoded}`);
  return { ...event, children: event.children.map((child) => (child === last ? joined : child)) };
}

function triggerProperty(existing: Property | undefined, { trigger }: DraftAlarm): Property {
  let property = existing ?? newProperty('TRIGGER', '');
  const set = (name: string, value: string | undefined): void => {
    if (parameterValues(property, name)[0]?.toUpperCase() !== value) property = withParameter(property, name, value === undefined ? undefined : [value]);
  };
  if (trigger.kind === 'absolute') {
    set('VALUE', 'DATE-TIME');
    set('RELATED', undefined);
    return withValue(property, formatTime(trigger.at));
  }
  if (parameterValues(property, 'VALUE')[0]?.toUpperCase() === 'DATE-TIME') set('VALUE', undefined);
  // RELATED=START is the default, and stays where it is written.
  if (trigger.to === 'end' || parameterValues(property, 'RELATED')[0]?.toUpperCase() === 'END') set('RELATED', trigger.to === 'end' ? 'END' : undefined);
  return withValue(property, formatDuration(trigger.offset));
}

/** The alarms of an event as a list to work on: each VALARM with what a draft reads of it. */
export interface PlacedAlarm {
  readonly component: Component;
  readonly draft: DraftAlarm;
}

export function placedAlarms(event: Component, drafts: readonly DraftAlarm[]): PlacedAlarm[] {
  const all = findComponents(event, 'VALARM');
  return drafts.flatMap((draft) => {
    const found = draft.origin === undefined ? undefined : all[draft.origin];
    return found === undefined ? [] : [{ component: found, draft }];
  });
}

/** Changes the trigger of an alarm; its other properties stay (R-DATA-27). */
export function changeAlarm(event: Component, alarm: PlacedAlarm, after: DraftAlarm): Component {
  if (sameAlarm(alarm.draft, after)) return event;
  const changed = putProperty(alarm.component, triggerProperty(firstProperty(alarm.component, 'TRIGGER'), after));
  return { ...event, children: event.children.map((child) => (child === alarm.component ? changed : child)) };
}

export function removeAlarm(event: Component, alarm: PlacedAlarm): Component {
  return { ...event, children: event.children.filter((child) => child !== alarm.component) };
}

/** Adds an alarm that shows a message, which RFC 5545 section 3.6.6 requires to have a text. */
export function addAlarm(event: Component, alarm: DraftAlarm): Component {
  const added = component('VALARM', [newProperty('ACTION', 'DISPLAY'), triggerProperty(undefined, alarm), newProperty('DESCRIPTION', 'Reminder')]);
  return { ...event, children: [...event.children, added] };
}
