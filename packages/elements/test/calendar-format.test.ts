// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Events in words (5.1): dates of the user's region in the language of the
// interface, recurrence rules, reminders, and the entries given to the views.

import { Formats } from '@nymphmist/calendar-views';
import type { CollectionInfo, DraftTime, EventAlarm, Occurrence, RecurrenceRule, Repeat, RepeatPattern } from '@nymphmist/core';
import { describe, expect, it } from 'vitest';
import { alarmText, attendeeText, displayFormats, displayLocale, displayZone, durationText, entryOf, hourCycleOf, recurrenceTexts, regionalTag, repeatTexts, schedulingText, startText } from '../src/calendar-format.js';
import { Messages } from '../src/index.js';

/** Without the isolates of messages, and with ordinary spaces. */
const clean = (text: string) => text.replaceAll(/[\u2066-\u2069]/gu, '').replaceAll(/\s+/gu, ' ');
const t = new Messages();
const formats = new Formats('en-GB', 'h23');

describe('The locale of dates (R-UX-21)', () => {
  it.each([
    ['en', 'en-US', 'en-US'],
    ['en', 'en-GB', 'en-GB'],
    ['en', 'fr-FR', 'en-FR'],
    ['en', 'de', 'en-DE'],
    ['en', 'en-FR', 'en-FR'],
    // A pair that no browser knows: not American habits all the same.
    ['en', 'en-IS', 'en-001'],
    ['en', 'not a tag', 'en'],
  ])('writes %s for a browser in %s as %s', (language, preferred, expected) => {
    const locale = displayLocale(language, preferred);
    // An engine without English for a region falls back on world English.
    expect([expected, 'en-001']).toContain(locale);
    expect(new Intl.Locale(locale).language).toBe('en');
  });

  it.each(['en', 'fr', 'pt', 'tr', 'zh'])('stays the same where the calendar, in %s, hands it on to what it is made of', (language) => {
    for (const region of ['en-US', 'en-FR', 'en-IS', 'fr', 'de-AT', 'pt-BR', 'zh-TW', 'not a tag']) {
      const locale = displayLocale(language, region);
      expect(displayLocale(language, locale)).toBe(locale);
    }
  });

  it('takes the clock of the region', () => {
    expect(hourCycleOf('en-US')).toBe('h12');
    expect(hourCycleOf('fr-FR')).toBe('h23');
    expect(hourCycleOf('ja-JP')).toBe('h23');
    // English words, the habits of France and of Iceland.
    expect(hourCycleOf('en-FR')).toBe('h23');
    expect(hourCycleOf('en-IS')).toBe('h23');
    // 11 am to 0 pm, and still 12 hours.
    expect(hourCycleOf('en-US-u-hc-h11')).toBe('h12');
  });

  it('follows the clock of the computer where the browser says no more than English, as it comes', () => {
    const zones = (region: string) => ({ US: ['America/New_York', 'Pacific/Honolulu'], DD: ['Europe/Berlin'], DE: ['Europe/Berlin'], FR: ['Europe/Paris'], IN: ['Asia/Calcutta'] })[region] ?? [];
    const tag = (language: string, zone: string) => regionalTag(language, zone, zones);
    expect(tag('en-US', 'Europe/Paris')).toBe('en-FR');
    expect(tag('en', 'Europe/Paris')).toBe('en-FR');
    // By a former code of the country, and by another name of the zone.
    expect(tag('en-US', 'Europe/Berlin')).toBe('en-DE');
    expect(tag('en-US', 'Asia/Kolkata')).toBe('en-IN');
    // Americans at home; a clock that says nothing of a country.
    expect(tag('en-US', 'Pacific/Honolulu')).toBe('en-US');
    expect(tag('en-US', 'UTC')).toBe('en-US');
    expect(tag('en-US', 'Nowhere/Else')).toBe('en-US');
    // Whoever chose a region keeps it, wherever they are.
    expect(tag('en-GB', 'Europe/Paris')).toBe('en-GB');
    expect(tag('fr-CA', 'Europe/Paris')).toBe('fr-CA');
  });
});

