// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// When the alarms of events ring (5.1, R-DATA-27).

import { describe, expect, it } from 'vitest';
import { EventDirectory, type ReminderQuery } from '../../src/calendar/directory.js';
import type { StoredObject } from '../../src/sync/store.js';

const WORK = '/dav/alice/work/';
const HOLIDAYS = '/dav/alice/holidays/';

function vevent(uid: string, ...lines: string[]): string[] {
  return ['BEGIN:VEVENT', `UID:${uid}`, `SUMMARY:${uid}`, ...lines, 'END:VEVENT'];
}

function valarm(trigger: string, ...lines: string[]): string[] {
  return ['BEGIN:VALARM', ...(lines.some((line) => line.startsWith('ACTION')) ? [] : ['ACTION:DISPLAY']), trigger, ...lines, 'END:VALARM'];
}

function object(name: string, ...components: string[][]): StoredObject {
  return { url: `https://dav.example${WORK}${name}.ics`, etag: '"1"', text: ['BEGIN:VCALENDAR', 'VERSION:2.0', ...components.flat(), 'END:VCALENDAR', ''].join('\r\n') };
}

function rings(objects: readonly StoredObject[], from: string, to: string, options: Partial<ReminderQuery> = {}): string[] {
  const events = new EventDirectory();
  events.apply(WORK, { upserts: objects });
  const query = { from: Date.parse(from), to: Date.parse(to), timeZone: 'Europe/Paris', ...options };
  return events.reminders(query).map(({ at, occurrence }) => `${new Date(at).toISOString().replace('.000Z', 'Z')} ${occurrence.summary} ${occurrence.start.toString()}`);
}

const DAY = ['2027-03-03T00:00:00Z', '2027-03-04T00:00:00Z'] as const;
const NINE = ['DTSTART;TZID=Europe/Paris:20270303T090000', 'DTEND;TZID=Europe/Paris:20270303T100000'];

