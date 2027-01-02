// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Editing events: drafts, scopes, merges, deletions and creation (R-DATA-1 to
// R-DATA-9, R-DATA-24 to R-DATA-32, R-UX-1 to R-UX-4, R-UX-8).

import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { emptyDraft, endsTooEarly, eventOperations, wallClockIn, type DraftTime, type DraftZone, type EventDraft, type SingleField } from '../../src/calendar/draft.js';
import { deleteEvent, editScopes, newEvent, openDraft, putBack, replayEvent, type EventChoice, type EventTarget, type EventWrite } from '../../src/calendar/edit.js';
import type { RepeatPattern } from '../../src/calendar/pattern.js';
import { occurrencesOf, readEvents, type EventSeries } from '../../src/calendar/series.js';
import { readTime } from '../../src/calendar/values.js';
import { platformZone, ZoneNames } from '../../src/calendar/zones.js';
import { parseComponent, serialise, type Component } from '../../src/model/content-line.js';

const FIXTURES = new URL('../../../../test/fixtures/', import.meta.url);
const write: EventWrite = {
  names: new ZoneNames(),
  me: ['mailto:me@example.org'],
  now: new Date('2027-01-02T03:04:05Z'),
  product: '-//Test//Test//EN',
};
const PARIS = platformZone('Europe/Paris');
const HOUR = 3600;

const wall = (text: string): number => readTime(text, undefined)?.wall ?? Number.NaN;
const at = (iso: string): Temporal.PlainDateTime => Temporal.PlainDateTime.from(iso);
const paris = { type: 'zoned', tzid: 'Europe/Paris' } as const;

function calendar(...events: string[][]): string {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Other//EN', ...events.flatMap((lines) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
}

const SINGLE = calendar(['UID:one', 'DTSTAMP:20260101T000000Z', 'DTSTART;TZID=Europe/Paris:20270105T100000', 'DTEND;TZID=Europe/Paris:20270105T113000', 'SUMMARY:Lunch', 'X-KEEP;P="a:b":c']);

/** Every Tuesday, once moved to 15:00 and once with another title, one deleted. */
const WEEKLY = calendar(
  ['UID:one', 'DTSTAMP:20260101T000000Z', 'DTSTART;TZID=Europe/Paris:20270105T100000', 'DTEND;TZID=Europe/Paris:20270105T113000', 'RRULE:FREQ=WEEKLY;BYDAY=TU', 'EXDATE;TZID=Europe/Paris:20270119T100000', 'SUMMARY:Meeting', 'LOCATION:Room 1'],
  ['UID:one', 'DTSTAMP:20260101T000000Z', 'RECURRENCE-ID;TZID=Europe/Paris:20270112T100000', 'DTSTART;TZID=Europe/Paris:20270112T150000', 'DTEND;TZID=Europe/Paris:20270112T163000', 'SUMMARY:Meeting', 'LOCATION:Room 1'],
  ['UID:one', 'DTSTAMP:20260101T000000Z', 'RECURRENCE-ID;TZID=Europe/Paris:20270126T100000', 'DTSTART;TZID=Europe/Paris:20270126T100000', 'DTEND;TZID=Europe/Paris:20270126T113000', 'SUMMARY:Special meeting', 'LOCATION:Room 1'],
);

const all: EventTarget = { uid: 'one', original: undefined, scope: 'all' };
const occurrence = (original: string, scope: EventTarget['scope'] = 'this'): EventTarget => ({ uid: 'one', original: wall(original), scope });

interface Edited {
  readonly text: string;
  readonly created: string | undefined;
  readonly dropped: number;
}

function draftOf(text: string, target: EventTarget = all): EventDraft {
  const draft = openDraft(parseComponent(text), target, write);
  if (draft === undefined) throw new Error('Nothing to edit');
  return draft;
}

function edit(text: string, target: EventTarget, change: Partial<EventDraft> | ((draft: EventDraft) => Partial<EventDraft>)): Edited {
  const base = parseComponent(text);
  const draft = draftOf(text, target);
  const operations = eventOperations(draft, { ...draft, ...(typeof change === 'function' ? change(draft) : change) });
  const result = replayEvent(base, base, { target, operations, splitUid: 'two' }, write);
  if (result.status !== 'replayed') throw new Error(result.status);
  expect(result.conflicts).toEqual([]);
  return { text: serialise(result.calendar), created: result.created === undefined ? undefined : serialise(result.created), dropped: result.dropped };
}

/** Without the definitions of zones, which have times and rules of their own. */
const withoutZones = (text: string): string => text.replaceAll(/BEGIN:VTIMEZONE[\s\S]*?END:VTIMEZONE\r\n/gu, '');

/** The lines that differ, removed and added, without those that every write maintains (R-DATA-9). */
function changes(before: string, after: string): string[] {
  const maintained = /^(?:PRODID|DTSTAMP|LAST-MODIFIED)[:;]/u;
  const [old, fresh] = [before.split('\r\n'), after.split('\r\n')];
  const removed = old.filter((line) => !maintained.test(line));
  const added: string[] = [];
  for (const line of fresh) {
    const index = removed.indexOf(line);
    if (index !== -1) removed.splice(index, 1);
    else if (!maintained.test(line)) added.push(`+${line}`);
  }
  return [...removed.map((line) => `-${line}`), ...added];
}

const time = (start: string, end: string, zone: DraftTime['startZone'] = paris): DraftTime => ({ allDay: false, start: at(start), end: at(end), startZone: zone, endZone: zone });
const weekly = (weekdays: readonly number[], end: RepeatPattern['end'] = { type: 'never' }): EventDraft['repeat'] => ({
  type: 'pattern',
  pattern: { frequency: 'WEEKLY', interval: 1, weekdays, weekStart: 0, on: 'date', end },
});

function seriesOf(...texts: (string | undefined)[]): EventSeries[] {
  return texts.flatMap((text) => (text === undefined ? [] : readEvents(parseComponent(text), write.names)));
}

/** The occurrences between two dates, in the time of Paris: start, end, title. */
function list(texts: readonly (string | undefined)[], from: string, to: string): string[] {
  const local = (instant: number, allDay: boolean): string => new Date((allDay ? instant : PARIS.toWall(instant)) * 1000).toISOString().slice(0, 16);
  return seriesOf(...texts)
    .flatMap((series) => occurrencesOf(series, { from: PARIS.toInstant(wall(from)), to: PARIS.toInstant(wall(to)), display: PARIS }).occurrences)
    .map(({ start, end, allDay, version }) => `${local(start, allDay)}/${local(end, allDay)} ${version.summary.summary}`)
    .sort();
}

