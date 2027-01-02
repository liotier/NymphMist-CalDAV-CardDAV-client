// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What DAVx5, Thunderbird and CardBook make of what NymphMist writes
// (docs/development/acceptance/for-the-owner.md): birthdays without a year (R-DATA-17),
// the people invited to an event (R-DATA-29), two contacts merged
// (R-DATA-74). Seeds an address book and a calendar, both named "Other
// programs", as another program would, for NymphMist to complete
// (nymphmist.ts); then says what the server holds after an edit made in one
// of these clients.
//
// A line PASS or FAIL is about the subject of the check, NOTE about whatever
// else the client changed. Shares no code with NymphMist.
//
// Usage: node clients.ts seed | check STEP | show
// Environment: M4_HOME (http://radicale:5232/alice/ by default), M4_USER
// (alice), M4_PASSWORD, M4_STATE, the folder where `seeded` keeps what the
// clients start from.

import { Buffer } from 'node:buffer';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const NAME = 'Other programs';
const STATE = process.env['M4_STATE'] ?? '/state';
const SNAPSHOT = join(STATE, 'clients-snapshot.json');
const COMMAND = process.env['M4_PROGRAM'] ?? 'clients.sh';
const user = process.env['M4_USER'] ?? 'alice';
const root = new URL(process.env['M4_HOME'] ?? `http://radicale:5232/${user}/`);
const BOOK = new URL('other-programs-contacts/', root);
const CALENDAR = new URL('other-programs-calendar/', root);

// ---------------------------------------------------------------------------
// The server.

async function request(method: string, url: URL, wanted: readonly number[], headers: Record<string, string> = {}, body?: string): Promise<string> {
  const password = process.env['M4_PASSWORD'] ?? '';
  if (password === '') throw new Error('M4_PASSWORD is not set.');
  const authorization = `Basic ${Buffer.from(`${user}:${password}`, 'utf8').toString('base64')}`;
  const response = await fetch(url, { method, headers: { Authorization: authorization, ...headers }, ...(body === undefined ? {} : { body }) });
  const text = await response.text();
  if (response.status === 401) throw new Error('Radicale refused the password (401): M4_PASSWORD is not the password that alice was given at first.');
  if (!wanted.includes(response.status)) throw new Error(`${method} ${url.pathname}: HTTP ${String(response.status)} ${text.slice(0, 300)}`);
  return response.status === 404 ? '' : text;
}

const XML = { 'Content-Type': 'application/xml; charset=utf-8' };

/** The resources of a collection, by the last part of their path. */
async function resources(collection: URL): Promise<Record<string, string>> {
  const listing = await request('PROPFIND', collection, [207, 404], { ...XML, Depth: '1' }, '<?xml version="1.0" encoding="utf-8"?><D:propfind xmlns:D="DAV:"><D:prop><D:getetag/></D:prop></D:propfind>');
  if (listing === '') throw new Error(`"${NAME}" is not there: run "${COMMAND} seed" first.`);
  const paths = [...listing.matchAll(/<(?:[\w-]+:)?href>([^<]*)</gu)].map(([, path]) => path ?? '').filter((path) => !path.endsWith('/'));
  return Object.fromEntries(await Promise.all(paths.map(async (path) => [path.split('/').at(-1) ?? path, await request('GET', new URL(path, root), [200])] as const)));
}

// ---------------------------------------------------------------------------
// Reading cards and events, independently of NymphMist's own code.

interface Line {
  readonly text: string;
  readonly name: string;
  /** The parameters, in upper case but for their values. */
  readonly parameters: ReadonlyMap<string, string>;
  readonly value: string;
}

