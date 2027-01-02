// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The fields of an event in words, and what a conflict compares (R-UX-4).

import { Formats } from '@nymphmist/calendar-views';
import type { DraftTime, EventAlarm, EventConflict } from '@nymphmist/core';
import { describe, expect, it } from 'vitest';
import { busyText, colorText, conflictText, privacyText, statusText, timeInWords, zoneText } from '../src/event-words.js';
import { Messages } from '../src/index.js';

const clean = (text: string) => text.replaceAll(/[\u2066-\u2069]/gu, '').replaceAll(/\s+/gu, ' ');
const t = new Messages();
const formats = new Formats('en-GB', 'h23');
const at = (text: string) => Temporal.PlainDateTime.from(text);
const PARIS = { type: 'zoned', tzid: 'Europe/Paris' } as const;
const TIME: DraftTime = { allDay: false, start: at('2026-12-17T19:00'), end: at('2026-12-17T21:15'), startZone: PARIS, endZone: PARIS };

describe('Values in words', () => {
  it('names those the form offers, and writes the others as they are', () => {
    expect([statusText('', t), statusText('TENTATIVE', t), statusText('X-LATE', t)]).toEqual(['Not said', 'Tentative', 'X-LATE']);
    expect([privacyText('PRIVATE', t), privacyText('X-FAMILY', t)]).toEqual(['Private', 'X-FAMILY']);
    expect([colorText('', t), colorText('teal', t), colorText('papayawhip', t)]).toEqual(['That of the calendar', 'Teal', 'papayawhip']);
    expect([busyText(false, t), busyText(true, t)]).toEqual(['Busy', 'Free']);
    // A value that is also the name of something every object has.
    expect(statusText('constructor', t)).toBe('constructor');
  });

  it('says when, with the zone or the zones', () => {
    expect(clean(timeInWords(TIME, t, formats))).toMatch(/17 December 2026.*19:00.*21:15 \(Europe\/Paris\)$/u);
    expect(clean(timeInWords({ ...TIME, endZone: { type: 'utc' } }, t, formats))).toMatch(/\(Europe\/Paris, UTC\)$/u);
    expect(zoneText({ type: 'floating' }, t)).toBe('None: the same hour everywhere');
    expect(clean(timeInWords({ ...TIME, allDay: true, start: at('2026-12-17T00:00'), end: at('2026-12-19T00:00') }, t, formats))).toMatch(/17.*18 December 2026$/u);
  });
});

describe('The sides of a conflict (R-UX-4)', () => {
  const TWO_HOURS_BEFORE: EventAlarm = { action: 'DISPLAY', trigger: { kind: 'relative', to: 'start', offset: { days: 0, seconds: -7200 } } };
  const said = (conflict: Record<string, unknown>) => {
    const whole = { operation: 0, several: false, ...conflict } as unknown as EventConflict;
    return (['mine', 'theirs'] as const).map((side) => clean(conflictText(whole, side, TIME, t, formats, 'Europe/Paris')));
  };

  it.each([
    ['a text', { field: 'summary', mine: 'Choir', theirs: 'Concert' }, ['Choir', 'Concert']],
    ['a text emptied, and one of spaces', { field: 'location', mine: '', theirs: '  ' }, ['nothing', 'nothing']],
    ['a status', { field: 'status', mine: 'CANCELLED', theirs: '' }, ['Cancelled', 'Not said']],
    ['whether one is busy', { field: 'transparent', mine: true, theirs: false }, ['Free', 'Busy']],
    ['an answer', { field: 'participation', mine: 'ACCEPTED', theirs: 'DECLINED' }, ['accepted', 'declined']],
    ['a repetition removed', { field: 'repeat', mine: { type: 'none' }, theirs: undefined }, ['Does not repeat', 'removed']],
    ['a colour', { field: 'color', mine: 'gold', theirs: '' }, ['Gold', 'That of the calendar']],
  ])('%s', (_name, conflict, expected) => {
    expect(said(conflict)).toEqual(expected);
  });

  it('a time, and a reminder removed', () => {
    const [mine, theirs] = said({ field: 'time', mine: TIME, theirs: { ...TIME, end: at('2026-12-17T22:00') } });
    expect(mine).toContain('21:15');
    expect(theirs).toContain('22:00');
    expect(said({ field: 'alarms', mine: undefined, theirs: TWO_HOURS_BEFORE })).toEqual(['removed', '2 hours before the start']);
  });
});