describe('an event that does not repeat', () => {
  it('changes the lines of the fields changed, and those that every write maintains (R-DATA-1, R-DATA-9)', () => {
    const { text } = edit(SINGLE, all, { summary: 'Dinner, late', location: 'Café; terrace' });
    expect(changes(SINGLE, text)).toEqual(['-SUMMARY:Lunch', '+SUMMARY:Dinner\\, late', '+LOCATION:Café\\; terrace']);
    expect(text).toContain('PRODID:-//Test//Test//EN\r\n');
    expect(text).toContain('DTSTAMP:20270102T030405Z\r\n');
    expect(text).toContain('LAST-MODIFIED:20270102T030405Z\r\n');
    expect(text).not.toContain('SEQUENCE');
  });

  it('writes nothing for an edit that changes nothing', () => {
    const base = parseComponent(SINGLE);
    const result = replayEvent(base, base, { target: all, operations: [], splitUid: '' }, write);
    expect(result).toMatchObject({ status: 'replayed', changed: false });
    expect(result.status === 'replayed' && result.calendar).toBe(base);
  });

  it('moves in its own zone, and counts the revision (R-DATA-24, R-DATA-9)', () => {
    const { text } = edit(SINGLE, all, { time: time('2027-01-06T09:00', '2027-01-06T10:30') });
    expect(changes(SINGLE, text)).toEqual([
      '-DTSTART;TZID=Europe/Paris:20270105T100000',
      '-DTEND;TZID=Europe/Paris:20270105T113000',
      '+DTSTART;TZID=Europe/Paris:20270106T090000',
      '+DTEND;TZID=Europe/Paris:20270106T103000',
      '+SEQUENCE:1',
    ]);
  });

  it('brings the definition of a zone that the edit introduces, once (R-DATA-31)', () => {
    const kathmandu = { type: 'zoned', tzid: 'Asia/Kathmandu' } as const;
    const { text } = edit(SINGLE, all, { time: time('2027-01-05T10:00', '2027-01-05T11:30', kathmandu) });
    expect(text.match(/BEGIN:VTIMEZONE/gu)).toHaveLength(1);
    expect(text).toContain('TZID:Asia/Kathmandu\r\n');
    expect(text.indexOf('BEGIN:VTIMEZONE')).toBeLessThan(text.indexOf('BEGIN:VEVENT'));
    const again = edit(text, all, { time: time('2027-01-05T12:00', '2027-01-05T13:30', kathmandu) });
    expect(again.text.match(/BEGIN:VTIMEZONE/gu)).toHaveLength(1);
  });

  it('becomes an all-day event, and back (R-DATA-24)', () => {
    const { text } = edit(SINGLE, all, { time: { ...time('2027-01-05T00:00', '2027-01-07T00:00', { type: 'floating' }), allDay: true } });
    expect(text).toContain('DTSTART;VALUE=DATE:20270105\r\nDTEND;VALUE=DATE:20270107\r\n');
    const back = edit(text, all, { time: time('2027-01-05T10:00', '2027-01-05T11:30') });
    expect(changes(SINGLE, withoutZones(back.text)).filter((line) => line.includes('DT'))).toEqual([]);
  });

  it('keeps DURATION, UTC and floating times in their form', () => {
    const duration = calendar(['UID:one', 'DTSTAMP:20260101T000000Z', 'DTSTART:20270105T100000Z', 'DURATION:PT1H30M', 'SUMMARY:A']);
    const utc = { type: 'utc' } as const;
    expect(changes(duration, edit(duration, all, { time: time('2027-01-06T10:00', '2027-01-06T11:30', utc) }).text)).toEqual(['-DTSTART:20270105T100000Z', '+DTSTART:20270106T100000Z', '+SEQUENCE:1']);
    expect(changes(duration, edit(duration, all, { time: time('2027-01-05T10:00', '2027-01-05T12:00', utc) }).text)).toEqual(['-DURATION:PT1H30M', '+DURATION:PT2H', '+SEQUENCE:1']);
    const floating = calendar(['UID:one', 'DTSTAMP:20260101T000000Z', 'DTSTART:20270105T100000', 'SUMMARY:A']);
    expect(changes(floating, edit(floating, all, { time: time('2027-01-05T10:00', '2027-01-05T11:00', { type: 'floating' }) }).text)).toEqual(['+DTEND:20270105T110000', '+SEQUENCE:1']);
  });

  it('refuses to end before it starts', () => {
    expect(() => edit(SINGLE, all, { time: time('2027-01-05T10:00', '2027-01-05T09:00') })).toThrow(RangeError);
  });

  it('removes what other products repeat of a property that changes (R-DATA-28)', () => {
    const outlook = calendar(['UID:one', 'DTSTAMP:20260101T000000Z', 'DTSTART;VALUE=DATE:20270105', 'DESCRIPTION;ALTREP="data:text/html,x":Old', 'X-ALT-DESC;FMTTYPE=text/html:<b>Old</b>', 'LOCATION:There', 'GEO:48.8;2.3', 'X-APPLE-STRUCTURED-LOCATION;VALUE=URI:geo:48.8,2.3', 'SUMMARY:A']);
    expect(changes(outlook, edit(outlook, all, { description: 'New\nline' }).text)).toEqual(['-DESCRIPTION;ALTREP="data:text/html,x":Old', '-X-ALT-DESC;FMTTYPE=text/html:<b>Old</b>', '+DESCRIPTION:New\\nline']);
    expect(changes(outlook, edit(outlook, all, { location: '' }).text)).toEqual(['-LOCATION:There', '-GEO:48.8;2.3', '-X-APPLE-STRUCTURED-LOCATION;VALUE=URI:geo:48.8,2.3']);
    expect(changes(outlook, edit(outlook, all, { summary: 'B' }).text)).toEqual(['-SUMMARY:A', '+SUMMARY:B']);
  });

  it('adds and removes categories where they are (R-DATA-28)', () => {
    const tagged = SINGLE.replace('SUMMARY:Lunch', 'CATEGORIES:Work,Fun\r\nCATEGORIES;LANGUAGE=en:Food\\, drink\r\nSUMMARY:Lunch');
    const draft = draftOf(tagged);
    expect(draft.categories).toEqual(['Work', 'Fun', 'Food, drink']);
    expect(changes(tagged, edit(tagged, all, { categories: ['Work', 'Food, drink', 'Paris; France'] }).text)).toEqual(['-CATEGORIES:Work,Fun', '-CATEGORIES;LANGUAGE=en:Food\\, drink', '+CATEGORIES:Work', '+CATEGORIES;LANGUAGE=en:Food\\, drink,Paris\\; France']);
    expect(edit(tagged, all, { categories: [] }).text).not.toContain('CATEGORIES');
  });

  it('changes an alarm without losing what else it holds, and adds valid ones (R-DATA-27)', () => {
    const alarmed = SINGLE.replace('X-KEEP', ['BEGIN:VALARM', 'UID:a1', 'ACTION:EMAIL', 'TRIGGER;RELATED=START:-PT15M', 'ATTENDEE:mailto:x@example.org', 'SUMMARY:S', 'DESCRIPTION:D', 'ACKNOWLEDGED:20270101T000000Z', 'END:VALARM', 'BEGIN:VALARM', 'ACTION:AUDIO', 'TRIGGER;VALUE=DATE-TIME:20270105T080000Z', 'END:VALARM', 'X-KEEP'].join('\r\n'));
    const { alarms } = draftOf(alarmed);
    expect(alarms.map(({ action }) => action)).toEqual(['EMAIL', 'AUDIO']);
    const [email] = alarms;
    if (email === undefined) throw new Error('No alarm');
    const { text } = edit(alarmed, all, {
      alarms: [
        { ...email, trigger: { kind: 'relative', to: 'start', offset: { days: -1, seconds: 0 } } },
        { origin: undefined, action: 'DISPLAY', trigger: { kind: 'relative', to: 'end', offset: { days: 0, seconds: 0 } } },
      ],
    });
    expect(changes(alarmed, text)).toEqual([
      '-TRIGGER;RELATED=START:-PT15M',
      '-ACTION:AUDIO',
      '-TRIGGER;VALUE=DATE-TIME:20270105T080000Z',
      '+TRIGGER;RELATED=START:-P1D',
      '+ACTION:DISPLAY',
      '+TRIGGER;RELATED=END:PT0S',
      '+DESCRIPTION:Reminder',
    ]);
  });

  it("answers an invitation on the user's own line, without a new revision (R-DATA-29, R-DATA-9)", () => {
    const invited = SINGLE.replace('SUMMARY:Lunch', 'SUMMARY:Lunch\r\nORGANIZER:mailto:boss@example.org\r\nATTENDEE;CN=Me;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:MAILTO:Me@Example.org\r\nATTENDEE:mailto:other@example.org');
    expect(draftOf(invited).participation).toBe('NEEDS-ACTION');
    expect(changes(invited, edit(invited, all, { participation: 'ACCEPTED' }).text)).toEqual(['-ATTENDEE;CN=Me;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:MAILTO:Me@Example.org', '+ATTENDEE;CN=Me;PARTSTAT=ACCEPTED:MAILTO:Me@Example.org']);
    // The organiser counts revisions, an attendee does not (RFC 5546 section 2.1.4).
    expect(edit(invited, all, { time: time('2027-01-06T10:00', '2027-01-06T11:00') }).text).not.toContain('SEQUENCE');
  });

  it('writes the other properties (R-DATA-28), without characters that would break the object (R-DATA-8)', () => {
    const { text } = edit(SINGLE, all, { url: ' https://example.org/\r\na ', conference: 'https://meet.example.org/x', color: 'tomato', classification: 'PRIVATE', transparent: true, status: 'TENTATIVE', summary: `Lunch${String.fromCodePoint(7)}\nBEGIN:VEVENT` });
    expect(changes(SINGLE, text)).toEqual([
      '-SUMMARY:Lunch',
      '+SUMMARY:Lunch BEGIN:VEVENT',
      '+URL:https://example.org/a',
      '+CONFERENCE;VALUE=URI;FEATURE=AUDIO,VIDEO:https://meet.example.org/x',
      '+COLOR:tomato',
      '+CLASS:PRIVATE',
      '+TRANSP:TRANSPARENT',
      '+STATUS:TENTATIVE',
      '+SEQUENCE:1',
    ]);
  });

  it('starts to repeat', () => {
    const { text } = edit(SINGLE, all, { repeat: weekly([1, 3], { type: 'until', day: Temporal.PlainDate.from('2027-06-30') }) });
    // The end of 30 June in Paris, in UTC.
    expect(changes(SINGLE, text)).toEqual(['+RRULE:FREQ=WEEKLY;UNTIL=20270630T215959Z;BYDAY=TU,TH', '+SEQUENCE:1']);
    expect(draftOf(text).repeat).toEqual(weekly([1, 3], { type: 'until', day: Temporal.PlainDate.from('2027-06-30') }));
  });
});