/** The lines of a resource, those of its time zones and alarms apart. */
function linesOf(text: string): Line[] {
  const found: Line[] = [];
  let within: string | undefined;
  for (const line of text.replaceAll(/\r?\n[ \t]/gu, '').split(/\r?\n/u)) {
    const [, keyword, component] = /^(BEGIN|END):(VTIMEZONE|VALARM)$/iu.exec(line) ?? [];
    if (keyword?.toUpperCase() === 'BEGIN') within = component;
    else if (keyword !== undefined) within = undefined;
    if (within !== undefined || line === '' || keyword !== undefined) continue;
    const head = /^(?:"[^"]*"|[^":])*/u.exec(line)?.[0] ?? '';
    const [name = '', ...parameters] = head.match(/(?:"[^"]*"|[^";])+/gu) ?? [];
    found.push({
      text: line,
      name: name.split('.').at(-1)?.toUpperCase() ?? '',
      parameters: new Map(parameters.map((parameter) => [parameter.split('=')[0]?.toUpperCase() ?? '', parameter.slice(parameter.indexOf('=') + 1).replaceAll('"', '')])),
      value: line.slice(head.length + 1),
    });
  }
  return found;
}
const values = (text: string, name: string): string[] => linesOf(text).flatMap((line) => (line.name === name ? [line.value] : []));
const digits = (text: string): string => text.replaceAll(/\D/gu, '').replace(/^33/u, '').replace(/^0/u, '');
const without = (address: string): string => address.replace(/^mailto:/iu, '').toLowerCase();

// ---------------------------------------------------------------------------
// What the clients are to find.

const UID = Object.fromEntries(['isaac', 'emmy', 'blaise', 'sofia', 'marie', 'curie', 'physics', 'seminar', 'workshop', 'lise', 'otto'].map((name, i) => [name, `c11e0000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`])) as Record<'isaac' | 'emmy' | 'blaise' | 'sofia' | 'marie' | 'curie' | 'physics' | 'seminar' | 'workshop' | 'lise' | 'otto', string>;

const card = (version: string, name: string, ...lines: string[]): string => {
  const [given = '', family = ''] = name.split(' ');
  return ['BEGIN:VCARD', `VERSION:${version}`, 'PRODID:-//Another client//EN', `FN:${name}`, `N:${family};${given};;;`, ...lines, 'END:VCARD', ''].join('\r\n');
};
/** An invitation from Otto, as his program would send it. */
const invitation = (uid: string, summary: string, day: string, from: string, to: string): string =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Another client//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    'DTSTAMP:20261228T120000Z',
    `DTSTART:${day}T${from}00Z`,
    `DTEND:${day}T${to}00Z`,
    `SUMMARY:${summary}`,
    'ORGANIZER;CN=Otto Hahn:mailto:otto@example.org',
    'ATTENDEE;CN=Otto Hahn;PARTSTAT=ACCEPTED:mailto:otto@example.org',
    'ATTENDEE;CN=Alice;PARTSTAT=NEEDS-ACTION;ROLE=REQ-PARTICIPANT;RSVP=TRUE:mailto:alice@example.org',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');

const CARDS: Readonly<Record<string, string>> = {
  'isaac.vcf': card('3.0', 'Isaac Newton', `UID:${UID.isaac}`),
  'emmy.vcf': card('4.0', 'Emmy Noether', `UID;VALUE=text:${UID.emmy}`),
  'blaise.vcf': card('3.0', 'Blaise Pascal', `UID:${UID.blaise}`),
  'sofia.vcf': card('4.0', 'Sofia Kovalevskaya', `UID;VALUE=text:${UID.sofia}`),
  'marie-1.vcf': card('3.0', 'Marie Curie', `UID:${UID.marie}`, 'TEL;TYPE=WORK:+33 1 00 00 00 06', 'ORG:Institut du Radium', 'TITLE:Director', 'NOTE:Met in Stockholm.'),
  'marie-2.vcf': card('3.0', 'Marie Curie', `UID:${UID.curie}`, 'TEL;TYPE=CELL:06 00 00 00 03', 'EMAIL;TYPE=INTERNET:marie@example.org', 'TITLE:Professor'),
  // Those whom NymphMist invites (nymphmist.ts).
  'lise.vcf': card('3.0', 'Lise Meitner', `UID:${UID.lise}`, 'TEL;TYPE=CELL:06 00 00 00 04', 'EMAIL;TYPE=INTERNET:lise@example.org'),
  'otto.vcf': card('4.0', 'Otto Hahn', `UID;VALUE=text:${UID.otto}`, 'EMAIL:otto@example.org'),
  'physics.vcf': card('3.0', 'Physics', `UID:${UID.physics}`, 'X-ADDRESSBOOKSERVER-KIND:group', `X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:${UID.curie}`, `X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:${UID.isaac}`).replace('N:;Physics', 'N:Physics;'),
};
/** Their times are in UTC, an hour before those of Paris in January. */
const EVENTS: Readonly<Record<string, string>> = {
  'seminar.ics': invitation(UID.seminar, "Otto's seminar", '20270112', '0900', '1000'),
  'workshop.ics': invitation(UID.workshop, "Otto's workshop", '20270114', '0900', '1100'),
};

