// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The M4 manual acceptance (docs/development/acceptance/m4.md, section 3): seeds the
// three address books of this folder on Radicale, then checks what the
// server holds after each step a person takes in NymphMist, DAVx5 or
// Thunderbird, so that only what needs eyes and hands is left to them.
// Each check compares the server with what the previous check saw: the
// groups (R-DATA-12), the resources written (R-PROTO-37) and, in each card
// NymphMist changed, the lines it had no reason to touch (R-DATA-3).
//
// Shares no code with NymphMist, whose own part is nymphmist.ts, and needs
// nothing but Node.js 22.18 or later, which runs it without a build. m4.sh
// runs it in the image that builds the Compose stack, on its network.
//
// Usage: node m4.ts seed | check STEP | show | dump FOLDER
// Environment:
//   M4_HOME      the address-book home; http://radicale:5232/alice/ by default
//   M4_USER      alice by default
//   M4_PASSWORD  the account's password, required
//   M4_STATE     the folder where each check keeps what it saw, required
//                for seed and check

import { Buffer } from 'node:buffer';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const BOOKS = {
  cards: { file: 'groups-as-cards.vcf', name: 'groups-as-cards', title: 'Groups as cards' },
  categories: { file: 'groups-as-categories.vcf', name: 'groups-as-categories', title: 'Groups as categories' },
  v4: { file: 'vcard4-groups.vcf', name: 'vcard4-groups', title: 'vCard 4.0 groups' },
} as const;
type BookKey = keyof typeof BOOKS;
const BOOK_KEYS = Object.keys(BOOKS) as BookKey[];

/** The checks, in the order of the protocol; `seed` is the state the address books start from. */
const ORDER = ['seed', 'round0', 'G1', 'G2', 'G3', 'G4', 'G5', 'D1', 'D2', 'D3', 'T2', 'C2'] as const;
type StepId = (typeof ORDER)[number];

// ---------------------------------------------------------------------------
// Reading vCards, independently of NymphMist's own code, so that a fault
// there is not repeated here.

interface Line {
  readonly text: string;
  /** Upper case, without the group prefix (`item1.`). */
  readonly name: string;
  readonly value: string;
}

interface Card {
  readonly href: string;
  readonly text: string;
  readonly lines: readonly Line[];
  readonly fn: string;
  /** `group Team` for a group card, the formatted name otherwise. */
  readonly label: string;
  readonly version: string;
  /** The UID as group cards name it: without `urn:uuid:`, in lower case. */
  readonly uid: string | undefined;
  readonly kinds: readonly ('KIND' | 'X-ADDRESSBOOKSERVER-KIND')[];
  readonly memberProperties: readonly string[];
  readonly members: readonly string[];
  readonly categories: readonly string[];
}

function unfold(text: string): string[] {
  const lines: string[] = [];
  for (const raw of text.split(/\r\n|\n|\r/u)) {
    const last = lines.length - 1;
    if ((raw.startsWith(' ') || raw.startsWith('\t')) && last >= 0) lines[last] = `${lines[last] ?? ''}${raw.slice(1)}`;
    else if (raw !== '') lines.push(raw);
  }
  return lines;
}

function parseLine(text: string): Line {
  let quoted = false;
  let colon = -1;
  for (let i = 0; i < text.length && colon === -1; i += 1) {
    if (text[i] === '"') quoted = !quoted;
    else if (text[i] === ':' && !quoted) colon = i;
  }
  const head = colon === -1 ? text : text.slice(0, colon);
  const named = head.split(';', 1)[0] ?? '';
  return { text, name: (named.split('.').pop() ?? '').toUpperCase(), value: colon === -1 ? '' : text.slice(colon + 1) };
}

function unescapeText(value: string): string {
  return value.replace(/\\([\\,;n])/giu, (_match, char: string) => (char === 'n' || char === 'N' ? '\n' : char));
}

/** A list value (CATEGORIES), split on the commas that no backslash escapes. */
function splitList(value: string): string[] {
  const parts: string[] = [];
  let current = '';
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i] ?? '';
    if (char === '\\' && i + 1 < value.length) {
      current += char + (value[i + 1] ?? '');
      i += 1;
    } else if (char === ',') {
      parts.push(current);
      current = '';
    } else current += char;
  }
  parts.push(current);
  return parts.map((part) => unescapeText(part).trim()).filter((part) => part !== '');
}

function memberKey(value: string): string {
  return value.trim().replace(/^urn:uuid:/iu, '').toLowerCase();
}

/** Group names as NymphMist groups them: without case and accents. */
function fold(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
}