describe('the corpus (R-DATA-3)', () => {
  const files = readdirSync(new URL('corpus/', FIXTURES)).filter((file) => file.endsWith('.ics')).sort();

  const read = (file: string): string => readFileSync(new URL(`corpus/${file}`, FIXTURES), 'utf8').replaceAll(/\r?\n/gu, '\r\n');

  /** A content line as written, folds included, after the components that hold it: `VCALENDAR/VEVENT/VALARM/TRIGGER:...`. */
  function contentLines(text: string): string[] {
    const path: string[] = [];
    return text.split(/\r\n(?![ \t])/u).map((line) => {
      const [, keyword, name] = /^(BEGIN|END):(.*)$/u.exec(line) ?? [];
      if (keyword === 'BEGIN' && name !== undefined) path.push(name);
      const placed = `${path.join('/')}/${line}`;
      if (keyword === 'END') path.pop();
      return placed;
    });
  }
  const nameOf = (line: string): string => /^[^:;]*/u.exec(line)?.[0] ?? '';
  /** What every write maintains (R-DATA-9), but the revision number. */
  const MAINTAINED = ['VCALENDAR/PRODID', 'VCALENDAR/VEVENT/DTSTAMP', 'VCALENDAR/VEVENT/LAST-MODIFIED'];

  /** The lines of a version, in order, without those of the named properties. */
  function others(text: string, names: readonly string[]): string[] {
    const left = new Set([...MAINTAINED, ...names.map((name) => `VCALENDAR/VEVENT/${name}`)]);
    return contentLines(text).filter((line) => !left.has(nameOf(line)));
  }

  /**
   * A change of each field that holds one value, with the properties that it
   * may touch: its own, those that repeat it (R-DATA-28), and SEQUENCE where
   * the change makes a revision (R-DATA-9).
   */
  const CHANGES: { readonly [Field in Exclude<SingleField, 'participation' | 'repeat'>]: { readonly value: (draft: EventDraft) => EventDraft[Field]; readonly names: readonly string[] } } = {
    summary: { value: () => 'Edited; by, the\\test', names: ['SUMMARY'] },
    location: { value: () => 'Room 9, "second" floor', names: ['LOCATION', 'X-APPLE-STRUCTURED-LOCATION', 'GEO'] },
    description: { value: () => `Two lines,\nthe second ${'long '.repeat(40)}`.trim(), names: ['DESCRIPTION', 'X-ALT-DESC'] },
    url: { value: () => 'https://example.org/edited', names: ['URL'] },
    conference: { value: () => 'https://meet.example.org/edited', names: ['CONFERENCE'] },
    color: { value: () => 'tomato', names: ['COLOR'] },
    classification: { value: () => 'CONFIDENTIAL', names: ['CLASS'] },
    transparent: { value: ({ transparent }) => !transparent, names: ['TRANSP', 'X-MICROSOFT-CDO-BUSYSTATUS', 'X-MICROSOFT-CDO-INTENDEDSTATUS'] },
    status: { value: () => 'TENTATIVE', names: ['STATUS', 'SEQUENCE'] },
    // A quarter of an hour later, or for whole days one day more.
    time: {
      value: ({ time: { start, end, ...rest } }) => (rest.allDay ? { ...rest, start, end: end.add({ days: 1 }) } : { ...rest, start: start.add({ minutes: 15 }), end: end.add({ minutes: 15 }) }),
      names: ['DTSTART', 'DTEND', 'DURATION', 'RECURRENCE-ID', 'EXDATE', 'RDATE', 'RRULE', 'SEQUENCE'],
    },
  };
  const FIELDS = Object.keys(CHANGES) as (keyof typeof CHANGES)[];
  const changed = (draft: EventDraft, fields: readonly (keyof typeof CHANGES)[]): Partial<EventDraft> => Object.fromEntries(fields.map((field) => [field, CHANGES[field].value(draft)]));

  const targets = (text: string): EventTarget[] => seriesOf(text).flatMap(({ uid, master }) => (master === undefined ? [] : [{ uid, original: undefined, scope: 'all' } as const]));
  const withEvent = files.filter((file) => targets(read(file)).length > 0);

  it('holds events of every kind', () => {
    expect(withEvent).toHaveLength(files.length - 2);
  });

  it.each(withEvent)('%s: each field in turn, then all of them; every other line stays, in its place', (file) => {
    const text = read(file);
    for (const target of targets(text)) {
      const draft = draftOf(text, target);
      // A draft written back as it is changes nothing.
      expect(eventOperations(draft, draftOf(text, target))).toEqual([]);
      for (const fields of [...FIELDS.map((field) => [field]), FIELDS]) {
        const change = changed(draft, fields);
        const edited = edit(text, target, change).text;
        const names = fields.flatMap((field) => CHANGES[field].names);
        expect(others(edited, names), fields.join()).toEqual(others(text, names));
        expect(draftOf(edited, target), fields.join()).toMatchObject(change);
      }
    }
  });

  it.each(withEvent)('%s: categories and alarms added, changed and removed; every other line stays, in its place', (file) => {
    const text = read(file);
    for (const target of targets(text)) {
      const draft = draftOf(text, target);
      const later = { kind: 'relative', to: 'start', offset: { days: 0, seconds: -7200 } } as const;

      const added = edit(text, target, { categories: [...draft.categories, 'Edited'], alarms: [...draft.alarms, { origin: undefined, action: 'DISPLAY', trigger: later }] }).text;
      const alarm = ['BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT2H', 'DESCRIPTION:Reminder', 'END:VALARM'].join('\r\n');
      expect(others(added.replaceAll(`${alarm}\r\n`, ''), ['CATEGORIES'])).toEqual(others(text, ['CATEGORIES']));
      expect(draftOf(added, target)).toMatchObject({ categories: [...draft.categories, 'Edited'], alarms: [...draft.alarms, { trigger: later }] });
      // Removed again, what was there is there still, to the byte.
      const again = draftOf(added, target);
      const back = edit(added, target, { categories: draft.categories, alarms: again.alarms.slice(0, -1) }).text;
      expect(others(back, [])).toEqual(others(text, []));

      if (draft.alarms.length > 0) {
        const moved = edit(text, target, { alarms: draft.alarms.map((item) => ({ ...item, trigger: later })) }).text;
        const triggers = ['VALARM/TRIGGER'];
        expect(others(moved, triggers)).toEqual(others(text, triggers));
        expect(draftOf(moved, target).alarms.map(({ trigger }) => trigger)).toEqual(draft.alarms.map(() => later));
      }
      const bare = edit(text, target, { categories: [], alarms: [] }).text;
      const kept = others(text, ['CATEGORIES']).filter((line) => !line.startsWith('VCALENDAR/VEVENT/VALARM/'));
      expect(others(bare, ['CATEGORIES'])).toEqual(kept);
      expect(draftOf(bare, target)).toMatchObject({ categories: [], alarms: [] });
    }
  });

  it.each(withEvent)('%s: one occurrence of it; nothing of the rest changes', (file) => {
    // An event that does not repeat is made to, so that every dialect goes through it.
    const text = read(file);
    const repeats = /^RRULE/mu.test(withoutZones(text));
    for (const target of targets(text)) {
      const series = repeats ? text : edit(text, target, ({ time }) => ({ repeat: weekly([time.start.dayOfWeek - 1]) })).text;
      const [found] = seriesOf(series).filter(({ uid }) => uid === target.uid);
      const original = found === undefined ? undefined : occurrencesOf(found, { from: found.master?.start.wall ?? 0, to: (found.master?.start.wall ?? 0) + 400 * 86400, display: PARIS }).occurrences.find(({ version }) => version.recurrenceId === undefined)?.original;
      if (original === undefined) throw new Error('No occurrence to edit');
      const one: EventTarget = { uid: target.uid, original, scope: 'this' };
      const change = changed(draftOf(series, one), FIELDS);
      const edited = edit(series, one, change).text;
      expect(draftOf(edited, one)).toMatchObject(change);
      // One more event, at the end; the others are as they were, DTSTAMP included.
      const events = (value: string): string[] => value.match(/BEGIN:VEVENT\r\n[\s\S]*?END:VEVENT\r\n/gu) ?? [];
      const fresh = events(edited).at(-1) ?? '';
      expect(events(edited).slice(0, -1)).toEqual(events(series));
      const product = (value: string): string => value.replace(/^PRODID.*\r\n(?:[ \t].*\r\n)*/mu, '');
      expect(product(edited.replace(fresh, ''))).toBe(product(series));
      // What the new event does not say anew, it says as its master does.
      const names = [...FIELDS.flatMap((field) => CHANGES[field].names), 'RRULE', 'EXDATE', 'RDATE', 'RECURRENCE-ID', 'SEQUENCE'];
      const wrap = (event: string): string => `BEGIN:VCALENDAR\r\n${event}`;
      expect(others(wrap(fresh), names)).toEqual(others(wrap(events(series)[found?.master?.index ?? 0] ?? ''), names));
    }
  });
});