async function seed(): Promise<void> {
  for (const collection of [BOOK, CALENDAR]) await request('DELETE', collection, [200, 204, 404]);
  const named = `<D:set><D:prop><D:resourcetype><D:collection/>KIND</D:resourcetype><D:displayname>${NAME}</D:displayname>MORE</D:prop></D:set>`;
  const make = async (url: URL, kind: string, more: string): Promise<string> =>
    request('MKCOL', url, [201], XML, `<?xml version="1.0" encoding="utf-8"?><D:mkcol xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav" xmlns:R="urn:ietf:params:xml:ns:carddav" xmlns:A="http://apple.com/ns/ical/">${named.replace('KIND', kind).replace('MORE', more)}</D:mkcol>`);
  await make(BOOK, '<R:addressbook/>', '');
  await make(CALENDAR, '<C:calendar/>', '<A:calendar-color>#00796b</A:calendar-color><C:supported-calendar-component-set><C:comp name="VEVENT"/></C:supported-calendar-component-set>');
  for (const [file, text] of Object.entries(CARDS)) await request('PUT', new URL(file, BOOK), [201], { 'Content-Type': 'text/vcard; charset=utf-8', 'If-None-Match': '*' }, text);
  for (const [file, text] of Object.entries(EVENTS)) await request('PUT', new URL(file, CALENDAR), [201], { 'Content-Type': 'text/calendar; charset=utf-8', 'If-None-Match': '*' }, text);
  console.log(`An address book and a calendar are created, both named "${NAME}".`);
}

/** What the clients start from, once NymphMist has completed it. */
async function seeded(): Promise<void> {
  await mkdir(STATE, { recursive: true });
  await writeFile(SNAPSHOT, JSON.stringify({ ...(await resources(BOOK)), ...(await resources(CALENDAR)) }));
}

// ---------------------------------------------------------------------------
// The checks.

interface Result {
  readonly ok: boolean | undefined;
  readonly text: string;
}
/** The number that a client is to add. */
const ADDED = digits('06 00 00 00 01');
/** What every client may write anew: about the resource, not about the contact or the event. */
const MAINTAINED = new Set(['BEGIN', 'END', 'VERSION', 'PRODID', 'REV', 'CALSCALE', 'DTSTAMP', 'LAST-MODIFIED', 'SEQUENCE', 'CREATED']);

/** What else a client took out or put in, for the record. */
function changes(former: string, now: string, expected: readonly string[]): Result[] {
  const kept = (text: string): string[] => linesOf(text).filter(({ name }) => !MAINTAINED.has(name) && !expected.includes(name)).map((line) => line.text);
  const [before, after] = [kept(former), kept(now)];
  const [lost, gained] = [before.filter((line) => !after.includes(line)), after.filter((line) => !before.includes(line))];
  const version = [former, now].map((text) => values(text, 'VERSION')[0]);
  return [
    ...(version[0] === version[1] ? [] : [{ ok: undefined, text: `rewritten in version ${version[1] ?? '?'}, from ${version[0] ?? '?'}` }]),
    ...(lost.length + gained.length === 0 ? [] : [{ ok: undefined, text: `also ${lost.map((line) => `- ${line}`).concat(gained.map((line) => `+ ${line}`)).join(' | ')}` }]),
  ];
}

