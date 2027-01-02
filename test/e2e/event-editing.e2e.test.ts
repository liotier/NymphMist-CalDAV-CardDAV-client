// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M6b and M6c: creating and changing events in the browser, against the reference
// deployment. An event is created with its time zone and reminders
// (R-DATA-9, R-DATA-27, R-DATA-31); an edit leaves the lines it did not touch
// as they were (R-DATA-3); a series is changed, copied and deleted by one
// occurrence, from one on, or whole (R-DATA-25, R-DATA-26); an event is moved
// to another calendar (R-PROTO-34); what someone else changed meanwhile is
// merged or settled by the user's explicit choice (R-UX-3 to R-UX-7); the
// user is told whom the server tells (R-PROTO-38); events are moved and
// made longer in the views, by the pointer and by the keyboard (5.1,
// R-UX-10); calendars are created, changed and deleted, tasks and journal
// entries only as the user agrees (R-PROTO-40, R-PROTO-43); a resource that also holds a task is never written (R-DATA-22); leaving with unsaved changes asks
// first (5.4). Nothing breaks the content security policy (R-SEC-10).
//
// The account "fiona" gets fresh calendars before each test. Each test signs
// in within its own browser context, so that its storage starts empty.

import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dav, elementTexts, escapeXml, hrefs } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { screenProblems } from './accessibility.js';
import { refreshed } from './contact-helpers.js';
import {
  button, choose, chord, daySpot, dialogButtons, dialogText, drag, editorOpen, editorText, entries, entryCount, entrySpot, field, focused, focusEntry, giveNewEvent, goTo, notice, noticeText, openEvent, pick, press, retype, values, viewStatus,
  withLookups,
} from './event-helpers.js';
import { breakDatabase, browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { listButton, listDialog, listed, listName, listNotice } from './list-helpers.js';
import { applicationUrl, fromAccount, hold, multistatus, prepare, propstat, submitForm, WRITE_METHODS, type Interception } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const fiona = (() => {
  const found = server.accounts.find((a) => a.user === 'fiona');
  if (found === undefined) throw new Error('No account fiona.');
  return found;
})();
const WORK = `${server.origin}${fiona.calendarHome}work/`;
const HOME = `${server.origin}${fiona.calendarHome}home/`;
const REVIEW = `${WORK}event-single.ics`;
const STAND_UP = `${WORK}event-recurring.ics`;

async function removeCalendar(url: string): Promise<void> {
  // Radicale 3.9 answers 500, not 404, to the DELETE of a collection that does not exist: look first.
  const found = await dav(url, { method: 'PROPFIND', credentials: fiona, headers: { Depth: '0' } });
  if (found.status === 404) return;
  const removed = await dav(url, { method: 'DELETE', credentials: fiona });
  if (removed.status !== 200 && removed.status !== 204) throw new Error(`DELETE ${url}: HTTP ${String(removed.status)}`);
}

/** Two fresh calendars: "Work", with a single event and a series one of whose occurrences was moved, and "Home", empty. */
async function resetCalendars(): Promise<void> {
  await Promise.all([removeCalendar(WORK), removeCalendar(HOME)]);
  await seedAccount({ origin: server.origin, calendarHome: fiona.calendarHome, addressbookHome: fiona.addressbookHome, credentials: fiona }, [
    { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT', 'VTODO'], items: ['event-single.ics', 'event-recurring.ics'] },
    { name: 'home', kind: 'calendar', displayName: 'Home', color: '#2E7D32', components: ['VEVENT', 'VTODO'], items: [] },
  ]);
}

interface ServerCopy {
  readonly status: number;
  readonly text: string;
  readonly etag: string | null;
}

async function onServer(url: string): Promise<ServerCopy> {
  const response = await dav(url, { method: 'GET', credentials: fiona });
  return { status: response.status, text: await response.text(), etag: response.headers.get('etag') };
}

/** Puts an object as another client would: under its entity tag when it exists. */
async function put(url: string, text: string): Promise<void> {
  const { etag } = await onServer(url);
  const response = await dav(url, {
    method: 'PUT',
    credentials: fiona,
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', ...(etag === null ? { 'If-None-Match': '*' } : { 'If-Match': etag }) },
    body: text,
  });
  if (response.status !== 204 && response.status !== 201) throw new Error(`PUT ${url}: HTTP ${String(response.status)} ${await response.text()}`);
}

/** Another client's edit: the server's text with a passage replaced. */
async function otherClient(url: string, from: string, to: string): Promise<void> {
  const { text } = await onServer(url);
  if (!text.includes(from)) throw new Error(`The stored text has no "${from}": ${text}`);
  await put(url, text.replace(from, to));
}

/** The calendars of the account, as the server lists them. */
async function homeCalendars(): Promise<{ readonly url: string; readonly name: string | undefined; readonly color: string | undefined; readonly components: string[] }[]> {
  const listing = await dav(`${server.origin}${fiona.calendarHome}`, {
    method: 'PROPFIND',
    credentials: fiona,
    headers: { Depth: '1' },
    body:
      '<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:i="http://apple.com/ns/ical/">' +
      '<d:prop><d:resourcetype/><d:displayname/><i:calendar-color/><c:supported-calendar-component-set/></d:prop></d:propfind>',
  });
  const responses = (await listing.text()).split(/<(?:[A-Za-z][\w.-]*:)?response[\s>]/u).slice(1);
  return responses.flatMap((chunk) => {
    const href = hrefs(chunk)[0];
    if (href === undefined || !/<(?:[A-Za-z][\w.-]*:)?calendar\s*\/>/u.test(chunk)) return [];
    return [
      {
        url: new URL(href, server.origin).href,
        name: elementTexts(chunk, 'displayname')[0],
        color: elementTexts(chunk, 'calendar-color')[0],
        components: [...chunk.matchAll(/comp name="(\w+)"/gu)].map((match) => match[1] ?? ''),
      },
    ];
  });
}

/** The objects of a calendar, as the server holds them. */
async function contents(calendar: string): Promise<string[]> {
  const listing = await dav(calendar, {
    method: 'PROPFIND',
    credentials: fiona,
    headers: { Depth: '1' },
    body: '<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:getetag/></d:prop></d:propfind>',
  });
  const members = hrefs(await listing.text()).filter((href) => href.endsWith('.ics'));
  return Promise.all(members.map(async (href) => (await onServer(new URL(href, server.origin).href)).text));
}

const unfold = (text: string): string[] =>
  text
    .replaceAll(/\r\n[ \t]/gu, '')
    .split('\r\n')
    .filter((line) => line !== '');

/** The lines of the events of an object, one list each. */
function events(text: string): string[][] {
  const found: string[][] = [];
  let current: string[] | undefined;
  for (const line of unfold(text)) {
    if (line === 'BEGIN:VEVENT') current = [];
    else if (line === 'END:VEVENT' && current !== undefined) {
      found.push(current);
      current = undefined;
    } else current?.push(line);
  }
  return found;
}

const OVERRIDE = 'RECURRENCE-ID;TZID=Europe/Paris:20261218T093000';

/** The lines of an object but those that a save maintains (R-DATA-9): what an edit must leave as it is. */
const untouched = (text: string, ...changed: string[]): string[] => unfold(text).filter((line) => !/^(?:PRODID|DTSTAMP|LAST-MODIFIED|SEQUENCE|CREATED)[;:]/u.test(line) && !changed.includes(line));

const simpleEvent = (uid: string, ...lines: string[]): string =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Another client//EN', 'BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20261201T090000Z', ...lines, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');

const INVITATION = `${WORK}invited.ics`;
const ORGANISED = ['ORGANIZER;CN=Fiona:mailto:fiona@example.org', 'ATTENDEE;CN=Fiona;PARTSTAT=ACCEPTED:mailto:fiona@example.org', 'ATTENDEE;CN=Gus;PARTSTAT=NEEDS-ACTION:mailto:gus@example.org'];
const INVITED = ['ORGANIZER;CN=Gus:mailto:gus@example.org', 'ATTENDEE;CN=Fiona;PARTSTAT=NEEDS-ACTION:mailto:fiona@example.org', 'ATTENDEE;CN=Gus;PARTSTAT=ACCEPTED:mailto:gus@example.org'];

/** Two events with other people: one that fiona organises, one that she is invited to. */
async function invite(): Promise<void> {
  await put(`${WORK}organised.ics`, simpleEvent('organised@nymphmist.test', 'DTSTART:20261209T100000Z', 'DTEND:20261209T110000Z', 'SUMMARY:Organised', ...ORGANISED));
  await put(INVITATION, simpleEvent('invited@nymphmist.test', 'DTSTART:20261210T100000Z', 'DTEND:20261210T110000Z', 'SUMMARY:Invited', ...INVITED));
}

/** Radicale schedules nothing and knows no address of its users: a server that does is imitated. */
const schedulingServer: Interception = {
  dav: (method, path, depth) =>
    method === 'OPTIONS'
      ? { status: 200, headers: { DAV: '1, 3, calendar-access, addressbook, calendar-auto-schedule' } }
      : method === 'PROPFIND' && path === fiona.calendarHome && depth === '0'
        ? multistatus(
            propstat(
              fiona.calendarHome,
              `<d:current-user-principal><d:href>${fiona.calendarHome}</d:href></d:current-user-principal><c:calendar-home-set><d:href>${fiona.calendarHome}</d:href></c:calendar-home-set>` +
                `<card:addressbook-home-set><d:href>${fiona.addressbookHome}</d:href></card:addressbook-home-set>` +
                '<c:calendar-user-address-set><d:href>mailto:fiona@example.org</d:href></c:calendar-user-address-set>',
            ),
          )
        : undefined,
};

interface Started {
  readonly context: BrowserContext;
  readonly page: Page;
  readonly errors: readonly string[];
  readonly methods: string[];
}

describe.each(targets)('$label', (target) => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launch(target, { timeZone: 'Europe/Paris' });
  });
  afterAll(async () => {
    await browser.close();
  });
  beforeEach(async () => {
    await resetCalendars();
  });

  /** Signs fiona in, with December 2026 shown and the refresh over. */
  async function start(interception?: Interception): Promise<Started> {
    const context = await browser.createBrowserContext();
    const methods: string[] = [];
    const { page, errors } = await openApplication(context, applicationUrl, {
      prepare: async (opened) => {
        await withLookups(opened);
        await opened.setViewport({ width: 1400, height: 900 });
        await prepare(methods, interception)(opened);
      },
    });
    await submitForm(page, { username: fiona.user, password: fiona.password });
    await goTo(page, '2026-12-15');
    await refreshed(page);
    return { context, page, errors, methods };
  }

  async function finish({ context, page, errors }: Started): Promise<void> {
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
    await context.close();
  }

  const writes = ({ methods }: Started): string[] => methods.filter((method) => WRITE_METHODS.has(method));

  /** Opens an entry and what a button of its dialog starts. */
  async function act(page: Page, action: string, ...entry: string[]): Promise<void> {
    await openEvent(page, ...entry);
    await press(page, action, 'calendar');
  }

  async function edit(page: Page, scope: string | undefined, ...entry: string[]): Promise<void> {
    await act(page, 'Edit', ...entry);
    if (scope !== undefined) await press(page, scope, 'calendar');
    await editorOpen(page, true);
  }

  it('creates an event with its time zone, a repetition and a reminder (R-PROTO-30, R-DATA-9, R-DATA-27, R-DATA-31)', async () => {
    const started = await start();
    const { page } = started;
    await press(page, 'New event', 'calendar');
    await editorOpen(page, true);
    expect(await editorText(page, 'h2')).toBe('New event');
    // The day shown, at the start of the working day, in the zone of the browser.
    expect(await values(page, 'Calendar', 'Title', 'Start date', 'End date', 'Time zone', 'Repeats')).toEqual({
      Calendar: 'Home', Title: '', 'Start date': '2026-12-15', 'End date': '2026-12-15', 'Time zone': 'Europe/Paris', Repeats: 'Does not repeat',
    });
    expect(await focused(page)).toBe('input summary');
    // The fields write the date as the browser does; under them, it is as in the views. Nobody needs the zone here.
    expect(await editorText(page, '.when')).toMatch(/^Tue,? 15 December 2026, \d\d:00–\d\d:00$/u);
    const folded = () => page.$eval('nm-shell >>> nm-calendar >>> nm-event-editor >>> details.zones', (details) => !details.open);
    expect(await folded()).toBe(true);
    // In a smaller window, what is beside the days gives way to the form.
    const beside = () => page.$eval('nm-shell >>> nm-collection-list', (list) => list.checkVisibility());
    await expect.poll(beside).toBe(false);
    await page.setViewport({ width: 1500, height: 900 });
    await expect.poll(beside).toBe(true);
    await page.setViewport({ width: 1400, height: 900 });
    await page.keyboard.type('Choir');
    await choose(page, 'Start time', '19:00');
    await choose(page, 'End time', '21:15');
    // The end follows the start, so that the event keeps its length.
    await choose(page, 'Start date', '2026-12-17');
    expect(await values(page, 'End date')).toEqual({ 'End date': '2026-12-17' });
    await choose(page, 'Repeats', 'WEEKLY');
    await choose(page, 'Ends', 'count');
    await retype(page, 'Number of times', '3');
    await press(page, 'Add a reminder');
    await retype(page, 'How long', '2');
    await choose(page, 'Unit', 'hours');
    await retype(page, 'Place', 'Salle des fêtes, Orléans');
    await press(page, 'Save');
    await notice(page, 'The event was created in Home.');
    await editorOpen(page, false);
    await entryCount(page, 'Choir', 3);
    expect(await focused(page)).toContain('Choir');

    const [stored = '', ...others] = await contents(HOME);
    expect(others).toEqual([]);
    const [event = []] = events(stored);
    expect(event).toEqual(
      expect.arrayContaining([
        'SUMMARY:Choir',
        'DTSTART;TZID=Europe/Paris:20261217T190000',
        'DTEND;TZID=Europe/Paris:20261217T211500',
        expect.stringMatching(/^RRULE:FREQ=WEEKLY;(?=.*COUNT=3)(?=.*BYDAY=TH)/u),
        'LOCATION:Salle des fêtes\\, Orléans',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'TRIGGER:-PT2H',
        expect.stringMatching(/^UID:[0-9a-f-]{36}$/u),
        expect.stringMatching(/^DTSTAMP:\d{8}T\d{6}Z$/u),
        expect.stringMatching(/^CREATED:\d{8}T\d{6}Z$/u),
        expect.stringMatching(/^LAST-MODIFIED:\d{8}T\d{6}Z$/u),
      ]),
    );
    expect(unfold(stored)).toEqual(expect.arrayContaining(['BEGIN:VTIMEZONE', 'TZID:Europe/Paris']));
    expect(writes(started)).toEqual(['PUT']);

    // The next new event goes where the last one went, and an event of whole days has no hours.
    await press(page, 'New event', 'calendar');
    await editorOpen(page, true);
    await pick(page, 'Calendar', 'Work');
    await retype(page, 'Title', 'Fair');
    await (await field(page, 'All day')).click();
    await choose(page, 'First day', '2026-12-04');
    await choose(page, 'Last day', '2026-12-06');
    await press(page, 'Save');
    await notice(page, 'The event was created in Work.');
    const fair = (await contents(WORK)).find((text) => text.includes('SUMMARY:Fair')) ?? '';
    // DTEND is the day after the last one.
    expect(unfold(fair)).toEqual(expect.arrayContaining(['DTSTART;VALUE=DATE:20261204', 'DTEND;VALUE=DATE:20261207']));
    expect(fair).not.toContain('VTIMEZONE');
    await press(page, 'New event', 'calendar');
    expect(await values(page, 'Calendar')).toEqual({ Calendar: 'Work' });
    await finish(started);
  });

  it('says that the form could not be fetched, which the first screen does not load, and shows the calendar all the same (9.4)', async () => {
    const started = await start({ missing: /\/assets\/nm-event-editor-[\w-]+\.js$/u });
    const { page, errors } = started;
    const entriesBefore = await entries(page);
    await press(page, 'New event', 'calendar');
    await notice(page, 'This part of the application could not be fetched.');
    await editorOpen(page, false);
    expect(await entries(page)).toEqual(entriesBefore);
    // The browser itself reports the file that is missing.
    expect(errors.filter((error) => !/nm-event-editor|404/u.test(error))).toEqual([]);
    expect(await violations(page)).toEqual([]);
    await started.context.close();
  });

  it('saves an edit under its entity tag, and leaves the other lines as they were (R-PROTO-31, R-PROTO-32, R-DATA-3)', async () => {
    const before = (await onServer(REVIEW)).text;
    const started = await start();
    const { page } = started;
    await edit(page, undefined, 'Project review');
    expect(await editorText(page, 'h2')).toBe('Edit Project review');
    await retype(page, 'Title', 'Project review, postponed');
    await choose(page, 'Start date', '2026-12-22');
    await press(page, 'Save');
    await notice(page, 'The event was saved.');
    await entryCount(page, 'Project review, postponed', 1);
    const after = (await onServer(REVIEW)).text;
    const [event = []] = events(after);
    expect(event).toEqual(
      expect.arrayContaining(['SUMMARY:Project review\\, postponed', 'DTSTART;TZID=Europe/Paris:20261222T100000', 'DTEND;TZID=Europe/Paris:20261222T110000']),
    );
    expect(untouched(after, 'SUMMARY:Project review\\, postponed', 'DTSTART;TZID=Europe/Paris:20261222T100000', 'DTEND;TZID=Europe/Paris:20261222T110000')).toEqual(
      untouched(before, 'SUMMARY:Project review', 'DTSTART;TZID=Europe/Paris:20261215T100000', 'DTEND;TZID=Europe/Paris:20261215T110000'),
    );
    expect(writes(started)).toEqual(['PUT']);

    // Saving without a change writes nothing.
    await edit(page, undefined, 'Project review, postponed');
    await press(page, 'Save');
    await editorOpen(page, false);
    expect(writes(started)).toEqual(['PUT']);
    expect(await focused(page)).toContain('Project review');
    await finish(started);
  });

  it('changes one occurrence, those from one on, or all (R-DATA-25, R-DATA-26)', async () => {
    const [master = [], moved = []] = events((await onServer(STAND_UP)).text);
    const started = await start();
    const { page } = started;
    await act(page, 'Edit', 'Stand-up', '16 December');
    expect(await dialogText(page, 'calendar', 'repeats')).toContain('Stand-up repeats. What do you want to edit ?');
    await expect.poll(async () => dialogButtons(page)).toEqual(['Only this occurrence', 'This occurrence and those that follow', 'All occurrences', 'Back']);
    await press(page, 'Back', 'calendar');
    await expect.poll(async () => dialogButtons(page)).toEqual(['Edit', 'Duplicate', 'Move to…', 'Export', 'Delete', 'Close']);
    await press(page, 'Edit', 'calendar');
    await press(page, 'Only this occurrence', 'calendar');
    await editorOpen(page, true);
    await retype(page, 'Title', 'Stand-up with cake');
    await press(page, 'Save');
    await notice(page, 'The event was saved.');
    await entryCount(page, 'Stand-up with cake', 1);
    const one = events((await onServer(STAND_UP)).text);
    expect(one).toHaveLength(3);
    expect(one.find((event) => event.includes(OVERRIDE))).toEqual(moved);
    expect(one.find((event) => event.includes('RECURRENCE-ID;TZID=Europe/Paris:20261216T093000'))).toEqual(
      expect.arrayContaining(['SUMMARY:Stand-up with cake', 'DTSTART;TZID=Europe/Paris:20261216T093000']),
    );

    await edit(page, 'This occurrence and those that follow', 'Stand-up', '21 December');
    await choose(page, 'Start time', '10:30');
    await press(page, 'Save');
    await notice(page, 'The event was saved.');
    const objects = await contents(WORK);
    const [former = []] = events((await onServer(STAND_UP)).text);
    // The former series ends before the occurrence from which a new one goes on.
    expect(former.find((line) => line.startsWith('RRULE:'))).toMatch(/UNTIL=20261218T083000Z|UNTIL=20261221T0829\d\dZ/u);
    const following = objects.flatMap(events).find((event) => event.includes('DTSTART;TZID=Europe/Paris:20261221T103000')) ?? [];
    expect(following).toEqual(expect.arrayContaining(['SUMMARY:Stand-up', 'DTEND;TZID=Europe/Paris:20261221T104500']));
    expect(following.find((line) => line.startsWith('UID:'))).not.toBe(master.find((line) => line.startsWith('UID:')));
    expect(objects).toHaveLength(3);
    await entryCount(page, '10:30', 5);

    await edit(page, 'All occurrences', 'Stand-up', ', 9 December');
    expect(await editorText(page, 'form > p, .body > p')).toBe('All occurrences');
    await retype(page, 'Title', 'Daily');
    await press(page, 'Save');
    await notice(page, 'The event was saved.');
    // The occurrences changed on their own keep their titles.
    const all = events((await onServer(STAND_UP)).text);
    expect(all.map((event) => event.find((line) => line.startsWith('SUMMARY:')))).toEqual(expect.arrayContaining(['SUMMARY:Daily', 'SUMMARY:Stand-up (moved)', 'SUMMARY:Stand-up with cake']));
    await finish(started);
  });

  it('warns before a new repetition loses an occurrence that was changed on its own (R-DATA-26)', async () => {
    const started = await start();
    const { page } = started;
    await edit(page, 'All occurrences', 'Stand-up', '16 December');
    expect(await editorText(page, '.in-words')).toContain('Monday, Wednesday, Friday');
    await (await field(page, 'Fri')).click();
    await press(page, 'Save');
    expect(await dialogText(page, 'editor', 'lost')).toContain('1 occurrence was changed on its own and does not fit the new repetition. Saving deletes it.');
    expect(writes(started)).toEqual([]);
    await press(page, 'Back to editing');
    await press(page, 'Save');
    await press(page, 'Save anyway');
    await notice(page, 'The event was saved.');
    await entryCount(page, 'moved', 0);
    const stored = events((await onServer(STAND_UP)).text);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.find((line) => line.startsWith('RRULE:'))).toMatch(/BYDAY=MO,WE(?:;|$)/u);
    await finish(started);
  });

  it('duplicates one occurrence, or the whole series with its rule (5.1)', async () => {
    const started = await start();
    const { page } = started;
    await act(page, 'Duplicate', 'Stand-up', '16 December');
    await expect.poll(async () => dialogButtons(page)).toEqual(['Only this occurrence', 'The whole series', 'Back']);
    await press(page, 'Only this occurrence', 'calendar');
    await editorOpen(page, true);
    expect(await editorText(page, 'h2')).toBe('Copy of Stand-up');
    await retype(page, 'Title', 'Retrospective');
    await press(page, 'Save');
    await notice(page, 'The event was created in Work.');
    await entryCount(page, 'Retrospective', 1);

    await act(page, 'Duplicate', 'Stand-up', '16 December');
    await press(page, 'The whole series', 'calendar');
    await editorOpen(page, true);
    await pick(page, 'Calendar', 'Home');
    await press(page, 'Save');
    await notice(page, 'The event was created in Home.');
    const [copy = ''] = await contents(HOME);
    const [event = [], ...others] = events(copy);
    expect(others).toEqual([]);
    expect(event).toEqual(
      expect.arrayContaining([
        'SUMMARY:Stand-up',
        'DTSTART;TZID=Europe/Paris:20261207T093000',
        'RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR;UNTIL=20270226T083000Z',
        'EXDATE;TZID=Europe/Paris:20261225T093000',
      ]),
    );
    expect(event).not.toContain('UID:9d4c2e10-3a7b-4b8e-a6f1-7c0d5e2b9a02@nymphmist.test');
    await finish(started);
  });

  it('deletes one occurrence, those from one on, then the event (R-PROTO-33, R-DATA-26)', async () => {
    const started = await start();
    const { page } = started;
    const count = async () => (await entries(page)).filter((name) => name.includes('Stand-up')).length;
    const before = await count();
    await act(page, 'Delete', 'Stand-up', '16 December');
    expect(await dialogText(page, 'calendar', 'Delete Stand-up')).toContain('Delete Stand-up from Work ? It is deleted on the server');
    expect(await focused(page)).toBe('button Keep it');
    await press(page, 'Keep it', 'calendar');
    await press(page, 'Delete', 'calendar');
    const confirm = async () => { await (await page.waitForSelector('nm-shell >>> nm-calendar >>> dialog[open] button.confirm'))?.click(); };
    await confirm();
    await notice(page, 'One occurrence of Stand-up was deleted.');
    expect(await count()).toBe(before - 1);
    expect((await onServer(STAND_UP)).text).toContain('20261216T093000');

    await act(page, 'Delete', 'Stand-up', '28 December');
    await (await field(page, 'This occurrence and those that follow', { scope: 'calendar' })).click();
    await confirm();
    await notice(page, 'Stand-up was deleted from that occurrence on.');
    await entryCount(page, '28 December', 0);
    await entryCount(page, '23 December', 1);

    await act(page, 'Delete', 'Stand-up', ', 9 December');
    await (await field(page, 'All occurrences', { scope: 'calendar' })).click();
    await confirm();
    await notice(page, 'Stand-up was deleted.');
    await entryCount(page, 'Stand-up', 0);
    expect((await onServer(STAND_UP)).status).toBe(404);
    expect(writes(started)).toEqual(['PUT', 'PUT', 'DELETE']);

    // Changed meanwhile: nothing is deleted (R-UX-7).
    await otherClient(REVIEW, 'SUMMARY:Project review', 'SUMMARY:Project review (room changed)');
    await act(page, 'Delete', 'Project review');
    await confirm();
    await notice(page, 'This event was changed elsewhere meanwhile, so nothing was deleted. Check it, then delete it again if you still want to.');
    await entryCount(page, 'Project review (room changed)', 1);
    expect((await onServer(REVIEW)).status).toBe(200);
    await finish(started);
  });

  it('moves an event with all its occurrences to another calendar, its text unchanged (R-PROTO-34, R-DATA-3)', async () => {
    const before = (await onServer(STAND_UP)).text;
    const started = await start();
    const { page } = started;
    await act(page, 'Move to…', 'Stand-up', '16 December');
    expect(await dialogText(page, 'calendar', 'Move Stand-up')).toContain('Move Stand-up from Work to another calendar. It moves on the server, for every device and program that uses these calendars. It repeats: all its occurrences move.');
    await press(page, 'Move', 'calendar');
    await notice(page, 'Stand-up was moved to Home.');
    expect((await onServer(STAND_UP)).status).toBe(404);
    expect(await contents(HOME)).toEqual([before]);
    await openEvent(page, 'Stand-up', '16 December');
    await finish(started);
  });

  it('merges what was changed elsewhere, and leaves a clash to the user (R-UX-3, R-UX-4, R-UX-6)', async () => {
    const started = await start();
    const { page } = started;
    await edit(page, undefined, 'Project review');
    await otherClient(REVIEW, 'LOCATION:Room 4\\, second floor', 'LOCATION:Room 5');
    await retype(page, 'Title', 'Budget review');
    await press(page, 'Save');
    await notice(page, 'The event was saved, with the changes made elsewhere meanwhile.');
    const merged = (await onServer(REVIEW)).text;
    expect(unfold(merged)).toEqual(expect.arrayContaining(['SUMMARY:Budget review', 'LOCATION:Room 5']));

    // The same field, in another version, while the time was moved here.
    await edit(page, undefined, 'Budget review');
    await otherClient(REVIEW, 'SUMMARY:Budget review', 'SUMMARY:Steering committee');
    await retype(page, 'Title', 'Annual review');
    await choose(page, 'Start time', '14:00');
    await press(page, 'Save');
    const question = await dialogText(page, 'editor', 'This event was changed elsewhere');
    expect(question).toContain('Yours: Annual review');
    expect(question).toContain('Elsewhere: Steering committee');
    // Nothing is preselected, and nothing is written before the choice.
    expect(await page.evaluate(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('nm-event-editor')?.shadowRoot?.querySelectorAll('dialog input:checked').length)).toBe(0);
    expect((await onServer(REVIEW)).text).toContain('SUMMARY:Steering committee');
    await (await field(page, 'Elsewhere: Steering committee')).click();
    await press(page, 'Save with these choices');
    await notice(page, 'The event was saved, with the changes made elsewhere meanwhile.');
    const settled = unfold((await onServer(REVIEW)).text);
    expect(settled).toEqual(expect.arrayContaining(['SUMMARY:Steering committee', 'DTSTART;TZID=Europe/Paris:20261215T140000', 'LOCATION:Room 5']));

    await edit(page, undefined, 'Steering committee');
    await otherClient(REVIEW, 'SUMMARY:Steering committee', 'SUMMARY:Board');
    await retype(page, 'Title', 'My review');
    await press(page, 'Save');
    await (await field(page, 'Yours: My review')).click();
    // It changes once more before the choice is sent: the user has not seen that title, and is asked again.
    await otherClient(REVIEW, 'SUMMARY:Board', 'SUMMARY:Board and staff');
    await press(page, 'Save with these choices');
    const again = await dialogText(page, 'editor', 'once more');
    expect(again).toContain('Elsewhere: Board and staff');
    expect(await page.evaluate(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('nm-event-editor')?.shadowRoot?.querySelectorAll('dialog input:checked').length)).toBe(0);
    expect((await onServer(REVIEW)).text).toContain('SUMMARY:Board and staff');
    await (await field(page, 'Yours: My review')).click();
    await press(page, 'Save with these choices');
    await notice(page, 'The event was saved, with the changes made elsewhere meanwhile.');
    expect((await onServer(REVIEW)).text).toContain('SUMMARY:My review');
    await finish(started);
  });

  it('re-creates an event deleted elsewhere, and keeps an occurrence that is no longer there as an event of its own (R-UX-5, R-UX-6)', async () => {
    const started = await start();
    const { page } = started;
    await edit(page, undefined, 'Project review');
    await dav(REVIEW, { method: 'DELETE', credentials: fiona });
    await retype(page, 'Title', 'Review after all');
    await press(page, 'Save');
    expect(await dialogText(page, 'editor', 'deleted elsewhere')).toContain('Re-create it with your changes, or discard them.');
    await press(page, 'Re-create');
    await notice(page, 'The event was saved.');
    await entryCount(page, 'Review after all', 1);
    expect((await contents(WORK)).filter((text) => text.includes('SUMMARY:Review after all'))).toHaveLength(1);

    await edit(page, 'Only this occurrence', 'Stand-up', '16 December');
    await otherClient(STAND_UP, 'EXDATE;TZID=Europe/Paris:20261225T093000', 'EXDATE;TZID=Europe/Paris:20261216T093000\r\nEXDATE;TZID=Europe/Paris:20261225T093000');
    await retype(page, 'Title', 'Stand-up with guests');
    await press(page, 'Save');
    await dialogText(page, 'editor', 'This occurrence is no longer there');
    await press(page, 'Keep as a new event');
    await notice(page, 'The event was created in Work.');
    const kept = (await contents(WORK)).filter((text) => text.includes('SUMMARY:Stand-up with guests'));
    expect(kept).toHaveLength(1);
    const [event = []] = events(kept[0] ?? '');
    expect(event).toContain('DTSTART;TZID=Europe/Paris:20261216T093000');
    expect(event.some((line) => /^(?:RRULE|RECURRENCE-ID)[;:]/u.test(line))).toBe(false);
    await finish(started);
  });

  it('refuses what cannot be, at the field in question, and writes nothing (5.1)', async () => {
    const started = await start();
    const { page } = started;
    await edit(page, undefined, 'Project review');
    await choose(page, 'End time', '09:00');
    await press(page, 'Save');
    expect(await editorText(page, '.problem')).toBe('The event ends before it starts.');
    expect(await focused(page)).toMatch(/^input end-/u);
    await choose(page, 'End time', '11:30');
    await choose(page, 'Repeats', 'DAILY');
    await choose(page, 'Ends', 'until');
    await choose(page, 'Until', '2026-12-01');
    await press(page, 'Save');
    expect(await editorText(page, '.problem')).toBe('The repetition ends before the event starts.');
    await choose(page, 'Until', '2026-12-18');
    await retype(page, 'Every how many days', '0');
    await press(page, 'Save');
    expect(await editorText(page, '.problem')).toBe('Enter a whole number, up to 9999.');
    expect(writes(started)).toEqual([]);
    await retype(page, 'Every how many days', '2');
    await press(page, 'Save');
    await notice(page, 'The event was saved.');
    await entryCount(page, 'Project review', 2);
    await finish(started);
  });

  it('asks before leaving with unsaved changes (5.4)', async () => {
    const started = await start();
    const { page } = started;
    const section = async () => page.evaluate(() => location.hash);
    await edit(page, undefined, 'Project review');
    await retype(page, 'Title', 'Unfinished');
    const contacts = async () => { await (await page.waitForSelector('nm-shell >>> nav a[href="#contacts"]'))?.click(); };
    await contacts();
    expect(await dialogText(page, 'editor')).toContain('Discard your changes to this event ?');
    await press(page, 'Keep editing');
    expect(await values(page, 'Title')).toEqual({ Title: 'Unfinished' });
    expect(await section()).toBe('#calendar');
    // Another event is not opened over it either.
    await act(page, 'Edit', 'Stand-up', '16 December');
    await press(page, 'Only this occurrence', 'calendar');
    await dialogText(page, 'editor', 'Discard');
    await press(page, 'Keep editing');
    expect(await values(page, 'Title')).toEqual({ Title: 'Unfinished' });
    await fromAccount(page, '.sign-out');
    await dialogText(page, 'editor', 'Discard');
    await press(page, 'Keep editing');
    await contacts();
    await dialogText(page, 'editor', 'Discard');
    await press(page, 'Discard changes');
    await page.waitForSelector('nm-shell >>> nm-contacts');
    expect(writes(started)).toEqual([]);

    // Without a change nothing is asked.
    await (await page.waitForSelector('nm-shell >>> nav a[href="#calendar"]'))?.click();
    await goTo(page, '2026-12-15');
    await edit(page, undefined, 'Project review');
    await contacts();
    await page.waitForSelector('nm-shell >>> nm-contacts');
    await finish(started);
  });

  it('waits for a save under way, without a question, before another form takes its place (5.4)', async () => {
    const save = hold('PUT');
    const started = await start({ dav: save.dav });
    const { page } = started;
    await edit(page, undefined, 'Project review');
    await retype(page, 'Title', 'Project review, written slowly');
    await press(page, 'Save');
    await save.waiting;
    await press(page, 'New event', 'calendar');
    await expect.poll(async () => editorText(page, '.actions')).toContain('Saving');
    expect(await editorText(page, 'dialog')).toBe('');
    expect(await editorText(page, 'h2')).toBe('Edit Project review');
    save.release();
    await expect.poll(async () => editorText(page, 'h2')).toBe('New event');
    // What became of the other event is said all the same, and can be taken back.
    await notice(page, 'The event was saved.');
    await entryCount(page, 'Project review, written slowly', 1);
    expect(events((await onServer(REVIEW)).text)[0]).toContain('SUMMARY:Project review\\, written slowly');
    expect(await focused(page)).toBe('input summary');
    await page.keyboard.type('Choir');
    await press(page, 'Save');
    await notice(page, 'The event was created in Home.');
    expect(writes(started)).toEqual(['PUT', 'PUT']);
    await finish(started);
  });

  it('keeps the form whose save failed, with what was typed, whatever was asked for meanwhile (5.4)', async () => {
    const save = hold('PUT');
    const started = await start({ dav: save.dav });
    const { page, errors } = started;
    await edit(page, undefined, 'Project review');
    await retype(page, 'Title', 'Not to be lost');
    await press(page, 'Save');
    await save.waiting;
    await (await page.waitForSelector('nm-shell >>> nav a[href="#contacts"]'))?.click();
    save.release({ status: 503, contentType: 'text/plain' });
    await expect.poll(async () => editorText(page, '.notice .alert')).toContain('The event was not saved.');
    expect(await values(page, 'Title')).toEqual({ Title: 'Not to be lost' });
    expect(await page.evaluate(() => location.hash)).toBe('#calendar');
    expect(errors.filter((error) => !error.includes('503'))).toEqual([]);
    await started.context.close();
  });

  it('tells what became of a save to no other form, where the host has given it one meanwhile (5.4, R-EMB-1)', async () => {
    const save = hold('PUT');
    const started = await start({ dav: save.dav });
    const { page } = started;
    await edit(page, undefined, 'Project review');
    await retype(page, 'Title', 'Saved while another was open');
    await press(page, 'Save');
    await save.waiting;
    await giveNewEvent(page, HOME.replace(/\/$/u, ''), '2026-12-17');
    await expect.poll(async () => editorText(page, 'h2')).toBe('New event');
    await retype(page, 'Title', 'Typed meanwhile');
    save.release();
    await expect.poll(async () => events((await onServer(REVIEW)).text)[0]).toContain('SUMMARY:Saved while another was open');
    await entryCount(page, 'Saved while another was open', 1);
    expect(await values(page, 'Title')).toEqual({ Title: 'Typed meanwhile' });
    // Nothing of the first save is left that would keep this one from being written.
    await press(page, 'Save');
    await entryCount(page, 'Typed meanwhile', 1);
    await finish(started);
  });

  it('suggests the categories in use, and keeps what the form does not show (R-DATA-28, R-DATA-3)', async () => {
    const url = `${WORK}annotated.ics`;
    await put(
      url,
      simpleEvent('annotated@nymphmist.test', 'DTSTART:20261210T100000Z', 'DTEND:20261210T110000Z', 'SUMMARY:Annotated', 'CATEGORIES:Travel,Family', 'GEO:48.9;2.25', 'X-OTHER;X-P="a,b":kept', 'BEGIN:VALARM', 'ACTION:EMAIL', 'TRIGGER;RELATED=END:-PT1H', 'SUMMARY:Mail', 'DESCRIPTION:Mail', 'ATTENDEE:mailto:fiona@example.org', 'END:VALARM'),
    );
    const before = (await onServer(url)).text;
    const started = await start();
    const { page } = started;
    await edit(page, undefined, 'Project review');
    const suggested = async () => page.evaluate(() => [...(document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('nm-event-editor')?.shadowRoot?.querySelectorAll('datalist option') ?? [])].map((option) => option.getAttribute('value')));
    expect((await suggested()).toSorted()).toEqual(['Family', 'Travel']);
    await press(page, 'Cancel');

    await edit(page, undefined, 'Annotated');
    await (await field(page, 'New category')).type('Work');
    await page.keyboard.press('Enter');
    await press(page, 'Remove the category Family');
    await retype(page, 'Description', 'First line\nSecond, line; here');
    await choose(page, 'Show me as', 'true');
    await press(page, 'Save');
    await notice(page, 'The event was saved.');
    const after = (await onServer(url)).text;
    const added = ['CATEGORIES:Travel,Work', 'DESCRIPTION:First line\\nSecond\\, line\\; here', 'TRANSP:TRANSPARENT'];
    expect(unfold(after)).toEqual(expect.arrayContaining(added));
    expect(untouched(after, ...added)).toEqual(untouched(before, 'CATEGORIES:Travel,Family'));
    await finish(started);
  });

  it('never offers to write what a calendar or a resource does not allow (R-DATA-22, R-PROTO-38, 5.4)', async () => {
    const text = simpleEvent('mixed@nymphmist.test', 'DTSTART:20261211T100000Z', 'DTEND:20261211T110000Z', 'SUMMARY:With a task').replace(
      'END:VCALENDAR',
      'BEGIN:VTODO\r\nUID:mixed@nymphmist.test\r\nDTSTAMP:20261201T090000Z\r\nSUMMARY:Pack\r\nEND:VTODO\r\nEND:VCALENDAR',
    );
    // RFC 4791 section 4.1 forbids such a resource and Radicale refuses it; other servers hold some.
    const started = await start({
      dav: (method, path) =>
        method === 'REPORT' && path === `${fiona.calendarHome}home/`
          ? multistatus(
              propstat(`${fiona.calendarHome}home/mixed.ics`, `<d:getetag>"1"</d:getetag><c:calendar-data>${escapeXml(text)}</c:calendar-data>`) +
                '<d:sync-token>https://nymphmist.test/sync/1</d:sync-token>',
            )
          : undefined,
    });
    await openEvent(started.page, 'With a task');
    expect(await dialogButtons(started.page)).toEqual(['Duplicate', 'Export', 'Close']);
    await press(started.page, 'Close', 'calendar');
    // Nor is it moved in the view, by the keyboard or by the pointer.
    await chord(started.page, 'Alt', 'ArrowRight');
    await expect.poll(() => viewStatus(started.page)).toBe('This event cannot be moved');
    await started.page.keyboard.press('Enter');
    await expect.poll(() => dialogButtons(started.page)).toEqual(['Duplicate', 'Export', 'Close']);
    await press(started.page, 'Close', 'calendar');
    await drag(started.page, await entrySpot(started.page, ['With a task']), await daySpot(started.page, '2026-12-14'));
    expect(await entries(started.page)).toEqual(expect.arrayContaining([expect.stringMatching(/With a task.*11 December/u)]));
    expect(writes(started)).toEqual([]);
    await finish(started);
    const readOnly = await start({
      dav: (method, path, depth) =>
        method === 'PROPFIND' && path === fiona.calendarHome && depth === '1'
          ? multistatus(
              propstat(
                `${fiona.calendarHome}work/`,
                '<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><d:displayname>Shared work</d:displayname>' +
                  '<c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set>' +
                  '<d:current-user-privilege-set><d:privilege><d:read/></d:privilege></d:current-user-privilege-set>',
              ),
            )
          : undefined,
    });
    await openEvent(readOnly.page, 'Project review');
    expect(await dialogButtons(readOnly.page)).toEqual(['Export', 'Close']);
    expect(await readOnly.page.$('nm-shell >>> nm-calendar >>> .new-event')).toBeNull();
    await finish(readOnly);
  });

  it('says whom the server tells, and answers an invitation (R-PROTO-38, R-DATA-28)', async () => {
    await invite();
    const started = await start(schedulingServer);
    const { page } = started;
    await edit(page, undefined, 'Organised');
    await page.waitForFunction(() => (document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('nm-event-editor')?.shadowRoot?.querySelector('.scheduling')?.textContent ?? '').includes('tells'));
    expect(await editorText(page, '.scheduling')).toBe('The server tells the people invited by itself: Gus.');
    await press(page, 'Cancel');

    await edit(page, undefined, 'Invited');
    expect(await editorText(page, '.body')).toContain('You were invited: the other fields belong to the organiser.');
    await choose(page, 'Your answer', 'TENTATIVE');
    await press(page, 'Save');
    await notice(page, 'The event was saved.');
    const answered = unfold((await onServer(INVITATION)).text);
    expect(answered.find((line) => line.startsWith('ATTENDEE') && line.includes('fiona'))).toContain('PARTSTAT=TENTATIVE');
    expect(answered).toEqual(expect.arrayContaining(['SUMMARY:Invited', INVITED[0], INVITED[2]]));

    // Leaving without a word to the organiser (RFC 6638 section 8.1).
    const replies: (string | undefined)[] = [];
    page.on('request', (request) => {
      if (request.method() === 'DELETE') replies.push(request.headers()['schedule-reply']);
    });
    await act(page, 'Delete', 'Invited');
    await (await field(page, 'Tell the organiser, Gus, that you decline', { scope: 'calendar' })).click();
    await (await page.waitForSelector('nm-shell >>> nm-calendar >>> dialog[open] button.confirm'))?.click();
    await notice(page, 'Invited was deleted.');
    expect(replies).toEqual(['F']);
    await finish(started);
  });

  it('moves an event and makes it longer by dragging it (5.1, R-PROTO-31, R-DATA-3)', async () => {
    const before = (await onServer(REVIEW)).text;
    const started = await start();
    const { page } = started;
    await press(page, 'Week', 'calendar');
    // The week is there.
    await daySpot(page, '2026-12-17', 12);
    // Taken by its middle, at 10:30.
    await drag(page, await entrySpot(page, ['Project review']), await daySpot(page, '2026-12-17', 14.52));
    expect(await noticeText(page, 'Project review now takes place')).toMatch(/Thu, 17 December, 14:00.15:00\.$/u);
    expect(writes(started)).toEqual(['PUT']);
    const [start1, end1] = ['DTSTART;TZID=Europe/Paris:20261217T140000', 'DTEND;TZID=Europe/Paris:20261217T150000'];
    const moved = (await onServer(REVIEW)).text;
    expect(unfold(moved)).toEqual(expect.arrayContaining([start1, end1]));
    expect(untouched(moved, start1, end1)).toEqual(untouched(before, 'DTSTART;TZID=Europe/Paris:20261215T100000', 'DTEND;TZID=Europe/Paris:20261215T110000'));
    expect(await focused(page)).toMatch(/^button Project review 14:00.15:00/u);

    await drag(page, await entrySpot(page, ['Project review'], 'end'), await daySpot(page, '2026-12-17', 16.45));
    expect(await noticeText(page, 'Project review now takes place')).toMatch(/14:00.16:30\.$/u);
    expect(unfold((await onServer(REVIEW)).text)).toEqual(expect.arrayContaining([start1, 'DTEND;TZID=Europe/Paris:20261217T163000']));

    // Among the whole days, it becomes one.
    await drag(page, await entrySpot(page, ['Project review']), await page.evaluate(() => {
      const box = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot?.querySelector('.view')?.shadowRoot?.querySelector('[data-day="2026-12-16"]')?.getBoundingClientRect();
      return box === undefined ? { x: 0, y: 0 } : { x: box.x + box.width / 2, y: box.bottom - 4 };
    }));
    await noticeText(page, 'Project review now takes place Wed, 16 December.');
    expect(unfold((await onServer(REVIEW)).text)).toEqual(expect.arrayContaining(['DTSTART;VALUE=DATE:20261216', 'DTEND;VALUE=DATE:20261217']));
    await finish(started);
  });

  it('puts an event back where it was, and says why, when what it holds cannot be read (5.1, 7.4)', async () => {
    const started = await start();
    const { page } = started;
    const shown = await entries(page);
    await breakDatabase(page);
    await drag(page, await entrySpot(page, ['Project review']), await daySpot(page, '2026-12-17'));
    await notice(page, 'This browser could not use the data that it keeps for this application.');
    expect(await entries(page)).toEqual(shown);
    expect(writes(started)).toEqual([]);
    expect(await screenProblems(page)).toEqual([]);
    await finish(started);
  });

  it('opens the editor with the time that is drawn on free time (5.1)', async () => {
    const started = await start();
    const { page } = started;
    await press(page, 'Week', 'calendar');
    await drag(page, await daySpot(page, '2026-12-18', 13.97), await daySpot(page, '2026-12-18', 15.54));
    await editorOpen(page, true);
    expect(await editorText(page, 'h2')).toBe('New event');
    expect(await values(page, 'All day', 'Start date', 'Start time', 'End date', 'End time', 'Time zone')).toEqual({
      'All day': 'false', 'Start date': '2026-12-18', 'Start time': '14:00', 'End date': '2026-12-18', 'End time': '15:30', 'Time zone': 'Europe/Paris',
    });
    expect(await focused(page)).toBe('input summary');
    expect(writes(started)).toEqual([]);
    await page.keyboard.type('Dentist');
    await press(page, 'Save');
    await notice(page, 'The event was created in Home.');
    const [stored = ''] = await contents(HOME);
    expect(events(stored)[0]).toEqual(expect.arrayContaining(['SUMMARY:Dentist', 'DTSTART;TZID=Europe/Paris:20261218T140000', 'DTEND;TZID=Europe/Paris:20261218T153000']));

    // Over the days of a month: whole days. Left without saving, it writes nothing.
    await press(page, 'Month', 'calendar');
    await drag(page, await daySpot(page, '2026-12-21'), await daySpot(page, '2026-12-23'));
    await editorOpen(page, true);
    expect(await values(page, 'All day', 'First day', 'Last day')).toEqual({ 'All day': 'true', 'First day': '2026-12-21', 'Last day': '2026-12-23' });
    await press(page, 'Cancel');
    await editorOpen(page, false);
    // Two clicks on a day: the day, at the hours of a new event.
    const day = await daySpot(page, '2026-12-22');
    await page.mouse.click(day.x, day.y, { count: 2 });
    await editorOpen(page, true);
    expect(await values(page, 'All day', 'Start date', 'Start time', 'End time')).toEqual({ 'All day': 'false', 'Start date': '2026-12-22', 'Start time': '08:00', 'End time': '09:00' });
    await press(page, 'Cancel');
    expect(writes(started)).toEqual(['PUT']);
    await finish(started);
  });

  it('asks which occurrences move, and moves nothing without an answer (R-DATA-25)', async () => {
    const started = await start();
    const { page } = started;
    const toThursday = async () => { await drag(page, await entrySpot(page, ['Stand-up', '16 December']), await daySpot(page, '2026-12-17')); };
    await toThursday();
    const question = await dialogText(page, 'calendar', 'Change');
    expect(question).toMatch(/^Change Stand-up to Thu, 17 December, 09:30.09:45 \?\s?It repeats\./u);
    expect(await dialogButtons(page)).toEqual(['Only this occurrence', 'This occurrence and those that follow', 'All occurrences', 'Leave it as it was']);
    // It is already drawn where it would go.
    await entryCount(page, '17 December', 1);
    expect(await screenProblems(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await entryCount(page, '17 December', 0);
    expect(await focused(page)).toMatch(/^button 09:30 Stand-up, .*16 December/u);
    expect(writes(started)).toEqual([]);

    await toThursday();
    await press(page, 'All occurrences', 'calendar');
    await noticeText(page, 'All occurrences of Stand-up were changed. This one now takes place Thu, 17 December');
    const [master = [], override = []] = events((await onServer(STAND_UP)).text);
    expect(master).toEqual(expect.arrayContaining(['DTSTART;TZID=Europe/Paris:20261208T093000', 'EXDATE;TZID=Europe/Paris:20261226T093000']));
    expect(master.find((line) => line.startsWith('RRULE:'))).toMatch(/BYDAY=TU,TH,SA/u);
    // The one that had been moved on its own stays where it was.
    expect(override).toEqual(expect.arrayContaining(['RECURRENCE-ID;TZID=Europe/Paris:20261219T093000', 'DTSTART;TZID=Europe/Paris:20261218T110000']));

    // One occurrence, by the keyboard alone (R-UX-10).
    await focusEntry(page, 'Stand-up', '22 December');
    await chord(page, 'Alt', 'ArrowRight');
    await chord(page, 'Alt', 'ArrowRight');
    await expect.poll(() => viewStatus(page)).toMatch(/Thu, 24 December/u);
    await page.keyboard.press('Enter');
    await dialogText(page, 'calendar', 'Change');
    await expect.poll(() => focused(page)).toBe('button Only this occurrence');
    await page.keyboard.press('Enter');
    await noticeText(page, 'This occurrence of Stand-up now takes place Thu, 24 December');
    await expect.poll(() => focused(page)).toMatch(/^button 09:30 Stand-up, .*24 December/u);
    const found = events((await onServer(STAND_UP)).text);
    expect(found).toHaveLength(3);
    expect(found.find((event) => event.includes('RECURRENCE-ID;TZID=Europe/Paris:20261222T093000'))).toContain('DTSTART;TZID=Europe/Paris:20261224T093000');
    await finish(started);
  });

  it('merges a move with what was changed elsewhere, but not with another move (R-UX-3, R-UX-6, R-UX-7)', async () => {
    const started = await start();
    const { page } = started;
    const to = async (day: string) => { await drag(page, await entrySpot(page, ['Project review']), await daySpot(page, day)); };
    await otherClient(REVIEW, 'LOCATION:Room 4\\, second floor', 'LOCATION:Room 5');
    await to('2026-12-16');
    await notice(page, 'The event was saved, with the changes made elsewhere meanwhile.');
    expect(unfold((await onServer(REVIEW)).text)).toEqual(expect.arrayContaining(['LOCATION:Room 5', 'DTSTART;TZID=Europe/Paris:20261216T100000']));

    const elsewhere = 'DTSTART;TZID=Europe/Paris:20261222T150000\r\nDTEND;TZID=Europe/Paris:20261222T160000';
    await otherClient(REVIEW, 'DTSTART;TZID=Europe/Paris:20261216T100000\r\nDTEND;TZID=Europe/Paris:20261216T110000', elsewhere);
    const theirs = await onServer(REVIEW);
    await to('2026-12-10');
    await notice(page, 'This event was changed elsewhere meanwhile, so it was left as it is now. Check it, then change it again if you still want to.');
    expect(await onServer(REVIEW)).toEqual(theirs);
    await entrySpot(page, ['Project review', '22 December']);

    // The editor open beside the calendar keeps its changes, and saves them with the move.
    await edit(page, undefined, 'Project review');
    await retype(page, 'Title', 'Annual review');
    await to('2026-12-10');
    await noticeText(page, 'Project review now takes place Thu, 10 December');
    await press(page, 'Save');
    await notice(page, 'The event was saved, with the changes made elsewhere meanwhile.');
    expect(unfold((await onServer(REVIEW)).text)).toEqual(expect.arrayContaining(['SUMMARY:Annual review', 'DTSTART;TZID=Europe/Paris:20261210T150000']));

    await dav(REVIEW, { method: 'DELETE', credentials: fiona });
    await drag(page, await entrySpot(page, ['Annual review']), await daySpot(page, '2026-12-16'));
    await notice(page, 'This event has changed or was deleted. The calendar shows it as it is now.');
    await entryCount(page, 'Annual review', 0);
    expect((await onServer(REVIEW)).status).toBe(404);
    await finish(started);
  });

  it('completes a series split in two when the server failed half-way (R-PROTO-39)', async () => {
    let broken = true;
    const started = await start({
      dav: (method, path) => (broken && ((method === 'PUT' && path === new URL(STAND_UP).pathname) || method === 'DELETE') ? { status: 503 } : undefined),
    });
    const { page } = started;
    await drag(page, await entrySpot(page, ['Stand-up', '16 December']), await daySpot(page, '2026-12-17'));
    await press(page, 'This occurrence and those that follow', 'calendar');
    await dialogText(page, 'calendar', 'some may be there twice');
    expect(await dialogButtons(page)).toEqual(['This occurrence and those that follow', 'Leave it as it was']);
    expect(await contents(WORK)).toHaveLength(3);
    broken = false;
    await press(page, 'This occurrence and those that follow', 'calendar');
    await noticeText(page, 'Stand-up was changed from this occurrence on, which now takes place Thu, 17 December');
    expect(await contents(WORK)).toHaveLength(3);
    expect(events((await onServer(STAND_UP)).text)[0]?.find((line) => line.startsWith('RRULE:'))).toMatch(/UNTIL=2026121/u);
    await entryCount(page, '16 December', 0);
    await finish(started);
  });

  it('says whom the server tells before a move, and leaves invitations to their organiser (R-PROTO-38, R-DATA-29)', async () => {
    await invite();
    const started = await start(schedulingServer);
    const { page } = started;
    await drag(page, await entrySpot(page, ['Invited']), await daySpot(page, '2026-12-11'));
    await notice(page, 'Only its organiser can change when Invited takes place.');
    await entrySpot(page, ['Invited', '10 December']);
    await drag(page, await entrySpot(page, ['Organised']), await daySpot(page, '2026-12-08'));
    await dialogText(page, 'calendar', 'The server tells the people invited by itself: Gus.');
    expect(await dialogButtons(page)).toEqual(['Change it', 'Leave it as it was']);
    expect(writes(started)).toEqual([]);
    await press(page, 'Change it', 'calendar');
    await noticeText(page, 'Organised now takes place Tue, 8 December');
    await finish(started);
  });

  it('creates, renames, recolours and deletes a calendar, and its events with it (R-PROTO-43)', async () => {
    const started = await start();
    const { page, methods } = started;
    const found: string[] = [];
    try {
      await (await listButton(page, 'New calendar…')).click();
      await listDialog(page, 'New calendar');
      // A name in use would leave two calendars that nobody can tell apart (RFC 4791 5.3.1).
      await (await listName(page)).type('Home');
      await (await listButton(page, 'Create')).click();
      expect(await (await listName(page)).evaluate((input) => input.validationMessage)).toBe('Another calendar already has this name.');
      expect(await screenProblems(page)).toEqual([]);
      expect(writes(started)).toEqual([]);
      await (await listName(page)).type(' & choir');
      await (await listButton(page, 'Create')).click();
      await listNotice(page, 'The calendar Home & choir was created.');
      const created = (await homeCalendars()).find((calendar) => calendar.name === 'Home & choir');
      found.push(created?.url ?? '');
      // Red, beside a green one and a blue one.
      expect(created).toMatchObject({ url: expect.stringMatching(/\/[\da-f-]{36}\/$/u) as string, color: '#CF4A4AFF', components: ['VEVENT'] });
      expect(await listed(page, 'Calendars')).toEqual(['Home', 'Home & choir', 'Work']);

      // It takes events at once.
      await press(page, 'New event', 'calendar');
      await editorOpen(page, true);
      await pick(page, 'Calendar', 'Home & choir');
      await retype(page, 'Title', 'Rehearsal');
      await press(page, 'Save');
      await notice(page, 'The event was created in Home & choir.');
      await entryCount(page, 'Rehearsal', 1);
      // The next one is offered the same calendar, also at another visit (5.1).
      await page.reload();
      await goTo(page, '2026-12-15');
      await entryCount(page, 'Rehearsal', 1);
      await press(page, 'New event', 'calendar');
      await editorOpen(page, true);
      expect(await (await field(page, 'Calendar')).evaluate((select) => (select as unknown as HTMLSelectElement).selectedOptions[0]?.textContent)).toBe('Home & choir');
      await press(page, 'Cancel');
      await editorOpen(page, false);

      await (await listButton(page, 'Edit the calendar Home & choir')).click();
      await listDialog(page, 'Edit the calendar Home & choir');
      const name = await listName(page);
      await name.evaluate((input) => {
        input.focus();
        input.select();
      });
      await name.type('Choir');
      await (await listButton(page, 'Save')).click();
      await listNotice(page, 'The calendar Choir was saved.');
      expect((await homeCalendars()).find((calendar) => calendar.url === created?.url)).toMatchObject({ name: 'Choir', color: '#CF4A4AFF' });
      await entryCount(page, 'Rehearsal', 1);

      await (await listButton(page, 'Edit the calendar Choir')).click();
      await (await listButton(page, 'Delete this calendar…')).click();
      const question = await listDialog(page, 'Delete the calendar');
      expect(question).toContain('Delete the calendar Choir and its event ?');
      // Nothing of tasks for a calendar that takes none, nor of other people on a server that tells nobody.
      expect(question).not.toMatch(/task|participants/u);
      expect(await screenProblems(page)).toEqual([]);
      await (await listButton(page, 'Delete the calendar')).click();
      await listNotice(page, 'The calendar Choir was deleted.');
      await entryCount(page, 'Rehearsal', 0);
      expect(await listed(page, 'Calendars')).toEqual(['Home', 'Work']);
      expect((await homeCalendars()).map((calendar) => calendar.name).toSorted()).toEqual(['Home', 'Work']);
      expect(methods.filter((method) => WRITE_METHODS.has(method))).toEqual(['MKCALENDAR', 'PUT', 'PROPPATCH', 'DELETE']);
    } finally {
      for (const url of found) if (url !== '') await removeCalendar(url);
    }
    await finish(started);
  });

  it('deletes tasks and journal entries with a calendar only when the user agrees to their number (R-PROTO-40)', async () => {
    const task = (uid: string, component = 'VTODO') => simpleEvent(uid, `SUMMARY:${uid}`).replaceAll('VEVENT', component);
    await put(`${WORK}milk.ics`, task('milk'));
    await put(`${WORK}bread.ics`, task('bread'));
    await invite();
    // Radicale answers so while others use the calendar (3.8).
    let shared = true;
    const started = await start({ dav: (...asked) => (asked[0] === 'DELETE' && shared ? { status: 409 } : schedulingServer.dav?.(...asked)) });
    const { page } = started;
    const ticked = () =>
      page.evaluate(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot?.querySelector<HTMLInputElement>('.unseen-too')?.checked);
    const agree = () =>
      page.evaluate(() => {
        document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot?.querySelector<HTMLInputElement>('.unseen-too')?.click();
      });

    await (await listButton(page, 'Edit the calendar Work')).click();
    await (await listButton(page, 'Delete this calendar…')).click();
    const question = await listDialog(page, 'Delete the calendar');
    expect(question).toContain('Delete the calendar Work and its 4 events ?');
    expect(question).toMatch(/It also holds what this application does not show: 2 tasks Delete these too/u);
    expect(question).toContain('the server tells them by itself');
    expect(await screenProblems(page)).toEqual([]);
    // Not agreed to: the browser asks for it, and nothing leaves.
    await (await listButton(page, 'Delete the calendar')).click();
    expect(await ticked()).toBe(false);
    await agree();

    // A task more, written elsewhere: what the user agreed to is no longer what would be lost.
    await put(`${WORK}eggs.ics`, task('eggs'));
    await (await listButton(page, 'Delete the calendar')).click();
    expect(await listDialog(page, 'The calendar changed meanwhile, so nothing was deleted.')).toContain('3 tasks');
    expect(await ticked()).toBe(false);
    expect(writes(started)).toEqual([]);
    expect(await contents(WORK)).toHaveLength(7);

    await agree();
    await (await listButton(page, 'Delete the calendar')).click();
    await listDialog(page, 'The server refuses to delete Work, perhaps because others have access to it.');
    expect(await homeCalendars()).toHaveLength(2);
    shared = false;
    await (await listButton(page, 'Delete the calendar')).click();
    await listNotice(page, 'The calendar Work was deleted.');
    expect(writes(started)).toEqual(['DELETE', 'DELETE']);
    expect((await homeCalendars()).map((calendar) => calendar.name)).toEqual(['Home']);
    await entryCount(page, 'Stand-up', 0);
    await finish(started);
  });

  it('works by the keyboard, at 360 pixels, and for those who hear the page (R-UX-10, R-UX-11)', async () => {
    const started = await start();
    const { page } = started;
    await edit(page, 'All occurrences', 'Stand-up', '16 December');
    await press(page, 'Add a reminder');
    expect(await screenProblems(page)).toEqual([]);
    await page.setViewport({ width: 360, height: 740 });
    // The editor takes the place of the calendar, which nothing reaches behind it.
    expect(
      await page.evaluate(() => {
        const calendar = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-calendar')?.shadowRoot;
        return [document.documentElement.scrollWidth <= document.documentElement.clientWidth, calendar?.querySelector('.new-event')?.checkVisibility({ visibilityProperty: true })];
      }),
    ).toEqual([true, false]);
    expect(await screenProblems(page)).toEqual([]);
    await press(page, 'Cancel');
    await dialogText(page, 'editor', 'Discard');
    expect(await screenProblems(page)).toEqual([]);
    // Escape keeps the changes.
    await page.keyboard.press('Escape');
    expect(await values(page, 'How long')).toEqual({ 'How long': '15' });
    await press(page, 'Cancel');
    await press(page, 'Discard changes');
    await editorOpen(page, false);
    await page.setViewport({ width: 1400, height: 900 });
    await act(page, 'Delete', 'Stand-up', '16 December');
    await dialogText(page, 'calendar', 'What to delete');
    expect(await screenProblems(page)).toEqual([]);
    await (await button(page, 'Keep it', 'calendar')).click();
    expect(writes(started)).toEqual([]);
    await finish(started);
  });
});