describe('Recurrence in words', () => {
  const RULE: RecurrenceRule = {
    frequency: 'WEEKLY',
    interval: 1,
    count: undefined,
    until: undefined,
    weekStart: 0,
    bySecond: [],
    byMinute: [],
    byHour: [],
    byDay: [],
    byMonthDay: [],
    byYearDay: [],
    byWeekNumber: [],
    byMonth: [],
    bySetPosition: [],
    calendar: undefined,
    skip: 'OMIT',
  };
  const words = (change: Partial<RecurrenceRule>, extraDates = false) => recurrenceTexts({ rules: [{ ...RULE, ...change }], extraDates }, t, formats, 'UTC').map(clean);
  const OTHER = clean(t.format('recurrence.other'));

  it.each<[Partial<RecurrenceRule>, string[]]>([
    [{ frequency: 'DAILY' }, ['Every day']],
    [{ frequency: 'DAILY', interval: 3, count: 10 }, ['Every 3 days', '10 times']],
    [{ frequency: 'DAILY', count: 1 }, ['Every day', '1 time']],
    [{}, ['Every week']],
    [{ interval: 2, byDay: [{ weekday: 0, ordinal: 0 }, { weekday: 4, ordinal: 0 }] }, ['Every 2 weeks, on Monday, Friday']],
    [{ frequency: 'MONTHLY' }, ['Every month']],
    [{ frequency: 'MONTHLY', byMonthDay: [15] }, ['Every month, on day 15']],
    [{ frequency: 'MONTHLY', byDay: [{ weekday: 3, ordinal: 2 }] }, ['Every month, on the second Thursday']],
    [{ frequency: 'MONTHLY', interval: 3, byDay: [{ weekday: 4, ordinal: -1 }] }, ['Every 3 months, on the last Friday']],
    [{ frequency: 'MONTHLY', byDay: [{ weekday: 1, ordinal: 5 }] }, ['Every month, on the fifth Tuesday, when there is one']],
    [{ frequency: 'YEARLY' }, ['Every year']],
    [{ frequency: 'YEARLY', byMonth: ['3'], byMonthDay: [4] }, ['Every year']],
    [{ frequency: 'YEARLY', byMonth: ['11'], byDay: [{ weekday: 3, ordinal: 4 }] }, ['Every year, on the fourth Thursday of November']],
    [{ frequency: 'YEARLY', interval: 2, byMonth: ['5'], byDay: [{ weekday: 0, ordinal: -1 }] }, ['Every 2 years, on the last Monday of May']],
    [{ frequency: 'MONTHLY', byMonthDay: [-1] }, ['Every month, on the last day']],
  ])('says %j', (rule, expected) => {
    expect(words(rule)).toEqual(expected);
  });

  it('says until when, with the day of the rule', () => {
    const until = { type: 'date', wall: Date.UTC(2027, 1, 26) / 1000, tzid: undefined } as const;
    const [, line] = words({ until });
    expect(line).toMatch(/^Until Friday,? 26 February 2027$/u);
  });

  it('says until when in the zone of the display, when the rule gives an instant (R-DATA-32)', () => {
    const until = { type: 'utc', wall: Date.UTC(2027, 1, 26, 3, 30) / 1000, tzid: undefined } as const;
    const last = (timeZone: string) => clean(recurrenceTexts({ rules: [{ ...RULE, until }], extraDates: false }, t, formats, timeZone)[1] ?? '');
    expect(last('Europe/Paris')).toContain('26 February');
    expect(last('America/New_York')).toContain('25 February');
  });

  it.each<Partial<RecurrenceRule>>([
    { frequency: 'HOURLY' },
    { frequency: 'DAILY', byMonth: ['1'] },
    { frequency: 'MONTHLY', byDay: [{ weekday: 0, ordinal: 0 }], bySetPosition: [-1] },
    { frequency: 'MONTHLY', byDay: [{ weekday: 0, ordinal: 0 }] },
    { frequency: 'MONTHLY', byMonthDay: [-2] },
    { frequency: 'MONTHLY', byMonthDay: [1, 15] },
    { frequency: 'YEARLY', byMonth: ['1', '7'], byMonthDay: [1] },
    { frequency: 'YEARLY', byWeekNumber: [20] },
    { frequency: 'YEARLY', byDay: [{ weekday: 3, ordinal: 4 }] },
    { frequency: 'YEARLY', byMonth: ['11'], byDay: [{ weekday: 3, ordinal: 4 }], bySetPosition: [1] },
    { frequency: 'YEARLY', byMonth: ['5L'], byDay: [{ weekday: 3, ordinal: 4 }] },
    { frequency: 'YEARLY', calendar: 'chinese' },
  ])('does not put into words what it would get wrong: %j', (rule) => {
    expect(words(rule)).toEqual([OTHER]);
  });

  it('does not describe a rule alone when there is more than one, or dates beside it', () => {
    expect(words({}, true)).toEqual([OTHER]);
    expect(recurrenceTexts({ rules: [RULE, RULE], extraDates: false }, t, formats, 'UTC').map(clean)).toEqual([OTHER]);
    expect(recurrenceTexts({ rules: [], extraDates: true }, t, formats, 'UTC').map(clean)).toEqual([OTHER]);
  });
});

