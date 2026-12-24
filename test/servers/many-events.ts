// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The calendar of the account "busy": 1,000 generated events, the size of
// the performance budget (specification 9.4, M5), spread over the year
// around a given day so that the month displayed at sign-in is a full one.
//
// The events are deterministic for that day, invented, and shaped like a
// working calendar: three quarters are single, the others repeat by the day,
// the week, the month or the year, some with exceptions; each carries the
// definition of its time zone, as most clients write it.

import { escapeText, foldLine, generator, type GeneratedItem, pick, provideCollection } from './generated.js';
import type { DavServer } from './stack.js';

export const MANY_EVENTS = 1000;
export const MANY_CALENDAR = { name: 'work', displayName: 'Many events' } as const;

const SUBJECTS = ['Project review', 'Réunion de lancement', 'Call with the workshop', 'Comité de pilotage', 'Training', 'Interview', 'Déjeuner', 'Site visit', 'Budget', 'Planning'];
const PLACES = ['Room 4, second floor', 'Salle Turing', 'https://meet.example.org/abc', 'Lyon', ''];
const ZONES = [
  ['Europe/Paris', '+0100', '+0200'],
  ['Europe/London', '+0000', '+0100'],
] as const;

function zone(name: string, standard: string, daylight: string): string[] {
  return [
    'BEGIN:VTIMEZONE',
    `TZID:${name}`,
    'BEGIN:DAYLIGHT',
    `TZOFFSETFROM:${standard}`,
    `TZOFFSETTO:${daylight}`,
    'DTSTART:19700329T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
    'END:DAYLIGHT',
    'BEGIN:STANDARD',
    `TZOFFSETFROM:${daylight}`,
    `TZOFFSETTO:${standard}`,
    'DTSTART:19701025T030000',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];
}

const basic = (value: Temporal.PlainDate | Temporal.PlainDateTime): string => value.toString().replaceAll(/[-:]/gu, '');

/** The generated calendar, around `today`. */
export function manyEvents(today: Temporal.PlainDate, count: number = MANY_EVENTS): GeneratedItem[] {
  const random = generator(0xca1e);
  const items: GeneratedItem[] = [];
  for (let index = 0; index < count; index++) {
    const uid = `00000000-0000-4000-9000-${String(index).padStart(12, '0')}`;
    const day = today.add({ days: Math.floor(random() * 365) - 182 });
    const [name, standard, daylight] = pick(random, ZONES);
    const allDay = random() < 0.1;
    const start = day.toPlainDateTime({ hour: 8 + Math.floor(random() * 10), minute: pick(random, [0, 15, 30, 45]) });
    const end = start.add({ minutes: pick(random, [15, 30, 60, 90, 120]) });
    const at = (property: string, value: Temporal.PlainDateTime): string =>
      allDay ? `${property};VALUE=DATE:${basic(value.toPlainDate())}` : `${property};TZID=${name}:${basic(value)}`;
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//NymphMist//test generator//EN',
      ...(allDay ? [] : zone(name, standard, daylight)),
      'BEGIN:VEVENT',
      `UID:${uid}`,
      'DTSTAMP:20261201T090000Z',
      at('DTSTART', start),
      at('DTEND', allDay ? start.add({ days: pick(random, [1, 1, 2, 5]) }) : end),
      `SUMMARY:${escapeText(pick(random, SUBJECTS))} ${String(index)}`,
    ];
    const place = pick(random, PLACES);
    if (place !== '') lines.push(`LOCATION:${escapeText(place)}`);
    if (random() < 0.5) {
      const sentence = escapeText('Agenda: budget; schedule, and what is left to decide.');
      lines.push(`DESCRIPTION:${Array.from({ length: 1 + Math.floor(random() * 3) }, () => sentence).join('\\n')}`);
    }
    if (random() < 0.3) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'TRIGGER:-PT15M', 'END:VALARM');
    if (random() < 0.25) {
      const rule = pick(random, ['FREQ=DAILY;COUNT=10', 'FREQ=WEEKLY', 'FREQ=WEEKLY;INTERVAL=2', 'FREQ=MONTHLY', 'FREQ=YEARLY']);
      // Among the properties of the event, before its alarm.
      lines.splice(lines.indexOf(`UID:${uid}`) + 1, 0, `RRULE:${rule}`, ...(rule === 'FREQ=WEEKLY' ? [at('EXDATE', start.add({ weeks: 3 }))] : []));
    }
    lines.push('END:VEVENT', 'END:VCALENDAR');
    items.push({ name: `${uid}.ics`, text: `${lines.map(foldLine).join('\r\n')}\r\n` });
  }
  return items;
}

/** The account "busy", ready to be measured (generated.ts). */
export async function provideManyEvents(server: DavServer, today: Temporal.PlainDate): Promise<void> {
  await provideCollection(server, 'busy', {
    name: MANY_CALENDAR.name,
    properties: {
      tag: 'VCALENDAR',
      'D:displayname': MANY_CALENDAR.displayName,
      'C:supported-calendar-component-set': 'VEVENT',
      'ICAL:calendar-color': '#1565C0',
    },
    items: manyEvents(today),
  });
}
