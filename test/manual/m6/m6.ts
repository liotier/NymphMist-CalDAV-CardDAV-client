// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The M6 manual acceptance (docs/development/acceptance/m6.md, section 5): seeds a
// calendar on Radicale as another client would, then checks what the server
// holds after each step, taken by NymphMist, on Android or in Thunderbird.
// Each check compares the server with what the previous check saw: the
// resources written, among them no task (R-DATA-22), and in the events that
// changed, the lines there was no reason to touch (R-DATA-3).
//
// Shares no code with NymphMist, whose own part is nymphmist.ts, and expands
// no repetition: it reads the lines that say one. What an event then looks
// like is seen in the clients.
//
// Usage: node m6.ts seed | check STEP | steps [STEP...] | dump FOLDER
// Environment: M4_HOME (http://radicale:5232/alice/ by default), M4_USER
// (alice), M4_PASSWORD, M4_STATE, the folder where each check keeps what it
// saw.

import 'temporal-polyfill/full/global';
import { Buffer } from 'node:buffer';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const PARIS = 'Europe/Paris';
const EVENTS = 'M6 events';
const CREATED = 'M6 created';
const STATE = process.env['M4_STATE'] ?? '/state';
/** The command that ran this script, as the user typed it, for the messages that name the next one. */
const COMMAND = process.env['M4_PROGRAM'] ?? 'm6.sh';
const user = process.env['M4_USER'] ?? 'alice';
const root = new URL(process.env['M4_HOME'] ?? `http://radicale:5232/${user}/`);

// ---------------------------------------------------------------------------
// The server.

function authorization(): string {
  const password = process.env['M4_PASSWORD'] ?? '';
  if (password === '') throw new Error('M4_PASSWORD is not set.');
  return `Basic ${Buffer.from(`${user}:${password}`, 'utf8').toString('base64')}`;
}

async function request(method: string, url: URL, wanted: readonly number[], headers: Record<string, string> = {}, body?: string): Promise<string> {
  const response = await fetch(url, { method, headers: { Authorization: authorization(), ...headers }, ...(body === undefined ? {} : { body }) });
  const text = await response.text();
  if (response.status === 401) throw new Error('Radicale refused the password (401): M4_PASSWORD is not the password that alice was given at first.');
  if (!wanted.includes(response.status)) throw new Error(`${method} ${url.pathname}: HTTP ${String(response.status)} ${text.slice(0, 300)}`);
  return text;
}

const XML = { 'Content-Type': 'application/xml; charset=utf-8' };
const unescapeXml = (text: string): string => text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#13;', '\r').replaceAll('&amp;', '&');
/** The text of the first element of a name, whatever its prefix. */
const element = (xml: string, name: string): string | undefined => {
  const text = new RegExp(`<(?:[\\w-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`, 'u').exec(xml)?.[1];
  return text === undefined ? undefined : unescapeXml(text);
};
const responses = (xml: string): string[] => xml.split(/<(?:[\w-]+:)?response>/u).slice(1);

/** The calendars of the review by name, with their resources by path. */
interface Calendar {
  readonly path: string;
  readonly components: readonly string[];
  readonly color: string;
  readonly texts: Readonly<Record<string, string>>;
}
type Snapshot = Readonly<Record<string, Calendar>>;

async function snapshot(): Promise<Snapshot> {
  const home = await request('PROPFIND', root, [207], { ...XML, Depth: '1' }, '<?xml version="1.0" encoding="utf-8"?><D:propfind xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav" xmlns:A="http://apple.com/ns/ical/"><D:prop><D:displayname/><C:supported-calendar-component-set/><A:calendar-color/></D:prop></D:propfind>');
  const found: [string, Calendar][] = [];
  for (const response of responses(home)) {
    const name = element(response, 'displayname');
    const path = element(response, 'href');
    if (path === undefined || (name !== EVENTS && name !== CREATED)) continue;
    const listing = await request('PROPFIND', new URL(path, root), [207], { ...XML, Depth: '1' }, '<?xml version="1.0" encoding="utf-8"?><D:propfind xmlns:D="DAV:"><D:prop><D:getetag/></D:prop></D:propfind>');
    const hrefs = responses(listing).flatMap((item) => element(item, 'href') ?? []).filter((href) => !href.endsWith('/'));
    const texts = await Promise.all(hrefs.map(async (href) => [href, await request('GET', new URL(href, root), [200])] as const));
    const components = [...response.matchAll(/<(?:[\w-]+:)?comp name="([^"]+)"/gu)].map(([, component]) => component ?? '').sort();
    found.push([name, { path, components, color: element(response, 'calendar-color') ?? '', texts: Object.fromEntries(texts.sort(([a], [b]) => (a < b ? -1 : 1))) }]);
  }
  return Object.fromEntries(found);
}

