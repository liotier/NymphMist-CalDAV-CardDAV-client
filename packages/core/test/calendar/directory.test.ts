// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The events of the shown calendars (5.1, R-ARCH-9) and the details of one.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readDetails, readRecurrence } from '../../src/calendar/details.js';
import { EventDirectory, type Occurrence } from '../../src/calendar/directory.js';
import { hrefKey } from '../../src/dav/href.js';
import { parseComponent } from '../../src/model/content-line.js';
import { findComponents } from '../../src/model/edit.js';
import type { StoredObject } from '../../src/sync/store.js';

const FIXTURES = new URL('../../../../test/fixtures/', import.meta.url);
const WORK = '/dav/alice/work/';
const HOME = '/dav/alice/home/';
const day = (text: string): Temporal.PlainDate => Temporal.PlainDate.from(text);

function calendar(...components: string[][]): string {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', ...components.flat(), 'END:VCALENDAR', ''].join('\r\n');
}

function vevent(uid: string, ...lines: string[]): string[] {
  return ['BEGIN:VEVENT', `UID:${uid}`, ...lines, 'END:VEVENT'];
}

function object(path: string, text: string, etag = '"1"'): StoredObject {
  return { url: `https://dav.example${path}`, etag, text };
}

function directory(...objects: StoredObject[]): EventDirectory {
  const events = new EventDirectory();
  events.apply(WORK, { upserts: objects });
  return events;
}

function week(events: EventDirectory, timeZone = 'Europe/Paris', from = '2027-03-01', to = '2027-03-08'): readonly Occurrence[] {
  return events.occurrences({ from: day(from), to: day(to), timeZone });
}

const fixture = (name: string): string => readFileSync(new URL(name, FIXTURES), 'utf8');
const brief = ({ summary, start, end }: Occurrence): string => `${summary} ${start.toString()} ${end.toString()}`;

describe('occurrences in the zone of the display (R-DATA-24, R-DATA-32)', () => {
  const events = directory(
    object(`${WORK}zoned.ics`, calendar(vevent('zoned', 'DTSTART;TZID=America/New_York:20270302T210000', 'DTEND;TZID=America/New_York:20270302T220000', 'SUMMARY:zoned'))),
    object(`${WORK}utc.ics`, calendar(vevent('utc', 'DTSTART:20270303T080000Z', 'DURATION:PT30M', 'SUMMARY:utc'))),
    object(`${WORK}floating.ics`, calendar(vevent('floating', 'DTSTART:20270303T080000', 'DURATION:PT30M', 'SUMMARY:floating'))),
    object(`${WORK}day.ics`, calendar(vevent('day', 'DTSTART;VALUE=DATE:20270303', 'SUMMARY:day'))),
  );

  it('convert zoned and UTC times; floating times and dates stay as written', () => {
    expect(week(events).map(brief)).toEqual([
      'day 2027-03-03T00:00:00 2027-03-04T00:00:00',
      'zoned 2027-03-03T03:00:00 2027-03-03T04:00:00',
      'floating 2027-03-03T08:00:00 2027-03-03T08:30:00',
      'utc 2027-03-03T09:00:00 2027-03-03T09:30:00',
    ]);
    expect(week(events, 'Asia/Tokyo').map(brief)).toEqual([
      'day 2027-03-03T00:00:00 2027-03-04T00:00:00',
      'floating 2027-03-03T08:00:00 2027-03-03T08:30:00',
      'zoned 2027-03-03T11:00:00 2027-03-03T12:00:00',
      'utc 2027-03-03T17:00:00 2027-03-03T17:30:00',
    ]);
  });

  it('give instants: a floating time and a date are where the display is', () => {
    const at = (zone: string, name: string): string | undefined => {
      const found = week(events, zone).find(({ summary }) => summary === name);
      return found === undefined ? undefined : new Date(found.startsAt).toISOString();
    };
    expect(at('Asia/Tokyo', 'floating')).toBe('2027-03-02T23:00:00.000Z');
    expect(at('Asia/Tokyo', 'day')).toBe('2027-03-02T15:00:00.000Z');
    expect(at('Asia/Tokyo', 'utc')).toBe('2027-03-03T08:00:00.000Z');
  });

  it('refuse a zone the platform does not know', () => {
    expect(() => week(events, 'Europe/Atlantis')).toThrow(RangeError);
  });
});