describe('one occurrence (R-DATA-25)', () => {
  it('gets an override that says the rest as its master does', () => {
    const { text } = edit(WEEKLY, occurrence('20270202T100000'), (draft) => {
      expect(draft).toMatchObject({ summary: 'Meeting', repeat: { type: 'none' } });
      expect(draft.time.start.toString()).toBe('2027-02-02T10:00:00');
      return { summary: 'Budget' };
    });
    expect(changes(WEEKLY, text)).toEqual([
      '+BEGIN:VEVENT',
      '+UID:one',
      '+RECURRENCE-ID;TZID=Europe/Paris:20270202T100000',
      '+DTSTART;TZID=Europe/Paris:20270202T100000',
      '+DTEND;TZID=Europe/Paris:20270202T113000',
      '+SUMMARY:Budget',
      '+LOCATION:Room 1',
      '+END:VEVENT',
    ]);
    expect(list([text], '20270201', '20270215')).toEqual(['2027-02-02T10:00/2027-02-02T11:30 Budget', '2027-02-09T10:00/2027-02-09T11:30 Meeting']);
  });

  it('changes the override it already has', () => {
    const { text } = edit(WEEKLY, occurrence('20270112T100000'), { location: 'Room 2' });
    expect(changes(WEEKLY, text)).toEqual(['-LOCATION:Room 1', '+LOCATION:Room 2']);
  });

  it('keeps its exact length across a change of clocks', () => {
    // From 23:00 to 07:00, eight hours; the night of 27 to 28 March 2027 has one less.
    const nights = calendar(['UID:one', 'DTSTART;TZID=Europe/Paris:20270320T230000', 'DTEND;TZID=Europe/Paris:20270321T070000', 'RRULE:FREQ=WEEKLY', 'SUMMARY:Night']);
    expect(edit(nights, occurrence('20270327T230000'), { summary: 'Short night' }).text).toContain('DTEND;TZID=Europe/Paris:20270328T080000');
  });

  it('keeps the length of its own that a period gives it (RFC 5545 section 3.8.5.2)', () => {
    const dates = calendar(['UID:one', 'DTSTART;TZID=Europe/Paris:20270105T100000', 'DURATION:PT1H', 'RDATE;TZID=Europe/Paris;VALUE=PERIOD:20270107T100000/PT3H', 'RDATE;TZID=Europe/Paris:20270108T100000', 'SUMMARY:Dates']);
    const long = edit(dates, occurrence('20270107T100000'), (draft) => {
      expect(draft.time.end.toString()).toBe('2027-01-07T13:00:00');
      return { summary: 'Long' };
    });
    expect(long.text).toContain('DTSTART;TZID=Europe/Paris:20270107T100000\r\nDTEND;TZID=Europe/Paris:20270107T130000\r\n');
    expect(list([long.text], '20270101', '20270201')).toEqual(['2027-01-05T10:00/2027-01-05T11:00 Dates', '2027-01-07T10:00/2027-01-07T13:00 Long', '2027-01-08T10:00/2027-01-08T11:00 Dates']);
    expect(edit(dates, occurrence('20270108T100000'), { summary: 'X' }).text).toContain('DTSTART;TZID=Europe/Paris:20270108T100000\r\nDURATION:PT1H\r\n');
  });

  it('cannot be edited once deleted, or if it never was', () => {
    for (const original of ['20270119T100000', '20270106T100000', '20270112T150000']) expect(openDraft(parseComponent(WEEKLY), occurrence(original), write)).toBeUndefined();
  });

  it('of an all-day series and of a floating one', () => {
    const days = calendar(['UID:one', 'DTSTART;VALUE=DATE:20270101', 'DTEND;VALUE=DATE:20270103', 'RRULE:FREQ=MONTHLY', 'SUMMARY:Days']);
    expect(edit(days, occurrence('20270301'), { summary: 'X' }).text).toContain('RECURRENCE-ID;VALUE=DATE:20270301\r\nDTSTART;VALUE=DATE:20270301\r\nDTEND;VALUE=DATE:20270303\r\n');
    const floating = calendar(['UID:one', 'DTSTART:20270101T080000', 'DURATION:PT1H', 'RRULE:FREQ=DAILY', 'SUMMARY:Floating']);
    expect(edit(floating, occurrence('20270103T080000'), { summary: 'X' }).text).toContain('RECURRENCE-ID:20270103T080000\r\nDTSTART:20270103T080000\r\nDURATION:PT1H\r\n');
  });
});

describe('all occurrences (R-DATA-25)', () => {
  it('leaves alone an override that never had the category removed from the others', () => {
    const tagged = WEEKLY.replace('SUMMARY:Meeting', 'CATEGORIES:A\r\nSUMMARY:Meeting');
    const { text } = edit(tagged, all, { categories: [] });
    expect(changes(tagged, text)).toEqual(['-CATEGORIES:A']);
    // Only the master was written: the others keep their DTSTAMP.
    expect(text.match(/^DTSTAMP:.*/gmu)).toEqual(['DTSTAMP:20270102T030405Z', 'DTSTAMP:20260101T000000Z', 'DTSTAMP:20260101T000000Z']);
  });

  it('changes the overrides where they said the same as the master, and only there', () => {
    const { text } = edit(WEEKLY, all, { summary: 'Assembly', location: 'Room 9' });
    expect(changes(WEEKLY, text)).toEqual(['-SUMMARY:Meeting', '-LOCATION:Room 1', '-SUMMARY:Meeting', '-LOCATION:Room 1', '-LOCATION:Room 1', '+SUMMARY:Assembly', '+LOCATION:Room 9', '+SUMMARY:Assembly', '+LOCATION:Room 9', '+LOCATION:Room 9']);
    expect(text).toContain('SUMMARY:Special meeting');
  });

  it('moves the names of the occurrences with the start, and the overrides that had not moved', () => {
    const { text, dropped } = edit(WEEKLY, all, { time: time('2027-01-05T11:00', '2027-01-05T12:00') });
    expect(dropped).toBe(0);
    expect(text).toContain('EXDATE;TZID=Europe/Paris:20270119T110000');
    expect(list([text], '20270101', '20270204')).toEqual([
      '2027-01-05T11:00/2027-01-05T12:00 Meeting',
      '2027-01-12T15:00/2027-01-12T16:30 Meeting',
      '2027-01-26T11:00/2027-01-26T12:00 Special meeting',
      '2027-02-02T11:00/2027-02-02T12:00 Meeting',
    ]);
  });

  it('moves to another weekday, and the rule with it', () => {
    const { text, dropped } = edit(WEEKLY, all, { time: time('2027-01-06T10:00', '2027-01-06T11:30') });
    expect(dropped).toBe(0);
    expect(text).toContain('RRULE:FREQ=WEEKLY;BYDAY=WE');
    expect(list([text], '20270101', '20270204')).toEqual([
      '2027-01-06T10:00/2027-01-06T11:30 Meeting',
      '2027-01-12T15:00/2027-01-12T16:30 Meeting',
      '2027-01-27T10:00/2027-01-27T11:30 Special meeting',
      '2027-02-03T10:00/2027-02-03T11:30 Meeting',
    ]);
  });

  it('becomes a series of whole days, its exceptions included', () => {
    const { text } = edit(WEEKLY, all, { time: { allDay: true, start: at('2027-01-05T00:00'), end: at('2027-01-06T00:00'), startZone: { type: 'floating' }, endZone: { type: 'floating' } } });
    expect(text).toContain('EXDATE;VALUE=DATE:20270119');
    expect(text).toContain('RECURRENCE-ID;VALUE=DATE:20270126\r\nDTSTART;VALUE=DATE:20270126\r\nDTEND;VALUE=DATE:20270127');
    expect(list([text], '20270101', '20270204')).toHaveLength(4);
  });

  it('says which changed occurrences a new repetition drops', () => {
    const { text, dropped } = edit(WEEKLY, all, { repeat: weekly([1], { type: 'until', day: Temporal.PlainDate.from('2027-01-20') }) });
    expect(dropped).toBe(1);
    expect(text).not.toContain('Special');
    expect(text).toContain('EXDATE;TZID=Europe/Paris:20270119T100000');
    const once = edit(WEEKLY, all, { repeat: { type: 'none' } });
    expect(once.dropped).toBe(2);
    expect(list([once.text], '20270101', '20280101')).toEqual(['2027-01-05T10:00/2027-01-05T11:30 Meeting']);
    expect(once.text).not.toMatch(/RRULE|EXDATE|RECURRENCE-ID/u);
  });

  it('keeps a custom rule as written, and moves its end with the start (R-DATA-26)', () => {
    const custom = calendar(['UID:one', 'DTSTART;TZID=Europe/Paris:20270129T170000', 'DTEND;TZID=Europe/Paris:20270129T180000', 'RRULE:FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;UNTIL=20270430T150000Z', 'SUMMARY:Report']);
    expect(draftOf(custom).repeat).toMatchObject({ type: 'custom' });
    expect(changes(custom, edit(custom, all, { summary: 'R' }).text)).toEqual(['-SUMMARY:Report', '+SUMMARY:R']);
    const { text } = edit(custom, all, { time: time('2027-01-29T18:00', '2027-01-29T19:00') });
    expect(text).toContain('RRULE:FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;UNTIL=20270430T160000Z');
    expect(list([text], '20270101', '20280101')).toHaveLength(4);
  });

  it('moves lists of dates and periods', () => {
    const dates = calendar(['UID:one', 'DTSTART:20270105T100000Z', 'DTEND:20270105T110000Z', 'RDATE:20270107T100000Z,20270109T100000Z', 'RDATE;VALUE=PERIOD:20270111T100000Z/PT3H,20270113T100000Z/20270113T120000Z', 'SUMMARY:Dates']);
    const { text } = edit(dates, all, { time: time('2027-01-05T12:00', '2027-01-05T13:00', { type: 'utc' }) });
    expect(text).toContain('RDATE:20270107T120000Z,20270109T120000Z');
    expect(text).toContain('RDATE;VALUE=PERIOD:20270111T120000Z/PT3H,20270113T120000Z/20270113T140000Z');
  });
});