function parseCard(href: string, text: string): Card {
  const lines = unfold(text).map(parseLine);
  const values = (name: string) => lines.filter((line) => line.name === name).map((line) => line.value);
  const fn = unescapeText(values('FN')[0] ?? '').trim();
  const kinds = (['KIND', 'X-ADDRESSBOOKSERVER-KIND'] as const).filter((name) => values(name).some((value) => value.trim().toLowerCase() === 'group'));
  const memberProperties = ['MEMBER', 'X-ADDRESSBOOKSERVER-MEMBER'].filter((name) => values(name).length > 0);
  const uid = values('UID')[0];
  return {
    href,
    text,
    lines,
    fn,
    label: kinds.length > 0 ? `group ${fn}` : fn,
    version: values('VERSION')[0]?.trim() ?? '',
    uid: uid === undefined ? undefined : memberKey(uid),
    kinds,
    memberProperties,
    members: [...values('MEMBER'), ...values('X-ADDRESSBOOKSERVER-MEMBER')].map(memberKey),
    categories: values('CATEGORIES').flatMap(splitList),
  };
}

/** The cards of a file, each with its own lines, CRLF-terminated. */
function splitFile(text: string): string[] {
  const cards: string[] = [];
  let current: string[] = [];
  for (const line of text.split(/\r\n|\n|\r/u)) {
    if (line.toUpperCase() === 'BEGIN:VCARD') current = [];
    current.push(line);
    if (line.toUpperCase() === 'END:VCARD') cards.push(`${current.join('\r\n')}\r\n`);
  }
  return cards;
}

// ---------------------------------------------------------------------------
// Groups as the address books hold them.

interface Group {
  readonly name: string;
  /** The labels of the members found; `unknown UID x` for a member no card has. */
  readonly members: readonly string[];
  readonly cards: readonly Card[];
  readonly asCategory: boolean;
}

function groupsOf(cards: readonly Card[]): Map<string, Group> {
  const people = cards.filter((card) => card.kinds.length === 0);
  const byUid = new Map(people.flatMap((card) => (card.uid === undefined ? [] : [[card.uid, card.fn] as const])));
  const found = new Map<string, { name: string; members: Set<string>; cards: Card[]; asCategory: boolean }>();
  const entry = (name: string) => {
    const key = fold(name);
    let group = found.get(key);
    if (group === undefined) {
      group = { name, members: new Set(), cards: [], asCategory: false };
      found.set(key, group);
    }
    return group;
  };
  for (const card of cards.filter((c) => c.kinds.length > 0)) {
    const group = entry(card.fn);
    group.cards.push(card);
    for (const member of card.members) group.members.add(byUid.get(member) ?? `unknown UID ${member}`);
  }
  for (const card of people) {
    for (const category of card.categories) {
      const group = entry(category);
      group.asCategory = true;
      group.members.add(card.fn);
    }
  }
  return new Map([...found].map(([key, group]) => [key, { ...group, members: [...group.members].sort() }]));
}

function describeGroup(group: Group): string {
  const forms = group.cards.map((card) => `${card.kinds.includes('KIND') ? 'KIND:group' : "Apple's group card"} in vCard ${card.version}`);
  if (group.asCategory) forms.push('category');
  return `${group.name} (${forms.join(', ')}): ${group.members.length === 0 ? 'nobody' : group.members.join(', ')}`;
}

// ---------------------------------------------------------------------------
// Radicale.

interface Settings {
  readonly home: URL;
  readonly authorization: string;
  readonly state: string | undefined;
}