/** The month and the day of a birthday without its year, in each of the ways to write one; `undefined` for a whole date. */
function yearless({ value, parameters }: Line): string | undefined {
  const [, month, day] = /^--(\d\d)-?(\d\d)/u.exec(value) ?? [];
  if (month !== undefined && day !== undefined) return `${month}-${day}`;
  const [, year, ofYear, ofMonth] = /^(\d{4})-?(\d\d)-?(\d\d)/u.exec(value) ?? [];
  // 1604 is the year that says that there is none, with the parameter that explains it or without.
  return year !== undefined && (parameters.get('X-APPLE-OMIT-YEAR') ?? '1604') === year ? `${ofYear ?? ''}-${ofMonth ?? ''}` : undefined;
}

function birthday(before: Record<string, string>, now: Record<string, string>, file: string, name: string, day: string): Result[] {
  const [former = '', text] = [before[file], Object.values(now).find((candidate) => values(candidate, 'FN')[0] === name)];
  if (text === undefined) return [{ ok: false, text: `${name} is no longer there` }];
  const added = values(text, 'TEL').some((value) => digits(value) === ADDED);
  const lines = linesOf(text).filter((line) => line.name === 'BDAY');
  const [line] = lines;
  const ok = lines.length === 1 && line !== undefined && yearless(line) === day;
  return [
    { ok: added, text: added ? `${name} has the new number` : `${name} does not have the number 06 00 00 00 01: not added, or not synchronised yet` },
    ...(ok && /^1604/u.test(line.value) && !line.parameters.has('X-APPLE-OMIT-YEAR') ? [{ ok: undefined, text: 'the parameter that says that 1604 is no year was taken out: another program may show that year' }] : []),
    ...(added ? [{ ok, text: `${ok ? 'the birthday still has no year' : 'the birthday is not what it was'}: ${lines.map((one) => one.text).join(' and ') || 'none'}` }, ...changes(former, text, ['TEL', 'BDAY'])] : []),
  ];
}

const people = (text: string): string[] =>
  linesOf(text)
    .filter(({ name }) => name === 'ATTENDEE' || name === 'ORGANIZER')
    .map(({ name, value, parameters }) => `${name === 'ORGANIZER' ? 'organiser ' : ''}${without(value)}${name === 'ORGANIZER' ? '' : ` ${(parameters.get('PARTSTAT') ?? 'NEEDS-ACTION').toLowerCase()}`}`)
    .sort();

function invited(before: Record<string, string>, now: Record<string, string>, summary: string, place: string): Result[] {
  const find = (all: Record<string, string>): string | undefined => Object.values(all).find((text) => values(text, 'SUMMARY')[0] === summary);
  const [former = '', text] = [find(before), find(now)];
  if (text === undefined) return [{ ok: false, text: `"${summary}" is no longer there` }];
  const at = values(text, 'LOCATION')[0] ?? '';
  const moved = at.toLowerCase() === place.toLowerCase();
  const [were, are] = [people(former), people(text)];
  const ok = were.join() === are.join();
  return [
    { ok: moved, text: moved ? `"${summary}" takes place in ${at}` : `"${summary}" has ${at === '' ? 'no place' : `the place "${at}"`}, not "${place}": not typed, or not synchronised yet` },
    ...(moved ? [{ ok, text: ok ? `the people and their answers are as they were: ${are.join(', ')}` : `the people were ${were.join(', ')}; they are now ${are.join(', ') || 'none'}` }, ...changes(former, text, ['LOCATION', 'ATTENDEE', 'ORGANIZER'])] : []),
  ];
}

function answered(before: Record<string, string>, now: Record<string, string>, summary: string): Result[] {
  const [former = '', text] = [before, now].map((all) => Object.values(all).find((candidate) => values(candidate, 'SUMMARY')[0] === summary));
  if (text === undefined) return [{ ok: false, text: `"${summary}" is no longer there` }];
  const alice = people(text).find((person) => person.startsWith('alice@')) ?? 'alice is no longer invited';
  const ok = alice.endsWith(' accepted');
  return [{ ok, text: ok ? `the server has the answer: ${alice}` : `the server has no "Yes" of Alice: ${alice}` }, ...changes(former, text, ['ATTENDEE'])];
}

