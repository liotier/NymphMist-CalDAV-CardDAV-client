// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The user's own time (R-DATA-70): what takes place at the same time as an
// event, and the free times as text for a message.

import { Formats } from '@nymphmist/calendar-views';
import { type CollectionInfo, EventDirectory, hrefKey, type Occurrence, type WallSpan } from '@nymphmist/core';
import { describe, expect, it } from 'vitest';
import { type AvailabilityQuery, availabilityText, clashesWith, clashText, freeDays, takesOwnTime } from '../src/availability.js';
import { fr } from '../src/i18n/fr.js';
import { Messages } from '../src/i18n/messages.js';

const day = (text: string) => Temporal.PlainDate.from(text);
const at = (text: string) => Temporal.PlainDateTime.from(text);
const span = (start: string, end: string): WallSpan => ({ start: at(start), end: at(end) });
/** Spaces as they are typed, without the marks around the values. */
const plain = (text: string): string => text.replaceAll(/[\u202F\u00A0\u2009]/gu, ' ').replaceAll(/\p{Bidi_Control}/gu, '');
const english = new Messages();
const formats = new Formats('en-GB', 'h23');

const WEEKEND = [6, 7];
// Monday 4 January 2027.
const QUERY: AvailabilityQuery = { from: day('2027-01-04'), days: 2, weekends: false, hours: { from: 9, to: 18 }, least: 30 };
const times = (days: ReturnType<typeof freeDays>): string[] => days.map((one) => `${one.day.toString()} ${one.free.map(({ start, end }) => `${start.toPlainTime().toString({ smallestUnit: 'minute' })}-${end.toPlainTime().toString({ smallestUnit: 'minute' })}`).join(' ')}`.trim());
const EARLIER = at('2027-01-01T12:00');

describe('free days (R-DATA-70)', () => {
  it('are what events leave of the hours of each day', () => {
    const taken = [span('2027-01-04T10:00', '2027-01-04T11:00'), span('2027-01-04T17:00', '2027-01-05T10:30')];
    expect(times(freeDays(QUERY, () => taken, WEEKEND, EARLIER))).toEqual(['2027-01-04 09:00-10:00 11:00-17:00', '2027-01-05 10:30-18:00']);
  });

  it('skip the weekend without counting it, or take it when asked', () => {
    const query = { ...QUERY, from: day('2027-01-08') };
    expect(times(freeDays(query, () => [], WEEKEND, EARLIER))).toEqual(['2027-01-08 09:00-18:00', '2027-01-11 09:00-18:00']);
    expect(times(freeDays({ ...query, weekends: true }, () => [], WEEKEND, EARLIER))).toEqual(['2027-01-08 09:00-18:00', '2027-01-09 09:00-18:00']);
    // Whoever calls every day a weekend is asked about all of them.
    expect(freeDays(query, () => [], [1, 2, 3, 4, 5, 6, 7], EARLIER)).toHaveLength(2);
  });

  it('ask once, for all the days, up to midnight if need be', () => {
    const asked: WallSpan[] = [];
    const days = freeDays({ ...QUERY, hours: { from: 0, to: 24 } }, (range) => { asked.push(range); return []; }, WEEKEND, EARLIER);
    expect(asked.map(({ start, end }) => [start.toString(), end.toString()])).toEqual([['2027-01-04T00:00:00', '2027-01-06T00:00:00']]);
    expect(days[0]?.free[0]?.end.toString()).toBe('2027-01-05T00:00:00');
  });

  it('propose nothing of the past, and no odd minute', () => {
    expect(times(freeDays(QUERY, () => [], WEEKEND, at('2027-01-04T14:07:30')))).toEqual(['2027-01-04 14:15-18:00', '2027-01-05 09:00-18:00']);
    expect(times(freeDays(QUERY, () => [], WEEKEND, at('2027-01-04T19:00')))).toEqual(['2027-01-04', '2027-01-05 09:00-18:00']);
  });
});

describe('the text of free times', () => {
  const days = freeDays(QUERY, () => [span('2027-01-04T10:00', '2027-01-04T11:00'), span('2027-01-05T00:00', '2027-01-06T00:00')], WEEKEND, EARLIER);

  it('has a line for each day, and the time zone, without a mark that a message would show', () => {
    const text = availabilityText(days, english, formats, 'Europe/Paris');
    expect(text).not.toMatch(/\p{Bidi_Control}/u);
    expect(plain(text).split('\n')).toEqual(['Monday, 4 January 2027: 09:00–10:00, 11:00–18:00', 'Tuesday, 5 January 2027: not available', '(time zone: Europe/Paris)']);
  });

  it('is written in the language of the interface', () => {
    const french = new Messages('fr', fr);
    expect(plain(availabilityText(days, french, new Formats('fr-FR', 'h23'), 'Europe/Paris')).split('\n').slice(1)).toEqual(['mardi 5 janvier 2027 : aucune disponibilité', '(fuseau horaire : Europe/Paris)']);
  });
});

describe('what takes place at the same time', () => {
  const ORIGIN = 'https://dav.example';
  const collection = (name: string, more: Partial<CollectionInfo> = {}) => ({ url: new URL(`/dav/ines/${name}/`, ORIGIN), displayName: name, eventCalendar: true, busyOnly: false, ...more }) as CollectionInfo;
  const work = collection('Work');
  const ada = collection('Ada', { busyOnly: true });
  const holidays = collection('Holidays', { source: new URL('https://calendars.example/holidays.ics') });
  const events = new EventDirectory();
  for (const [calendar, uid, ...lines] of [
    [work, 'dentist', 'DTSTART:20270104T090000Z', 'DTEND:20270104T100000Z', 'SUMMARY:Dentist'],
    [work, 'leave', 'DTSTART;VALUE=DATE:20270104', 'SUMMARY:Leave'],
    [ada, 'busy', 'DTSTART:20270104T093000Z', 'DTEND:20270104T103000Z'],
    [holidays, 'epiphany', 'DTSTART;VALUE=DATE:20270104', 'SUMMARY:Epiphany'],
  ] as const) {
    const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `UID:${uid}`, ...lines, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
    events.apply(hrefKey(calendar.url), { upserts: [{ url: new URL(`${uid}.ics`, calendar.url).href, etag: '"1"', text }] });
  }
  const all = [work, ada, holidays];
  const during = (start: string, end: string): readonly Occurrence[] => clashesWith(events, all, span(start, end), 'UTC');

  it('is told of the calendars shown, those of other people included, and not of a published one', () => {
    expect(during('2027-01-04T09:45', '2027-01-04T10:15').map(({ uid }) => uid)).toEqual(['leave', 'dentist', 'busy']);
    expect(during('2027-01-01T00:00', '2027-03-01T00:00')).toEqual([]);
  });

  it('is told in few words: someone who tells no more is busy', () => {
    const words = during('2027-01-04T09:45', '2027-01-04T10:15').map((one) => plain(clashText(one, all.find(({ url }) => hrefKey(url) === one.collection), english, formats)));
    expect(words).toEqual(['Leave (All day)', 'Dentist (09:00–10:00)', 'Busy (09:30–10:30, Ada)']);
  });

  it('takes the user\'s own time in their own calendars alone', () => {
    expect(all.map(takesOwnTime)).toEqual([true, false, false]);
  });
});
