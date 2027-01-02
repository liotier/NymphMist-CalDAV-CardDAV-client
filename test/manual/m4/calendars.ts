// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The calendars of the M5 manual review (docs/development/acceptance/m5.md, section 6),
// on the stack that m4.sh runs: creates, or creates again, three calendars
// around the present week, then prints what to look for, with its dates.
//
// The events under review say in their title when they must appear, for a
// calendar displayed in the time zone of Paris; the others make the views
// look like those of a person at work. Shares no code with NymphMist. The
// dates come from Temporal, by the polyfill of the unit tests, since
// Node.js 22 has none.
//
// Usage: node calendars.ts (m4.sh calendars)
// Environment: M4_HOME (http://radicale:5232/alice/ by default), M4_USER
// (alice), M4_PASSWORD.

import 'temporal-polyfill/full/global';
import { Buffer } from 'node:buffer';

const PARIS = 'Europe/Paris';
const NEW_YORK = 'America/New_York';
/** What Outlook calls the zone of Paris; its definition comes with the event. */
const OUTLOOK_PARIS = 'Romance Standard Time';

type Rule = readonly [offset: string, rule: string];
const EUROPE: readonly [summer: Rule, winter: Rule] = [
  ['+0200', 'FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU'],
  ['+0100', 'FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU'],
];
const AMERICA: readonly [summer: Rule, winter: Rule] = [
  ['-0400', 'FREQ=YEARLY;BYMONTH=3;BYDAY=2SU'],
  ['-0500', 'FREQ=YEARLY;BYMONTH=11;BYDAY=1SU'],
];

/** The definition of a time zone, as RFC 5545 asks of any object that names one. */
function definition(name: string): string[] {
  const american = name === NEW_YORK;
  const [[summer, spring], [winter, autumn]] = american ? AMERICA : EUROPE;
  return [
    'BEGIN:VTIMEZONE',
    `TZID:${name}`,
    'BEGIN:DAYLIGHT',
    `TZOFFSETFROM:${winter}`,
    `TZOFFSETTO:${summer}`,
    `DTSTART:${american ? '20070311' : '19810329'}T020000`,
    `RRULE:${spring}`,
    'END:DAYLIGHT',
    'BEGIN:STANDARD',
    `TZOFFSETFROM:${summer}`,
    `TZOFFSETTO:${winter}`,
    `DTSTART:${american ? '20071104T020000' : '19961027T030000'}`,
    `RRULE:${autumn}`,
    'END:STANDARD',
    'END:VTIMEZONE',
  ];
}

const basic = (value: Temporal.PlainDate | Temporal.PlainDateTime): string =>
  value instanceof Temporal.PlainDate ? value.toString().replaceAll('-', '') : value.toString({ smallestUnit: 'second' }).replaceAll(/[-:]/gu, '');
const escapeText = (text: string): string => text.replaceAll('\\', '\\\\').replaceAll(',', '\\,').replaceAll(';', '\\;').replaceAll('\n', '\\n');
const date = (property: string, day: Temporal.PlainDate): string => `${property};VALUE=DATE:${basic(day)}`;
const at = (property: string, day: Temporal.PlainDate, time: string, zone = PARIS): string => `${property};TZID=${zone}:${basic(day.toPlainDateTime(time))}`;

let count = 0;
/** One resource: a VEVENT, or a VTODO, with the overrides that follow it. */
function resource(component: 'VEVENT' | 'VTODO', ...instances: readonly (readonly string[])[]): readonly [name: string, text: string] {
  count += 1;
  const uid = `m5-review-${String(count).padStart(3, '0')}`;
  const body = instances.flatMap((lines) => [`BEGIN:${component}`, `UID:${uid}`, 'DTSTAMP:20261224T120000Z', ...lines, `END:${component}`]);
  const zones = new Set(body.flatMap((line) => /;TZID=([^:;]+)/u.exec(line)?.[1] ?? []));
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NymphMist//M5 review//EN', ...[...zones].flatMap(definition), ...body, 'END:VCALENDAR'];
  const folded = lines.map((line) => line.match(/.{1,60}/gu)?.join('\r\n ') ?? '');
  return [`${uid}.ics`, `${folded.join('\r\n')}\r\n`];
}

