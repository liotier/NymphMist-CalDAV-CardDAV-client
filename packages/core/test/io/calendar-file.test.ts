// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Reading .ics files (R-DATA-40, R-DATA-42, R-DATA-43, R-DATA-46, R-DATA-47): the invitations of the
// acceptance criterion of M7, zones that the file does not define, and everything that can be wrong.

import { describe, expect, it } from 'vitest';
import { readEvents } from '../../src/calendar/series.js';
import { ZoneNames } from '../../src/calendar/zones.js';
import { findComponents, firstProperty, ImportError, parseComponent } from '../../src/index.js';
import { guarded } from '../../src/io/item.js';
import { fixture, inTime, lines, many, NOW, onlyItem, options, PRODUCT, readFixture, readText, when } from './support.js';

const event = (...content: string[]): string => lines('BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', ...content, 'END:VEVENT', 'END:VCALENDAR');

describe('invitations saved from a mail program (acceptance of M7)', () => {
  it.each([
    // 14:30 to 15:30 in Paris, in winter.
    ['outlook-invitation.ics', 'Weekly review', '2027-01-06T13:30Z 2027-01-06T14:30Z', true],
    // 09:00 to 09:45 in New York, the day after its clocks went forward and two weeks before those of Europe.
    ['google-invitation.ics', 'Parity, one more time', '2027-03-15T13:00Z 2027-03-15T13:45Z', false],
    // 01:30 to 04:00 in Paris, the night the clocks go forward: an hour and a half.
    ['apple-invitation.ics', 'Night of the clock change', '2027-03-28T00:30Z 2027-03-28T02:00Z', false],
  ])('%s has the right times', (name, title, times, recurring) => {
    const file = readFixture(name);
    expect(file).toMatchObject({ kind: 'calendar', encoding: 'utf-8', skipped: [] });
    const item = onlyItem(file);
    expect(item.title).toBe(title);
    expect(when(item)).toBe(times);
    expect(item.time).toMatchObject({ kind: 'instant', recurring });
    expect(item.issues).toBeUndefined();
  });

  it('keeps a master and its overrides together, each at its time', () => {
    const calendar = parseComponent(onlyItem(readFixture('outlook-invitation.ics')).text);
    expect(findComponents(calendar, 'VEVENT')).toHaveLength(2);
    const [series] = readEvents(calendar, new ZoneNames());
    expect(series?.overrides).toHaveLength(1);
    const [override] = series?.overrides ?? [];
    expect(override?.zone?.toInstant(override.start.wall)).toBe(Date.parse('2027-01-14T09:00:00Z') / 1000);
  });

  it.each(['outlook-invitation.ics', 'google-invitation.ics', 'apple-invitation.ics'])('%s loses its METHOD and nothing else of the event', (name) => {
    const { text } = onlyItem(readFixture(name));
    const source = new TextDecoder().decode(fixture(`import/${name}`));
    const calendar = parseComponent(text);
    expect(firstProperty(calendar, 'METHOD')).toBeUndefined();
    expect(firstProperty(calendar, 'PRODID')?.value).toBe(PRODUCT);
    const events = (from: string): string => from.slice(from.indexOf('BEGIN:VEVENT'), from.indexOf('END:VCALENDAR'));
    expect(events(text)).toBe(events(source));
    const zone = (from: string): string => from.slice(from.indexOf('BEGIN:VTIMEZONE'), from.indexOf('BEGIN:VEVENT'));
    expect(zone(text)).toBe(zone(source));
  });
});