describe('reminders of the events shown', () => {
  it('ring before, at and after the start or the end', () => {
    const events = [
      object('meeting', vevent('meeting', ...NINE, ...valarm('TRIGGER:-PT15M'), ...valarm('TRIGGER;RELATED=START:PT0S'), ...valarm('TRIGGER;RELATED=END:PT5M'))),
    ];
    expect(rings(events, ...DAY)).toEqual([
      '2027-03-03T07:45:00Z meeting 2027-03-03T09:00:00',
      '2027-03-03T08:00:00Z meeting 2027-03-03T09:00:00',
      '2027-03-03T09:05:00Z meeting 2027-03-03T09:00:00',
    ]);
  });

  it('ring within the range asked: its first instant, not its last', () => {
    const events = [object('meeting', vevent('meeting', ...NINE, ...valarm('TRIGGER:-PT15M')))];
    expect(rings(events, '2027-03-03T07:45:00Z', '2027-03-03T07:46:00Z')).toHaveLength(1);
    expect(rings(events, '2027-03-03T07:44:00Z', '2027-03-03T07:45:00Z')).toEqual([]);
    expect(rings(events, '2027-03-03T07:45:01Z', '2027-03-03T07:46:00Z')).toEqual([]);
  });

  it('ring long before the event, days being counted on the clock', () => {
    // Summer time starts on 28 March 2027 in Paris: a day before 9:00 on the 28th is 9:00 on the 27th.
    const summer = ['DTSTART;TZID=Europe/Paris:20270328T090000', 'DURATION:PT1H'];
    const events = [object('trip', vevent('trip', ...summer, ...valarm('TRIGGER:-P1D'), ...valarm('TRIGGER:-PT24H'), ...valarm('TRIGGER:-P2W')))];
    expect(rings(events, '2027-03-01T00:00:00Z', '2027-03-29T00:00:00Z')).toEqual([
      '2027-03-14T08:00:00Z trip 2027-03-28T09:00:00',
      '2027-03-27T07:00:00Z trip 2027-03-28T09:00:00',
      '2027-03-27T08:00:00Z trip 2027-03-28T09:00:00',
    ]);
  });

  it('count from midnight on the clock of the user, for all-day events and floating times', () => {
    const events = [
      object('birthday', vevent('birthday', 'DTSTART;VALUE=DATE:20270303', 'RRULE:FREQ=YEARLY', ...valarm('TRIGGER:PT9H'))),
      object('pill', vevent('pill', 'DTSTART:20270303T080000', ...valarm('TRIGGER:PT0M'))),
    ];
    expect(rings(events, ...DAY)).toEqual(['2027-03-03T07:00:00Z pill 2027-03-03T08:00:00', '2027-03-03T08:00:00Z birthday 2027-03-03T00:00:00']);
    expect(rings(events, ...DAY, { timeZone: 'America/New_York' })).toEqual(['2027-03-03T13:00:00Z pill 2027-03-03T08:00:00', '2027-03-03T14:00:00Z birthday 2027-03-03T00:00:00']);
  });

  it('ring for each occurrence of a series, with the alarms of those changed on their own', () => {
    const events = [
      object(
        'daily',
        vevent('daily', ...NINE, 'RRULE:FREQ=DAILY', 'EXDATE;TZID=Europe/Paris:20270304T090000', ...valarm('TRIGGER:-PT15M')),
        vevent('daily', 'RECURRENCE-ID;TZID=Europe/Paris:20270305T090000', 'DTSTART;TZID=Europe/Paris:20270305T140000', 'DURATION:PT1H', ...valarm('TRIGGER:-PT30M')),
        vevent('daily', 'RECURRENCE-ID;TZID=Europe/Paris:20270306T090000', 'DTSTART;TZID=Europe/Paris:20270306T140000', 'DURATION:PT1H'),
      ),
    ];
    expect(rings(events, '2027-03-03T00:00:00Z', '2027-03-08T00:00:00Z')).toEqual([
      '2027-03-03T07:45:00Z daily 2027-03-03T09:00:00',
      '2027-03-05T12:30:00Z daily 2027-03-05T14:00:00',
      '2027-03-07T07:45:00Z daily 2027-03-07T09:00:00',
    ]);
  });

  it('ring once for an alarm set at an instant, for the occurrence that comes next', () => {
    const events = [object('weekly', vevent('weekly', ...NINE, 'RRULE:FREQ=WEEKLY', ...valarm('TRIGGER;VALUE=DATE-TIME:20270309T200000Z')))];
    expect(rings(events, '2027-03-01T00:00:00Z', '2027-04-01T00:00:00Z')).toEqual(['2027-03-09T20:00:00Z weekly 2027-03-10T09:00:00']);
  });

  it('count once two alarms that ring together', () => {
    const events = [object('twice', vevent('twice', ...NINE, ...valarm('TRIGGER:-PT1H'), ...valarm('TRIGGER:-PT60M', 'ACTION:AUDIO')))];
    expect(rings(events, ...DAY)).toHaveLength(1);
  });

  it('leave out what is not for the page: messages, unknown actions, cancelled events, tasks', () => {
    const events = [
      object('mail', vevent('mail', ...NINE, ...valarm('TRIGGER:-PT15M', 'ACTION:EMAIL'), ...valarm('TRIGGER:-PT15M', 'ACTION:NONE'))),
      object('cancelled', vevent('cancelled', ...NINE, 'STATUS:CANCELLED', ...valarm('TRIGGER:-PT15M'))),
      object('task', ['BEGIN:VTODO', 'UID:task', 'DUE:20270303T090000Z', ...valarm('TRIGGER;RELATED=END:-PT15M'), 'END:VTODO']),
      object('broken', vevent('broken', ...NINE, ...valarm('TRIGGER:soon'), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'END:VALARM')),
    ];
    expect(rings(events, ...DAY)).toEqual([]);
  });

  it('leave out what the user declined (R-DATA-29)', () => {
    const invited = (uid: string, answer: string): StoredObject => object(uid, vevent(uid, ...NINE, 'ORGANIZER:mailto:otto@example.org', `ATTENDEE;PARTSTAT=${answer}:mailto:lise@example.org`, ...valarm('TRIGGER:-PT15M')));
    const events = new EventDirectory();
    events.knowUser(['mailto:lise@example.org']);
    events.apply(WORK, { upserts: [invited('declined', 'DECLINED'), invited('unanswered', 'NEEDS-ACTION')] });
    const query = { from: Date.parse(DAY[0]), to: Date.parse(DAY[1]), timeZone: 'Europe/Paris' };
    expect(events.reminders(query).map(({ occurrence }) => occurrence.uid)).toEqual(['unanswered']);
  });

  it('leave out the calendars that do not ring', () => {
    const events = new EventDirectory();
    events.apply(WORK, { upserts: [object('meeting', vevent('meeting', ...NINE, ...valarm('TRIGGER:-PT15M')))] });
    events.apply(HOLIDAYS, { upserts: [{ ...object('spring', vevent('spring', ...NINE, ...valarm('TRIGGER:-PT15M'))), url: `https://dav.example${HOLIDAYS}spring.ics` }] });
    const query = { from: Date.parse(DAY[0]), to: Date.parse(DAY[1]), timeZone: 'Europe/Paris' };
    expect(events.reminders(query).map(({ occurrence }) => occurrence.summary).sort()).toEqual(['meeting', 'spring']);
    expect(events.reminders({ ...query, except: new Set([HOLIDAYS]) }).map(({ occurrence }) => occurrence.summary)).toEqual(['meeting']);
  });
});

