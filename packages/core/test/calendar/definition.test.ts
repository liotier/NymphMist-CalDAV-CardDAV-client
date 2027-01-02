// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Generated VTIMEZONEs (R-DATA-31, ADR 0009), checked twice: against the
// platform's own database, back to the past of a zone; and against
// definitions made from the IANA files by vzic, an independent
// implementation, for today's rules.

import { tzlib_get_ical_block } from 'timezones-ical-library';
import { describe, expect, it } from 'vitest';
import { zoneDefinition } from '../../src/calendar/definition.js';
import { embeddedZone, platformZone, type Zone } from '../../src/calendar/zones.js';
import { parseComponent, serialise } from '../../src/model/content-line.js';

const seconds = (iso: string): number => Temporal.Instant.from(iso).epochMilliseconds / 1000;
const NOW = seconds('2026-12-24T12:00:00Z');
const HOUR = 3600;

function generate(id: string, since: string): { readonly text: string; readonly zone: Zone } {
  const text = serialise(zoneDefinition(id, id, seconds(since), NOW));
  const zone = embeddedZone(parseComponent(text));
  if (zone === undefined) throw new Error(`Unreadable definition of ${id}`);
  return { text, zone };
}

/** Instants to compare two zones at: every ten days, and on both sides of each change that `id` knows. */
function instants(id: string, from: string, to: string): number[] {
  const list: number[] = [];
  for (let instant = seconds(from); instant < seconds(to); instant += 240 * HOUR) list.push(instant);
  let next = Temporal.Instant.from(from).toZonedDateTimeISO(id).getTimeZoneTransition('next');
  while (next !== null && next.epochMilliseconds / 1000 < seconds(to)) {
    list.push(next.epochMilliseconds / 1000 - 1, next.epochMilliseconds / 1000);
    next = next.getTimeZoneTransition('next');
  }
  return list.sort((a, b) => a - b);
}

/** The first instants at which two zones differ. */
function differences(one: Zone, other: Zone, at: readonly number[]): string[] {
  const found: string[] = [];
  for (const instant of at) {
    if (found.length === 3) break;
    if (one.toWall(instant) !== other.toWall(instant)) {
      const offset = (zone: Zone) => String((zone.toWall(instant) - instant) / HOUR);
      found.push(`${new Date(instant * 1000).toISOString()}: ${offset(one)} instead of ${offset(other)}`);
    }
  }
  return found;
}

const SAMPLE = [
  'Europe/Paris', 'Europe/London', 'Europe/Dublin', 'Europe/Moscow', 'Europe/Istanbul', 'Atlantic/Azores',
  'America/New_York', 'America/Sao_Paulo', 'America/Santiago', 'America/St_Johns', 'America/Phoenix', 'America/Nuuk',
  'Africa/Cairo', 'Africa/Johannesburg', 'Asia/Jerusalem', 'Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Tokyo', 'Asia/Beirut',
  'Australia/Sydney', 'Australia/Lord_Howe', 'Pacific/Auckland', 'Pacific/Chatham', 'Pacific/Apia',
];

describe('zoneDefinition', () => {
  it.each(SAMPLE)('agrees with the platform for %s, from the first event on (R-DATA-31)', (id) => {
    expect(differences(generate(id, '2026-12-24T09:00:00Z').zone, platformZone(id), instants(id, '2026-12-24T09:00:00Z', '2054-12-31T00:00:00Z'))).toEqual([]);
    // An event of the past needs the rules of its time.
    expect(differences(generate(id, '1994-02-01T09:00:00Z').zone, platformZone(id), instants(id, '1994-02-01T09:00:00Z', '2030-01-01T00:00:00Z'))).toEqual([]);
  });

  // vzic simplifies the rules that have no plain form, "the Friday before the
  // last Sunday" (Israel) into "the last Friday": right most years only. The
  // platform differs from it as we do; the day it does not, the exception goes.
  const SIMPLIFIED = ['America/Santiago', 'America/Nuuk', 'Africa/Cairo', 'Asia/Jerusalem'];

  it.each(SAMPLE)('agrees with vzic for %s', (id) => {
    const [block] = tzlib_get_ical_block(id);
    const reference = embeddedZone(parseComponent(`${String(block).trim().replaceAll(/\r?\n/gu, '\r\n')}\r\n`));
    if (reference === undefined) throw new Error('No reference');
    const at = instants(id, '2027-01-01T09:00:00Z', '2037-01-01T00:00:00Z');
    const { zone } = generate(id, '2027-01-01T09:00:00Z');
    expect(differences(zone, reference, at)).toEqual(differences(platformZone(id), reference, at));
    expect(differences(zone, reference, at).length > 0).toBe(SIMPLIFIED.includes(id));
  });

  it('writes the usual rules in the usual way', () => {
    expect(generate('Europe/Paris', '2027-01-04T09:00:00Z').text.split('\r\n')).toEqual([
      'BEGIN:VTIMEZONE',
      'TZID:Europe/Paris',
      'BEGIN:DAYLIGHT',
      'DTSTART:19810329T020000',
      'TZOFFSETFROM:+0100',
      'TZOFFSETTO:+0200',
      'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
      'END:DAYLIGHT',
      'BEGIN:STANDARD',
      'DTSTART:19961027T030000',
      'TZOFFSETFROM:+0200',
      'TZOFFSETTO:+0100',
      'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
      'END:STANDARD',
      'END:VTIMEZONE',
      '',
    ]);
    expect(generate('America/New_York', '2027-01-04T09:00:00Z').text).toContain('DTSTART:20070311T020000\r\nTZOFFSETFROM:-0500\r\nTZOFFSETTO:-0400\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU');
    // Saturday 24:00 before the last Sunday: no ordinal says it.
    expect(generate('America/Nuuk', '2027-01-04T09:00:00Z').text).toContain('RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=SA;BYMONTHDAY=24,25,26,27,28,29,30');
  });

  it('ends the rules that ended', () => {
    const { text } = generate('Europe/Moscow', '2005-06-01T09:00:00Z');
    expect(text).toContain('RRULE:FREQ=YEARLY;UNTIL=20110326T230000Z;BYMONTH=3;BYDAY=-1SU');
    expect(text).toMatch(/BEGIN:STANDARD\r\nDTSTART:20141026T020000\r\nTZOFFSETFROM:\+0400\r\nTZOFFSETTO:\+0300\r\nEND:STANDARD/u);
  });

  it('gives a zone without changes one observance', () => {
    expect(generate('Asia/Kolkata', '2027-01-04T09:00:00Z').text.match(/BEGIN:/gu)).toHaveLength(2);
    expect(generate('Asia/Kolkata', '2027-01-04T09:00:00Z').text).toContain('TZOFFSETTO:+0530');
  });

  it('lists the changes that follow no rule: Morocco in Ramadan', () => {
    const id = 'Africa/Casablanca';
    const { text, zone } = generate(id, '2019-01-04T09:00:00Z');
    expect(differences(zone, platformZone(id), instants(id, '2019-01-04T09:00:00Z', '2045-01-01T00:00:00Z'))).toEqual([]);
    expect(text).toContain('RDATE:');
    expect(text.length).toBeLessThan(3_000);
  });

  it('refuses a zone that the platform does not know', () => {
    expect(() => zoneDefinition('Nowhere/Land', 'Nowhere/Land', 0, NOW)).toThrow(RangeError);
  });
});