function merged(now: Record<string, string>): Result[] {
  const cards = Object.values(now).filter((text) => values(text, 'FN')[0] === 'Marie Curie');
  const [marie = ''] = cards;
  const uid = values(marie, 'UID')[0] ?? '';
  const numbers = values(marie, 'TEL').map(digits);
  const whole = [digits('+33 1 00 00 00 06'), digits('06 00 00 00 03')].every((number) => numbers.includes(number)) && values(marie, 'EMAIL').includes('marie@example.org') && values(marie, 'ORG').length === 1;
  const members = values(Object.values(now).find((text) => values(text, 'FN')[0] === 'Physics') ?? '', 'X-ADDRESSBOOKSERVER-MEMBER').map((member) => member.replace(/^urn:uuid:/iu, ''));
  return [
    { ok: cards.length === 1, text: `there ${cards.length === 1 ? 'is one Marie Curie' : `are ${String(cards.length)} contacts named Marie Curie`}` },
    ...(cards.length === 1
      ? [
          { ok: whole, text: whole ? 'she has both numbers, her e-mail address and her institute' : `something is missing: ${linesOf(marie).map((line) => line.text).join(' | ')}` },
          { ok: members.includes(uid) && members.length === 2, text: `the group Physics names ${members.map((member) => (member === uid ? 'her' : member === UID.isaac ? 'Isaac Newton' : `the unknown ${member}`)).join(' and ')}` },
          { ok: undefined, text: `title: ${values(marie, 'TITLE').join(' and ') || 'none'}` },
        ]
      : []),
  ];
}

const STEPS: Readonly<Record<string, { readonly title: string; readonly results: (before: Record<string, string>, now: Record<string, string>) => Result[] }>> = {
  B1: {
    title: 'A number added on the phone, to two contacts whose birthday has no year',
    results: (before, now) => [...birthday(before, now, 'isaac.vcf', 'Isaac Newton', '01-04'), ...birthday(before, now, 'emmy.vcf', 'Emmy Noether', '03-23')],
  },
  B2: {
    title: 'A number added in CardBook, to two contacts whose birthday has no year',
    results: (before, now) => [...birthday(before, now, 'blaise.vcf', 'Blaise Pascal', '06-19'), ...birthday(before, now, 'sofia.vcf', 'Sofia Kovalevskaya', '01-15')],
  },
  I1: { title: 'The place of "Lunch with Lise", changed in Thunderbird', results: (before, now) => invited(before, now, 'Lunch with Lise', 'Room 3') },
  I2: { title: 'The place of "Concert with Lise", changed on the phone', results: (before, now) => invited(before, now, 'Concert with Lise', 'Room 4') },
  I3: { title: 'Yes to "Otto\'s seminar", on the phone', results: (before, now) => answered(before, now, "Otto's seminar") },
  I4: { title: 'Yes to "Otto\'s workshop", in Thunderbird', results: (before, now) => answered(before, now, "Otto's workshop") },
  M1: { title: 'Two contacts named Marie Curie, merged', results: (_, now) => merged(now) },
};

async function check(id: string): Promise<boolean> {
  const step = STEPS[id];
  if (step === undefined) throw new Error(`No check "${id}"; there are ${Object.keys(STEPS).join(', ')}.`);
  const saved = await readFile(SNAPSHOT, 'utf8').catch(() => Promise.reject(new Error(`"${NAME}" is not there: run "${COMMAND} seed" first.`)));
  const results = step.results(JSON.parse(saved) as Record<string, string>, { ...(await resources(BOOK)), ...(await resources(CALENDAR)) });
  console.log(`${id}. ${step.title}`);
  for (const { ok, text } of results) console.log(`  ${ok === undefined ? 'NOTE' : ok ? 'PASS' : 'FAIL'}  ${text}`);
  return results.every(({ ok }) => ok !== false);
}

try {
  const [command, argument] = process.argv.slice(2);
  if (command === 'seed') await seed();
  else if (command === 'seeded') await seeded();
  else if (command === 'check' && argument !== undefined) process.exitCode = (await check(argument)) ? 0 : 1;
  else if (command === 'show') for (const [name, text] of Object.entries({ ...(await resources(BOOK)), ...(await resources(CALENDAR)) })) console.log(`--- ${name}\n${text.trim()}`);
  else throw new Error('Usage: node clients.ts seed | seeded | check STEP | show');
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