describe('an event made to stop the application, edited all the same (R-SEC-24)', () => {
  it('keeps the duration that could not be read, as long as nobody changes its time (R-DATA-2)', () => {
    const text = readFileSync(new URL('hostile/duration-beyond-time.ics', FIXTURES), 'utf8');
    const target: EventTarget = { ...all, uid: 'hostile-4@nymphmist.test' };
    expect(changes(text, withoutZones(edit(text, target, { summary: 'Lunch' }).text))).toEqual(['-SUMMARY:Endless duration', '+SUMMARY:Lunch']);
    const moved = edit(text, target, { time: time('2027-01-05T11:00', '2027-01-05T12:00') }).text;
    expect(moved).toContain('DTSTART;TZID=Europe/Paris:20270105T110000');
    expect(moved).not.toContain('P999999999D');
  });

  it('loses neither an occurrence changed on its own nor an exception, for want of time to see whether its rule gives them', () => {
    const text = calendar(
      ['UID:one', 'DTSTAMP:20260101T000000Z', 'DTSTART;TZID=Europe/Paris:20200105T100000', 'DURATION:PT1H', 'RRULE:FREQ=SECONDLY;BYMINUTE=0;BYSECOND=0;COUNT=999999999', 'EXDATE;TZID=Europe/Paris:20270119T100000', 'SUMMARY:Endless'],
      ['UID:one', 'DTSTAMP:20260101T000000Z', 'RECURRENCE-ID;TZID=Europe/Paris:20270112T100000', 'DTSTART;TZID=Europe/Paris:20270112T150000', 'DURATION:PT1H', 'SUMMARY:Changed'],
    );
    const edited = edit(text, all, { time: time('2020-01-05T11:00', '2020-01-05T12:00') });
    expect(edited.dropped).toBe(0);
    expect(edited.text).toContain('EXDATE;TZID=Europe/Paris:20270119T110000');
    expect(edited.text).toContain('RECURRENCE-ID;TZID=Europe/Paris:20270112T110000');
  });

  it('shows no occurrence that the user had removed, when its exceptions are too many to be compared with the new repetition', () => {
    const removed = Array.from({ length: 300 }, (_, i) => `${Temporal.PlainDate.from('2026-03-01').add({ days: i }).toString().replaceAll('-', '')}T100000`);
    const text = calendar(['UID:one', 'DTSTAMP:20260101T000000Z', 'DTSTART;TZID=Europe/Paris:20000101T100000', 'DURATION:PT1H', 'RRULE:FREQ=DAILY;COUNT=9999', `EXDATE;TZID=Europe/Paris:${removed.join(',')}`, 'SUMMARY:Old']);
    // More occurrences than are ever listed: each exception asks for a count from the first one on.
    const began = performance.now();
    const edited = edit(text, all, { repeat: weekly([0, 1, 2, 3, 4], { type: 'count', count: 9_999 }) }).text;
    expect(performance.now() - began).toBeLessThan(5_000);
    expect(edited).toContain('BYDAY=MO,TU,WE,TH,FR');
    expect(list([edited], '20260301T000000', '20261226T000000')).toEqual([]);
    expect(list([edited], '20261228T000000', '20270102T000000')).toHaveLength(5);
  });
});

describe('an occurrence and those that follow (R-DATA-25)', () => {
  it('become a series of their own', () => {
    const { text, created } = edit(WEEKLY, occurrence('20270119T100000'.replace('0119', '0126'), 'following'), { location: 'Room 5' });
    expect(changes(WEEKLY, text)).toEqual([
      '-RRULE:FREQ=WEEKLY;BYDAY=TU',
      '-BEGIN:VEVENT',
      '-UID:one',
      '-RECURRENCE-ID;TZID=Europe/Paris:20270126T100000',
      '-DTSTART;TZID=Europe/Paris:20270126T100000',
      '-DTEND;TZID=Europe/Paris:20270126T113000',
      '-SUMMARY:Special meeting',
      '-LOCATION:Room 1',
      '-END:VEVENT',
      '+RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=20270126T085959Z',
      '+SEQUENCE:1',
    ]);
    expect(created).toContain('UID:two\r\n');
    expect(created).not.toContain('UID:one');
    expect(created).not.toContain('20270119');
    expect(created).toContain('CREATED:20270102T030405Z');
    expect(created?.match(/LOCATION:Room 5/gu)).toHaveLength(2);
    expect(list([text, created], '20270101', '20270301')).toEqual(list([WEEKLY], '20270101', '20270301'));
  });

  it('share a COUNT', () => {
    const counted = WEEKLY.replace('BYDAY=TU', 'COUNT=10;BYDAY=TU');
    expect(draftOf(counted, occurrence('20270202T100000', 'following')).repeat).toMatchObject({ pattern: { end: { type: 'count', count: 6 } } });
    const { text, created } = edit(counted, occurrence('20270202T100000', 'following'), { summary: 'After' });
    expect(text).toContain('RRULE:FREQ=WEEKLY;COUNT=4;BYDAY=TU');
    expect(created).toContain('RRULE:FREQ=WEEKLY;COUNT=6;BYDAY=TU');
  });

  it('are offered when something comes before, and a single rule gives them', () => {
    const scopes = (text: string, original: string) => editScopes(parseComponent(text), 'one', wall(original), write.names);
    expect(scopes(WEEKLY, '20270202T100000')).toEqual(['this', 'following', 'all']);
    expect(scopes(WEEKLY, '20270105T100000')).toEqual(['this', 'all']);
    expect(scopes(WEEKLY.replace('SUMMARY', 'RDATE;TZID=Europe/Paris:20270204T100000\r\nSUMMARY'), '20270204T100000')).toEqual(['this', 'all']);
    expect(scopes(SINGLE, '20270105T100000')).toEqual(['all']);
    const alone = calendar(['UID:one', 'RECURRENCE-ID:20270105T100000Z', 'DTSTART:20270105T100000Z', 'SUMMARY:Invited once']);
    expect(scopes(alone, '20270105T100000')).toEqual(['this']);
    // Deleted, or never there; one that was moved is named by where it was.
    expect(scopes(WEEKLY, '20270119T100000')).toEqual([]);
    expect(scopes(WEEKLY, '20270106T100000')).toEqual([]);
    expect(scopes(WEEKLY, '20270112T100000')).toEqual(['this', 'following', 'all']);
  });
});