describe('the range of days', () => {
  const at = (uid: string, start: string, end: string): StoredObject =>
    object(`${WORK}${uid}.ics`, calendar(vevent(uid, `DTSTART${start}`, `DTEND${end}`, `SUMMARY:${uid}`)));

  it('takes what touches it, and leaves out what only meets its bounds', () => {
    const paris = (time: string): string => `;TZID=Europe/Paris:${time}`;
    const date = (value: string): string => `;VALUE=DATE:${value}`;
    const events = directory(
      at('over-start', paris('20270228T230000'), paris('20270301T010000')),
      at('until-start', paris('20270228T230000'), paris('20270301T000000')),
      at('from-end', paris('20270308T000000'), paris('20270308T010000')),
      at('instant-at-start', paris('20270301T000000'), paris('20270301T000000')),
      at('instant-at-end', paris('20270308T000000'), paris('20270308T000000')),
      at('spans', date('20270201'), date('20270401')),
      at('day-before', date('20270228'), date('20270301')),
      at('last-day', date('20270307'), date('20270308')),
    );
    expect(week(events).map(({ summary }) => summary)).toEqual(['spans', 'over-start', 'instant-at-start', 'last-day']);
  });

  it('finds an occurrence moved into it from far away, once', () => {
    const events = directory(
      object(
        `${WORK}moved.ics`,
        calendar(
          vevent('m', 'DTSTART:20260105T100000Z', 'RRULE:FREQ=WEEKLY;COUNT=20', 'SUMMARY:usual'),
          vevent('m', 'RECURRENCE-ID:20260112T100000Z', 'DTSTART:20270304T100000Z', 'SUMMARY:moved'),
        ),
      ),
    );
    expect(week(events, 'UTC').map(brief)).toEqual(['moved 2027-03-04T10:00:00 2027-03-04T10:00:00']);
    expect(week(events, 'UTC', '2026-01-05', '2026-01-20').map(({ summary, start }) => `${summary} ${start.toPlainDate().toString()}`)).toEqual(['usual 2026-01-05', 'usual 2026-01-19']);
  });
});

describe('what a view needs to know of an event', () => {
  it('its text, unescaped, its colour, status and transparency', () => {
    const [found] = week(
      directory(object(`${WORK}a.ics`, calendar(vevent('a', 'DTSTART:20270303T080000Z', 'SUMMARY:Lunch\\, at last\\; or not', 'LOCATION:Bar\\nBack room', 'COLOR:DodgerBlue', 'STATUS:TENTATIVE', 'TRANSP:TRANSPARENT')))),
    );
    expect(found).toMatchObject({ summary: 'Lunch, at last; or not', location: 'Bar\nBack room', color: 'dodgerblue', status: 'tentative', transparent: true, recurring: false });
  });

  it.each([['#zz', undefined], ['#12ab34', '#12ab34'], ['red;}', undefined], ['url(x)', undefined], ['', undefined]])('COLOR:%s gives %s (R-SEC-1)', (color, expected) => {
    expect(week(directory(object(`${WORK}a.ics`, calendar(vevent('a', 'DTSTART:20270303T080000Z', `COLOR:${color}`)))))[0]?.color).toBe(expected);
  });

  it('an unknown time zone, shown as floating with a warning (R-DATA-30)', () => {
    const [found] = week(directory(object(`${WORK}a.ics`, calendar(vevent('a', 'DTSTART;TZID=Nowhere:20270303T080000')))), 'Asia/Tokyo');
    expect(found?.start.toString()).toBe('2027-03-03T08:00:00');
    expect([...(found?.issues ?? [])]).toEqual(['unknown-zone']);
  });
});