// ---------------------------------------------------------------------------
// Reading iCalendar, independently of NymphMist's own code.

/** One VEVENT or VTODO: its own lines, unfolded, without those of its alarms, which are apart. */
interface Item {
  readonly resource: string;
  readonly calendar: string;
  readonly component: string;
  readonly lines: readonly string[];
  readonly alarms: readonly string[];
  /** The names of the zones that its resource defines. */
  readonly zones: readonly string[];
}

const nameOf = (line: string): string => /^[^:;]*/u.exec(line)?.[0].toUpperCase() ?? '';
/** The value of the first property of a name; no value of the review holds a quoted colon before it. */
const valueOf = (item: Item, name: string): string | undefined => {
  const line = item.lines.find((candidate) => nameOf(candidate) === name);
  return line?.slice(line.indexOf(':') + 1);
};
const textOf = (item: Item, name: string): string => (valueOf(item, name) ?? '').replaceAll(/\\([,;\\])/gu, '$1');

function items(calendar: string, resource: string, text: string): Item[] {
  const found: Item[] = [];
  const zones: string[] = [];
  let open: { component: string; lines: string[]; alarms: string[] } | undefined;
  let depth = '';
  for (const line of text.replaceAll(/\r?\n[ \t]/gu, '').split(/\r?\n/u)) {
    const [, keyword, name = ''] = /^(BEGIN|END):(.*)$/iu.exec(line) ?? [];
    if (keyword?.toUpperCase() === 'BEGIN') {
      if (open === undefined && (name === 'VEVENT' || name === 'VTODO')) {
        open = { component: name, lines: [], alarms: [] };
        depth = '';
      } else depth = name;
    } else if (keyword?.toUpperCase() === 'END') {
      if (open?.component === name) {
        found.push({ resource, calendar, zones, ...open });
        open = undefined;
      } else depth = '';
    } else if (depth === 'VTIMEZONE' && nameOf(line) === 'TZID') zones.push(line.slice(line.indexOf(':') + 1));
    else if (open !== undefined && depth === 'VALARM') {
      if (nameOf(line) === 'TRIGGER') open.alarms.push(line.slice(line.indexOf(':') + 1));
    } else if (open !== undefined && depth === '') open.lines.push(line);
  }
  return found;
}

/**
 * The moments of a property such as DTSTART or EXDATE, one text for each, the
 * same however a client writes it: in the zone of the event or in UTC.
 */
function moments(line: string): string[] {
  const zone = /^[^:]*;TZID="?([^":;]+)/iu.exec(line)?.[1];
  return line
    .slice(line.indexOf(':') + 1)
    .split(',')
    .map((value) => {
      if (value.endsWith('Z')) return Temporal.Instant.from(value).toString();
      if (!value.includes('T') || zone === undefined) return value;
      try {
        return Temporal.PlainDateTime.from(value).toZonedDateTime(zone).toInstant().toString();
      } catch {
        return `${value} in ${zone}`;
      }
    });
}
/** The seconds of a duration such as `-PT15M`, which has several notations. */
function seconds(duration: string): number | undefined {
  try {
    return Temporal.Duration.from(duration).total({ unit: 'seconds', relativeTo: '2027-01-01' });
  } catch {
    return undefined;
  }
}

const all = (state: Snapshot): Item[] => Object.entries(state).flatMap(([calendar, { texts }]) => Object.entries(texts).flatMap(([resource, text]) => items(calendar, resource, text)));

// ---------------------------------------------------------------------------
// The events as the review starts.

const basic = (value: Temporal.PlainDate | Temporal.PlainDateTime): string =>
  value instanceof Temporal.PlainDate ? value.toString().replaceAll('-', '') : value.toString({ smallestUnit: 'second' }).replaceAll(/[-:]/gu, '');