describe('merging into a newer version (R-UX-2 to R-UX-4)', () => {
  function merge(base: string, theirs: string, target: EventTarget, change: Partial<EventDraft>, choices?: ReadonlyMap<number, EventChoice>) {
    const draft = draftOf(base, target);
    return replayEvent(parseComponent(base), parseComponent(theirs), { target, operations: eventOperations(draft, { ...draft, ...change }), splitUid: 'two' }, write, choices);
  }

  it('keeps both changes when they touch different fields', () => {
    const theirs = SINGLE.replace('SUMMARY:Lunch', 'SUMMARY:Lunch\r\nLOCATION:Terrace');
    const result = merge(SINGLE, theirs, all, { summary: 'Dinner' });
    expect(result).toMatchObject({ status: 'replayed', changed: true, conflicts: [] });
    if (result.status === 'replayed') expect(changes(theirs, serialise(result.calendar))).toEqual(['-SUMMARY:Lunch', '+SUMMARY:Dinner']);
  });

  it('has nothing to write when the other version already says so', () => {
    expect(merge(SINGLE, SINGLE.replace('Lunch', 'Dinner'), all, { summary: 'Dinner' })).toMatchObject({ changed: false, conflicts: [] });
  });

  it('reports a field changed on both sides, and follows the choice', () => {
    const theirs = SINGLE.replaceAll('T100000', 'T120000').replaceAll('T113000', 'T133000');
    const mine = { time: time('2027-01-05T09:00', '2027-01-05T10:30') };
    const result = merge(SINGLE, theirs, all, mine);
    expect(result).toMatchObject({ changed: false, conflicts: [{ operation: 0, field: 'time', several: false }] });
    const chosen = merge(SINGLE, theirs, all, mine, new Map([[0, 'mine']]));
    expect(chosen.status === 'replayed' && serialise(chosen.calendar)).toContain('DTSTART;TZID=Europe/Paris:20270105T090000');
    expect(merge(SINGLE, theirs, all, mine, new Map([[0, 'theirs']]))).toMatchObject({ changed: false, conflicts: [] });
  });

  it('merges the occurrence that both changed', () => {
    const theirs = edit(WEEKLY, occurrence('20270202T100000'), { location: 'Room 7' }).text;
    const result = merge(WEEKLY, theirs, occurrence('20270202T100000'), { summary: 'Budget' });
    if (result.status !== 'replayed') throw new Error(result.status);
    expect(changes(theirs, serialise(result.calendar))).toEqual(['-SUMMARY:Meeting', '+SUMMARY:Budget']);
    expect(merge(WEEKLY, edit(WEEKLY, occurrence('20270202T100000'), { summary: 'Other' }).text, occurrence('20270202T100000'), { summary: 'Budget' })).toMatchObject({ conflicts: [{ field: 'summary', base: 'Meeting', mine: 'Budget', theirs: 'Other' }] });
  });

  it('says when the occurrence is gone', () => {
    const theirs = WEEKLY.replace('RRULE', 'EXDATE;TZID=Europe/Paris:20270202T100000\r\nRRULE');
    expect(merge(WEEKLY, theirs, occurrence('20270202T100000'), { summary: 'Budget' })).toEqual({ status: 'gone' });
  });

  it('matches alarms by what they are, then by place', () => {
    const alarm = (trigger: string) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${trigger}`, 'DESCRIPTION:D', 'END:VALARM'].join('\r\n');
    const base = SINGLE.replace('X-KEEP', `${alarm('-PT15M')}\r\n${alarm('-PT1H')}\r\nX-KEEP`);
    const theirs = SINGLE.replace('X-KEEP', `${alarm('-PT1H')}\r\nX-KEEP`);
    const [quarter, hour] = draftOf(base).alarms;
    if (quarter === undefined || hour === undefined) throw new Error('No alarms');
    // They removed the first; the change of the second applies.
    const second = merge(base, theirs, all, { alarms: [quarter, { ...hour, trigger: { kind: 'relative', to: 'start', offset: { days: 0, seconds: -2 * HOUR } } }] });
    expect(second.status === 'replayed' && serialise(second.calendar)).toContain('TRIGGER:-PT2H');
    // The change of the one they removed is a conflict; both keeps it.
    const first = { alarms: [{ ...quarter, trigger: { kind: 'relative', to: 'start', offset: { days: 0, seconds: -300 } } } as const, hour] };
    expect(merge(base, theirs, all, first)).toMatchObject({ conflicts: [{ field: 'alarms', theirs: undefined, several: true }] });
    const both = merge(base, theirs, all, first, new Map([[0, 'both']]));
    expect(both.status === 'replayed' && serialise(both.calendar).match(/TRIGGER.*/gu)).toEqual(['TRIGGER:-PT1H', 'TRIGGER:-PT5M']);
  });

  describe('the items of lists (9.3)', () => {
    const alarm = (trigger: string): string => ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${trigger}`, 'DESCRIPTION:D', 'END:VALARM', ''].join('\r\n');
    const event = (categories: string, ...triggers: string[]): string => SINGLE.replace('X-KEEP', `${categories === '' ? '' : `CATEGORIES:${categories}\r\n`}${triggers.map(alarm).join('')}X-KEEP`);
    const minutes = (count: number): EventDraft['alarms'][number]['trigger'] => ({ kind: 'relative', to: 'start', offset: { days: 0, seconds: -60 * count } });
    const fresh = (count: number): EventDraft['alarms'][number] => ({ origin: undefined, action: 'DISPLAY', trigger: minutes(count) });
    const triggers = (text: string): string[] => text.match(/(?<=^TRIGGER:).*/gmu) ?? [];
    const outcome = (base: string, theirs: string, change: Partial<EventDraft>, choice?: EventChoice): { readonly text: string; readonly changed: boolean; readonly conflicts: readonly unknown[] } => {
      const result = merge(base, theirs, all, change, choice === undefined ? undefined : new Map([[0, choice]]));
      if (result.status !== 'replayed') throw new Error(result.status);
      return { text: serialise(result.calendar), changed: result.changed, conflicts: result.conflicts };
    };

    it.each([
      ['different categories added on both sides are both kept', 'A', 'A,B', ['A', 'C'], 'A,B,C'],
      ['the same category added on both sides is there once', 'A', 'A,B', ['A', 'B'], 'A,B'],
      ['a category removed here goes, and one added there stays', 'A,B', 'A,B,C', ['A'], 'A,C'],
      ['a category removed there stays away when another is added here', 'A,B', 'A', ['A', 'B', 'C'], 'A,C'],
      ['a category removed on both sides is no conflict', 'A,B', 'A', ['A'], 'A'],
    ])('%s', (_, base, theirs, mine, wanted) => {
      const { text, changed, conflicts } = outcome(event(base), event(theirs), { categories: mine });
      expect(conflicts).toEqual([]);
      expect(/^CATEGORIES:(.*)$/mu.exec(text)?.[1]?.trim()).toBe(wanted);
      expect(changed).toBe(wanted !== theirs);
    });

    it('different alarms added on both sides are both kept, the same one is there once', () => {
      const base = event('', '-PT15M');
      const theirs = event('', '-PT15M', '-PT1H');
      const kept = draftOf(base).alarms;
      expect(outcome(base, theirs, { alarms: [...kept, fresh(120)] })).toMatchObject({ conflicts: [], changed: true });
      expect(triggers(outcome(base, theirs, { alarms: [...kept, fresh(120)] }).text)).toEqual(['-PT15M', '-PT1H', '-PT2H']);
      expect(outcome(base, theirs, { alarms: [...kept, fresh(60)] })).toMatchObject({ conflicts: [], changed: false });
    });

    it('an alarm changed on both sides is a conflict, unless to the same', () => {
      const base = event('', '-PT15M');
      const theirs = event('', '-PT30M');
      const mine = (count: number): Partial<EventDraft> => ({ alarms: draftOf(base).alarms.map((item) => ({ ...item, trigger: minutes(count) })) });
      expect(outcome(base, theirs, mine(30))).toMatchObject({ conflicts: [], changed: false });
      const asked = outcome(base, theirs, mine(5));
      expect(asked).toMatchObject({ changed: false, conflicts: [{ operation: 0, field: 'alarms', several: true, base: { trigger: minutes(15) }, mine: { trigger: minutes(5) }, theirs: { trigger: minutes(30) } }] });
      expect(asked.text).toBe(theirs);
      expect(triggers(outcome(base, theirs, mine(5), 'mine').text)).toEqual(['-PT5M']);
      expect(outcome(base, theirs, mine(5), 'theirs')).toMatchObject({ conflicts: [], changed: false });
      expect(triggers(outcome(base, theirs, mine(5), 'both').text)).toEqual(['-PT30M', '-PT5M']);
    });

    it('an alarm removed here and changed there is a conflict; removed on both sides, it is none', () => {
      const base = event('', '-PT15M');
      const theirs = event('', '-PT30M');
      expect(outcome(base, theirs, { alarms: [] })).toMatchObject({ changed: false, conflicts: [{ field: 'alarms', mine: undefined, theirs: { trigger: minutes(30) } }] });
      expect(triggers(outcome(base, theirs, { alarms: [] }, 'mine').text)).toEqual([]);
      for (const choice of ['theirs', 'both'] as const) expect(outcome(base, theirs, { alarms: [] }, choice)).toMatchObject({ conflicts: [], changed: false, text: theirs });
      expect(outcome(base, event(''), { alarms: [] })).toMatchObject({ conflicts: [], changed: false });
    });
  });
});