describe('tasks and other components are never displayed (R-DATA-21)', () => {
  const july = (events: EventDirectory) => events.occurrences({ from: day('2020-01-01'), to: day('2040-01-01'), timeZone: 'UTC' });

  it.each(['seed/task-only.ics', 'seed/task-in-mixed-calendar.ics', 'corpus/tasks-org-task.ics', 'corpus/journal.ics'])('%s', (name) => {
    const events = directory(object(`${WORK}x.ics`, fixture(name)));
    expect(july(events)).toEqual([]);
    // Known, protected, and not reported as damaged.
    expect(events.get(WORK, hrefKey(`https://dav.example${WORK}x.ics`))).toMatchObject({ foreign: true, unreadable: false });
    expect(events.unreadable(WORK)).toEqual([]);
  });

  it('an event beside a task is displayed, and marked as not to be edited (R-DATA-23)', () => {
    const text = calendar(vevent('a', 'DTSTART:20270303T080000Z', 'SUMMARY:event'), ['BEGIN:VTODO', 'UID:b', 'DTSTART:20270303T090000Z', 'SUMMARY:task', 'END:VTODO']);
    const events = directory(object(`${WORK}x.ics`, text));
    expect(week(events).map(({ summary }) => summary)).toEqual(['event']);
    expect(events.get(WORK, week(events)[0]?.resource ?? '')?.foreign).toBe(true);
  });

  it('what cannot be read is reported', () => {
    const events = directory(object(`${WORK}a.ics`, 'garbage'), object(`${WORK}b.ics`, calendar(vevent('b', 'SUMMARY:never'))), object(`${WORK}c.ics`, calendar(vevent('c', 'DTSTART:20270303T080000Z'))));
    expect(events.unreadable(WORK)).toHaveLength(2);
    expect(week(events)).toHaveLength(1);
  });
});

describe('changes', () => {
  const at = (path: string, summary: string, etag: string): StoredObject => object(path, calendar(vevent(summary, 'DTSTART:20270303T080000Z', `SUMMARY:${summary}`)), etag);

  it('are applied, replaced and dropped, and grow the version only when something changed', () => {
    const events = directory(at(`${WORK}a.ics`, 'a', '"1"'));
    events.apply(HOME, { upserts: [at(`${HOME}b.ics`, 'b', '"1"')] });
    const summaries = (): string[] => week(events).map(({ summary }) => summary);
    expect(summaries()).toEqual(['a', 'b']);
    const { version } = events;
    expect(events.apply(WORK, { upserts: [at(`${WORK}a.ics`, 'ignored', '"1"')] })).toBe(false);
    expect(events.version).toBe(version);
    expect(week(events)).toBe(week(events));
    expect(events.apply(WORK, { upserts: [at(`${WORK}a.ics`, 'a2', '"2"')] })).toBe(true);
    expect(summaries()).toEqual(['a2', 'b']);
    const key = week(events)[0]?.resource ?? '';
    expect(events.replace(WORK, new Map([[key, at(`${WORK}a.ics`, 'unread', '"2"')]]))).toBe(false);
    expect(events.replace(WORK, new Map())).toBe(true);
    expect(summaries()).toEqual(['b']);
    expect(events.drop(HOME)).toBe(true);
    expect(events.drop(HOME)).toBe(false);
    expect(summaries()).toEqual([]);
  });

  it('give the categories in use in a calendar, the most used first, to be suggested (R-DATA-28)', () => {
    const tagged = (uid: string, ...categories: string[]): StoredObject => object(`${WORK}${uid}.ics`, calendar(vevent(uid, 'DTSTART:20270303T080000Z', ...categories.map((line) => `CATEGORIES:${line}`))));
    const events = directory(tagged('a', 'Travel,Family'), tagged('b', 'Family', 'Family,Music\\, old'), tagged('c'));
    expect(events.categories(WORK)).toEqual(['Family', 'Music, old', 'Travel']);
    expect(events.categories(HOME)).toEqual([]);
    events.apply(WORK, { upserts: [{ ...tagged('b', 'Travel'), etag: '"2"' }] });
    expect(events.categories(WORK)).toEqual(['Travel', 'Family']);
  });
});

