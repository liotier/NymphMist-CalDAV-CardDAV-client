// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Resolution of TZIDs (R-DATA-30, ADR 0009) and conversions (R-DATA-32).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dateTimeToWall, wallToDateTime } from '../../src/calendar/civil.js';
import { readTime } from '../../src/calendar/values.js';
import { WINDOWS_ZONES } from '../../src/calendar/windows-zones.js';
import { OutOfWork, Work } from '../../src/calendar/work.js';
import { embeddedZone, ObjectZones, platformZone, ZoneNames } from '../../src/calendar/zones.js';
import { parseComponent } from '../../src/model/content-line.js';
import { findComponents } from '../../src/model/edit.js';

const names = new ZoneNames();
const wall = (text: string): number => readTime(text, undefined)?.wall ?? Number.NaN;
const instant = (text: string): number => Date.parse(text) / 1000;

/** A calendar holding one VTIMEZONE; each observance as [type, start, from, to, rule]. */
function zoneObject(tzid: string, ...observances: [string, string, string, string, string?][]) {
  const lines = observances.flatMap(([type, start, from, to, rule]) => [
    `BEGIN:${type}`,
    `DTSTART:${start}`,
    `TZOFFSETFROM:${from}`,
    `TZOFFSETTO:${to}`,
    ...(rule === undefined ? [] : [rule]),
    `END:${type}`,
  ]);
  return parseComponent(['BEGIN:VCALENDAR', 'BEGIN:VTIMEZONE', `TZID:${tzid}`, ...lines, 'END:VTIMEZONE', 'END:VCALENDAR'].join('\r\n'));
}

describe('names the platform knows', () => {
  it.each([
    ['Europe/Paris', 'Europe/Paris'],
    ['America/Argentina/Buenos_Aires', 'America/Argentina/Buenos_Aires'],
    ['UTC', 'UTC'],
    ['Etc/UTC', 'UTC'],
    ['W. Europe Standard Time', 'Europe/Berlin'],
    ['romance standard time', 'Europe/Paris'],
    ['/mozilla.org/20050126_1/Europe/Paris', 'Europe/Paris'],
    ['/freeassociation.sourceforge.net/Tzfile/Europe/Paris', 'Europe/Paris'],
    ['/freeassociation.sourceforge.net/America/Argentina/Buenos_Aires', 'America/Argentina/Buenos_Aires'],
    ['/citadel.org/20210210_1/America/New_York', 'America/New_York'],
    ['tzone://Microsoft/Utc', 'UTC'],
  ])('%s is %s', (tzid, id) => {
    expect(names.find(tzid)?.id).toBe(id);
  });

  it.each(['Customized Time Zone', 'tzone://Microsoft/Custom', 'Europe/Atlantis', '', '/', '20261224T100000[Europe/Paris]', '2026-12-24T10:00[Europe/Paris]', `/${'a/'.repeat(5000)}`])(
    '%s is none',
    (tzid) => {
      expect(names.find(tzid)).toBeUndefined();
    },
  );

  it('the Windows table is that of CLDR, every zone of which the platform knows; else run scripts/generate-windows-zones.mjs, and say its version in AUTHORS (ADR 0012)', () => {
    const data = JSON.parse(readFileSync(new URL('../../../../node_modules/cldr-core/supplemental/windowsZones.json', import.meta.url), 'utf8')) as {
      supplemental: { version: { _cldrVersion: string }; windowsZones: { mapTimezones: { mapZone: { _other: string; _type: string; _territory: string } }[] } };
    };
    const zones = data.supplemental.windowsZones.mapTimezones.filter(({ mapZone }) => mapZone._territory === '001');
    expect(WINDOWS_ZONES).toEqual(zones.map(({ mapZone }) => [mapZone._other, mapZone._type]));
    for (const [name] of WINDOWS_ZONES) expect(names.find(name), name).toBeDefined();
    expect(readFileSync(new URL('../../../../AUTHORS', import.meta.url), 'utf8')).toContain(`Unicode CLDR ${data.supplemental.version._cldrVersion},`);
  });
});