function settings(): Settings {
  const user = process.env['M4_USER'] ?? 'alice';
  const password = process.env['M4_PASSWORD'] ?? '';
  if (password === '') throw new Error('M4_PASSWORD is not set.');
  const home = new URL(process.env['M4_HOME'] ?? `http://radicale:5232/${encodeURIComponent(user)}/`);
  return {
    home: home.pathname.endsWith('/') ? home : new URL(`${home.href}/`),
    authorization: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`,
    state: process.env['M4_STATE'],
  };
}

async function request(config: Settings, method: string, url: URL, headers: Record<string, string> = {}, body?: string): Promise<Response> {
  const response = await fetch(url, { method, headers: { Authorization: config.authorization, ...headers }, ...(body === undefined ? {} : { body }) });
  if (response.status === 401) {
    throw new Error('Radicale refused the password (401): M4_PASSWORD is not the password that alice was given at first.');
  }
  return response;
}

async function expectStatus(response: Response, wanted: readonly number[], what: string): Promise<void> {
  if (!wanted.includes(response.status)) {
    const text = (await response.text()).slice(0, 300);
    throw new Error(`${what}: HTTP ${String(response.status)}${text === '' ? '' : `, ${text}`}`);
  }
}

const bookUrl = (config: Settings, key: BookKey) => new URL(`${BOOKS[key].name}/`, config.home);

/** The members of an address book, by href, with their text. */
async function readBook(config: Settings, key: BookKey): Promise<Record<string, string>> {
  const url = bookUrl(config, key);
  const listing = await request(
    config,
    'PROPFIND',
    url,
    { Depth: '1', 'Content-Type': 'application/xml; charset=utf-8' },
    '<?xml version="1.0" encoding="utf-8"?><D:propfind xmlns:D="DAV:"><D:prop><D:getetag/></D:prop></D:propfind>',
  );
  if (listing.status === 404) throw new Error(`The address book ${BOOKS[key].name} does not exist: run "m4.sh seed".`);
  await expectStatus(listing, [207], `Listing ${url.pathname}`);
  const xml = await listing.text();
  const hrefs = [...xml.matchAll(/<(?:[\w-]+:)?href>([^<]*)<\/(?:[\w-]+:)?href>/gu)]
    .map((match) => new URL((match[1] ?? '').replaceAll('&amp;', '&').trim(), url))
    .filter((member) => member.pathname !== url.pathname && !member.pathname.endsWith('/'));
  const cards: Record<string, string> = {};
  for (const member of hrefs.sort((a, b) => a.pathname.localeCompare(b.pathname))) {
    const response = await request(config, 'GET', member, { Accept: 'text/vcard' });
    await expectStatus(response, [200], `Reading ${member.pathname}`);
    cards[member.pathname] = await response.text();
  }
  return cards;
}

type Snapshot = Record<BookKey, Record<string, string>>;

async function readAll(config: Settings): Promise<Snapshot> {
  return { cards: await readBook(config, 'cards'), categories: await readBook(config, 'categories'), v4: await readBook(config, 'v4') };
}

function stateFolder(config: Settings): string {
  if (config.state === undefined || config.state === '') throw new Error('M4_STATE is not set.');
  return config.state;
}

async function saveSnapshot(config: Settings, step: StepId, snapshot: Snapshot): Promise<void> {
  await writeFile(join(stateFolder(config), `${step}.json`), JSON.stringify(snapshot, null, 1));
}

/** The snapshot of the latest check before `step` in the protocol's order, and its name. */
async function previousSnapshot(config: Settings, step: StepId): Promise<{ step: StepId; snapshot: Snapshot; taken: Date }> {
  const folder = stateFolder(config);
  const present = new Set(await readdir(folder));
  for (const earlier of ORDER.slice(0, ORDER.indexOf(step)).reverse()) {
    if (present.has(`${earlier}.json`)) {
      const file = join(folder, `${earlier}.json`);
      return { step: earlier, snapshot: JSON.parse(await readFile(file, 'utf8')) as Snapshot, taken: (await stat(file)).mtime };
    }
  }
  throw new Error('Nothing to compare with: run "m4.sh seed" first.');
}

// ---------------------------------------------------------------------------
// Who wrote: Radicale's log, which m4.sh copies to writes.log before a check.

interface Write {
  readonly at: Date;
  /** The path, percent-decoded as Radicale logs it. */
  readonly path: string;
  /** Such as `DAVx5/4.5.22-ose`; `NymphMist` for these scripts. */
  readonly client: string;
  readonly status: number;
}

function clientName(userAgent: string): string {
  if (userAgent === 'node') return 'NymphMist';
  return /(?:DAVx5|CardBook|Thunderbird)\/[\w.-]+/u.exec(userAgent)?.[0] ?? userAgent;
}

/** The PUT requests of the log with their answers, which the same thread writes on the next line it logs. */
function parseLog(log: string): Write[] {
  const writes: Write[] = [];
  const pending = new Map<string, { path: string; client: string }>();
  for (const line of log.split('\n')) {
    const [, date, time, thread] = /^\[(\S+) (\S+) \+0000\] \[([^\]]*)\]/u.exec(line) ?? [];
    if (date === undefined || time === undefined || thread === undefined) continue;
    const request = /PUT request for '([^']*)' received from .* using '([^']*)'/u.exec(line);
    if (request !== null) {
      pending.set(thread, { path: request[1] ?? '', client: clientName(request[2] ?? '') });
      continue;
    }
    const status = /PUT response status for .*: (\d{3}) /u.exec(line)?.[1];
    const asked = pending.get(thread);
    if (status === undefined || asked === undefined) continue;
    pending.delete(thread);
    writes.push({ at: new Date(`${date}T${time}Z`), ...asked, status: Number(status) });
  }
  return writes;
}

async function readLog(config: Settings): Promise<Write[]> {
  return parseLog(await readFile(join(stateFolder(config), 'writes.log'), 'utf8').catch(() => ''));
}

// ---------------------------------------------------------------------------
// Commands.

async function seed(config: Settings): Promise<void> {
  // A new start: what earlier checks saw no longer applies, but for those
  // of the calendars, which are another review (../m6). The folder itself
  // may be a mount point, which stays.
  const folder = stateFolder(config);
  await mkdir(folder, { recursive: true });
  for (const file of await readdir(folder)) if (file.endsWith('.json') && !file.startsWith('m6-')) await rm(join(folder, file));
  for (const key of BOOK_KEYS) {
    const book = BOOKS[key];
    const url = bookUrl(config, key);
    await expectStatus(await request(config, 'DELETE', url), [200, 204, 404], `Deleting ${url.pathname}`);
    const mkcol =
      '<?xml version="1.0" encoding="utf-8"?>' +
      '<D:mkcol xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:carddav"><D:set><D:prop>' +
      `<D:resourcetype><D:collection/><C:addressbook/></D:resourcetype><D:displayname>${book.title}</D:displayname>` +
      '</D:prop></D:set></D:mkcol>';
    await expectStatus(await request(config, 'MKCOL', url, { 'Content-Type': 'application/xml; charset=utf-8' }, mkcol), [201], `Creating ${url.pathname}`);
    const cards = splitFile(await readFile(new URL(book.file, import.meta.url), 'utf8'));
    for (const text of cards) {
      const card = parseCard('', text);
      const name = (card.uid ?? '').replace(/[^0-9a-z-]/gu, '');
      if (name === '') throw new Error(`A card of ${book.file} has no usable UID.`);
      const target = new URL(`${name}.vcf`, url);
      const put = await request(config, 'PUT', target, { 'Content-Type': 'text/vcard; charset=utf-8', 'If-None-Match': '*' }, text);
      await expectStatus(put, [201], `Writing ${target.pathname}`);
    }
    console.log(`${book.title} (${url.pathname}): ${String(cards.length)} cards.`);
  }
  await saveSnapshot(config, 'seed', await readAll(config));
  console.log('\nNext: let DAVx5 and Thunderbird synchronise, then run "m4.sh check round0".');
}

async function show(config: Settings): Promise<void> {
  const snapshot = await readAll(config);
  for (const key of BOOK_KEYS) {
    const cards = Object.entries(snapshot[key]).map(([href, text]) => parseCard(href, text));
    const groups = [...groupsOf(cards).values()];
    const grouped = new Set(groups.flatMap((group) => group.members));
    const loose = cards.filter((card) => card.kinds.length === 0 && !grouped.has(card.fn)).map((card) => card.fn);
    console.log(`${BOOKS[key].title} (${bookUrl(config, key).pathname}), ${String(cards.length)} cards`);
    for (const group of groups) console.log(`  ${describeGroup(group)}`);
    if (groups.length === 0) console.log('  no group');
    console.log(`  in no group: ${loose.length === 0 ? 'nobody' : loose.join(', ')}`);
  }
}

async function dump(config: Settings, folder: string): Promise<void> {
  const snapshot = await readAll(config);
  for (const key of BOOK_KEYS) {
    const target = join(folder, BOOKS[key].name);
    await mkdir(target, { recursive: true });
    for (const [href, text] of Object.entries(snapshot[key])) {
      const name = (decodeURIComponent(href.split('/').pop() ?? '') || 'card').replace(/[^\w.-]/gu, '_');
      await writeFile(join(target, name), text);
    }
  }
}

// ---------------------------------------------------------------------------
// The checks.

type Verdict = 'pass' | 'fail' | 'note';
interface Result {
  readonly verdict: Verdict;
  readonly text: string;
}

/** What a check looks at: the state now and the state the previous check saw. */
class World {
  readonly now: Record<BookKey, Card[]>;
  readonly before: Record<BookKey, Card[]>;
  /** The writes the server's log shows, oldest first, and when the previous check looked. */
  readonly log: readonly Write[];
  readonly since: Date;

  constructor(now: Snapshot, before: Snapshot, log: readonly Write[], since: Date) {
    this.log = log;
    this.since = since;
    const cards = (snapshot: Snapshot, key: BookKey) => Object.entries(snapshot[key]).map(([href, text]) => parseCard(href, text));
    this.now = { cards: cards(now, 'cards'), categories: cards(now, 'categories'), v4: cards(now, 'v4') };
    this.before = { cards: cards(before, 'cards'), categories: cards(before, 'categories'), v4: cards(before, 'v4') };
  }

  group(key: BookKey, name: string): Group | undefined {
    return groupsOf(this.now[key]).get(fold(name));
  }

  person(key: BookKey, name: string, when: 'now' | 'before' = 'now'): Card | undefined {
    return this[when][key].find((card) => card.kinds.length === 0 && card.fn === name);
  }

  /** The resources added, changed and removed since the previous check, as `book: label (change)`. */
  writes(): string[] {
    return BOOK_KEYS.flatMap((key) => {
      const before = new Map(this.before[key].map((card) => [card.href, card]));
      const now = new Map(this.now[key].map((card) => [card.href, card]));
      const changes: string[] = [];
      for (const [href, card] of now) {
        const old = before.get(href);
        if (old === undefined) changes.push(`${BOOKS[key].title}: ${card.label} (new)`);
        else if (old.text !== card.text) changes.push(`${BOOKS[key].title}: ${card.label} (changed)`);
      }
      for (const [href, card] of before) if (!now.has(href)) changes.push(`${BOOKS[key].title}: ${card.label} (deleted)`);
      return changes;
    });
  }
}

const pass = (text: string): Result => ({ verdict: 'pass', text });
const fail = (text: string): Result => ({ verdict: 'fail', text });
const note = (text: string): Result => ({ verdict: 'note', text });
const check = (ok: boolean, text: string, failure = text): Result => (ok ? pass(text) : fail(failure));

function members(world: World, key: BookKey, name: string, expected: readonly string[]): Result {
  const group = world.group(key, name);
  const wanted = [...expected].sort();
  const text = `${name}: ${wanted.join(', ')}`;
  if (group === undefined) return fail(`${text} - expected, but there is no group ${name} in ${BOOKS[key].title}`);
  return check(group.members.join('|') === wanted.join('|'), text, `${text} - expected, found ${group.members.length === 0 ? 'nobody' : group.members.join(', ')}`);
}

function onlyGroups(world: World, key: BookKey, names: readonly string[]): Result {
  const found = [...groupsOf(world.now[key]).values()].map((group) => group.name).sort();
  const text = `${BOOKS[key].title} holds the groups ${names.join(', ')} and no other`;
  return check(found.map(fold).join('|') === [...names].map(fold).sort().join('|'), text, `${text} - found ${found.join(', ') || 'none'}`);
}

function inNoGroup(world: World, key: BookKey, person: string): Result {
  const holding = [...groupsOf(world.now[key]).values()].filter((group) => group.members.includes(person)).map((group) => group.name);
  return check(holding.length === 0, `${person} is in no group`, `${person} is in no group - expected, found in ${holding.join(', ')}`);
}

/** The group is a card of one model, in the version of the address book (R-DATA-12), and no category. */
function heldAs(world: World, key: BookKey, name: string, form: 'apple' | 'kind' | 'category'): Result {
  const group = world.group(key, name);
  if (group === undefined) return fail(`${name} is not there`);
  const want = {
    apple: { kinds: 'X-ADDRESSBOOKSERVER-KIND', members: 'X-ADDRESSBOOKSERVER-MEMBER', version: '3.0', text: "Apple's group card (X-ADDRESSBOOKSERVER-KIND and -MEMBER) in vCard 3.0" },
    kind: { kinds: 'KIND', members: 'MEMBER', version: '4.0', text: 'a KIND:group card with MEMBER, in vCard 4.0' },
    category: { kinds: '', members: '', version: '', text: 'a category of its members, without group card' },
  }[form];
  const text = `${name} is written as ${want.text}, the model the address book already uses (R-DATA-12)`;
  if (form === 'category') return check(group.asCategory && group.cards.length === 0, text, `${text} - found ${describeGroup(group)}`);
  const card = group.cards[0];
  const ok =
    !group.asCategory &&
    group.cards.length === 1 &&
    card !== undefined &&
    card.version === want.version &&
    card.kinds.join() === want.kinds &&
    card.memberProperties.join() === want.members;
  return check(ok, text, `${text} - found ${describeGroup(group)}${card === undefined ? '' : `, markers ${card.kinds.join(' ') || 'none'}, members in ${card.memberProperties.join(' ') || 'nothing'}`}`);
}

/** Exactly the resources listed were written since the previous check (R-PROTO-37). */
function wrote(world: World, expected: readonly string[]): Result {
  const found = world.writes().sort();
  const wanted = [...expected].sort();
  const text = `Written since the previous check: ${wanted.join('; ')}; nothing else (R-PROTO-37)`;
  return check(found.join('|') === wanted.join('|'), text, `${text} - found ${found.join('; ') || 'nothing'}`);
}

/** How a group is held, for information. */
function groupNote(world: World, key: BookKey, name: string): Result {
  const group = world.group(key, name);
  return note(group === undefined ? `There is no group ${name}` : describeGroup(group));
}

/** What other clients wrote, for information. */
function wroteNote(world: World): Result {
  const found = world.writes();
  return note(`Written since the previous check: ${found.length === 0 ? 'nothing' : found.join('; ')}`);
}

/** Every line of the card's previous version is still there, but those of the properties named, REV and PRODID (R-DATA-3, R-DATA-9). */
function kept(world: World, key: BookKey, label: string, edited: readonly string[]): Result {
  const now = world.now[key].find((card) => card.label === label);
  const before = world.before[key].find((card) => card.label === label);
  if (now === undefined || before === undefined) return fail(`${label} keeps its other lines - the card is missing`);
  const free = new Set([...edited, 'REV', 'PRODID']);
  const present = new Set(now.lines.map((line) => line.text));
  const lost = before.lines.filter((line) => !free.has(line.name) && !present.has(line.text)).map((line) => line.text);
  const text = `${label} keeps every line but its ${edited.join(', ')}, REV and PRODID (R-DATA-3)`;
  return check(lost.length === 0, text, `${text} - lost: ${lost.join(' | ')}`);
}

/** The lines of the card's previous version that another client dropped or changed, for information. */
function rewritten(world: World, key: BookKey, person: string): Result {
  const now = world.person(key, person);
  const before = world.person(key, person, 'before');
  if (now === undefined || before === undefined) return note(`${person}: the card is missing`);
  const present = new Set(now.lines.map((line) => line.text));
  const lost = before.lines.filter((line) => !present.has(line.text)).map((line) => line.text);
  return note(`${person}: lines of the previous version no longer there: ${lost.length === 0 ? 'none' : lost.join(' | ')}`);
}

function property(world: World, key: BookKey, person: string, name: string, expected?: string): Result {
  const values = world.person(key, person)?.lines.filter((line) => line.name === name).map((line) => line.value) ?? [];
  if (expected === undefined) return check(values.length > 0, `${person} has a ${name}`, `${person} has a ${name} - expected, found none`);
  return check(values.length === 1 && values[0] === expected, `${person}'s ${name} is ${expected}`, `${person}'s ${name} is ${expected} - expected, found ${values.join(', ') || 'none'}`);
}

/** The card's last accepted write came from the client the step is about. */
function writtenBy(world: World, key: BookKey, label: string, client: string): Result {
  const card = world.now[key].find((c) => c.label === label);
  const text = `${label} was last written by ${client}, says the server's log`;
  if (card === undefined) return fail(`${text} - the card is missing`);
  // The seed itself writes: a log without any write was not read.
  if (world.log.length === 0) return note(`${label}: the server's log could not be read, so the client that wrote it is not checked`);
  const last = world.log.filter((write) => write.path === decodeURIComponent(card.href) && write.status < 300).at(-1);
  if (last === undefined) return fail(`${text} - expected, but the log shows no write of it`);
  return check(last.client.startsWith(`${client}/`), `${text} (${last.client})`, `${text} - expected, found ${last.client}`);
}

/** The writes the server refused since the previous check: a client may drop the edit without telling (DAVx5 does). */
function refused(world: World): Result[] {
  const cards = new Map(BOOK_KEYS.flatMap((key) => world.now[key].map((card) => [decodeURIComponent(card.href), `${BOOKS[key].title}: ${card.label}`] as const)));
  const found = new Map<string, number>();
  for (const write of world.log) {
    // The log has whole seconds.
    if (write.status < 400 || write.at.getTime() < Math.floor(world.since.getTime() / 1000) * 1000) continue;
    const text = `${cards.get(write.path) ?? write.path}, from ${write.client}, with ${String(write.status)}`;
    found.set(text, (found.get(text) ?? 0) + 1);
  }
  return [...found].map(([text, times]) => note(`Refused by the server since the previous check: ${text}${times > 1 ? ` (${String(times)} times)` : ''}`));
}

/** The UID is the bare UUID, declared as text in vCard 4.0 (R-DATA-5, ADR 0017). */
function bareUid(world: World, key: BookKey, label: string): Result {
  const line = world.now[key].find((card) => card.label === label)?.lines.find((l) => l.name === 'UID')?.text;
  const text = `${label} carries a bare UUID, declared as text (R-DATA-5)`;
  return check(line !== undefined && /^UID;VALUE=text:[0-9a-f-]{36}$/iu.test(line), text, `${text} - found ${line ?? 'no UID'}`);
}

function sameUid(world: World, key: BookKey, person: string): Result {
  const now = world.person(key, person)?.uid;
  return check(now !== undefined && now === world.person(key, person, 'before')?.uid, `${person} keeps the UID group cards name`, `${person} keeps the UID group cards name - found ${now ?? 'no UID'}`);
}

interface Step {
  readonly id: Exclude<StepId, 'seed'>;
  readonly title: string;
  readonly results: (world: World) => Result[];
  /** What to look at in DAVx5 once the server holds what it should. */
  readonly look?: string;
}

const STEPS: readonly Step[] = [
  {
    id: 'round0',
    title: 'Round 0: DAVx5 and Thunderbird synchronised; nobody edited anything',
    results: (w) => [
      members(w, 'cards', 'Team', ['Ada Lovelace']),
      onlyGroups(w, 'cards', ['Team']),
      members(w, 'categories', 'Family', ['Émilie du Châtelet']),
      onlyGroups(w, 'categories', ['Family']),
      members(w, 'v4', 'Lab', ['Marie Curie']),
      onlyGroups(w, 'v4', ['Lab']),
      wroteNote(w),
    ],
    look: 'in the contacts app, Team (Ada Lovelace) and Lab (Marie Curie) in the account "alice cards", Family (Émilie du Châtelet) in "alice categories".',
  },
  {
    id: 'G1',
    title: 'G1, in NymphMist, "Groups as cards": Grace Hopper joins Team, Alan Turing joins a new group Friends, Ada Lovelace leaves Team',
    results: (w) => [
      members(w, 'cards', 'Team', ['Grace Hopper']),
      members(w, 'cards', 'Friends', ['Alan Turing']),
      inNoGroup(w, 'cards', 'Ada Lovelace'),
      heldAs(w, 'cards', 'Friends', 'apple'),
      wrote(w, ['Groups as cards: group Team (changed)', 'Groups as cards: group Friends (new)']),
      kept(w, 'cards', 'group Team', ['X-ADDRESSBOOKSERVER-MEMBER']),
    ],
    look: 'in "alice cards", Team shows Grace Hopper, Friends shows Alan Turing, Ada Lovelace has no label.',
  },
  {
    id: 'G2',
    title: 'G2, in NymphMist, "Groups as categories": Sophie Germain joins Family, Emmy Noether joins a new group Neighbours, Émilie du Châtelet leaves Family',
    results: (w) => [
      members(w, 'categories', 'Family', ['Sophie Germain']),
      members(w, 'categories', 'Neighbours', ['Emmy Noether']),
      inNoGroup(w, 'categories', 'Émilie du Châtelet'),
      heldAs(w, 'categories', 'Neighbours', 'category'),
      wrote(w, [
        'Groups as categories: Émilie du Châtelet (changed)',
        'Groups as categories: Sophie Germain (changed)',
        'Groups as categories: Emmy Noether (changed)',
      ]),
      kept(w, 'categories', 'Émilie du Châtelet', ['CATEGORIES']),
      kept(w, 'categories', 'Sophie Germain', ['CATEGORIES']),
      kept(w, 'categories', 'Emmy Noether', ['CATEGORIES']),
    ],
    look: 'in "alice categories", Family shows Sophie Germain, Neighbours shows Emmy Noether, Émilie du Châtelet has no label.',
  },
  {
    id: 'G3',
    title: 'G3, in NymphMist, "vCard 4.0 groups": Lise Meitner joins Lab, Rosalind Franklin joins a new group Physics, Marie Curie leaves Lab',
    results: (w) => [
      members(w, 'v4', 'Lab', ['Lise Meitner']),
      members(w, 'v4', 'Physics', ['Rosalind Franklin']),
      inNoGroup(w, 'v4', 'Marie Curie'),
      heldAs(w, 'v4', 'Physics', 'kind'),
      bareUid(w, 'v4', 'group Physics'),
      wrote(w, ['vCard 4.0 groups: group Lab (changed)', 'vCard 4.0 groups: group Physics (new)']),
      kept(w, 'v4', 'group Lab', ['MEMBER']),
    ],
    look: 'in "alice cards", ideally Lab shows Lise Meitner, Physics shows Rosalind Franklin and Marie Curie has no label; note what it shows (exploratory: Radicale offers vCard 3.0 only, so DAVx5 may look for Apple\'s fields).',
  },
  {
    id: 'G4',
    title: "G4, in NymphMist, \"Groups as cards\": Grace Hopper's e-mail address becomes grace.hopper@example.org",
    results: (w) => [
      property(w, 'cards', 'Grace Hopper', 'EMAIL', 'grace.hopper@example.org'),
      members(w, 'cards', 'Team', ['Grace Hopper']),
      wrote(w, ['Groups as cards: Grace Hopper (changed)']),
      kept(w, 'cards', 'Grace Hopper', ['EMAIL']),
    ],
    look: 'in "alice cards", Grace Hopper shows the new address and is still in Team.',
  },
  {
    id: 'G5',
    title: 'G5, in NymphMist, "vCard 4.0 groups": Chien-Shiung Wu and Maria Goeppert Mayer are created in vCard 4.0 and join Physics',
    results: (w) => [
      members(w, 'v4', 'Physics', ['Rosalind Franklin', 'Chien-Shiung Wu', 'Maria Goeppert Mayer']),
      bareUid(w, 'v4', 'Chien-Shiung Wu'),
      bareUid(w, 'v4', 'Maria Goeppert Mayer'),
      wrote(w, ['vCard 4.0 groups: Chien-Shiung Wu (new)', 'vCard 4.0 groups: Maria Goeppert Mayer (new)', 'vCard 4.0 groups: group Physics (changed)']),
      kept(w, 'v4', 'group Physics', ['MEMBER']),
    ],
    look: 'in "alice cards", Physics shows Rosalind Franklin, Chien-Shiung Wu and Maria Goeppert Mayer.',
  },
  {
    id: 'D1',
    title: 'D1, in the contacts app, account "alice cards": Ada Lovelace joins Friends',
    results: (w) => [members(w, 'cards', 'Friends', ['Alan Turing', 'Ada Lovelace']), writtenBy(w, 'cards', 'group Friends', 'DAVx5'), groupNote(w, 'cards', 'Friends'), wroteNote(w)],
  },
  {
    id: 'D2',
    title: 'D2, in the contacts app, account "alice categories": Émilie du Châtelet joins Neighbours',
    results: (w) => [
      members(w, 'categories', 'Neighbours', ['Emmy Noether', 'Émilie du Châtelet']),
      writtenBy(w, 'categories', 'Émilie du Châtelet', 'DAVx5'),
      groupNote(w, 'categories', 'Neighbours'),
      wroteNote(w),
    ],
  },
  {
    id: 'D3',
    title: 'D3, in the contacts app, account "alice cards": a telephone number added to Chien-Shiung Wu',
    results: (w) => [
      property(w, 'v4', 'Chien-Shiung Wu', 'TEL'),
      sameUid(w, 'v4', 'Chien-Shiung Wu'),
      writtenBy(w, 'v4', 'Chien-Shiung Wu', 'DAVx5'),
      members(w, 'v4', 'Physics', ['Rosalind Franklin', 'Chien-Shiung Wu', 'Maria Goeppert Mayer']),
      groupNote(w, 'v4', 'Physics'),
      rewritten(w, 'v4', 'Chien-Shiung Wu'),
      wroteNote(w),
    ],
  },
  {
    id: 'T2',
    title: 'T2, in Thunderbird: a telephone number added to Sophie Germain and to Lise Meitner',
    results: (w) => [
      property(w, 'categories', 'Sophie Germain', 'TEL'),
      members(w, 'categories', 'Family', ['Sophie Germain']),
      property(w, 'v4', 'Lise Meitner', 'TEL'),
      sameUid(w, 'v4', 'Lise Meitner'),
      members(w, 'v4', 'Lab', ['Lise Meitner']),
      rewritten(w, 'categories', 'Sophie Germain'),
      rewritten(w, 'v4', 'Lise Meitner'),
      wroteNote(w),
    ],
  },
  {
    id: 'C2',
    title: 'C2, in CardBook: a telephone number added to Maria Goeppert Mayer',
    results: (w) => [
      property(w, 'v4', 'Maria Goeppert Mayer', 'TEL'),
      sameUid(w, 'v4', 'Maria Goeppert Mayer'),
      writtenBy(w, 'v4', 'Maria Goeppert Mayer', 'CardBook'),
      groupNote(w, 'v4', 'Physics'),
      rewritten(w, 'v4', 'Maria Goeppert Mayer'),
      wroteNote(w),
    ],
  },
];

async function runCheck(config: Settings, id: string): Promise<boolean> {
  const step = STEPS.find((s) => s.id.toLowerCase() === id.toLowerCase());
  if (step === undefined) {
    if (/^(?:T1|C1)$/iu.test(id)) {
      console.log(`${id.toUpperCase()} is looked at, not checked: "m4.sh show" prints what the server holds, to compare with what the client shows.`);
      return true;
    }
    throw new Error(`No step "${id}"; the steps are ${STEPS.map((s) => s.id).join(', ')}.`);
  }
  const previous = await previousSnapshot(config, step.id);
  const now = await readAll(config);
  const world = new World(now, previous.snapshot, await readLog(config), previous.taken);
  const results = [...step.results(world), ...refused(world)];
  await saveSnapshot(config, step.id, now);
  console.log(`${step.title}.`);
  console.log(`Compared with what "${previous.step === 'seed' ? 'm4.sh seed' : `m4.sh check ${previous.step}`}" saw.`);
  for (const result of results) console.log(`  ${result.verdict.toUpperCase().padEnd(4)}  ${result.text}`);
  const failed = results.filter((result) => result.verdict === 'fail').length;
  if (failed === 0) {
    console.log(`  => ${step.id}: the server holds what it should.`);
    if (step.look !== undefined) console.log(`  Now look: ${step.look}`);
    return true;
  }
  console.log(`  => ${step.id}: ${String(failed)} check${failed === 1 ? '' : 's'} failed. Record "Fail" with the lines above, and save the cards with "m4.sh dump".`);
  return false;
}

async function main(): Promise<number> {
  const [command, argument] = process.argv.slice(2);
  const config = settings();
  switch (command) {
    case 'seed':
      await seed(config);
      return 0;
    case 'check':
      if (argument === undefined) throw new Error(`"check" needs a step: ${STEPS.map((s) => s.id).join(', ')}.`);
      return (await runCheck(config, argument)) ? 0 : 1;
    case 'show':
      await show(config);
      return 0;
    case 'dump':
      if (argument === undefined) throw new Error('"dump" needs a folder.');
      await dump(config, argument);
      return 0;
    default:
      throw new Error('Usage: node m4.ts seed | check STEP | show | dump FOLDER');
  }
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
  },
);