describe('details (R-DATA-27 to R-DATA-29)', () => {
  const read = (name: string) => {
    const [event] = findComponents(parseComponent(fixture(name)), 'VEVENT');
    if (event === undefined) throw new Error('No event');
    return { details: readDetails(event), recurrence: readRecurrence(event) };
  };

  it('attendees, organizer and an empty location: Google', () => {
    const { details } = read('corpus/google-event.ics');
    expect(details.attendees.length).toBeGreaterThan(0);
    for (const { address } of details.attendees) expect(address).toMatch(/^[^@:]+@[^@]+$/u);
    expect(details.location).toBe('');
    expect(details.classification).toBe('PUBLIC');
  });

  it('conferences with a label, RFC 7986', () => {
    const { details } = read('corpus/rfc7986-properties.ics');
    expect(details.color).toBe('dodgerblue');
    expect(details.conferences[0]?.uri).toMatch(/^https:/u);
  });

  it('alarms before the start, and a rule', () => {
    const { details, recurrence } = read('corpus/thunderbird-legacy-event.ics');
    expect(details.alarms[0]).toMatchObject({ trigger: { kind: 'relative', to: 'start' } });
    expect(recurrence?.rules[0]).toMatchObject({ frequency: 'MONTHLY', byDay: [{ weekday: 3, ordinal: 2 }] });
  });

  it('hostile text stays text, and a dangerous address is returned for the allowlist to refuse (R-SEC-1, R-SEC-3)', () => {
    const { details } = read('hostile/script-in-summary.ics');
    expect(details.summary).toContain('<script>');
    expect(details.url).toBe('javascript:alert(1)');
  });

  it('attachments held in the event have no address', () => {
    const [event] = findComponents(parseComponent(calendar(vevent('a', 'DTSTART:20270303T080000Z', 'ATTACH;FILENAME=plan.pdf:https://files.example/1', 'ATTACH;VALUE=BINARY;ENCODING=BASE64:AAAA'))), 'VEVENT');
    expect(event === undefined ? undefined : readDetails(event).attachments).toEqual([
      { uri: 'https://files.example/1', name: 'plan.pdf' },
      { uri: undefined, name: undefined },
    ]);
  });
});

it('a view of a month of 10,000 events is computed in time for a click (9.4)', () => {
  const events = new EventDirectory();
  const upserts: StoredObject[] = [];
  for (let i = 0; i < 10_000; i++) {
    const start = day('2024-01-01').add({ days: i % 1500 }).toString().replaceAll('-', '');
    const rule = i % 5 === 0 ? ['RRULE:FREQ=WEEKLY'] : [];
    upserts.push(object(`${WORK}${String(i)}.ics`, calendar(vevent(String(i), `DTSTART;TZID=Europe/Paris:${start}T${String(8 + (i % 10)).padStart(2, '0')}0000`, 'DURATION:PT1H', ...rule, `SUMMARY:Event ${String(i)}`))));
  }
  const read = performance.now();
  events.apply(WORK, { upserts });
  const began = performance.now();
  const found = events.occurrences({ from: day('2027-03-01'), to: day('2027-04-12'), timeZone: 'America/New_York' });
  const ended = performance.now();
  console.log(`10,000 events read in ${(began - read).toFixed(0)} ms; ${String(found.length)} occurrences in ${(ended - began).toFixed(0)} ms`);
  expect(found.length).toBeGreaterThan(9_000);
  expect(ended - began).toBeLessThan(5_000);
});