const DEFINITION = [
  'BEGIN:VTIMEZONE',
  `TZID:${PARIS}`,
  ...['BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'DTSTART:19810329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT'],
  ...['BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'DTSTART:19961027T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD'],
  'END:VTIMEZONE',
];
/** A line of another product in each event, which nobody may lose. */
const KEPT = 'X-M6-KEEP;X-WHY="a: b; c":kept\\, as written';

function seeds(monday: Temporal.PlainDate): Record<string, string> {
  const at = (property: string, offset: number, time: string): string => `${property};TZID=${PARIS}:${basic(monday.add({ days: offset }).toPlainDateTime(time))}`;
  const event = (name: string, ...lines: string[]): [string, string] => [
    `m6-${name}.ics`,
    ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//M6 review//Another client//EN', ...DEFINITION, 'BEGIN:VEVENT', `UID:m6-${name}`, 'DTSTAMP:20261224T120000Z', ...lines, KEPT, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'),
  ];
  const alarm = ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'TRIGGER:-PT15M', 'END:VALARM'];
  return Object.fromEntries([
    event('weekly', at('DTSTART', 1, '10:00'), at('DTEND', 1, '11:00'), 'RRULE:FREQ=WEEKLY;COUNT=8', 'SUMMARY:Weekly meeting', 'LOCATION:Room 1', ...alarm),
    event('choir', at('DTSTART', 2, '19:30'), at('DTEND', 2, '21:30'), 'RRULE:FREQ=WEEKLY', 'SUMMARY:Choir', 'DESCRIPTION:Bring the scores\\; and water.'),
    event('dentist', at('DTSTART', 3, '14:00'), at('DTEND', 3, '15:00'), 'SUMMARY:Dentist'),
    event('swimming', at('DTSTART', 4, '07:30'), at('DTEND', 4, '08:30'), 'RRULE:FREQ=WEEKLY;COUNT=6', 'SUMMARY:Swimming'),
    [
      'm6-task.ics',
      ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//M6 review//Another client//EN', 'BEGIN:VTODO', 'UID:m6-task', 'DTSTAMP:20261224T120000Z', `DUE;VALUE=DATE:${basic(monday.add({ days: 4 }))}`, 'SUMMARY:TASK: buy paper', 'PERCENT-COMPLETE:40', KEPT, 'END:VTODO', 'END:VCALENDAR', ''].join('\r\n'),
    ],
  ]);
}

async function seed(): Promise<void> {
  const today = Temporal.Now.plainDateISO(PARIS);
  const monday = today.add({ days: 8 - today.dayOfWeek });
  for (const { path } of Object.values(await snapshot())) await request('DELETE', new URL(path, root), [200, 204]);
  const calendar = new URL('m6-events/', root);
  await request('DELETE', calendar, [200, 204, 404]);
  await request(
    'MKCALENDAR',
    calendar,
    [201],
    XML,
    `<?xml version="1.0" encoding="utf-8"?><C:mkcalendar xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav"><D:set><D:prop><D:displayname>${EVENTS}</D:displayname><A:calendar-color xmlns:A="http://apple.com/ns/ical/">#1565C0</A:calendar-color><C:supported-calendar-component-set><C:comp name="VEVENT"/><C:comp name="VTODO"/></C:supported-calendar-component-set></D:prop></D:set></C:mkcalendar>`,
  );
  for (const [file, text] of Object.entries(seeds(monday))) await request('PUT', new URL(file, calendar), [201], { 'Content-Type': 'text/calendar; charset=utf-8', 'If-None-Match': '*' }, text);
  await mkdir(STATE, { recursive: true });
  await writeFile(join(STATE, 'm6-monday'), monday.toString());
  await writeFile(join(STATE, 'm6-snapshot.json'), JSON.stringify({ step: 'seed', state: await snapshot() }));
  const day: Day = (offset) => say(monday.add({ days: offset }));
  console.log(`"${EVENTS}" is created, with four events and a task, as another client writes them:
  ${day(1)}, 10:00: Weekly meeting, eight times, reminder 15 minutes before
  ${day(2)}, 19:30: Choir, every week
  ${day(3)}, 14:00: Dentist
  ${day(4)}, 07:30: Swimming, six times
  TASK: buy paper, which no calendar of events may show, nor NymphMist write
Next: ${COMMAND} edit N1 N2 N3
"${COMMAND} steps" gives every step with its dates.`);
}

// ---------------------------------------------------------------------------
// The checks.

interface Result {
  readonly ok: boolean;
  readonly text: string;
}

/** Lines that every write maintains (RFC 5545 section 3.8.7), or that a client derives. */
const MAINTAINED = new Set(['DTSTAMP', 'LAST-MODIFIED', 'SEQUENCE', 'CREATED']);
const masterOf = (item: Item): boolean => valueOf(item, 'RECURRENCE-ID') === undefined;

class World {
  readonly state: Snapshot;
  readonly former: Snapshot;
  readonly monday: Temporal.PlainDate;
  readonly now: readonly Item[];
  readonly before: readonly Item[];

  constructor(state: Snapshot, former: Snapshot, monday: Temporal.PlainDate) {
    this.state = state;
    this.former = former;
    this.monday = monday;
    this.now = all(state);
    this.before = all(former);
  }

  at(offset: number, time: string): string {
    return basic(this.monday.add({ days: offset }).toPlainDateTime(time));
  }

  /** The event of that title, not an occurrence apart. */
  master(title: string): Item | undefined {
    const [found, ...others] = this.now.filter((item) => masterOf(item) && textOf(item, 'SUMMARY') === title);
    return others.length > 0 ? undefined : found;
  }

  /** Why no series bears a title: a client may have given it to one occurrence only. */
  missing(title: string): string {
    const apart = this.now.find((item) => !masterOf(item) && textOf(item, 'SUMMARY') === title);
    if (apart === undefined) return `no event is named "${title}", or several are`;
    const [original = ''] = moments(apart.lines.find((line) => nameOf(line) === 'RECURRENCE-ID') ?? '');
    const date = original.endsWith('Z') ? say(Temporal.Instant.from(original).toZonedDateTimeISO(PARIS).toPlainDate()) : original;
    return `only the occurrence of ${date} is named "${title}": the title is to be changed for all occurrences`;
  }

  /** The occurrence that a resource gives apart, by the start it had. */
  override(title: string, original: string): Item | undefined {
    const resource = this.master(title)?.resource;
    return this.now.find((item) => item.resource === resource && item.lines.some((line) => nameOf(line) === 'RECURRENCE-ID' && moments(line).join() === moments(`;TZID=${PARIS}:${original}`).join()));
  }

  /** When an event of another client takes place, in whichever zone it says it. */
  starts(title: string, wanted: string, item = this.master(title)): Result {
    const line = item?.lines.find((candidate) => nameOf(candidate) === 'DTSTART');
    const ok = line !== undefined && moments(line).join() === moments(wanted).join();
    return { ok, text: `"${title}": ${line ?? 'not there, or several times'}${ok ? '' : ` - expected DTSTART${wanted}`}` };
  }

  /** The event with these values and no others of the same name; dates are given with their parameters. */
  event(title: string, wanted: Readonly<Record<string, string>>, item = this.master(title)): Result {
    if (item === undefined) return { ok: false, text: this.missing(title) };
    const wrong = Object.entries(wanted).filter(([name, value]) => !item.lines.some((line) => nameOf(line) === name && line.slice(name.length).replace(/^:/u, '') === value));
    const say = Object.entries(wanted).map(([name, value]) => `${name}${/^[;:]/u.test(value) ? '' : ' '}${value}`).join(', ');
    return wrong.length === 0
      ? { ok: true, text: `"${title}": ${say}` }
      : { ok: false, text: `"${title}": ${wrong.map(([name, value]) => `${name} is ${item.lines.filter((line) => nameOf(line) === name).join(' and ') || 'missing'}, not ${value}`).join('; ')}` };
  }

  reminder(title: string, trigger: string): Result {
    const alarms = this.master(title)?.alarms ?? [];
    const ok = alarms.length === 1 && seconds(alarms[0] ?? '') === seconds(trigger);
    return { ok, text: `"${title}" rings at ${alarms.join(' and ') || 'no time'}${ok ? '' : `, not ${trigger}`}` };
  }

  /** Every zone that the event names is defined beside it (RFC 5545 section 3.6.5). */
  defined(title: string): Result {
    const item = this.master(title);
    const used = new Set(item?.lines.flatMap((line) => /^[^:]*;TZID="?([^":;]+)/u.exec(line)?.[1] ?? []));
    const missing = [...used].filter((zone) => item?.zones.includes(zone) !== true);
    return { ok: used.size > 0 && missing.length === 0, text: `"${title}" comes with the definition of ${[...used].join(' and ') || 'no zone'}${missing.length === 0 ? '' : `, but ${missing.join(' and ')} is missing`}` };
  }

  /** An occurrence deleted: excluded from the series, or cancelled on its own, as clients differ. */
  without(title: string, original: string): Result {
    const item = this.master(title);
    if (item === undefined) return { ok: false, text: this.missing(title) };
    const [moment = ''] = moments(`;TZID=${PARIS}:${original}`);
    const excluded = item.lines.some((line) => nameOf(line) === 'EXDATE' && moments(line).includes(moment));
    const cancelled = this.override(title, original);
    const apart = cancelled !== undefined && valueOf(cancelled, 'STATUS') === 'CANCELLED';
    return { ok: excluded || apart, text: `"${title}" of ${original} is ${excluded ? 'excluded (EXDATE)' : apart ? 'cancelled on its own (STATUS)' : 'still there'}` };
  }

  /** What an edit had no reason to touch in an event is as it was. */
  kept(title: string, uid: string, edited: readonly string[]): Result {
    const [former, item] = [this.before, this.now].map((list) => list.find((candidate) => masterOf(candidate) && valueOf(candidate, 'UID') === uid));
    const left = new Set([...edited, ...MAINTAINED]);
    const lost = former?.lines.filter((line) => !left.has(nameOf(line)) && item?.lines.includes(line) !== true) ?? [];
    // Thunderbird counts its own writes in the event.
    const gained = item?.lines.filter((line) => !left.has(nameOf(line)) && !line.startsWith('X-MOZ-') && former?.lines.includes(line) !== true) ?? [];
    const alarms = former?.alarms.join() === item?.alarms.join();
    const ok = former !== undefined && item !== undefined && lost.length === 0 && gained.length === 0 && alarms;
    return { ok, text: ok ? `every other line of "${title}" is as it was` : `"${title}" has lost ${lost.join(' | ') || 'nothing'}, gained ${gained.join(' | ') || 'nothing'}${alarms ? '' : ', and changed its reminders'}` };
  }

  /** Which resources differ from the previous check: as many created, changed and removed as said. */
  written(created: number, changed: readonly string[], removed: readonly string[] = []): Result {
    const texts = (state: Snapshot): Map<string, string> => new Map(Object.values(state).flatMap((calendar) => Object.entries(calendar.texts)));
    const [former, now] = [texts(this.former), texts(this.state)];
    const short = (path: string): string => path.split('/').at(-1)?.replace(/\.ics$/u, '') ?? path;
    const fresh = [...now.keys()].filter((path) => !former.has(path));
    const other = [...now].filter(([path, text]) => former.has(path) && former.get(path) !== text).map(([path]) => short(path)).sort();
    const gone = [...former.keys()].filter((path) => !now.has(path)).map(short).sort();
    const ok = fresh.length === created && other.join() === [...changed].sort().join() && gone.join() === [...removed].sort().join();
    return { ok, text: `resources created: ${String(fresh.length)}; changed: ${other.join(', ') || 'none'}; removed: ${gone.join(', ') || 'none'}${ok ? '' : ` - expected ${String(created)}, ${changed.join(', ') || 'none'} and ${removed.join(', ') || 'none'}`}` };
  }

  task(): Result {
    const path = Object.keys(this.former[EVENTS]?.texts ?? {}).find((name) => name.endsWith('/m6-task.ics')) ?? '';
    const ok = path !== '' && this.state[EVENTS]?.texts[path] === this.former[EVENTS]?.texts[path];
    return { ok, text: ok ? 'the task is as it was, to the byte' : 'the task was changed, or is gone' };
  }

  /** The resource that holds the event, named as `written` names it. */
  resource(title: string): string {
    return this.master(title)?.resource.split('/').at(-1)?.replace(/\.ics$/u, '') ?? `(no ${title})`;
  }
}