describe('deleting (R-DATA-25)', () => {
  const remove = (text: string, target: EventTarget) => {
    const result = deleteEvent(parseComponent(text), target, write);
    return result.status === 'write' ? serialise(result.calendar) : result.status;
  };

  it('an occurrence leaves an exception, and takes its override with it', () => {
    expect(changes(WEEKLY, remove(WEEKLY, occurrence('20270202T100000')))).toEqual(['+EXDATE;TZID=Europe/Paris:20270202T100000', '+SEQUENCE:1']);
    const text = remove(WEEKLY, occurrence('20270112T100000'));
    expect(text).not.toContain('RECURRENCE-ID;TZID=Europe/Paris:20270112T100000');
    expect(list([text], '20270101', '20270130')).toEqual(['2027-01-05T10:00/2027-01-05T11:30 Meeting', '2027-01-26T10:00/2027-01-26T11:30 Special meeting']);
    expect(remove(WEEKLY, occurrence('20270119T100000'))).toBe('gone');
  });

  it('an occurrence and those that follow ends the series before', () => {
    const text = remove(WEEKLY, occurrence('20270126T100000', 'following'));
    expect(list([text], '20270101', '20280101')).toEqual(['2027-01-05T10:00/2027-01-05T11:30 Meeting', '2027-01-12T15:00/2027-01-12T16:30 Meeting']);
  });

  it('the last occurrence left deletes the object', () => {
    const twice = calendar(['UID:one', 'DTSTART:20270105T100000Z', 'RRULE:FREQ=DAILY;COUNT=2', 'EXDATE:20270105T100000Z', 'SUMMARY:A']);
    expect(remove(twice, occurrence('20270106T100000'))).toBe('object');
    expect(remove(WEEKLY, all)).toBe('object');
    expect(remove(SINGLE, all)).toBe('object');
  });

  it('leaves the other events of an object that should not hold them (R-PROTO-37)', () => {
    const text = remove(calendar(['UID:one', 'DTSTART:20270105T100000Z', 'SUMMARY:A'], ['UID:three', 'DTSTART:20270105T100000Z', 'SUMMARY:B']), all);
    expect(text).toContain('SUMMARY:B');
    expect(text).not.toContain('SUMMARY:A');
  });
});

describe('an earlier version put back (R-UX-8)', () => {
  const back = (earlier: string, later?: string): string => serialise(putBack(parseComponent(earlier), later === undefined ? undefined : parseComponent(later), write));
  const maintained = /^(?:PRODID|DTSTAMP|LAST-MODIFIED):/u;
  const lines = (text: string) => text.split('\r\n').filter((line) => maintained.test(line));

  it('is one more revision, and nothing else has changed in it (R-DATA-9)', () => {
    const { text } = edit(SINGLE, all, { time: time('2027-01-06T10:00', '2027-01-06T11:30') });
    expect(changes(SINGLE, text)).toContain('+SEQUENCE:1');
    const undone = back(SINGLE, text);
    expect(changes(SINGLE, undone)).toEqual(['+SEQUENCE:2']);
    expect(lines(undone)).toEqual(['PRODID:-//Test//Test//EN', 'DTSTAMP:20270102T030405Z', 'LAST-MODIFIED:20270102T030405Z']);
  });

  it('never goes behind the revision that it takes back, nor counts one where the times are the same', () => {
    const { text } = edit(SINGLE, all, { summary: 'Dinner' });
    expect(changes(SINGLE, back(SINGLE, text))).toEqual([]);
    expect(changes(SINGLE, back(SINGLE, text.replace('SUMMARY:', 'SEQUENCE:4\r\nSUMMARY:')))).toEqual(['+SEQUENCE:4']);
  });

  it('revises only the events of a series that differ', () => {
    const { text } = edit(WEEKLY, occurrence('20270126T100000'), { time: time('2027-01-26T12:00', '2027-01-26T13:30') });
    const undone = back(WEEKLY, text);
    expect(changes(WEEKLY, undone)).toEqual(['+SEQUENCE:2']);
    expect(lines(undone).filter((line) => line.startsWith('DTSTAMP'))).toEqual(['DTSTAMP:20260101T000000Z', 'DTSTAMP:20260101T000000Z', 'DTSTAMP:20270102T030405Z']);
  });

  it('is counted by the series, when an occurrence had no version of its own before', () => {
    const { text } = edit(WEEKLY, occurrence('20270202T100000'), { time: time('2027-02-02T12:00', '2027-02-02T13:30') });
    expect(text).toContain('RECURRENCE-ID;TZID=Europe/Paris:20270202T100000');
    const undone = back(WEEKLY, text);
    expect(changes(WEEKLY, undone)).toEqual(['+SEQUENCE:2']);
    expect(undone.indexOf('SEQUENCE:2')).toBeLessThan(undone.indexOf('RECURRENCE-ID'));
  });

  it('gives back an occurrence, or a whole event, that was deleted', () => {
    const deletion = deleteEvent(parseComponent(WEEKLY), occurrence('20270112T100000'), write);
    if (deletion.status !== 'write') throw new Error(deletion.status);
    // The rule's exception goes, and the occurrence's own version returns.
    expect(changes(WEEKLY, back(WEEKLY, serialise(deletion.calendar)))).toEqual(['+SEQUENCE:2', '+SEQUENCE:1']);
    expect(changes(SINGLE, back(SINGLE))).toEqual(['+SEQUENCE:1']);
    expect(back(SINGLE)).not.toContain('CREATED');
  });

  it("leaves to the organiser what is the organiser's to count", () => {
    const invited = SINGLE.replace('SUMMARY:', 'SEQUENCE:3\r\nORGANIZER:mailto:bob@example.org\r\nATTENDEE;PARTSTAT=NEEDS-ACTION:mailto:me@example.org\r\nSUMMARY:');
    expect(changes(invited, back(invited))).toEqual([]);
  });
});