describe('time zones (R-DATA-30, R-DATA-31)', () => {
  it('defines the zones that the file only names', () => {
    const file = readFixture('windows-zones.ics');
    expect(file.name).toBe('Bookings');
    expect(file.items.map(when)).toEqual([
      '2027-02-10T10:00Z 2027-02-10T12:00Z',
      '2027-02-11T21:00Z 2027-02-11T22:30Z',
      '2027-07-05T00:00Z 2027-07-05T03:00Z',
      // Nothing says where: as written.
      '2027-02-14T12:00 2027-02-14T13:00',
    ]);
    const zones = file.items.map(({ text }) => findComponents(parseComponent(text), 'VTIMEZONE').map((zone) => firstProperty(zone, 'TZID')?.value));
    expect(zones).toEqual([['Tokyo Standard Time'], ['AUS Eastern Standard Time'], ['Eastern Standard Time'], []]);
    expect(file.items.map(({ issues }) => issues)).toEqual([undefined, undefined, undefined, ['unknown-zone']]);
  });

  it('gives each event the zones it names, and no other', () => {
    const zone = (tzid: string): string[] => ['BEGIN:VTIMEZONE', `TZID:${tzid}`, 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0100', 'END:STANDARD', 'END:VTIMEZONE'];
    const one = (uid: string, tzid: string): string[] => ['BEGIN:VEVENT', `UID:${uid}`, `DTSTART;TZID=${tzid}:20270101T100000`, 'END:VEVENT'];
    const file = readText(lines('BEGIN:VCALENDAR', 'VERSION:2.0', ...zone('Here'), ...zone('There'), ...one('a', 'Here'), ...one('b', 'There'), 'END:VCALENDAR'));
    expect(file.items.map(({ text }) => findComponents(parseComponent(text), 'VTIMEZONE').map((found) => firstProperty(found, 'TZID')?.value))).toEqual([['Here'], ['There']]);
    expect(file.items.map(when)).toEqual(['2027-01-01T09:00Z 2027-01-01T09:00Z', '2027-01-01T09:00Z 2027-01-01T09:00Z']);
  });
});

describe('what the file lacks', () => {
  it('gives an event without UID a new one, and a time stamp', () => {
    const item = onlyItem(readText(event('DTSTART:20270101T100000Z', 'SUMMARY:No name')));
    expect(item).toMatchObject({ uid: 'uid-1', named: false });
    const [found] = findComponents(parseComponent(item.text), 'VEVENT');
    expect(found?.children.map((child) => (child.kind === 'property' ? `${child.name}:${child.value}` : child.name))).toEqual([
      'UID:uid-1',
      'DTSTAMP:20261224T120000Z',
      'DTSTART:20270101T100000Z',
      'SUMMARY:No name',
    ]);
  });

  it('draws UUIDs when it is not told how', () => {
    const { now, product, me } = options();
    const file = readFixture('windows-zones.ics', { now, product, me, uid: () => crypto.randomUUID() });
    expect(file.items[2]?.uid).toMatch(/^[\da-f-]{36}$/u);
  });

  it('reads an event without a calendar around it', () => {
    expect(onlyItem(readText(lines('BEGIN:VEVENT', 'UID:a', 'DTSTART:20270101T100000Z', 'END:VEVENT'))).uid).toBe('a');
  });

  it('mends folds without the white space that marks them (R-DATA-42)', () => {
    const [item] = readFixture('broken.ics').items;
    expect(firstProperty(findComponents(parseComponent(item?.text ?? ''), 'VEVENT')[0] ?? parseComponent(''), 'DESCRIPTION')?.value).toBe(
      'A long line that a mail program has wrapped without the space that marks a continuation',
    );
  });

  it.each([
    ['LF', '\n'],
    ['CR', '\r'],
  ])('reads lines that end with %s alone', (_, end) => {
    expect(when(onlyItem(readText(event('UID:a', 'DTSTART:20270101T100000Z', 'DTEND:20270101T110000Z').replaceAll('\r\n', end))))).toBe('2027-01-01T10:00Z 2027-01-01T11:00Z');
  });
});

describe('what is not imported (R-DATA-43)', () => {
  it('is listed with the reason, the title and the line, and takes nothing else with it', () => {
    const file = readFixture('broken.ics');
    expect(file.name).toBe('Mixed bag');
    expect(file.items.map(({ title }) => title)).toEqual(['Good one', 'Good two, later version', 'Good three, floating']);
    expect(file.items.map(when)).toEqual(['2027-03-01T10:00Z 2027-03-01T10:00Z', '2027-03-02T00:00 2027-03-03T00:00', '2027-03-03T10:00 2027-03-03T10:00']);
    expect(file.skipped).toEqual([
      { reason: 'task', title: 'Buy milk', line: 14 },
      { reason: 'unreadable', title: 'Broken line', line: 19 },
      { reason: 'incomplete', title: 'No start', line: 24 },
      { reason: 'journal', title: 'Dear diary', line: 28 },
      { reason: 'other', title: undefined, line: 32 },
      { reason: 'repeated', title: 'Good two, earlier version', line: 42 },
      { reason: 'message', title: 'Good one', line: 53 },
      { reason: 'old-format', title: 'From another age', line: 63 },
      { reason: 'unreadable', title: 'The file ends here', line: 75 },
    ]);
  });

  it('refuses a file without calendar or contact, or over a limit (R-DATA-46)', () => {
    const kind = (run: () => unknown): string => {
      try {
        run();
      } catch (error) {
        if (error instanceof ImportError) return error.kind;
        throw error;
      }
      return 'none';
    };
    expect(kind(() => readText('<html><body>Not found</body></html>'))).toBe('nothing');
    expect(kind(() => readText(''))).toBe('nothing');
    expect(kind(() => readFixture('broken.ics', { limits: { bytes: 100, items: 10 } }))).toBe('too-large');
    expect(kind(() => readFixture('broken.ics', { limits: { bytes: 10_000, items: 2 } }))).toBe('too-many');
    expect(kind(() => readFixture('broken.vcf', { limits: { bytes: 10_000, items: 2 } }))).toBe('too-many');
    expect(kind(() => readFixture('broken.ics', { limits: { bytes: 10_000, items: 3 } }))).toBe('none');
  });

  it('accepts a calendar with nothing in it: there is nothing to import', () => {
    expect(readText(lines('BEGIN:VCALENDAR', 'VERSION:2.0', 'END:VCALENDAR'))).toMatchObject({ items: [], skipped: [] });
  });
});

describe('a file made to stop the application (R-SEC-24, R-DATA-43)', () => {
  /** A calendar of these components, which are too many to be arguments of a function one by one. */
  const calendar = (...parts: readonly (readonly string[])[]): string => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...parts.flat(), 'END:VCALENDAR', ''].join('\r\n');
  const vevent = (...content: string[]): string[] => ['BEGIN:VEVENT', ...content, 'END:VEVENT'];
  const zone = (tzid: string): string[] => ['BEGIN:VTIMEZONE', `TZID:${tzid}`, 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0100', 'END:STANDARD', 'END:VTIMEZONE'];
  const GOOD = vevent('UID:good', 'SUMMARY:Good', 'DTSTART:20270101T100000Z', 'DTEND:20270101T110000Z');

  it('takes an event with 16,000 occurrences changed on their own, each of them twice', () => {
    const series = vevent('UID:a', 'DTSTART:20270101T100000Z', 'RRULE:FREQ=SECONDLY');
    const changed = many(16_000, (i) => vevent('UID:a', `RECURRENCE-ID:x${String(i % 8_000)}`, 'DTSTART:20270101T100000Z', `SUMMARY:${String(i)}`)).flat();
    const file = inTime(() => readText(calendar(series, changed, GOOD)));
    expect(file.items.map(({ uid }) => uid)).toEqual(['a', 'good']);
    expect(findComponents(parseComponent(file.items[0]?.text ?? ''), 'VEVENT')).toHaveLength(8_001);
    expect(file.skipped).toHaveLength(8_000);
  });

  it('counts each occurrence changed on its own as an event (R-DATA-46)', () => {
    const text = calendar(GOOD, many(3, (i) => vevent('UID:good', `RECURRENCE-ID:2027010${String(i + 1)}T100000Z`, 'DTSTART:20270101T120000Z')).flat());
    expect(readText(text, { limits: { bytes: 10_000, items: 4 } }).items).toHaveLength(1);
    expect(() => readText(text, { limits: { bytes: 10_000, items: 3 } })).toThrow(ImportError);
  });

  it('takes as many zones as there are occurrences, and gives the event those it names', () => {
    const changed = many(4_000, (i) => vevent('UID:a', `RECURRENCE-ID:x${String(i)}`, `DTSTART;TZID=z${String(i)}:20270101T100000`)).flat();
    const file = inTime(() => readText(calendar(many(4_000, (i) => zone(`z${String(i)}`)).flat(), changed, GOOD)));
    expect(file.items.map(({ text }) => findComponents(parseComponent(text), 'VTIMEZONE').length)).toEqual([4_000, 0]);
  });

  it('takes the zone that the calendar of the event defines, not one of the same name elsewhere in the file', () => {
    const other = zone('Here').map((line) => line.replace('+0100', '+0500'));
    const file = readText(calendar(other, GOOD) + calendar(zone('Here'), vevent('UID:a', 'DTSTART;TZID=Here:20270101T100000')));
    expect(file.items.map(when)).toEqual(['2027-01-01T10:00Z 2027-01-01T11:00Z', '2027-01-01T09:00Z 2027-01-01T09:00Z']);
  });

  it('takes as many properties of the calendar as there are events', () => {
    const file = inTime(() => readText(calendar(many(15_000, (i) => `X-A:${String(i)}`), many(15_000, (i) => vevent(`UID:${String(i)}`, 'DTSTART:20270101')).flat(), GOOD)));
    expect(file.items).toHaveLength(15_001);
  });

  it('reads the others when one is nested deeper than what it would be stored in', () => {
    const nested = (depth: number): string[] => vevent('UID:deep', 'SUMMARY:Deep', 'DTSTART:20270101T100000Z', ...many(depth, () => 'BEGIN:X-A'), ...many(depth, () => 'END:X-A'));
    // VCALENDAR and VEVENT are two of the sixteen levels.
    expect(readText(calendar(nested(14), GOOD)).items.map(({ text }) => parseComponent(text).name)).toEqual(['VCALENDAR', 'VCALENDAR']);
    expect(readText(calendar(nested(15), GOOD))).toMatchObject({ items: [{ uid: 'good' }], skipped: [{ reason: 'unreadable', title: 'Deep', line: 3 }] });
  });

  it('reads the others when one has a duration beyond time', () => {
    const file = readText(calendar(vevent('UID:endless', 'DTSTART;TZID=Europe/Paris:20270101T100000', 'DURATION:P999999999D'), GOOD));
    expect(file.items.map(({ uid, issues }) => [uid, issues])).toEqual([
      ['endless', ['end']],
      ['good', undefined],
    ]);
  });

  it('holds back what fails for a reason that nothing foresaw, and nothing else', () => {
    expect(guarded(() => 7)).toBe(7);
    expect(
      guarded(() => {
        throw new RangeError('Out-of-bounds date');
      }),
    ).toBe('unreadable');
    expect(() =>
      guarded(() => {
        throw new ImportError('too-many', 'The file holds more than 1 events');
      }),
    ).toThrow(ImportError);
  });
});

describe('whom the import would make the server tell (R-DATA-47)', () => {
  const meeting = (organizer: string, ...attendees: string[]): string | undefined =>
    onlyItem(readText(event('UID:a', 'DTSTART:20270101T100000Z', `ORGANIZER:${organizer}`, ...attendees.map((attendee) => `ATTENDEE${attendee}`)))).notified;

  it('is the attendees of a meeting that the user organises', () => {
    expect(meeting('mailto:Alice@example.org', ':mailto:bob@example.org')).toBe('attendees');
    expect(meeting('mailto:alice@example.org', ':mailto:alice@example.org')).toBeUndefined();
    expect(meeting('mailto:alice@example.org', ';SCHEDULE-AGENT=NONE:mailto:bob@example.org')).toBeUndefined();
  });

  it('is the organiser of a meeting that the user has answered', () => {
    expect(meeting('mailto:bob@example.org', ';PARTSTAT=ACCEPTED:mailto:alice@example.org')).toBe('organizer');
    expect(meeting('mailto:bob@example.org', ';PARTSTAT=NEEDS-ACTION:mailto:alice@example.org')).toBeUndefined();
    expect(meeting('mailto:bob@example.org', ':mailto:alice@example.org')).toBeUndefined();
  });

  it('is nobody for the meetings of others', () => {
    expect(meeting('mailto:bob@example.org', ':mailto:carol@example.org')).toBeUndefined();
  });

  it('gives plain data, as a Web Worker hands it over (R-DATA-46)', () => {
    const file = readFixture('broken.ics', { now: NOW });
    expect(structuredClone(file)).toEqual(file);
  });
});