const zoned = (value: string, zone = PARIS): string => `;TZID=${zone}:${value}`;

interface Step {
  readonly title: string;
  readonly results: (world: World) => readonly Result[];
}

/** A day of the review, as `Wednesday 30 December`: 0 for its first Monday. */
type Day = (offset: number) => string;
const say = (date: Temporal.PlainDate): string => date.toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** The first last Friday of a month that is not before the review. */
function lastFriday(monday: Temporal.PlainDate): Temporal.PlainDate {
  let friday = monday.add({ days: 4 });
  while (friday.add({ days: 7 }).month === friday.month) friday = friday.add({ days: 7 });
  return friday;
}

/** What a person does, or looks for in the other clients once a step is made; the times are those of Paris. */
const GUIDE: Readonly<Record<string, { readonly who: string; readonly lines: (day: Day, monday: Temporal.PlainDate) => readonly string[] }>> = {
  N1: {
    who: 'Look in the other clients',
    lines: (day, monday) => [
      `${day(0)}, 15:00 to 16:00: "Call with New York", with a reminder at 14:30`,
      `Monday to Friday, from ${day(0)} to ${day(25)}, 09:30 to 09:45: "Stand-up", with a reminder at 09:25; none at the weekend`,
      `${day(2)} to ${day(4)}, whole days: "Conference"`,
      `${say(lastFriday(monday))}, 17:00 to 18:00: "Report, last Friday"; then on the last Friday of each month`,
    ],
  },
  N2: {
    who: 'Look in the other clients',
    lines: (day) => [
      `${day(1)}, ${day(15)} and ${day(22)}, 10:00 to 11:00: "Weekly meeting"`,
      `${day(8)}, 11:30 to 12:30: "Weekly meeting, later", and no meeting at 10:00`,
      `${day(29)}, ${day(36)}, ${day(43)} and ${day(50)}, 10:00 to 11:00: "Planning", in Room 2`,
      `Every Wednesday from ${day(2)}, 19:30 to 21:30: "Choir rehearsal", at the church`,
      `${day(4)}, ${day(11)}, ${day(25)}, ${day(32)} and ${day(39)}, 07:30 to 08:30: "Swimming"; none on ${day(18)}`,
    ],
  },
  N3: {
    who: 'Look in the other clients, "M6 created" added there',
    lines: (day) => [
      `${day(4)}, 16:00 to 17:30: "Dentist"; none on ${day(3)}`,
      '"M6 created", in purple, holds the choir and nothing else; "M6 events" no longer holds it',
      '"TASK: buy paper" nowhere among the events',
    ],
  },
  A: {
    who: 'On the phone, for "only this event" each time, then synchronise, then "COMMAND check A"',
    lines: (day) => [
      `${day(2)}: move the "Stand-up" of 09:30 to 11:00, until 11:15`,
      `${day(3)}: delete the "Stand-up" of 09:30; then empty the trash of the calendar application, if it has one: until then, some do not tell the server`,
      `${day(0)}: rename "Call with New York", at 15:00, to "Call with Boston"`,
    ],
  },
  T: {
    who: 'In Thunderbird (optional), then synchronise, then "COMMAND check T"',
    lines: (day) => [
      `${day(9)}: drag the "Stand-up" of 09:30 to 11:00`,
      `${day(10)}: delete the "Stand-up" of 09:30: "Delete only this occurrence"`,
      `${day(4)}: open "Swimming", at 07:30, with "Edit all occurrences", and rename it to "Swimming lesson"`,
    ],
  },
  N4: {
    who: 'Look in the other clients, after "COMMAND edit N4"',
    lines: (day) => [
      `Monday to Friday, from ${day(0)} to ${day(25)}: every stand-up is a "Daily stand-up", at 09:30`,
      `${day(2)}, moved on the phone, and ${day(9)}, if moved in Thunderbird: at 11:00 still`,
      `${day(3)}, deleted on the phone, and ${day(10)}, if deleted in Thunderbird: none`,
    ],
  },
};
function guide(id: string, monday: Temporal.PlainDate): string {
  const found = GUIDE[id];
  if (found === undefined) throw new Error(`No step "${id}"; the steps are ${Object.keys(GUIDE).join(', ')}.`);
  return [`${found.who.replace('COMMAND', COMMAND)}:`, ...found.lines((offset) => say(monday.add({ days: offset })), monday).map((line) => `  - ${line}`)].join('\n');
}