describe('a new event', () => {
  const draft: EventDraft = { ...draftOf(SINGLE), summary: 'New', alarms: [{ origin: undefined, action: 'DISPLAY', trigger: { kind: 'relative', to: 'start', offset: { days: 0, seconds: -600 } } }] };

  it('holds what it must, and no more (R-DATA-5, R-DATA-6, R-DATA-31)', () => {
    const text = serialise(newEvent(draft, { ...write, uid: 'fresh' }));
    expect(withoutZones(text).split('\r\n')).toEqual([
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Test//Test//EN',
      'BEGIN:VEVENT',
      'UID:fresh',
      'DTSTART;TZID=Europe/Paris:20270105T100000',
      'DTEND;TZID=Europe/Paris:20270105T113000',
      'SUMMARY:New',
      'DTSTAMP:20270102T030405Z',
      'LAST-MODIFIED:20270102T030405Z',
      'CREATED:20270102T030405Z',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-PT10M',
      'DESCRIPTION:Reminder',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ]);
    expect(text).toContain('BEGIN:VTIMEZONE\r\nTZID:Europe/Paris');
  });

  it('of whole days has no zone and no time', () => {
    const text = serialise(newEvent({ ...draft, time: { allDay: true, start: at('2027-01-05'), end: at('2027-01-08'), startZone: { type: 'floating' }, endZone: { type: 'floating' } } }, { ...write, uid: 'fresh' }));
    expect(text).toContain('DTSTART;VALUE=DATE:20270105\r\nDTEND;VALUE=DATE:20270108\r\n');
    expect(text).not.toContain('VTIMEZONE');
  });

  it('copied from another keeps what the editor does not show, but invites nobody', () => {
    const source = WEEKLY.replace('SUMMARY:Meeting', 'X-KEEP:1\r\nORGANIZER:mailto:me@example.org\r\nATTENDEE:mailto:x@example.org\r\nSEQUENCE:4\r\nSUMMARY:Meeting');
    const target = occurrence('20270202T100000');
    const text = serialise(newEvent({ ...draftOf(source, target), summary: 'Copy', people: [] }, { ...write, uid: 'fresh', copyOf: { calendar: parseComponent(source), target } }));
    expect(text).toContain('X-KEEP:1');
    expect(text).toContain('DTSTART;TZID=Europe/Paris:20270202T100000');
    expect(text).toContain('SUMMARY:Copy');
    expect(withoutZones(text)).not.toMatch(/ORGANIZER|ATTENDEE|SEQUENCE|RRULE|RECURRENCE-ID|EXDATE|UID:one/u);
  });

  it('copied from a whole series keeps its rule as written, custom or not, and its dates, but no occurrence changed on its own (R-DATA-26)', () => {
    for (const rule of ['FREQ=WEEKLY;X-KEPT=1', 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;UNTIL=20270630T080000Z']) {
      const source = calendar(
        ['UID:one', 'DTSTART;TZID=Europe/Paris:20270129T100000', `RRULE:${rule}`, 'EXDATE;TZID=Europe/Paris:20270226T100000', 'SUMMARY:A'],
        ['UID:one', 'RECURRENCE-ID;TZID=Europe/Paris:20270331T100000', 'DTSTART;TZID=Europe/Paris:20270331T110000', 'SUMMARY:B'],
      );
      const copyOf = { calendar: parseComponent(source), target: all };
      const draft = draftOf(source, all);
      const same = serialise(newEvent(draft, { ...write, uid: 'fresh', copyOf }));
      expect(same).toContain(`RRULE:${rule}\r\n`);
      expect(same).toContain('EXDATE;TZID=Europe/Paris:20270226T100000');
      expect(same).not.toContain('SUMMARY:B');
      // Later by an hour, what names occurrences moves too.
      const later = serialise(newEvent({ ...draft, time: { ...draft.time, start: draft.time.start.add({ hours: 1 }), end: draft.time.end.add({ hours: 1 }) } }, { ...write, uid: 'fresh', copyOf }));
      expect(later).toContain('DTSTART;TZID=Europe/Paris:20270129T110000');
      expect(later).toContain('EXDATE;TZID=Europe/Paris:20270226T110000');
      if (rule.includes('UNTIL')) expect(later).toContain('UNTIL=20270630T090000Z');
      // Repeating otherwise, it starts afresh.
      const daily = { frequency: 'DAILY', interval: 1, weekdays: [], weekStart: 0, on: 'date', end: { type: 'never' } } as const;
      const other = withoutZones(serialise(newEvent({ ...draft, repeat: { type: 'pattern', pattern: daily } }, { ...write, uid: 'fresh', copyOf })));
      expect(other).toContain('RRULE:FREQ=DAILY\r\n');
      expect(other).not.toContain('EXDATE');
    }
  });
});

describe('every rule of the recurrence fixtures', () => {
  const calendars = ['recurrence/cases.ics', 'recurrence/rfc5545-examples.ics'].map((file) => parseComponent(readFileSync(new URL(file, FIXTURES), 'utf8')));
  const cases = calendars.flatMap((source) =>
    readEvents(source, write.names).map((series) => {
      const children = source.children.filter((child) => child.kind === 'property' || child.name === 'VTIMEZONE' || child.children.some((line) => line.kind === 'property' && line.name === 'UID' && line.value === series.uid));
      return { uid: series.uid, object: { ...source, children } satisfies Component };
    }),
  );
  /** The occurrences until a date, whichever object holds them; `undefined` when there are more than are ever expanded. */
  const occurrences = (objects: readonly (Component | undefined)[], to: string) => {
    const found = objects
      .flatMap((object) => (object === undefined ? [] : readEvents(object, write.names)))
      .map((series) => occurrencesOf(series, { from: wall('19900101'), to: wall(to), display: PARIS }));
    if (found.some(({ issues }) => issues.has('incomplete'))) return undefined;
    return found.flatMap((expansion) => expansion.occurrences).sort((a, b) => a.start - b.start || a.original - b.original);
  };
  const spanOf = ({ start, end }: { readonly start: number; readonly end: number }): string => `${String(start)}/${String(end)}`;

  it.each(cases)('$uid: split, moved and thinned, it gives what it gave', ({ uid, object }) => {
    // Rules that give several occurrences a day reach the limit of an expansion within a year.
    const to = ['20400101', '20050101', '19971201'].find((date) => occurrences([object], date) !== undefined);
    if (to === undefined) throw new Error('Too many occurrences');
    const spans = (...objects: readonly (Component | undefined)[]) => occurrences(objects, to)?.map(spanOf);
    const before = occurrences([object], to) ?? [];
    const middle = before[Math.min(before.length - 1, 3)];
    if (middle === undefined) throw new Error('No occurrence');
    const { original } = middle;
    const scopes = editScopes(object, uid, original, write.names);

    if (scopes.includes('following')) {
      const target: EventTarget = { uid, original, scope: 'following' };
      const draft = openDraft(object, target, write);
      if (draft === undefined) throw new Error('No draft');
      const result = replayEvent(object, object, { target, operations: eventOperations(draft, { ...draft, url: 'https://example.org/' }), splitUid: 'two' }, write);
      if (result.status !== 'replayed') throw new Error(result.status);
      expect(result.created).toBeDefined();
      expect(spans(result.calendar, result.created)).toEqual(before.map(spanOf));
      const rest = deleteEvent(object, target, write);
      expect(rest.status === 'write' ? spans(rest.calendar) : []).toEqual(spans(result.calendar));
    }

    const thinned = deleteEvent(object, { uid, original, scope: 'this' }, write);
    expect(spans(thinned.status === 'write' ? thinned.calendar : undefined)).toEqual(before.filter((item) => item !== middle).map(spanOf));

    const target: EventTarget = { uid, original: undefined, scope: 'all' };
    const draft = openDraft(object, target, write);
    if (draft === undefined) return;
    // A week later: the same weekdays; the days of the month of a custom rule are its own, hence left out.
    if (draft.repeat.type !== 'pattern' || draft.repeat.pattern.frequency !== 'WEEKLY') return;
    const later = { ...draft.time, start: draft.time.start.add({ days: 7 }), end: draft.time.end.add({ days: 7 }) };
    const moved = replayEvent(object, object, { target, operations: eventOperations(draft, { ...draft, time: later }), splitUid: 'two' }, write);
    if (moved.status !== 'replayed') throw new Error(moved.status);
    expect(moved.dropped).toBe(0);
    const limit = wall(to) - 31 * 24 * HOUR;
    const originals = (object: Component, shift: number) => (occurrences([object], to) ?? []).map(({ original: value }) => value + shift).filter((value) => value < limit);
    expect(originals(moved.calendar, 0)).toEqual(originals(object, 7 * 24 * HOUR));
  });
});

describe('An event that ends before it starts (R-DATA-28)', () => {
  const NEW_YORK: DraftZone = { type: 'zoned', tzid: 'America/New_York' };
  const timed = (start: string, end: string, startZone: DraftZone = paris, endZone = startZone): DraftTime => ({ allDay: false, start: at(start), end: at(end), startZone, endZone });
  /** Found before the event is written, and refused when it is. */
  const tooEarly = (time: DraftTime): boolean => {
    const early = endsTooEarly(time, write.names);
    const written = () => newEvent(emptyDraft(time), { ...write, uid: 'new-1' });
    if (early) expect(written).toThrow(RangeError);
    else expect(written).not.toThrow();
    return early;
  };

  it('is found, across zones too', () => {
    expect(tooEarly(timed('2027-03-04T09:00', '2027-03-04T08:59'))).toBe(true);
    expect(tooEarly(timed('2027-03-04T09:00', '2027-03-04T09:00'))).toBe(false);
    expect(tooEarly({ ...timed('2027-03-04', '2027-03-04'), allDay: true })).toBe(true);
    expect(tooEarly({ ...timed('2027-03-04', '2027-03-05'), allDay: true })).toBe(false);
    // From Paris to New York: it lands before it left, on the clocks alone.
    expect(tooEarly(timed('2027-03-04T10:00', '2027-03-04T09:30', paris, NEW_YORK))).toBe(false);
    expect(tooEarly(timed('2027-03-04T10:00', '2027-03-04T09:30', NEW_YORK, paris))).toBe(true);
  });

  it('is found in the hour that the clocks skip', () => {
    // On 28 March 2027 there is no half past two in Paris: it is read as half past three.
    expect(tooEarly(timed('2027-03-28T02:30', '2027-03-28T03:15'))).toBe(true);
    expect(tooEarly(timed('2027-03-28T02:59', '2027-03-28T03:05'))).toBe(true);
    expect(tooEarly(timed('2027-03-28T02:30', '2027-03-28T03:30'))).toBe(false);
    expect(tooEarly(timed('2027-03-28T01:30', '2027-03-28T03:15'))).toBe(false);
  });
});

describe('A time on the wall clock of another zone (R-DATA-32)', () => {
  const time: DraftTime = { allDay: false, start: at('2027-01-05T10:00'), end: at('2027-01-05T11:30'), startZone: paris, endZone: { type: 'zoned', tzid: 'America/New_York' } };
  const inTokyo = (changed: Partial<DraftTime>) => {
    const there = wallClockIn({ ...time, ...changed }, 'Asia/Tokyo', write.names);
    return there && [there.start.toString(), there.end.toString()];
  };

  it('converts each end from its own zone', () => {
    expect(inTokyo({})).toEqual(['2027-01-05T18:00:00', '2027-01-06T01:30:00']);
    expect(inTokyo({ endZone: { type: 'utc' } })).toEqual(['2027-01-05T18:00:00', '2027-01-05T20:30:00']);
  });

  it('says nothing of what is the same everywhere, or of a zone it does not know', () => {
    expect(inTokyo({ allDay: true })).toBeUndefined();
    expect(inTokyo({ startZone: { type: 'floating' }, endZone: { type: 'floating' } })).toBeUndefined();
    expect(inTokyo({ endZone: { type: 'zoned', tzid: 'Mars/Olympus' } })).toBeUndefined();
    expect(wallClockIn(time, 'Mars/Olympus', write.names)).toBeUndefined();
  });
});