describe('conversions', () => {
  const paris = platformZone('Europe/Paris');

  it('take the first of two equal times, and the offset before a skipped one (RFC 5545 section 3.3.5)', () => {
    expect(paris.toInstant(wall('20271031T023000'))).toBe(instant('2027-10-31T00:30:00Z'));
    expect(paris.toInstant(wall('20270328T023000'))).toBe(instant('2027-03-28T01:30:00Z'));
    expect(paris.toWall(instant('2027-03-28T01:30:00Z'))).toBe(wall('20270328T033000'));
  });

  it.each(['Europe/Paris', 'America/New_York', 'Australia/Lord_Howe', 'Africa/Casablanca', 'Pacific/Apia', 'America/Caracas', 'Asia/Kathmandu', 'Asia/Tokyo', 'UTC'])(
    'agree with Temporal in %s',
    (id) => {
      const zone = platformZone(id);
      // From 1900 to 2100, in steps that meet every hour of the day; then every quarter of an hour of December 2011, when Samoa skipped a day.
      const times: number[] = [];
      for (let time = wall('19000101T000000'); time < wall('21000101T000000'); time += 50 * 3600 + 1800) times.push(time);
      for (let time = wall('20111228T000000'); time < wall('20120102T000000'); time += 900) times.push(time);
      const differing = times.filter((time) => {
        const zoned = wallToDateTime(time).toZonedDateTime(id, { disambiguation: 'compatible' });
        const local = Temporal.Instant.fromEpochMilliseconds(time * 1000).toZonedDateTimeISO(id);
        return zone.toInstant(time) !== zoned.epochMilliseconds / 1000 || zone.toWall(time) !== dateTimeToWall(local);
      });
      expect(differing).toEqual([]);
    },
  );

  it('hold beyond the dates that Temporal knows, with the last offset before (R-SEC-24)', () => {
    const [far, farther] = [8_639_999_000_000, 1e13];
    for (const time of [far, farther, Number.POSITIVE_INFINITY]) expect(paris.toInstant(time), String(time)).toBe(time - 7200);
    for (const time of [-far, -farther, Number.NEGATIVE_INFINITY]) expect(paris.toWall(time), String(time)).toBe(time + 561);
    expect(paris.toWall(farther)).toBe(farther + 7200);
  });

  it('of dates in any order and in any year look up each change of the clocks once (R-SEC-24)', () => {
    const zone = platformZone('Europe/Paris');
    const years = Array.from({ length: 300 }, (_, i) => 1900 + ((i * 7) % 300));
    const convert = (work: Work): number[] => years.flatMap((year) => ['01', '07'].map((month) => zone.toInstant(wall(`${String(year)}${month}15T120000`), work)));
    const first = new Work();
    const found = convert(first);
    expect(found).toEqual(years.flatMap((year) => ['01', '07'].map((month) => Temporal.PlainDateTime.from(`${String(year)}-${month}-15T12:00`).toZonedDateTime('Europe/Paris').epochMilliseconds / 1000)));
    expect(first.spent).toBeGreaterThan(0);
    const second = new Work();
    expect(convert(second)).toEqual(found);
    expect(second.spent).toBe(0);
  });

  it('a VTIMEZONE read by our code agrees with the platform, hour by hour around the changes of 2020 to 2030', () => {
    const calendar = zoneObject(
      'x',
      ['DAYLIGHT', '19810329T020000', '+0100', '+0200', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU'],
      ['STANDARD', '19961027T030000', '+0200', '+0100', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU'],
    );
    const [definition] = findComponents(calendar, 'VTIMEZONE');
    const zone = definition === undefined ? undefined : embeddedZone(definition);
    if (zone === undefined) throw new Error('No zone');
    for (let year = 2020; year <= 2030; year++) {
      for (const month of ['01', '03', '10', '12']) {
        const start = wall(`${String(year)}${month}22T000000`);
        for (let time = start; time < start + 11 * 86_400; time += 1800) {
          expect(zone.toInstant(time)).toBe(paris.toInstant(time));
          expect(zone.toWall(time)).toBe(paris.toWall(time));
        }
      }
    }
  });
});

describe('zones an object defines', () => {
  it('serve only the names the platform does not know (ADR 0009)', () => {
    // A Paris that never changes its clocks: the platform's prevails.
    const known = new ObjectZones(names, zoneObject('Europe/Paris', ['STANDARD', '19700101T000000', '+0100', '+0100']));
    expect(known.find('Europe/Paris')?.toInstant(wall('20270701T120000'))).toBe(instant('2027-07-01T10:00:00Z'));
    const custom = new ObjectZones(names, zoneObject('Customized Time Zone', ['STANDARD', '16010101T000000', '+0545', '+0545']));
    expect(custom.find('Customized Time Zone')?.toInstant(wall('20270701T120000'))).toBe(instant('2027-07-01T06:15:00Z'));
    expect(custom.find('Customized Time Zone')?.id).toBeUndefined();
    expect(custom.find('Another')).toBeUndefined();
  });

  it('are found by name, whether its commas were escaped or not', () => {
    for (const name of ['Brussels, Paris', 'Brussels\\, Paris']) {
      const zones = new ObjectZones(names, zoneObject(name, ['STANDARD', '16010101T000000', '+0545', '+0545']));
      expect(zones.find('Brussels, Paris')?.toInstant(wall('20270701T120000'))).toBe(instant('2027-07-01T06:15:00Z'));
    }
  });

  it('keep the offset of the last observance once its rule has ended, and that before the first', () => {
    const zones = new ObjectZones(
      names,
      zoneObject(
        'x',
        ['DAYLIGHT', '20000326T020000', '+0100', '+0200', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU;UNTIL=20100328T010000Z'],
        ['STANDARD', '20001029T030000', '+0200', '+0100', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU;UNTIL=20091025T010000Z'],
      ),
    );
    const zone = zones.find('x');
    expect(zone?.toInstant(wall('20270115T120000'))).toBe(instant('2027-01-15T10:00:00Z'));
    expect(zone?.toInstant(wall('19900715T120000'))).toBe(instant('1990-07-15T11:00:00Z'));
  });

  it('cost no more than a few years do, whatever they say, and tell when their times may be wrong (R-SEC-24)', () => {
    const began = performance.now();
    const every = new ObjectZones(names, zoneObject('x', ['STANDARD', '19700101T000000', '+0100', '+0200', 'RRULE:FREQ=SECONDLY'])).find('x');
    expect(every?.doubtful).toBe(false);
    expect(every?.toWall(instant('2027-01-01T00:00:00Z'))).toBe(wall('20270101T020000'));
    expect(every?.doubtful).toBe(true);

    // One change in each of 1,900 years; then an event with a date in each of them.
    const changes = Array.from({ length: 1_900 }, (_, i): [string, string, string, string] => ['STANDARD', `${String(100 + i).padStart(4, '0')}0101T000000`, '+0100', i % 2 === 0 ? '+0200' : '+0300']);
    const many = new ObjectZones(names, zoneObject('x', ...changes)).find('x');
    for (let year = 2000; year < 9999; year++) many?.toInstant(wall(`${String(year)}0615T120000`));
    expect(many?.doubtful).toBe(true);

    const more = Array.from({ length: 2_001 }, (): [string, string, string, string] => ['STANDARD', '19700101T000000', '+0100', '+0100']);
    expect(new ObjectZones(names, zoneObject('x', ...more)).find('x')).toBeUndefined();
    expect(performance.now() - began).toBeLessThan(2_000);
  });

  it('draw on the count of who asks, who is stopped when it is spent, and keep what was found (R-SEC-24)', () => {
    const zone = new ObjectZones(names, zoneObject('x', ['STANDARD', '19700101T000000', '+0100', '+0200', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU'])).find('x');
    const noon = wall('20270615T120000');
    expect(() => zone?.toInstant(noon, new Work(0))).toThrow(OutOfWork);
    const work = new Work();
    expect(zone?.toInstant(noon, work)).toBe(instant('2027-06-15T10:00:00Z'));
    expect(work.spent).toBeGreaterThan(0);
    // The year is known from now on.
    expect(zone?.toInstant(noon, new Work(0))).toBe(instant('2027-06-15T10:00:00Z'));
    expect(zone?.doubtful).toBe(false);
  });

  it('are none when they hold nothing that can be read', () => {
    expect(new ObjectZones(names, zoneObject('x')).find('x')).toBeUndefined();
    expect(new ObjectZones(names, zoneObject('x', ['STANDARD', 'whenever', '+0100', '+0100'])).find('x')).toBeUndefined();
    expect(new ObjectZones(names, zoneObject('x', ['STANDARD', '19700101T000000', '+9900', '1'])).find('x')).toBeUndefined();
  });
});