const STEPS: Readonly<Record<string, Step>> = {
  N1: {
    title: 'N1, NymphMist creates four events',
    results: (w) => [
      w.event('Call with New York', { DTSTART: zoned(w.at(0, '09:00'), 'America/New_York'), DTEND: zoned(w.at(0, '10:00'), 'America/New_York') }),
      w.defined('Call with New York'),
      w.reminder('Call with New York', '-PT30M'),
      w.event('Stand-up', { DTSTART: zoned(w.at(0, '09:30')), RRULE: 'FREQ=WEEKLY;COUNT=20;BYDAY=MO,TU,WE,TH,FR' }),
      w.defined('Stand-up'),
      w.reminder('Stand-up', '-PT5M'),
      w.event('Conference', { DTSTART: `;VALUE=DATE:${w.at(2, '00:00').slice(0, 8)}`, DTEND: `;VALUE=DATE:${w.at(5, '00:00').slice(0, 8)}` }),
      w.event('Report, last Friday', { DTSTART: zoned(basic(lastFriday(w.monday).toPlainDateTime('17:00'))), RRULE: 'FREQ=MONTHLY;BYDAY=-1FR' }),
      w.written(4, []),
      w.task(),
    ],
  },
  N2: {
    title: "N2, NymphMist changes another client's events",
    results: (w) => [
      w.event('Weekly meeting, later', { DTSTART: zoned(w.at(8, '11:30')), DTEND: zoned(w.at(8, '12:30')) }, w.override('Weekly meeting', w.at(8, '10:00'))),
      w.event('Weekly meeting', { DTSTART: zoned(w.at(1, '10:00')), RRULE: 'FREQ=WEEKLY;COUNT=4' }),
      w.kept('Weekly meeting', 'm6-weekly', ['RRULE']),
      w.event('Planning', { DTSTART: zoned(w.at(29, '10:00')), RRULE: 'FREQ=WEEKLY;COUNT=4', LOCATION: 'Room 2' }),
      w.reminder('Planning', '-PT15M'),
      w.event('Choir rehearsal', { LOCATION: 'Church' }),
      w.kept('Choir rehearsal', 'm6-choir', ['SUMMARY', 'LOCATION']),
      w.without('Swimming', w.at(18, '07:30')),
      w.kept('Swimming', 'm6-swimming', ['EXDATE']),
      w.written(1, ['m6-choir', 'm6-swimming', 'm6-weekly']),
      w.task(),
    ],
  },
  N3: {
    title: 'N3, NymphMist drags an event, creates a calendar and moves a series there',
    results: (w) => {
      const created = w.state[CREATED];
      const choir = w.master('Choir rehearsal');
      return [
        w.event('Dentist', { DTSTART: zoned(w.at(4, '16:00')), DTEND: zoned(w.at(4, '17:30')) }),
        w.kept('Dentist', 'm6-dentist', ['DTSTART', 'DTEND']),
        { ok: created?.components.join() === 'VEVENT' && /^#6a1b9a/iu.test(created.color), text: created === undefined ? `no calendar is named "${CREATED}"` : `"${CREATED}" holds ${created.components.join(' and ')}, coloured ${created.color}` },
        { ok: choir?.calendar === CREATED, text: `"Choir rehearsal" is in ${choir === undefined ? 'no calendar, or in both' : `"${choir.calendar}"`}` },
        w.kept('Choir rehearsal', 'm6-choir', []),
        w.written(1, ['m6-dentist'], ['m6-choir']),
        w.task(),
      ];
    },
  },
  A: {
    title: "A, on Android: a stand-up moved and one deleted, and the call's title changed",
    results: (w) => [
      w.starts('Stand-up', zoned(w.at(2, '11:00')), w.override('Stand-up', w.at(2, '09:30'))),
      w.without('Stand-up', w.at(3, '09:30')),
      w.starts('Stand-up', zoned(w.at(0, '09:30'))),
      w.reminder('Stand-up', '-PT5M'),
      w.starts('Call with Boston', zoned(w.at(0, '09:00'), 'America/New_York')),
      w.reminder('Call with Boston', '-PT30M'),
      w.written(0, [w.resource('Stand-up'), w.resource('Call with Boston')]),
      w.task(),
    ],
  },
  T: {
    title: 'T, in Thunderbird: a stand-up moved and one deleted, and the title of the swimming changed',
    results: (w) => [
      w.starts('Stand-up', zoned(w.at(9, '11:00')), w.override('Stand-up', w.at(9, '09:30'))),
      w.without('Stand-up', w.at(10, '09:30')),
      w.reminder('Stand-up', '-PT5M'),
      w.without('Swimming lesson', w.at(18, '07:30')),
      w.kept('Swimming lesson', 'm6-swimming', ['SUMMARY']),
      w.written(0, [w.resource('Stand-up'), 'm6-swimming']),
      w.task(),
    ],
  },
  N4: {
    title: 'N4, NymphMist changes the title of a series that another client has written since',
    results: (w) => {
      const former = w.before.filter((item) => textOf(item, 'SUMMARY') === 'Stand-up');
      const now = w.now.filter((item) => textOf(item, 'SUMMARY') === 'Daily stand-up');
      const others = (list: readonly Item[]): string => list.flatMap((item) => item.lines.filter((line) => nameOf(line) !== 'SUMMARY' && !MAINTAINED.has(nameOf(line)))).sort().join('\n');
      const ok = former.length > 0 && former.length === now.length && others(former) === others(now);
      return [
        { ok, text: ok ? `the series and its ${String(now.length - 1)} occurrences apart are "Daily stand-up", every other line as the clients left it` : 'the series, or an occurrence moved by another client, has lost something' },
        w.written(0, [w.resource('Daily stand-up')]),
        w.task(),
      ];
    },
  },
};

async function firstMonday(): Promise<Temporal.PlainDate> {
  const saved = await readFile(join(STATE, 'm6-monday'), 'utf8').catch(() => Promise.reject(new Error(`There is no review yet: run "${COMMAND} seed" first.`)));
  return Temporal.PlainDate.from(saved.trim());
}

async function check(id: string): Promise<boolean> {
  const step = STEPS[id];
  if (step === undefined) throw new Error(`No step "${id}"; the steps are ${Object.keys(STEPS).join(', ')}.`);
  const saved = await readFile(join(STATE, 'm6-snapshot.json'), 'utf8').catch(() => Promise.reject(new Error(`There is no review yet: run "${COMMAND} seed" first.`)));
  const { step: previous, state: former } = JSON.parse(saved) as { step: string; state: Snapshot };
  const monday = await firstMonday();
  const state = await snapshot();
  if (previous === id && JSON.stringify(state) === JSON.stringify(former)) {
    console.log(`${step.title}.\n  => ${id}: it had passed already, and nothing has changed on the server since.`);
    return true;
  }
  const results = step.results(new World(state, former, monday));
  console.log(`${step.title}.`);
  console.log(`Compared with what "${COMMAND} ${previous === 'seed' ? 'seed' : `check ${previous}`}" saw.`);
  for (const { ok, text } of results) console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${text}`);
  const failed = results.filter(({ ok }) => !ok).length;
  if (failed > 0) {
    // What was seen stays: once the edit is complete, the same check runs again.
    console.log(`  => ${id}: ${String(failed)} check${failed === 1 ? '' : 's'} failed. If the client has not synchronised yet, or an edit was forgotten, do that and check again; else record "Fail" with the lines above, and save the events with "${COMMAND} dump".`);
    return false;
  }
  await writeFile(join(STATE, 'm6-snapshot.json'), JSON.stringify({ step: id, state }));
  console.log(`  => ${id}: the server holds what it should.`);
  return true;
}

async function dump(folder: string): Promise<void> {
  for (const [name, { texts }] of Object.entries(await snapshot())) {
    const target = join(folder, name.replaceAll(' ', '-'));
    await mkdir(target, { recursive: true });
    for (const [path, text] of Object.entries(texts)) await writeFile(join(target, decodeURIComponent(path.split('/').at(-1) ?? 'event.ics').replaceAll(/[^\w.-]/gu, '_')), text);
  }
}

try {
  const [command, argument] = process.argv.slice(2);
  if (command === 'seed') await seed();
  else if (command === 'check' && argument !== undefined) process.exitCode = (await check(argument)) ? 0 : 1;
  else if (command === 'steps') {
    const monday = await firstMonday();
    const [, , , ...chosen] = process.argv;
    for (const id of chosen.length > 0 ? chosen : Object.keys(GUIDE)) console.log(`\n${id}. ${guide(id, monday)}`);
  } else if (command === 'dump' && argument !== undefined) await dump(argument);
  else throw new Error('Usage: node m6.ts seed | check STEP | steps [STEP...] | dump FOLDER');
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