describe('Reminders and answers in words', () => {
  const relative = (to: 'start' | 'end', days: number, seconds: number): EventAlarm => ({ action: 'DISPLAY', trigger: { kind: 'relative', to, offset: { days, seconds } } });

  it.each<[EventAlarm, string]>([
    [relative('start', 0, 0), 'At the start'],
    [relative('start', 0, -900), '15 minutes before the start'],
    [relative('start', -1, -7200), '1 day, 2 hours before the start'],
    [relative('start', -7, 0), '1 week before the start'],
    [relative('end', 0, 600), '10 minutes after the end'],
    [relative('end', 0, 0), 'At the end'],
  ])('%j', (alarm, expected) => {
    expect(clean(alarmText(alarm, t, formats, 'UTC'))).toBe(expected);
  });

  it('writes the day and time of an absolute reminder in the zone of the display (R-DATA-32)', () => {
    const at = { type: 'utc', wall: Date.UTC(2026, 11, 16, 7, 30) / 1000, tzid: undefined } as const;
    expect(clean(alarmText({ action: 'DISPLAY', trigger: { kind: 'absolute', at } }, t, formats, 'Asia/Tokyo'))).toContain('16:30');
  });

  it('counts days beyond whole weeks as days', () => {
    expect(durationText(10 * 86_400, 'en')).toBe('10 days');
    expect(durationText(14 * 86_400, 'en')).toBe('2 weeks');
  });

  it('shows an answer it does not know as written', () => {
    const attendee = { name: 'Lise', address: 'lise@example.org', role: 'OPT-PARTICIPANT', type: 'INDIVIDUAL', unreached: false };
    expect(clean(attendeeText({ ...attendee, participation: 'ACCEPTED' }, t))).toBe('Lise (optional): accepted');
    expect(clean(attendeeText({ ...attendee, name: ' ', participation: 'X-LATER' }, t))).toBe('lise@example.org (optional): X-LATER');
  });
});

describe('Occurrences as the entries of the views (R-ARCH-10)', () => {
  const at = Temporal.PlainDateTime.from('2026-12-16T10:00');
  const occurrence: Occurrence = {
    id: 'one',
    resource: 'r',
    collection: 'c',
    etag: '"1"',
    index: 0,
    uid: 'one',
    original: 0,
    allDay: false,
    start: at,
    end: at.add({ hours: 1 }),
    startsAt: 0,
    endsAt: 0,
    recurring: true,
    answer: undefined,
    issues: new Set(['unknown-zone']),
    summary: 'Review',
    location: 'Room 4',
    color: undefined,
    status: 'tentative',
    transparent: true,
  };
  const calendar = { url: new URL('https://calendar.example/dav/work/'), displayName: 'Work', color: '#1565C0' } as unknown as CollectionInfo;

  it('names what only shapes and colours would otherwise tell (R-UX-13)', () => {
    const entry = entryOf(occurrence, calendar, t);
    expect(entry).toMatchObject({ id: 'one', title: 'Review', color: '#1565C0', calendar: 'Work', location: 'Room 4', status: 'tentative', free: true });
    expect(entry.notes).toEqual(['repeats', 'tentative', 'does not make you busy', t.format('calendar.issue.unknown-zone')]);
  });

  it('prefers the colour of the event, and marks no whole day as free', () => {
    const entry = entryOf({ ...occurrence, color: 'dodgerblue', allDay: true, status: 'confirmed', recurring: false, issues: new Set() }, calendar, t);
    expect(entry).toMatchObject({ color: 'dodgerblue', status: undefined, free: false, notes: [] });
  });

  it.each([
    ['DECLINED', undefined, 'cancelled', ['you declined']],
    ['DECLINED', 'tentative', 'cancelled', ['tentative', 'you declined']],
    ['TENTATIVE', 'confirmed', 'tentative', ['you may attend']],
    ['NEEDS-ACTION', undefined, 'tentative', ['waits for your answer']],
    ['NEEDS-ACTION', 'cancelled', 'cancelled', ['cancelled']],
    ['ACCEPTED', 'confirmed', undefined, []],
    [undefined, 'confirmed', undefined, []],
  ] as const)('draws an invitation as it was answered (R-DATA-29): %s, of an event that is %s', (answer, status, drawn, notes) => {
    const entry = entryOf({ ...occurrence, answer, status, transparent: false, recurring: false, issues: new Set() }, calendar, t);
    expect(entry.status).toBe(drawn);
    expect(entry.notes).toEqual(notes);
  });
});