describe('alarms made to stop the application (R-SEC-24)', () => {
  const inTime = <T>(compute: () => T): T => {
    const began = performance.now();
    const result = compute();
    expect(performance.now() - began).toBeLessThan(2_000);
    return result;
  };

  it('ring each at its time, however far it is from the event and from the others', () => {
    // A hundred centuries between the two: looking at each day in between took all that an event may cost.
    const events = [object('far', vevent('far', ...NINE, 'RRULE:FREQ=DAILY;COUNT=2', ...valarm('TRIGGER:-P1800000D'), ...valarm('TRIGGER:-PT15M'), ...valarm('TRIGGER:P1800000D')))];
    expect(inTime(() => rings(events, '2027-03-03T00:00:00Z', '2027-03-05T00:00:00Z'))).toEqual(['2027-03-03T07:45:00Z far 2027-03-03T09:00:00', '2027-03-04T07:45:00Z far 2027-03-04T09:00:00']);
    const late = Temporal.PlainDate.from('2027-03-03').add({ days: 1_800_000 });
    expect(inTime(() => rings(events, `${late.toString()}T00:00:00Z`, `${late.add({ days: 1 }).toString()}T00:00:00Z`))).toEqual([`${late.toString()}T07:00:00Z far 2027-03-03T09:00:00`]);
  });

  it('ring for those found in time, when there are too many', () => {
    const alarms = Array.from({ length: 20_000 }, (_, i) => valarm(`TRIGGER:-PT${String(i)}M`)).flat();
    const events = [object('many', vevent('many', ...NINE, 'RRULE:FREQ=HOURLY', ...alarms))];
    expect(inTime(() => rings(events, ...DAY)).length).toBeGreaterThan(1_000);
  });

  it('do not ring when their distance is longer than time', () => {
    const events = [object('beyond', vevent('beyond', ...NINE, ...valarm('TRIGGER:-P999999999D'), ...valarm('TRIGGER:P999999999D'), ...valarm('TRIGGER:PT0S')))];
    expect(inTime(() => rings(events, ...DAY))).toEqual(['2027-03-03T08:00:00Z beyond 2027-03-03T09:00:00']);
  });
});

describe('alarms seen elsewhere', () => {
  const daily = (...lines: string[]): StoredObject => object('daily', vevent('daily', ...NINE, 'RRULE:FREQ=DAILY', ...lines));

  it('do not ring again: ACKNOWLEDGED (RFC 9074 section 6.1)', () => {
    const events = [daily(...valarm('TRIGGER:-PT15M', 'ACKNOWLEDGED:20270304T080211Z'))];
    expect(rings(events, '2027-03-03T00:00:00Z', '2027-03-06T00:00:00Z')).toEqual(['2027-03-05T07:45:00Z daily 2027-03-05T09:00:00']);
  });

  it('do not ring again: the property that Thunderbird writes', () => {
    const events = [daily('X-MOZ-LASTACK:20270304T074500Z', ...valarm('TRIGGER:-PT15M'), ...valarm('TRIGGER:-PT5M'))];
    expect(rings(events, '2027-03-03T00:00:00Z', '2027-03-05T00:00:00Z')).toEqual(['2027-03-04T07:55:00Z daily 2027-03-04T09:00:00']);
  });

  it('ring when the acknowledgement cannot be read', () => {
    expect(rings([daily(...valarm('TRIGGER:-PT15M', 'ACKNOWLEDGED:yesterday'))], ...DAY)).toHaveLength(1);
  });
});

describe('the name of a reminder', () => {
  it('stays when the event changes otherwise, and not when it moves', () => {
    const idOf = (...lines: string[]): string | undefined => {
      const events = new EventDirectory();
      events.apply(WORK, { upserts: [object('meeting', vevent('meeting', ...lines, ...valarm('TRIGGER:-PT15M')))] });
      return events.reminders({ from: Date.parse(DAY[0]), to: Date.parse(DAY[1]), timeZone: 'Europe/Paris' })[0]?.id;
    };
    const id = idOf(...NINE);
    expect(id).toBeDefined();
    expect(idOf(...NINE, 'LOCATION:Room 3')).toBe(id);
    expect(idOf('DTSTART;TZID=Europe/Paris:20270303T093000', 'DURATION:PT1H')).not.toBe(id);
  });
});
