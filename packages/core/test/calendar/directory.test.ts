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

describe('what takes time during a span (R-DATA-70)', () => {
  const at = (time: string) => Temporal.PlainDateTime.from(`2027-03-03T${time}`);
  const events = directory(
    object(`${WORK}meeting.ics`, calendar(vevent('meeting', 'DTSTART:20270303T080000Z', 'DTEND:20270303T090000Z', 'SUMMARY:Meeting'))),
    object(`${WORK}weekly.ics`, calendar(vevent('weekly', 'DTSTART:20270224T083000Z', 'DTEND:20270224T084500Z', 'RRULE:FREQ=WEEKLY', 'SUMMARY:Weekly'))),
    object(`${WORK}birthday.ics`, calendar(vevent('birthday', 'DTSTART;VALUE=DATE:20270303', 'TRANSP:TRANSPARENT', 'SUMMARY:Birthday'))),
    object(`${WORK}leave.ics`, calendar(vevent('leave', 'DTSTART;VALUE=DATE:20270302', 'DTEND;VALUE=DATE:20270304', 'SUMMARY:Leave'))),
    object(`${WORK}off.ics`, calendar(vevent('off', 'DTSTART:20270303T080000Z', 'DTEND:20270303T090000Z', 'STATUS:CANCELLED', 'SUMMARY:Off'))),
    object(`${WORK}instant.ics`, calendar(vevent('instant', 'DTSTART:20270303T100000Z', 'SUMMARY:Instant'))),
  );
  const during = (start: string, end: string) => events.taking({ start: at(start), end: at(end) }, 'UTC').map(({ summary }) => summary);

  it('is what overlaps it, and not what only meets its ends, nor what is free or cancelled', () => {
    expect(during('08:15', '08:40')).toEqual(['Leave', 'Meeting', 'Weekly']);
    expect(during('09:00', '10:00')).toEqual(['Leave']);
    expect(during('07:00', '08:00')).toEqual(['Leave']);
  });

  it('counts an event without a length at its instant', () => {
    expect(during('10:00', '10:00')).toEqual(['Leave', 'Instant']);
    expect(during('08:00', '08:00')).toEqual(['Leave', 'Meeting']);
    expect(during('09:30', '10:30')).toEqual(['Leave', 'Instant']);
  });

  it('leaves the listing of the view beside it as it was', () => {
    const shown = week(events);
    during('08:15', '08:40');
    expect(week(events)).toBe(shown);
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

  it('an end that cannot be read, or that comes before the start: only the start is shown, with a warning', () => {
    const START = 'DTSTART;TZID=Europe/Paris:20270303T090000';
    const shown = (...lines: string[]) => week(directory(object(`${WORK}x.ics`, calendar(vevent('x', ...lines))))).map(({ start, end, issues }) => [start.until(end).toString(), ...issues]);
    expect(shown(START, 'DTEND;TZID=Europe/Paris:20270303T080000')).toEqual([['PT0S', 'end']]);
    expect(shown(START, 'DURATION:-PT1H')).toEqual([['PT0S', 'end']]);
    expect(shown(START, 'DTEND:when it is over')).toEqual([['PT0S', 'end']]);
    expect(shown(START, 'DURATION:P1Y')).toEqual([['PT0S', 'end']]);
    expect(shown('DTSTART;VALUE=DATE:20270303', 'DTEND;VALUE=DATE:20270301')).toEqual([['P1D', 'end']]);
    // Without an end, or with one at the start, an event has no length: nothing is wrong with it.
    expect(shown(START)).toEqual([['PT0S']]);
    expect(shown(START, 'DTEND;TZID=Europe/Paris:20270303T090000')).toEqual([['PT0S']]);
    expect(shown('DTSTART;VALUE=DATE:20270303', 'DTEND;VALUE=DATE:20270303')).toEqual([['P1D']]);
  });

  it('a start that a clock change skips, after which the end seems to come first: no warning', () => {
    const events = directory(object(`${WORK}x.ics`, calendar(vevent('x', 'DTSTART;TZID=Europe/Paris:20270328T023000', 'DTEND;TZID=Europe/Paris:20270328T030000'))));
    expect(week(events, 'Europe/Paris', '2027-03-22', '2027-03-29').map(({ start, end, issues }) => [start.toString(), end.toString(), issues.size])).toEqual([['2027-03-28T03:30:00', '2027-03-28T03:30:00', 0]]);
  });

  it('others of the same identifier, which nothing tells apart: the first is shown, and the warning says that there are more', () => {
    const shown = (...components: string[][]) => week(directory(object(`${WORK}x.ics`, calendar(...components)))).map(({ summary, issues }) => [summary, ...issues]);
    const at = (hour: string, ...lines: string[]) => vevent('same', `DTSTART;TZID=Europe/Paris:20270303T${hour}0000`, ...lines);
    expect(shown(at('09', 'SUMMARY:First'), at('10', 'SUMMARY:Second'))).toEqual([['First', 'same-uid']]);
    expect(shown(at('09', 'SUMMARY:First'), vevent('another', 'DTSTART;TZID=Europe/Paris:20270303T100000', 'SUMMARY:Second'))).toEqual([['First'], ['Second']]);
    const override = (title: string) => at('10', 'RECURRENCE-ID;TZID=Europe/Paris:20270303T090000', `SUMMARY:${title}`);
    expect(shown(at('09', 'RRULE:FREQ=MONTHLY', 'SUMMARY:First'), override('Moved'))).toEqual([['Moved']]);
    expect(shown(at('09', 'RRULE:FREQ=MONTHLY', 'SUMMARY:First'), override('Moved'), override('Moved again'))).toEqual([['Moved', 'same-uid']]);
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
    // Nothing says that an object of unknown ETag is the same.
    for (const summary of ['a3', 'a4']) expect(events.replace(WORK, new Map([[key, at(`${WORK}a.ics`, summary, '')]]))).toBe(true);
    expect(summaries()).toEqual(['a4', 'b']);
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

describe('search (5.1)', () => {
  /** Noon in Paris on Wednesday 3 March 2027, and a little: a clock does not stop at whole seconds. */
  const NOW = Date.UTC(2027, 2, 3, 11) + 250.5;
  const search = (events: EventDirectory, text: string, now = NOW, timeZone = 'Europe/Paris'): { coming: string[]; past: string[]; events: number } => {
    const found = events.search({ text, timeZone, now });
    return { ...found, coming: found.coming.map(brief), past: found.past.map(brief) };
  };
  const at = (text: string): string => `DTSTART;TZID=Europe/Paris:${text}`;

  it('finds every word of the query, in any order, whatever the case and the accents', () => {
    const events = directory(
      object(`${WORK}1.ics`, calendar(vevent('1', at('20270310T090000'), 'SUMMARY:Déjeuner avec Émilie', 'LOCATION:Café du Marché'))),
      object(`${WORK}2.ics`, calendar(vevent('2', at('20270311T090000'), 'SUMMARY:Déjeuner'))),
    );
    expect(search(events, 'dejeuner').events).toBe(2);
    expect(search(events, '  CAFE emilie ').coming).toEqual(['Déjeuner avec Émilie 2027-03-10T09:00:00 2027-03-10T09:00:00']);
    expect(search(events, 'dejeuner dentiste')).toEqual({ coming: [], past: [], events: 0 });
    expect(search(events, ' ')).toEqual({ coming: [], past: [], events: 0 });
  });

  it('looks through what an event shows, and nothing else of it', () => {
    const lines = [
      'SUMMARY:Review',
      'LOCATION:Room 12\\, north wing',
      'DESCRIPTION:Bring the\\nblueprints',
      'CATEGORIES:Project X,Travel',
      'ORGANIZER;CN="Curie, Marie":mailto:marie@example.org',
      'ATTENDEE;CN=Lise Meitner;PARTSTAT=ACCEPTED:mailto:lise@example.org',
      'URL:https://example.org/agenda',
      'CONFERENCE;VALUE=URI;LABEL=Video call:https://meet.example.org/abc',
      'ATTACH;FILENAME=plan.pdf:https://example.org/files/1',
      'X-VENDOR:secret',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-PT5M',
      'DESCRIPTION:ringing',
      'END:VALARM',
    ];
    const events = directory(object(`${WORK}1.ics`, calendar(vevent('1', at('20270310T090000'), ...lines))));
    for (const text of ['12, north', 'blueprints', 'project travel', 'curie', 'lise@example.org', 'agenda', 'video', 'meet.example.org/abc', 'plan.pdf']) {
      expect(search(events, text).events, text).toBe(1);
    }
    for (const text of ['mailto', 'accepted', 'secret', 'ringing', 'nblueprints']) expect(search(events, text).events, text).toBe(0);
  });

  it('parts what is to come, the soonest first, from the past, the latest first', () => {
    const events = directory(
      ...['20250103T090000', '20270302T090000', '20270303T113000', '20270303T120000', '20290101T090000', '20270304T090000'].map((start, index) =>
        object(`${WORK}${String(index)}.ics`, calendar(vevent(String(index), at(start), 'DURATION:PT45M', `SUMMARY:Dentist ${String(index)}`))),
      ),
      object(`${WORK}today.ics`, calendar(vevent('today', 'DTSTART;VALUE=DATE:20270303', 'SUMMARY:Dentist all day'))),
      object(`${WORK}yesterday.ics`, calendar(vevent('yesterday', 'DTSTART;VALUE=DATE:20270302', 'SUMMARY:Dentist all day before'))),
    );
    const names = (list: string[]): string[] => list.map((text) => text.slice('Dentist '.length, text.indexOf(' 20')));
    const found = search(events, 'dentist');
    // The one from 11:30 to 12:15 is not over at noon.
    expect(names(found.coming)).toEqual(['all day', '2', '3', '5', '4']);
    expect(names(found.past)).toEqual(['1', 'all day before', '0']);
    expect(found.events).toBe(8);
  });

  it('shows an event that repeats by its next occurrence and by its last one, however rare', () => {
    const daily = object(`${WORK}daily.ics`, calendar(vevent('daily', at('20200101T080000'), 'DURATION:PT10M', 'RRULE:FREQ=DAILY', 'SUMMARY:Pill')));
    const leap = object(`${WORK}leap.ics`, calendar(vevent('leap', 'DTSTART;VALUE=DATE:20000229', 'RRULE:FREQ=YEARLY', 'SUMMARY:Leap day')));
    const ended = object(`${WORK}ended.ics`, calendar(vevent('ended', at('20100104T080000'), 'RRULE:FREQ=WEEKLY;COUNT=3', 'SUMMARY:Course')));
    const later = object(`${WORK}later.ics`, calendar(vevent('later', at('20300107T080000'), 'RRULE:FREQ=WEEKLY', 'SUMMARY:Later')));
    const listed = object(`${WORK}listed.ics`, calendar(vevent('listed', at('20270101T080000'), 'RDATE;TZID=Europe/Paris:20270201T080000,20270401T080000', 'SUMMARY:Listed')));
    const events = directory(daily, leap, ended, later, listed);
    expect(search(events, 'pill')).toEqual({
      coming: ['Pill 2027-03-04T08:00:00 2027-03-04T08:10:00'],
      past: ['Pill 2027-03-03T08:00:00 2027-03-03T08:10:00'],
      events: 1,
    });
    expect(search(events, 'leap')).toEqual({ coming: ['Leap day 2028-02-29T00:00:00 2028-03-01T00:00:00'], past: ['Leap day 2024-02-29T00:00:00 2024-03-01T00:00:00'], events: 1 });
    expect(search(events, 'course')).toEqual({ coming: [], past: ['Course 2010-01-18T08:00:00 2010-01-18T08:00:00'], events: 1 });
    expect(search(events, 'later')).toEqual({ coming: ['Later 2030-01-07T08:00:00 2030-01-07T08:00:00'], past: [], events: 1 });
    expect(search(events, 'listed')).toEqual({ coming: ['Listed 2027-04-01T08:00:00 2027-04-01T08:00:00'], past: ['Listed 2027-02-01T08:00:00 2027-02-01T08:00:00'], events: 1 });
  });

  it('shows each occurrence changed on its own when only they match, and leaves out those that do not', () => {
    const series = object(
      `${WORK}team.ics`,
      calendar(
        vevent('team', at('20270101T100000'), 'RRULE:FREQ=WEEKLY', 'SUMMARY:Team meeting'),
        ...['20270108', '20270115', '20270312'].map((date) =>
          vevent('team', `RECURRENCE-ID;TZID=Europe/Paris:${date}T100000`, at(`${date}T140000`), 'SUMMARY:Offsite'),
        ),
      ),
    );
    const events = directory(series);
    expect(search(events, 'offsite')).toEqual({
      coming: ['Offsite 2027-03-12T14:00:00 2027-03-12T14:00:00'],
      past: ['Offsite 2027-01-15T14:00:00 2027-01-15T14:00:00', 'Offsite 2027-01-08T14:00:00 2027-01-08T14:00:00'],
      events: 1,
    });
    expect(search(events, 'team')).toEqual({ coming: ['Team meeting 2027-03-05T10:00:00 2027-03-05T10:00:00'], past: ['Team meeting 2027-02-26T10:00:00 2027-02-26T10:00:00'], events: 1 });
    // Named as in the views, so that a result leads to its occurrence there.
    const [found] = events.search({ text: 'offsite', timeZone: 'Europe/Paris', now: NOW }).coming;
    expect(week(events, 'Europe/Paris', '2027-03-08', '2027-03-15').map(({ id }) => id)).toEqual([found?.id]);
  });

  it('finds no task, and nothing of a calendar no longer shown (R-DATA-21)', () => {
    const task = ['BEGIN:VTODO', 'UID:todo', 'SUMMARY:Call the dentist', 'END:VTODO'];
    const events = directory(object(`${WORK}task.ics`, calendar(task)), object(`${WORK}event.ics`, calendar(vevent('1', at('20270310T090000'), 'SUMMARY:Dentist'))));
    expect(search(events, 'dentist').events).toBe(1);
    events.drop(WORK);
    expect(search(events, 'dentist').events).toBe(0);
  });

  it('ends on a rule made to keep it busy (R-SEC-24)', () => {
    const events = directory(
      object(`${WORK}1.ics`, calendar(vevent('1', at('19700101T000000'), 'RRULE:FREQ=SECONDLY', 'SUMMARY:Busy'))),
      object(`${WORK}2.ics`, calendar(vevent('2', at('19700101T000000'), 'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30', 'SUMMARY:Busy'))),
    );
    const started = performance.now();
    const found = events.search({ text: 'busy', timeZone: 'Europe/Paris', now: NOW });
    const briefly = (list: readonly Occurrence[]) => list.map(({ index, startsAt, issues }) => [index, startsAt, ...issues]);
    // Too often for each to be looked at: found all the same, near the present, with a warning.
    expect(briefly(found.coming)).toEqual([[0, Math.floor(NOW / 1000) * 1000, 'incomplete']]);
    expect(briefly(found.past)).toEqual([
      [0, 1_803_903_799_000, 'incomplete'],
      [0, -3_600_000],
    ]);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe('one event never stops the others (R-SEC-24)', () => {
  const NOW = Date.parse('2027-03-02T12:00:00Z');
  const alarm = ['BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0S', 'END:VALARM'];
  const ordinary = object(`${WORK}ordinary.ics`, calendar(vevent('ordinary', 'DTSTART;TZID=Europe/Paris:20270303T180000', 'DURATION:PT1H', 'SUMMARY:Dentist', 'ATTENDEE:mailto:lise@example.org', ...alarm)));

  it('when computing it fails in a way that nobody foresaw: it is counted with those that cannot be read', () => {
    const other = object(`${WORK}other.ics`, calendar(vevent('other', 'DTSTART:20270303T080000Z', 'SUMMARY:Dentist', 'ATTENDEE:mailto:lise@example.org', ...alarm)));
    const events = directory(other, ordinary);
    const id = hrefKey(other.url);
    const [series] = events.get(WORK, id)?.series ?? [];
    if (series === undefined) throw new Error('No event');
    Object.defineProperty(series, 'overrides', {
      get: () => {
        throw new TypeError('Nobody foresaw this');
      },
    });
    const query = { from: day('2027-03-01'), to: day('2027-03-08'), timeZone: 'Europe/Paris' };
    expect(events.occurrences(query).map(({ uid }) => uid)).toEqual(['ordinary']);
    expect(events.unreadable(WORK, query).map((entry) => entry.id)).toEqual([id]);
    expect(events.unreadable(WORK)).toEqual([]);
    expect(events.search({ text: 'dentist', timeZone: 'Europe/Paris', now: NOW }).coming.map(({ uid }) => uid)).toEqual(['ordinary']);
    expect(events.meetings({ addresses: ['lise@example.org'], timeZone: 'Europe/Paris', now: NOW, limit: 5 }).coming.map(({ occurrence }) => occurrence.uid)).toEqual(['ordinary']);
    expect(events.reminders({ from: NOW, to: NOW + 2 * 86_400_000, timeZone: 'Europe/Paris' }).map(({ occurrence }) => occurrence.uid)).toEqual(['ordinary']);
  });

  it('when hundreds are made to keep it busy: they share what a query may cost', () => {
    const rule = 'RRULE:FREQ=SECONDLY;BYSECOND=0;BYMINUTE=0;BYHOUR=0;BYMONTHDAY=1';
    const busy = Array.from({ length: 300 }, (_, i) => object(`${WORK}${String(i)}.ics`, calendar(vevent(String(i), 'DTSTART;TZID=Europe/Paris:20200101T000000', rule, 'SUMMARY:Busy'))));
    // The last one read, when they have spent what there is.
    const events = directory(...busy, ordinary);
    const began = performance.now();
    expect(week(events).filter(({ summary }) => summary === 'Dentist')).toHaveLength(1);
    // Three hundred times what one may cost would be thirty million days and times.
    expect(performance.now() - began).toBeLessThan(5_000);
  });

  it('by its number in a day: a view shows the first ones, and says so; who asks what takes time is told of all', () => {
    const often = (minutes: number) => directory(object(`${WORK}often.ics`, calendar(vevent('often', 'DTSTART;TZID=Europe/Paris:20270301T000000', 'DURATION:PT1M', `RRULE:FREQ=MINUTELY;INTERVAL=${String(minutes)}`, 'SUMMARY:Often'))), ordinary);
    const perDay = (events: EventDirectory): number[] => {
      const counts = new Map<string, number>();
      for (const { summary, start } of week(events)) if (summary === 'Often') counts.set(start.toPlainDate().toString(), (counts.get(start.toPlainDate().toString()) ?? 0) + 1);
      return [...counts.values()];
    };
    // Every ten minutes: all of them.
    expect(perDay(often(10))).toEqual([144, 144, 144, 144, 144, 144, 144]);
    const crowd = often(5);
    expect(perDay(crowd)).toEqual([150, 150, 150, 150, 150, 150, 150]);
    expect(week(crowd)[149]?.start.toString()).toBe('2027-03-01T12:25:00');
    expect(week(crowd).filter(({ issues }) => !issues.has('incomplete')).map(({ summary }) => summary)).toEqual(['Dentist']);
    const at = (time: string) => Temporal.PlainDateTime.from(`2027-03-01T${time}`);
    expect(crowd.taking({ start: at('20:00'), end: at('21:00') }, 'Europe/Paris').map(({ start }) => start.toPlainTime().toString().slice(0, 5))).toEqual(
      ['20:00', '20:05', '20:10', '20:15', '20:20', '20:25', '20:30', '20:35', '20:40', '20:45', '20:50', '20:55'],
    );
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

describe('the answers of the user to invitations (R-DATA-29)', () => {
  const invited = (uid: string, ...people: string[]): string[] => vevent(uid, 'DTSTART:20270303T080000Z', 'DURATION:PT30M', 'ORGANIZER:mailto:otto@example.org', ...people);
  const answers = (events: EventDirectory) => Object.fromEntries(week(events).map(({ uid, original, answer }) => [`${uid} ${new Date(original * 1000).toISOString().slice(8, 10)}`, answer]));

  it('are known by their addresses, whatever the case, and unknown without any', () => {
    const events = directory(
      object(`${WORK}a.ics`, calendar(invited('declined', 'ATTENDEE;PARTSTAT=declined:MAILTO:Lise@Example.org', 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:max@example.org'))),
      object(`${WORK}b.ics`, calendar(invited('unanswered', 'ATTENDEE:mailto:lise@example.org'))),
      object(`${WORK}c.ics`, calendar(invited('of others', 'ATTENDEE;PARTSTAT=DECLINED:mailto:max@example.org'))),
      object(`${WORK}d.ics`, calendar(vevent('without organiser', 'DTSTART:20270303T080000Z', 'ATTENDEE;PARTSTAT=DECLINED:mailto:lise@example.org'))),
    );
    expect(Object.values(answers(events))).toEqual([undefined, undefined, undefined, undefined]);
    const { version } = events;
    events.knowUser(['/dav/principals/lise/', 'mailto:lise@example.org']);
    expect(events.version).toBeGreaterThan(version);
    expect(answers(events)).toEqual({ 'declined 03': 'DECLINED', 'unanswered 03': 'NEEDS-ACTION', 'of others 03': undefined, 'without organiser 03': undefined });
  });

  it('are no answers to an event of their own', () => {
    const events = directory(object(`${WORK}a.ics`, calendar(invited('own', 'ATTENDEE;PARTSTAT=NEEDS-ACTION:mailto:otto@example.org', 'ATTENDEE:mailto:lise@example.org'))));
    events.knowUser(['mailto:otto@example.org']);
    expect(answers(events)).toEqual({ 'own 03': undefined });
  });

  it('may differ between the occurrences of a series', () => {
    const series = calendar(
      vevent('s', 'DTSTART:20270302T080000Z', 'DURATION:PT30M', 'RRULE:FREQ=DAILY;COUNT=3', 'ORGANIZER:mailto:otto@example.org', 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:lise@example.org'),
      vevent('s', 'RECURRENCE-ID:20270303T080000Z', 'DTSTART:20270303T080000Z', 'DURATION:PT30M', 'ORGANIZER:mailto:otto@example.org', 'ATTENDEE;PARTSTAT=DECLINED:mailto:lise@example.org'),
    );
    const events = directory(object(`${WORK}s.ics`, series));
    events.knowUser(['mailto:lise@example.org']);
    expect(answers(events)).toEqual({ 's 02': 'ACCEPTED', 's 03': 'DECLINED', 's 04': 'ACCEPTED' });
  });

  it('are read anew only when the addresses change', () => {
    const events = directory(object(`${WORK}a.ics`, calendar(invited('a', 'ATTENDEE:mailto:lise@example.org'))));
    events.knowUser(['mailto:lise@example.org']);
    const { version } = events;
    events.knowUser(['mailto:lise@example.org']);
    expect(events.version).toBe(version);
  });
});

describe('the events of somebody (R-DATA-77)', () => {
  const now = Date.parse('2027-03-03T12:00:00Z');
  const meeting = (uid: string, start: string, ...lines: string[]): string[] => vevent(uid, `SUMMARY:${uid}`, `DTSTART:${start}`, 'DURATION:PT30M', 'ORGANIZER:mailto:otto@example.org', ...lines);
  const LISE = 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:Lise@example.org';
  const ask = (events: EventDirectory, options: { readonly addresses?: readonly string[]; readonly limit?: number } = {}) => {
    const { coming, past, ...rest } = events.meetings({ addresses: ['lise@example.org'], timeZone: 'Europe/Paris', now, limit: 5, ...options });
    const named = (meetings: typeof coming) => meetings.map(({ occurrence, declined }) => `${occurrence.summary} ${occurrence.start.toString().slice(5, 16)}${declined ? ' declined' : ''}${occurrence.status === 'cancelled' ? ' cancelled' : ''}`);
    return { coming: named(coming), past: named(past), ...rest };
  };

  it('are those that one of their addresses organises or is invited to, whatever else names them', () => {
    const events = directory(
      object(`${WORK}a.ics`, calendar(meeting('invited', '20270304T080000Z', LISE))),
      object(`${WORK}b.ics`, calendar(vevent('organised', 'SUMMARY:organised', 'DTSTART:20270305T080000Z', 'ORGANIZER:MAILTO:lise@work.example', 'ATTENDEE:mailto:max@example.org'))),
      object(`${WORK}c.ics`, calendar(meeting('of others', '20270304T080000Z', 'ATTENDEE;CN=Lise:mailto:max@example.org', 'DESCRIPTION:lise@example.org sends her regards'))),
      object(`${WORK}d.ics`, calendar(vevent('Lunch with Lise', 'SUMMARY:Lunch with Lise', 'DTSTART:20270304T110000Z'))),
    );
    expect(ask(events)).toEqual({ coming: ['invited 03-04T09:00'], past: [], events: 1, address: 'lise@example.org' });
    expect(ask(events, { addresses: ['lise@work.example', 'LISE@example.org'] }).coming).toEqual(['invited 03-04T09:00', 'organised 03-05T09:00']);
    expect(ask(events, { addresses: [] })).toEqual({ coming: [], past: [], events: 0, address: undefined });
    expect(ask(events, { addresses: ['nobody'] }).events).toBe(0);
  });

  it('are the next ones, the soonest first, then the last ones, the latest first, and are counted beyond', () => {
    const days = ['01', '02', '04', '05', '06'];
    const events = directory(...days.map((at) => object(`${WORK}${at}.ics`, calendar(meeting(at, `202703${at}T080000Z`, LISE)))));
    expect(ask(events)).toMatchObject({ coming: ['04 03-04T09:00', '05 03-05T09:00', '06 03-06T09:00'], past: ['02 03-02T09:00', '01 03-01T09:00'], events: 5 });
    expect(ask(events, { limit: 1 })).toMatchObject({ coming: ['04 03-04T09:00'], past: ['02 03-02T09:00'], events: 5 });
  });

  it('are there once when they repeat: at the next occurrence, or at the last one', () => {
    const events = directory(
      object(`${WORK}a.ics`, calendar(meeting('weekly', '20270106T080000Z', 'RRULE:FREQ=WEEKLY', LISE))),
      object(`${WORK}b.ics`, calendar(meeting('ended', '20270106T080000Z', 'RRULE:FREQ=WEEKLY;COUNT=3', LISE))),
    );
    expect(ask(events)).toMatchObject({ coming: ['weekly 03-10T09:00'], past: ['ended 01-20T09:00'], events: 2 });
  });

  it('are where an occurrence was moved to, and only those that they were invited to', () => {
    const rule = 'RRULE:FREQ=DAILY;COUNT=9';
    const events = directory(
      object(`${WORK}a.ics`, calendar(meeting('moved', '20270301T080000Z', rule, LISE), meeting('moved', '20270304T150000Z', 'RECURRENCE-ID:20270304T080000Z', LISE))),
      object(`${WORK}b.ics`, calendar(meeting('once', '20270301T080000Z', rule), meeting('once', '20270306T080000Z', 'RECURRENCE-ID:20270306T080000Z', LISE))),
      object(`${WORK}c.ics`, calendar(meeting('but once', '20270301T080000Z', rule, LISE), meeting('but once', '20270304T080000Z', 'RECURRENCE-ID:20270304T080000Z'))),
    );
    expect(ask(events).coming).toEqual(['moved 03-04T16:00', 'but once 03-05T09:00', 'once 03-06T09:00']);
  });

  it('say that they are cancelled, and that they declined', () => {
    const events = directory(
      object(`${WORK}a.ics`, calendar(meeting('a', '20270304T080000Z', 'STATUS:CANCELLED', LISE))),
      object(`${WORK}b.ics`, calendar(meeting('b', '20270305T080000Z', 'ATTENDEE;PARTSTAT=declined:mailto:lise@example.org'))),
      object(`${WORK}c.ics`, calendar(meeting('c', '20270306T080000Z', 'ATTENDEE;PARTSTAT=DECLINED:mailto:lise@example.org', 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:lise@work.example'))),
    );
    expect(ask(events).coming).toEqual(['a 03-04T09:00 cancelled', 'b 03-05T09:00 declined', 'c 03-06T09:00 declined']);
    expect(ask(events, { addresses: ['lise@example.org', 'lise@work.example'] }).coming.at(-1)).toBe('c 03-06T09:00');
  });

  it('name the address by which a search finds most of them', () => {
    const events = directory(
      object(`${WORK}a.ics`, calendar(meeting('a', '20270304T080000Z', LISE))),
      ...['b', 'c'].map((uid) => object(`${WORK}${uid}.ics`, calendar(meeting(uid, '20270305T080000Z', 'ATTENDEE:mailto:lise@work.example')))),
    );
    const { address } = ask(events, { addresses: ['lise@example.org', 'Lise@work.example'] });
    expect(address).toBe('Lise@work.example');
    expect(events.search({ text: address ?? '', timeZone: 'Europe/Paris', now }).events).toBe(2);
  });
});

it('names the people of the invitations that other programs send, and nobody else (R-DATA-76)', () => {
  const ORGANISERS = { 'import/outlook-invitation.ics': 'niels.bohr@example.com', 'import/google-invitation.ics': 'chien-shiung.wu@example.com', 'import/apple-invitation.ics': 'marie.curie@example.com' };
  for (const [name, organiser] of Object.entries(ORGANISERS)) {
    const events = directory(object(`${WORK}a.ics`, fixture(name)));
    const count = (address: string) => events.meetings({ addresses: [address], timeZone: 'Europe/Paris', now: 0, limit: 5 }).events;
    expect([name, count(organiser), count('alice@example.org'), count('bob@example.org')]).toEqual([name, 1, 1, 0]);
  }
});

it('the events of somebody among 1,000, half of them repeated, are there with their card (9.4)', () => {
  const lines = (i: number) => [`DTSTART;TZID=Europe/Paris:${day('2024-01-01').add({ days: i }).toString().replaceAll('-', '')}T090000`, 'DURATION:PT1H', 'ORGANIZER:mailto:otto@example.org', `ATTENDEE:mailto:p${String(i % 4)}@example.org`, ...(i % 2 === 0 ? ['RRULE:FREQ=WEEKLY'] : []), `SUMMARY:Event ${String(i)}`];
  const events = directory(...Array.from({ length: 1000 }, (_, i) => object(`${WORK}${String(i)}.ics`, calendar(vevent(String(i), ...lines(i))))));
  const began = performance.now();
  // Otto is in all of them, the worst case.
  const found = events.meetings({ addresses: ['otto@example.org'], timeZone: 'Europe/Paris', now: Date.parse('2027-03-03T12:00:00Z'), limit: 5 });
  const spent = performance.now() - began;
  console.log(`The events of somebody in 1,000 of them: ${spent.toFixed(0)} ms`);
  expect(found).toMatchObject({ events: 1000 });
  expect([found.coming.length, found.past.length]).toEqual([5, 5]);
  expect(spent).toBeLessThan(2000);
});