const today = Temporal.Now.plainDateISO(PARIS);
const monday = today.subtract({ days: today.dayOfWeek - 1 });
const next = monday.add({ weeks: 1 });
const say = (day: Temporal.PlainDate): string => day.toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** The Thursdays when Paris and New York are five hours apart, not six, in the year to come. */
const closer: Temporal.PlainDate[] = [];
for (let day = monday.add({ days: 3 }); Temporal.PlainDate.compare(day, today.add({ years: 1 })) < 0; day = day.add({ weeks: 1 })) {
  if (day.toZonedDateTime({ timeZone: NEW_YORK, plainTime: '09:00' }).withTimeZone(PARIS).hour === 14) closer.push(day);
}

const summary = (text: string): string => `SUMMARY:${escapeText(text)}`;
const work = [
  resource(
    'VEVENT',
    [at('DTSTART', monday.subtract({ weeks: 8 }), '09:30'), at('DTEND', monday.subtract({ weeks: 8 }), '09:45'), 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', at('EXDATE', next, '09:30'), summary('Stand-up 09:30')],
    [at('RECURRENCE-ID', next.add({ days: 1 }), '09:30'), at('DTSTART', next.add({ days: 1 }), '11:00'), at('DTEND', next.add({ days: 1 }), '11:15'), summary('Stand-up, moved to 11:00 this Tuesday')],
  ),
  resource('VEVENT', [
    at('DTSTART', monday.subtract({ weeks: 8 }).add({ days: 3 }), '09:00', NEW_YORK),
    at('DTEND', monday.subtract({ weeks: 8 }).add({ days: 3 }), '10:00', NEW_YORK),
    'RRULE:FREQ=WEEKLY',
    summary('Call with New York, 09:00 there'),
    'LOCATION:https://meet.example.org/new-york',
  ]),
  ...(['Infrastructure roadmap', 'Recruitment interview', 'Budget preparation'] as const).map((title, index) =>
    resource('VEVENT', [at('DTSTART', next.add({ days: 2 }), `10:${String(index * 15).padStart(2, '0')}`), at('DTEND', next.add({ days: 2 }), '12:00'), summary(title), 'LOCATION:Room 4\\, second floor']),
  ),
  resource('VEVENT', [date('DTSTART', next.add({ days: 2 })), date('DTEND', next.add({ days: 5 })), summary('Conference, Wednesday to Friday'), 'LOCATION:Lyon']),
  resource('VEVENT', [
    at('DTSTART', monday.subtract({ months: 6 }).with({ day: 1 }).add({ days: (9 - monday.subtract({ months: 6 }).with({ day: 1 }).dayOfWeek) % 7 }), '14:00'),
    'DURATION:PT2H',
    'RRULE:FREQ=MONTHLY;BYDAY=1TU',
    summary('Steering committee, first Tuesday 14:00'),
  ]),
  resource('VEVENT', [
    at('DTSTART', lastWeekday(monday.subtract({ months: 6 })), '17:00'),
    'DURATION:PT1H',
    'RRULE:FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1',
    summary('Monthly report, last working day 17:00'),
  ]),
  resource('VEVENT', [at('DTSTART', next.add({ days: 5 }), '22:00'), at('DTEND', next.add({ days: 6 }), '06:00'), summary('Migration, Saturday 22:00 to Sunday 06:00')]),
  resource('VEVENT', [at('DTSTART', next.add({ days: 3 }), '10:30'), at('DTEND', next.add({ days: 3 }), '12:50', NEW_YORK), summary('Flight, 10:30 to 18:50 (12:50 in New York)')]),
  resource('VEVENT', [`DTSTART:${basic(next.toPlainDateTime('16:00').toZonedDateTime(PARIS).withTimeZone('UTC').toPlainDateTime())}Z`, 'DURATION:PT1H', summary('Webinar 16:00, entered in UTC')]),
  resource('VEVENT', [at('DTSTART', next, '14:00', OUTLOOK_PARIS), at('DTEND', next, '15:00', OUTLOOK_PARIS), summary('Meeting 14:00, entered in Outlook')]),
  resource('VEVENT', [at('DTSTART', next.add({ days: 4 }), '15:00'), 'DURATION:PT1H', 'STATUS:CANCELLED', summary('Cancelled visit')]),
  resource('VEVENT', [at('DTSTART', next.add({ days: 4 }), '16:30'), 'DURATION:PT1H', 'STATUS:TENTATIVE', summary('Tentative visit')]),
  resource('VEVENT', [
    at('DTSTART', next.add({ days: 1 }), '15:00'),
    at('DTEND', next.add({ days: 1 }), '16:30'),
    summary('Project review, to open'),
    'LOCATION:Salle Turing',
    'URL:https://example.org/project',
    'CONFERENCE;VALUE=URI;FEATURE=VIDEO;LABEL="Video call":https://meet.example.org/review',
    'CATEGORIES:Project,Review',
    `DESCRIPTION:${escapeText('Agenda:\n1. Budget; what is left to decide.\n2. Schedule.\n\nThe minutes go to everyone, attending or not.')}`,
    'ORGANIZER;CN=Ada Lovelace:mailto:ada@example.org',
    'ATTENDEE;CN=Ada Lovelace;PARTSTAT=ACCEPTED:mailto:ada@example.org',
    'ATTENDEE;CN=Alan Turing;PARTSTAT=TENTATIVE:mailto:alan@example.org',
    'ATTENDEE;CN=Grace Hopper;ROLE=OPT-PARTICIPANT;PARTSTAT=NEEDS-ACTION:mailto:grace.hopper@example.org',
    'ATTACH;FMTTYPE=application/pdf;FILENAME=agenda.pdf:https://example.org/agenda.pdf',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Reminder',
    'TRIGGER:-PT15M',
    'END:VALARM',
  ]),
  ...ordinary(),
];

/** Sixty single events over four months, the same at each run of a day. */
function ordinary(): (readonly [string, string])[] {
  const titles = ['Interview', 'Site visit', 'Réunion de lancement', 'Comité technique', 'Training', 'Planning', 'Call with the workshop', 'Supplier demonstration'];
  const places = ['Room 2', 'Salle Curie', 'Lyon', ''];
  const start = monday.subtract({ weeks: 6 });
  return Array.from({ length: 60 }, (_, index) => {
    // Steps prime with the numbers of days, hours and titles spread them without a random generator.
    const week = start.add({ weeks: (index * 7) % 17, days: (index * 3) % 5 });
    const place = places[(index * 3) % places.length] ?? '';
    return resource('VEVENT', [
      at('DTSTART', week, `${String(10 + ((index * 5) % 8))}:${index % 2 === 0 ? '00' : '30'}`),
      `DURATION:PT${String(30 * (1 + (index % 4)))}M`,
      summary(titles[(index * 5) % titles.length] ?? ''),
      ...(place === '' ? [] : [`LOCATION:${place}`]),
    ]);
  });
}

/** The last day from Monday to Friday of the month of `day`. */
function lastWeekday(day: Temporal.PlainDate): Temporal.PlainDate {
  const last = day.with({ day: day.daysInMonth });
  return last.subtract({ days: Math.max(0, last.dayOfWeek - 5) });
}

const home = [
  resource('VEVENT', ['DTSTART;VALUE=DATE:19900101', `RRULE:FREQ=YEARLY;BYMONTH=${String(next.month)};BYMONTHDAY=${String(next.day)}`, summary('Birthday, every year')]),
  resource('VEVENT', [date('DTSTART', next.add({ days: 5 })), date('DTEND', next.add({ days: 14 })), summary('Holidays, Saturday to the second Sunday')]),
  resource('VEVENT', [at('DTSTART', monday, '08:00'), 'DURATION:PT15M', 'RRULE:FREQ=DAILY;COUNT=10', summary('Physiotherapy 08:00, ten days')]),
  resource('VEVENT', [`DTSTART:${basic(next.add({ days: 3 }).toPlainDateTime('19:30'))}`, 'DURATION:PT2H', summary('Dinner 19:30, in any time zone'), 'CLASS:PRIVATE']),
  resource('VTODO', [date('DUE', next.add({ days: 1 })), summary('TASK: must appear nowhere')]),
];
const tasks = [resource('VTODO', [date('DTSTART', next), date('DUE', next.add({ days: 2 })), summary('TASK: must appear nowhere either')])];

// ---------------------------------------------------------------------------

const user = process.env['M4_USER'] ?? 'alice';
const password = process.env['M4_PASSWORD'];
if (password === undefined || password === '') throw new Error('M4_PASSWORD is not set.');
const authorization = `Basic ${Buffer.from(`${user}:${password}`, 'utf8').toString('base64')}`;
const root = new URL(process.env['M4_HOME'] ?? `http://radicale:5232/${user}/`);

async function request(method: string, url: URL, wanted: readonly number[], headers: Record<string, string> = {}, body?: string): Promise<void> {
  const response = await fetch(url, { method, headers: { Authorization: authorization, ...headers }, ...(body === undefined ? {} : { body }) });
  const text = await response.text();
  if (response.status === 401) throw new Error('Radicale refused the password (401): M4_PASSWORD is not the password that alice was given at first.');
  if (!wanted.includes(response.status)) throw new Error(`${method} ${url.pathname}: HTTP ${String(response.status)} ${text.slice(0, 300)}`);
}

async function create(name: string, title: string, color: string, components: readonly string[], resources: readonly (readonly [string, string])[]): Promise<void> {
  const url = new URL(`${name}/`, root);
  await request('DELETE', url, [200, 204, 404]);
  const properties =
    `<D:displayname>${title}</D:displayname><A:calendar-color xmlns:A="http://apple.com/ns/ical/">${color}</A:calendar-color>` +
    `<C:supported-calendar-component-set>${components.map((component) => `<C:comp name="${component}"/>`).join('')}</C:supported-calendar-component-set>`;
  await request(
    'MKCALENDAR',
    url,
    [201],
    { 'Content-Type': 'application/xml; charset=utf-8' },
    `<?xml version="1.0" encoding="utf-8"?><C:mkcalendar xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav"><D:set><D:prop>${properties}</D:prop></D:set></C:mkcalendar>`,
  );
  for (const [file, text] of resources) await request('PUT', new URL(file, url), [201], { 'Content-Type': 'text/calendar; charset=utf-8', 'If-None-Match': '*' }, text);
  console.log(`${title} (${url.pathname}): ${String(resources.length)} resources.`);
}

await create('m5-work', 'Work', '#1565C0', ['VEVENT'], work);
await create('m5-home', 'Home', '#C62828', ['VEVENT', 'VTODO'], home);
await create('m5-tasks', 'Tasks', '#2E7D32', ['VTODO'], tasks);

console.log(`
In NymphMist, press Refresh. The times are those of Paris: if the calendar is
displayed in another zone, choose Europe/Paris in the display options.

The week of ${say(next)}:
V1  Monday: no stand-up; "Webinar" at 16:00; "Meeting" at 14:00; the birthday.
V2  Tuesday: the stand-up at 11:00, not at 09:30.
V3  Wednesday: three meetings side by side from 10:00 to 12:00. Legible ?
V4  Wednesday to Friday: the conference, among the whole-day events.
V5  Thursday: "Flight" from 10:30 to 18:50, "Call with New York" at 15:00.
V6  Friday: the cancelled visit struck out, the tentative one told apart.
V7  Saturday 22:00 to Sunday 06:00: the migration, on both days.
Tuesday 15:00, open "Project review":
V8  The place, a video call, a web page, a description on several lines, the
    organiser, three attendees with their answers, a reminder 15 minutes
    before, an attachment.
Farther away:
V9  "Call with New York" at 14:00, not 15:00, on these Thursdays only, since
    the clocks change on other days there:
${closer.map((day) => `      ${say(day)}`).join('\n')}
Everywhere:
V10 No title that starts with "TASK"; "Tasks" listed apart, under "Not event
    calendars".
The month, several weeks, the agenda, and a narrow window: is it pleasant to
read, and what is missing ?`);