describe('Reminders (5.1)', () => {
  const now = Date.parse('2027-03-02T07:45:00Z');
  const said = (minutes: number, allDay = false) => startText({ allDay, startsAt: now + minutes * 60_000 }, now, t, 'en-GB');

  it.each([
    [15, 'in 15 minutes'],
    [0, 'now'],
    [-5, '5 minutes ago'],
    [59, 'in 59 minutes'],
    [90, 'in 2 hours'],
    [3 * 24 * 60, 'in 3 days'],
  ])('say that an event %s minutes away starts %s', (minutes, expected) => {
    expect(said(minutes)).toBe(expected);
  });

  it('say nothing of when a day starts', () => {
    expect(said(600, true)).toBeUndefined();
  });

  it('use the clock and the zone of the calendar', () => {
    const at = Temporal.PlainDateTime.from('2027-03-02T15:30');
    expect(displayFormats({ hourCycle: 'h23' }, t, 'en-US').time(at)).toBe('15:30');
    expect(clean(displayFormats({ hourCycle: undefined }, t, 'en-US').time(at))).toBe('3:30 PM');
    expect(displayZone({ timeZone: 'Asia/Tokyo' }, 'Europe/Paris')).toBe('Asia/Tokyo');
    expect(displayZone({ timeZone: undefined }, 'Europe/Paris')).toBe('Europe/Paris');
    expect(displayZone({ timeZone: undefined }, 'Nowhere/Land')).toBe(new Intl.DateTimeFormat().resolvedOptions().timeZone);
  });
});

describe('What the event editor says (M6)', () => {
  const at = (text: string) => Temporal.PlainDateTime.from(text);
  const time: DraftTime = { allDay: false, start: at('2027-11-25T09:00'), end: at('2027-11-25T10:00'), startZone: { type: 'zoned', tzid: 'Pacific/Kiritimati' }, endZone: { type: 'utc' } };
  const pattern: RepeatPattern = { frequency: 'WEEKLY', interval: 1, weekdays: [3], weekStart: 0, on: 'date', end: { type: 'never' } };
  const said = (repeat: Repeat, when = time) => repeatTexts(repeat, when, t, formats).map(clean);

  it('a repetition, as the view of the event will say it', () => {
    expect(said({ type: 'none' })).toEqual(['Does not repeat']);
    expect(said({ type: 'custom', text: 'FREQ=HOURLY' })).toEqual([clean(t.format('recurrence.other'))]);
    expect(said({ type: 'pattern', pattern: { ...pattern, weekdays: [0, 3], end: { type: 'count', count: 5 } } })).toEqual(['Every week, on Monday, Thursday', '5 times']);
    expect(said({ type: 'pattern', pattern: { ...pattern, frequency: 'YEARLY', weekdays: [], on: 'weekday' } })).toEqual(['Every year, on the fourth Thursday of November']);
    expect(said({ type: 'pattern', pattern: { ...pattern, frequency: 'YEARLY', weekdays: [] } })).toEqual(['Every year']);
  });

  it('the last day of a repetition, whatever the zone of the event', () => {
    const until: Repeat = { type: 'pattern', pattern: { ...pattern, end: { type: 'until', day: Temporal.PlainDate.from('2027-12-31') } } };
    expect(said(until)[1]).toMatch(/^Until Friday,? 31 December 2027$/u);
    const whole: DraftTime = { allDay: true, start: at('2027-11-25T00:00'), end: at('2027-11-26T00:00'), startZone: { type: 'floating' }, endZone: { type: 'floating' } };
    expect(said(until, whole)[1]).toMatch(/^Until Friday,? 31 December 2027$/u);
  });

  it('whom the server tells, may tell, or does not (R-PROTO-38)', () => {
    const people = [
      { name: 'Lise Meitner', address: 'mailto:lise@example.org' },
      { name: 'Otto Hahn', address: 'mailto:otto@example.org' },
    ];
    const text = (as: 'organizer' | 'attendee', schedules: boolean | undefined) => clean(schedulingText({ as, people }, schedules, t, formats));
    expect(text('organizer', true)).toBe('The server tells the people invited by itself: Lise Meitner and Otto Hahn.');
    expect(text('organizer', undefined)).toContain('may tell');
    expect(text('organizer', false)).toContain('tells nobody');
    expect(text('attendee', true)).toContain('sends your answer');
  });
});
