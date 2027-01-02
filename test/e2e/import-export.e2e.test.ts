// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M7 in the browser, against the reference deployment: a file is read in a
// Web Worker (R-DATA-46) and shown before anything is written, with what is
// new, there already or left out, and why (R-DATA-43); what differs is left,
// replaced or copied as the user chooses (R-DATA-44); the server writes to
// nobody unless the user wants it (R-DATA-47); the writing can be stopped,
// and says what was not done (R-DATA-45); a file whose encoding is a guess is
// confirmed first (R-DATA-42). Calendars, address books, a search, a group,
// one event and one contact are exported to files that the browser saves
// (R-DATA-50 to R-DATA-52), and an exported calendar comes back whole.
// Nothing breaks the content security policy (R-SEC-4).
//
// The account "gina" gets fresh collections before each test. Each test signs
// in within its own browser context, so that its storage starts empty.

import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dav, hrefs } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import { screenProblems } from './accessibility.js';
import { open, refreshed, waitForCount } from './contact-helpers.js';
import { entryCount, focused, goTo, notice, openEvent, press, withLookups } from './event-helpers.js';
import { breakDatabase, browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { chooseTarget, giveAnother, giveFile, importClosed, importText, pressImport, rows, targets as offered, tick, watchWorkers, workers } from './import-helpers.js';
import { listButton, listDialog, listNotice } from './list-helpers.js';
import { applicationUrl, multistatus, prepare, propstat, submitForm, WRITE_METHODS, type Interception } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const gina = (() => {
  const found = server.accounts.find((a) => a.user === 'gina');
  if (found === undefined) throw new Error('No account gina.');
  return found;
})();
const WORK = `${server.origin}${gina.calendarHome}work/`;
const HOME = `${server.origin}${gina.calendarHome}home/`;
const FRIENDS = `${server.origin}${gina.addressbookHome}friends/`;

const fixture = (name: string): { readonly path: string } => ({ path: fileURLToPath(new URL(`../fixtures/import/${name}`, import.meta.url)) });

async function remove(url: string): Promise<void> {
  // Radicale 3.9 answers 500, not 404, to the DELETE of a collection that does not exist: look first.
  const found = await dav(url, { method: 'PROPFIND', credentials: gina, headers: { Depth: '0' } });
  if (found.status === 404) return;
  const removed = await dav(url, { method: 'DELETE', credentials: gina });
  if (removed.status !== 200 && removed.status !== 204) throw new Error(`DELETE ${url}: HTTP ${String(removed.status)}`);
}

/** Two calendars, "Work" with an event and a series, "Home" empty, and an address book, "Friends". */
async function reset(): Promise<void> {
  await Promise.all([WORK, HOME, FRIENDS].map(remove));
  await seedAccount({ origin: server.origin, calendarHome: gina.calendarHome, addressbookHome: gina.addressbookHome, credentials: gina }, [
    { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT', 'VTODO'], items: ['event-single.ics', 'event-recurring.ics', 'task-in-mixed-calendar.ics'] },
    { name: 'home', kind: 'calendar', displayName: 'Home', color: '#2E7D32', components: ['VEVENT', 'VTODO'], items: [] },
    { name: 'friends', kind: 'addressbook', displayName: 'Friends', items: ['contact-v3.vcf', '../corpus/vcard4-contact.vcf', '../corpus/vcard4-group.vcf'] },
  ]);
}

/** The addresses of the objects of a collection. */
async function members(url: string): Promise<string[]> {
  const listing = await dav(url, { method: 'PROPFIND', credentials: gina, headers: { Depth: '1' } });
  return hrefs(await listing.text()).filter((href) => /\.(?:ics|vcf)$/u.test(href));
}

/** The texts of the objects of a collection, unfolded. */
async function stored(url: string): Promise<string[]> {
  return Promise.all(
    (await members(url)).map(async (href) => {
      const text = await (await dav(new URL(href, server.origin).href, { method: 'GET', credentials: gina })).text();
      return text.replaceAll(/\r?\n[ \t]/gu, '');
    }),
  );
}

const event = (uid: string, ...content: string[]): string[] => ['BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20261201T000000Z', 'DTSTART:20270112T100000Z', 'DTEND:20270112T110000Z', ...content, 'END:VEVENT'];
const calendar = (...events: string[][]): string => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NymphMist//Test fixtures//EN', ...events.flat(), 'END:VCALENDAR', ''].join('\r\n');
const many = (count: number): string => calendar(...Array.from({ length: count }, (_, index) => event(`many-${String(index)}@nymphmist.test`, `SUMMARY:Number ${String(index)}`)));

/** Radicale schedules nothing and knows no address of its users: a server that does is imitated. */
const schedulingServer: Interception = {
  dav: (method, path, depth) =>
    method === 'OPTIONS'
      ? { status: 200, headers: { DAV: '1, 3, calendar-access, addressbook, calendar-auto-schedule' } }
      : method === 'PROPFIND' && path === gina.calendarHome && depth === '0'
        ? multistatus(
            propstat(
              gina.calendarHome,
              `<d:current-user-principal><d:href>${gina.calendarHome}</d:href></d:current-user-principal><c:calendar-home-set><d:href>${gina.calendarHome}</d:href></c:calendar-home-set>` +
                `<card:addressbook-home-set><d:href>${gina.addressbookHome}</d:href></card:addressbook-home-set>` +
                '<c:calendar-user-address-set><d:href>mailto:gina@example.org</d:href></c:calendar-user-address-set>',
            ),
          )
        : undefined,
};

interface Started {
  readonly context: BrowserContext;
  readonly page: Page;
  readonly errors: readonly string[];
  readonly methods: readonly string[];
}

describe.each(targets)('$label', (target) => {
  let browser: Browser;
  /** What the browser saves, and the files made for a test. */
  let folder: string;

  beforeAll(async () => {
    browser = await launch(target, { timeZone: 'Europe/Paris' });
  });
  afterAll(async () => {
    await browser.close();
  });
  beforeEach(async () => {
    await reset();
    folder = await mkdtemp(join(tmpdir(), 'nymphmist-e2e-'));
    return async () => {
      await rm(folder, { recursive: true });
    };
  });

  /** Signs gina in, with January 2027 shown and the refresh over. */
  async function start(interception?: Interception): Promise<Started> {
    const context = await browser.createBrowserContext({ downloadBehavior: { policy: 'allow', downloadPath: folder } });
    const methods: string[] = [];
    const { page, errors } = await openApplication(context, applicationUrl, {
      prepare: async (opened) => {
        await withLookups(opened);
        await watchWorkers(opened);
        await opened.setViewport({ width: 1200, height: 850 });
        await prepare(methods, interception)(opened);
      },
    });
    await submitForm(page, { username: gina.user, password: gina.password });
    await goTo(page, '2027-01-12');
    await refreshed(page);
    return { context, page, errors, methods };
  }

  async function finish({ context, page, errors }: Started, expected: readonly string[] = []): Promise<void> {
    expect(await violations(page)).toEqual([]);
    expect(errors.filter((error) => !expected.some((text) => error.includes(text)))).toEqual([]);
    await context.close();
  }

  const writes = ({ methods }: Started): string[] => methods.filter((method) => WRITE_METHODS.has(method));

  async function made(name: string, text: string): Promise<{ readonly path: string }> {
    const path = join(folder, name);
    await writeFile(path, text);
    return { path };
  }

  /** The text of a file that the browser saved, once it is whole. */
  async function saved(name: string): Promise<string> {
    // Browsers write under another name first, or an empty file beside it.
    await expect.poll(() => readdir(folder), { timeout: 15_000 }).toContain(name);
    await expect.poll(async () => (await readFile(join(folder, name))).length).toBeGreaterThan(0);
    await expect.poll(async () => (await readdir(folder)).filter((file) => /\.(?:part|crdownload)$/u.test(file))).toEqual([]);
    return readFile(join(folder, name), 'utf8');
  }

  it('shows what an invitation from Outlook holds, then imports it at the right times (R-ARCH-4, R-DATA-40, R-DATA-43, R-DATA-46)', async () => {
    const started = await start();
    const { page } = started;
    await giveFile(page, fixture('outlook-invitation.ics'));
    expect(await importText(page, 'is new')).toContain('Import from outlook-invitation.ics The file holds 1 event.');
    // Read by "Romance Standard Time", shown in the time zone of the calendar.
    expect(await rows(page)).toEqual([['Weekly review', expect.stringMatching(/^Wed, 6 January 2027.* 14:30.*15:30, repeats$/u), 'New']]);
    expect(await offered(page)).toEqual(['Home', 'Home', 'Work']);
    expect(await workers(page)).toEqual(['nymphmist-import']);
    expect(writes(started)).toEqual([]);

    await pressImport(page, 'import');
    expect(await importText(page, 'imported into')).toContain('1 new event was imported into Home.');
    await pressImport(page, 'close');
    await importClosed(page);
    // Wednesdays, but the second on a Thursday.
    await entryCount(page, 'Weekly review', 4);
    await entryCount(page, '14 January', 1);
    expect(writes(started)).toEqual(['PUT']);
    expect((await stored(HOME))[0]).not.toContain('METHOD');
    await finish(started);
  });

  it('reads the file on the page when the script of the worker is gone, as in a tab older than an update of the server (R-DATA-46)', async () => {
    const started = await start({ missing: /\/assets\/import-worker-[\w-]+\.js$/u });
    const { page } = started;
    const answers: number[] = [];
    page.on('response', (response) => {
      if (response.url().includes('/import-worker-')) answers.push(response.status());
    });
    await giveFile(page, fixture('outlook-invitation.ics'));
    expect(await importText(page, 'is new')).toContain('Import from outlook-invitation.ics The file holds 1 event.');
    expect(answers).toEqual([404]);
    // Firefox reports the file that is missing.
    await finish(started, ['/import-worker-']);
  });

  it('takes a file dropped anywhere on the page, and never leaves the page for one (5.3)', async () => {
    const started = await start();
    const { page } = started;
    const text = await readFile(fixture('outlook-invitation.ics').path, 'utf8');
    /** One event of a drag from elsewhere, over the calendar; says what the page makes of it. */
    const drag = (type: 'dragover' | 'drop', count: number) =>
      page.evaluate(
        async (event, content, files) => {
          const dataTransfer = new DataTransfer();
          for (let i = 0; i < files; i += 1) dataTransfer.items.add(new File([content], `dropped-${String(i)}.ics`, { type: 'text/calendar' }));
          const over = new DragEvent(event, { bubbles: true, composed: true, cancelable: true, dataTransfer });
          const shell = document.querySelector('nm-shell');
          shell?.shadowRoot?.querySelector('nm-calendar')?.dispatchEvent(over);
          await new Promise(requestAnimationFrame);
          return { taken: over.defaultPrevented, words: shell?.shadowRoot?.querySelector('.drop')?.textContent.trim() ?? null };
        },
        type,
        text,
        count,
      );
    // The dialog comes after the first screen.
    await expect.poll(() => drag('dragover', 1)).toEqual({ taken: true, words: 'Drop the file to import it' });
    expect(await screenProblems(page)).toEqual([]);
    // Gone elsewhere, or given up.
    await expect.poll(() => page.evaluate(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('.drop') ?? null)).toBeNull();

    expect(await drag('dragover', 2)).toEqual({ taken: true, words: 'One file at a time' });
    expect(await drag('drop', 2)).toEqual({ taken: true, words: null });
    await importClosed(page);

    await drag('dragover', 1);
    expect(await drag('drop', 1)).toEqual({ taken: true, words: null });
    expect(await importText(page, 'is new')).toContain('Import from dropped-0.ics The file holds 1 event.');
    // Behind an open dialog, a file is refused, and the page stays.
    expect(await drag('dragover', 1)).toEqual({ taken: true, words: null });
    await pressImport(page, 'import');
    expect(await importText(page, 'imported into')).toContain('1 new event was imported into Home.');
    await pressImport(page, 'close');
    await entryCount(page, 'Weekly review', 4);
    expect(writes(started)).toEqual(['PUT']);
    await finish(started);
  });

  it('says what it leaves out, why and where; and takes nothing from a file that holds nothing (R-DATA-43)', async () => {
    const started = await start();
    const { page } = started;
    await giveFile(page, fixture('broken.ics'));
    expect(await importText(page, 'are new')).toContain('The file holds 3 events.');
    expect(await importText(page, 'left out')).toContain('9 items of the file are left out');
    expect((await rows(page, '.skipped table')).slice(0, 5)).toEqual([
      ['14', 'Buy milk', 'A task: only events are imported'],
      ['19', 'Broken line', 'It cannot be read'],
      ['24', 'No start', 'It does not say when it starts'],
      ['28', 'Dear diary', 'A journal entry: only events are imported'],
      ['32', '', 'Neither an event nor a contact'],
    ]);

    await pressImport(page, 'other-file');
    await giveAnother(page, await made('letter.txt', 'Dear Gina,\r\n'));
    await importText(page, 'This file holds neither events nor contacts: letter.txt.');

    // Tasks alone: nothing to import, and each is listed.
    const tasks = Array.from({ length: 120 }, (_, index) => ['BEGIN:VTODO', `UID:${String(index)}`, `SUMMARY:Task ${String(index)}`, 'END:VTODO']);
    await giveAnother(page, await made('tasks.ics', calendar(...tasks)));
    await importText(page, '120 items of the file are left out');
    await importText(page, 'Nothing to import');
    expect(await rows(page, '.skipped table')).toHaveLength(100);
    await page.evaluate(() => {
      document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-import-dialog')?.shadowRoot?.querySelector('details.skipped')?.setAttribute('open', '');
    });
    await pressImport(page, 'more');
    expect((await rows(page, '.skipped table')).at(-1)).toEqual(['480', 'Task 119', 'A task: only events are imported']);
    await pressImport(page, 'cancel');
    await importClosed(page);
    expect(await focused(page)).toBe('button Import…');
    expect(writes(started)).toEqual([]);
    await finish(started);
  });

  it('asks whether a guessed encoding reads well (R-DATA-42)', async () => {
    const started = await start();
    const { page } = started;
    await giveFile(page, fixture('windows-1252.vcf'));
    const asked = await importText(page, 'Does this read well ?');
    expect(asked).toContain('Aimé-Henri Becquerel');
    expect(asked).toContain('“Uranium” – 0,05 €');
    await pressImport(page, 'refuse');
    await importText(page, 'Save windows-1252.vcf again as UTF-8');

    await giveAnother(page, fixture('windows-1252.vcf'));
    await importText(page, 'Does this read well ?');
    await pressImport(page, 'accept');
    await importText(page, 'is new');
    expect(await rows(page)).toEqual([['Aimé-Henri Becquerel', 'New']]);
    await pressImport(page, 'import');
    await importText(page, '1 new contact was imported into Friends.');
    expect((await stored(FRIENDS)).join('')).toContain('FN:Aimé-Henri Becquerel');
    await finish(started);
  });

  it('exports a calendar, and finds it whole when it imports the file (R-DATA-50 to R-DATA-52)', async () => {
    const started = await start();
    const { page } = started;
    const exportWork = async () => {
      await (await listButton(page, 'Export…')).click();
      await listDialog(page, 'Export to a file');
      await page.evaluate(() => {
        const select = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot?.querySelector<HTMLSelectElement>('select.which');
        const work = [...(select?.options ?? [])].find((option) => option.textContent.trim() === 'Work');
        if (select == null || work === undefined) throw new Error('Work cannot be exported.');
        select.value = work.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await (await listButton(page, 'Save the file')).click();
      await listNotice(page, 'Exported to Work.ics.');
    };
    await exportWork();
    const file = await saved('Work.ics');
    expect(file.match(/BEGIN:VCALENDAR/gu)).toHaveLength(1);
    expect(file.match(/BEGIN:VTIMEZONE/gu)).toHaveLength(1);
    expect(file).toContain('\r\nX-WR-CALNAME:Work\r\n');
    // Everything of the calendar goes out, its task included.
    expect(file).toContain('\r\nBEGIN:VTODO\r\n');

    // The calendar that the file names is proposed: everything is there.
    const { path } = await made('again.ics', file);
    await giveFile(page, { path });
    await importText(page, '2 are already there, and say the same.');
    expect((await offered(page))[0]).toBe('Work');
    expect(await importText(page, 'Nothing to import')).toContain('1 item of the file is left out');

    await chooseTarget(page, 'Home');
    await importText(page, '2 are new.');
    await pressImport(page, 'import');
    await importText(page, '2 new events were imported into Home.');
    const [copy, original] = await Promise.all([stored(HOME), stored(WORK)]);
    expect(copy).toHaveLength(2);
    const summaries = (texts: string[]) => texts.flatMap((text) => text.match(/^(?:SUMMARY|DTSTART|RRULE|RECURRENCE-ID)[;:].*$/gmu) ?? []).sort();
    expect(summaries(copy)).toEqual(summaries(original.filter((text) => text.includes('BEGIN:VEVENT'))));
    await finish(started);
  });

  it('says why it made no file, when it cannot read what it would hold (7.4, R-DATA-51)', async () => {
    const started = await start();
    const { page } = started;
    await (await listButton(page, 'Export…')).click();
    await listDialog(page, 'Export to a file');
    await breakDatabase(page);
    await (await listButton(page, 'Save the file')).click();
    await listNotice(page, 'This browser could not use the data that it keeps for this application.');
    const said = await page.evaluate(() => {
      const list = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-collection-list')?.shadowRoot;
      return [...(list?.querySelectorAll('.alert p:not(.notice), details:has(> ul) :is(p, li)') ?? [])].map((element) => element.textContent.replaceAll(/[\u2068\u2069]/gu, '').trim());
    });
    expect(said).toEqual(['Reload the page; if this persists, make room on this device.', 'The local database (IndexedDB) failed: it is full, was cleared, or is not allowed here.', 'Error: storage, UnknownError: The database is damaged']);
    expect(await screenProblems(page)).toEqual([]);
    expect(await readdir(folder)).toEqual([]);
    await finish(started);
  });

  it('leaves, replaces or copies what is there and differs, as the user chooses (R-DATA-44)', async () => {
    const started = await start();
    const { page } = started;
    const uid = '5b0e7a52-8c1d-4f0e-9d33-2f6a1c4e8b01@nymphmist.test';
    const file = await made('changes.ics', calendar(event(uid, 'SUMMARY:Project review by mail', 'SEQUENCE:1'), event('new@nymphmist.test', 'SUMMARY:Something else')));
    const outcomes = async () => (await rows(page)).map((row) => row[2]);
    const titles = async () => (await stored(WORK)).flatMap((text) => text.match(/^SUMMARY.*$/gmu) ?? []).sort();

    await giveFile(page, file);
    await chooseTarget(page, 'Work');
    const text = await importText(page, 'and differs.');
    expect(text).toContain('1 is new. 1 is already there, and differs.');
    expect(await outcomes()).toEqual(['Left as on the server', 'New']);
    await importText(page, 'Import 1 event');
    await tick(page, 'input[value="copy"]');
    expect(await outcomes()).toEqual(['Copied', 'New']);
    await tick(page, 'input[value="update"]');
    expect(await outcomes()).toEqual(['Replaced', 'New']);
    await importText(page, 'Import 2 events');
    await pressImport(page, 'import');
    const report = await importText(page, 'imported into');
    expect(report).toContain('1 new event was imported into Work. 1 was replaced.');
    expect(await titles()).toEqual(expect.arrayContaining(['SUMMARY:Project review by mail', 'SUMMARY:Something else']));
    expect(await titles()).not.toContain('SUMMARY:Project review');

    // An older version, as a copy: the event of the server stays.
    await pressImport(page, 'other-file');
    await giveAnother(page, await made('older.ics', calendar(event(uid, 'SUMMARY:Project review as a draft'))));
    // The last calendar imported into is proposed again.
    expect((await offered(page))[0]).toBe('Work');
    await importText(page, '1 of them is older in the file than on the server.');
    await tick(page, 'input[value="copy"]');
    await pressImport(page, 'import');
    await importText(page, '1 new event was imported into Work.');
    expect(await titles()).toEqual(expect.arrayContaining(['SUMMARY:Project review by mail', 'SUMMARY:Project review as a draft']));
    await finish(started);
  });

  it('lets the server write to nobody, unless the user wants it (R-DATA-47)', async () => {
    const started = await start(schedulingServer);
    const { page } = started;
    const meeting = (uid: string) =>
      event(uid, `SUMMARY:Meeting ${uid}`, 'ORGANIZER;CN=Gina:mailto:gina@example.org', 'ATTENDEE;CN=Gina;PARTSTAT=ACCEPTED:mailto:gina@example.org', 'ATTENDEE;CN=Hugo;PARTSTAT=ACCEPTED:mailto:hugo@example.org');
    const invitation = event('party', 'SUMMARY:Party', 'ORGANIZER;CN=Hugo:mailto:hugo@example.org', 'ATTENDEE;CN=Gina;PARTSTAT=ACCEPTED:mailto:gina@example.org');
    await giveFile(page, await made('meetings.ics', calendar(meeting('one'), meeting('two'), invitation, event('alone', 'SUMMARY:Alone'))));
    const text = await importText(page, 'writes to people by itself');
    expect(text).toContain('2 events are meetings of yours. 1 event is an invitation that you answered.');
    await pressImport(page, 'import');
    await importText(page, '4 new events were imported into Home.');
    const byTitle = async (title: string) => (await stored(HOME)).find((item) => item.includes(`SUMMARY:${title}`)) ?? '';
    expect((await byTitle('Meeting one')).match(/^ATTENDEE.*hugo.*$/mu)?.[0]).toContain('SCHEDULE-AGENT=CLIENT');
    expect((await byTitle('Party')).match(/^ORGANIZER.*$/mu)?.[0]).toContain('SCHEDULE-AGENT=CLIENT');
    expect(await byTitle('Alone')).not.toContain('SCHEDULE-AGENT');

    await pressImport(page, 'other-file');
    await giveAnother(page, await made('another.ics', calendar(meeting('three'))));
    await importText(page, '1 event is a meeting of yours.');
    await tick(page, '.notify input');
    await pressImport(page, 'import');
    await importText(page, '1 new event was imported into Home.');
    expect(await byTitle('Meeting three')).not.toContain('SCHEDULE-AGENT');
    await finish(started);
  });

  it('stops when asked, says what was not done, and goes on where it stopped (R-DATA-45)', async () => {
    const started = await start();
    const { page } = started;
    const file = await made('many.ics', many(600));
    await giveFile(page, file);
    await importText(page, '600 are new.');
    // A long list is shown in parts.
    expect(await rows(page)).toHaveLength(100);
    await pressImport(page, 'more');
    expect(await rows(page)).toHaveLength(200);
    await pressImport(page, 'import');
    await importText(page, 'Importing into Home…');
    // Going to the contacts neither ends the import nor loses its report, and closing the page asks first.
    await page.evaluate(() => { location.hash = '#contacts'; });
    await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts') != null);
    expect(await page.evaluate(() => { const leaving = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(leaving); return leaving.defaultPrevented; })).toBe(true);
    await page.keyboard.press('Escape');
    // Once something has been written: on a busy machine, the first answer takes its time.
    const progress = await page.waitForSelector('nm-shell >>> nm-import-dialog >>> progress');
    await expect.poll(() => progress?.evaluate((element) => element.value), { timeout: 20_000 }).toBeGreaterThan(0);
    await pressImport(page, 'stop');
    const report = await importText(page, 'You stopped the import.');
    const done = Number(/\b(\d{1,3}) new events? w/u.exec(report)?.[1] ?? 0);
    expect(report).toContain(`${String(600 - done)} were not tried.`);
    expect(done).toBeGreaterThan(0);
    // The request that was under way may have arrived.
    const there = (await members(HOME)).length;
    expect(there - done).toBeGreaterThanOrEqual(0);
    expect(there - done).toBeLessThanOrEqual(1);

    await pressImport(page, 'other-file');
    await giveAnother(page, file);
    expect(await importText(page, 'say the same')).toContain(`${String(600 - there)} are new. ${String(there)} are already there, and say the same.`);
    await finish(started);
  });

  it('reports what the server refuses, and ends when it takes nothing more (R-DATA-45)', async () => {
    let answers: readonly number[] = [];
    let puts = 0;
    const started = await start({
      dav: (method) => {
        const status = method === 'PUT' ? answers[puts++] : undefined;
        return status === undefined || status === 0 ? undefined : { status };
      },
    });
    const { page } = started;
    await giveFile(page, await made('five.ics', many(5)));
    await importText(page, '5 are new.');
    answers = [0, 403, 500];
    await pressImport(page, 'import');
    const report = await importText(page, 'could not be imported');
    expect(report).toContain('3 new events were imported into Home. 2 could not be imported.');
    expect(await rows(page)).toEqual([
      ['Number 1', 'The server refused it', 'HTTP 403'],
      ['Number 2', 'The server failed', 'HTTP 500'],
    ]);

    // Only what is missing is new; then the server has no room left.
    await pressImport(page, 'other-file');
    await giveAnother(page, await made('five.ics', many(5)));
    await importText(page, '2 are new. 3 are already there, and say the same.');
    puts = 0;
    answers = [507];
    await pressImport(page, 'import');
    expect(await importText(page, 'no room left')).toContain('No new event was imported into Home. The server has no room left for this account. 2 were not tried.');
    await finish(started, ['403', '500', '507', 'Failed to load resource']);
  });

  it('refuses a file over the limits of the deployment, whole (R-DATA-46)', async () => {
    const config = {
      dav: { mode: 'pinned', base: '/dav/' },
      sourceUrl: 'https://github.com/liotier/NymphMist-CalDAV-CardDAV-client',
      limits: { importMegabytes: 1, importItems: 4 },
    };
    const started = await start({ config });
    const { page } = started;
    await giveFile(page, await made('five.ics', many(5)));
    await importText(page, 'At most 4 events or contacts can be imported at once, and five.ics holds more.');
    await giveAnother(page, await made('large.ics', 'x'.repeat(1_000_001)));
    await importText(page, 'The largest file that can be imported here is 1 MB, and large.ics is larger.');
    await giveAnother(page, await made('four.ics', many(4)));
    await importText(page, '4 are new.');
    await finish(started);
  });

  it('exports one event, the events found, one contact, a search and a group (R-DATA-50)', async () => {
    const started = await start();
    const { page } = started;
    await goTo(page, '2026-12-15');
    await openEvent(page, 'Project review');
    await press(page, 'Export', 'calendar');
    await notice(page, 'Exported to Project review.ics.');
    const single = await saved('Project review.ics');
    expect(single.match(/BEGIN:VEVENT/gu)).toHaveLength(1);
    expect(single).toContain('BEGIN:VTIMEZONE');

    // The events found, each once and with all its occurrences, whatever the days shown.
    const box = await page.waitForSelector('nm-shell >>> nm-calendar >>> input[type="search"]');
    await box?.type('e');
    await (await page.waitForSelector('nm-shell >>> nm-calendar >>> button.export-found:not([aria-disabled="true"])'))?.click();
    await notice(page, 'Exported to Events.ics.');
    const several = await saved('Events.ics');
    const found = await page.$eval('nm-shell >>> nm-calendar >>> h2', (heading) => Number.parseInt(heading.textContent.trim(), 10));
    expect(found).toBeGreaterThan(1);
    expect(new Set(several.match(/^UID:.*$/gmu)).size).toBe(found);
    expect(several).toContain('RRULE:');

    await page.evaluate(() => { location.hash = '#contacts'; });
    await waitForCount(page, '2 contacts');
    const names = (text: string) => (text.match(/^FN.*$/gmu) ?? []).map((line) => line.replace(/^FN[^:]*:/u, '').trim());
    const contactsButton = async (name: string) => (await page.waitForSelector(`nm-shell >>> nm-contacts >>> button.${name}:not([aria-disabled="true"])`))?.click();
    await contactsButton('export-list');
    const all = names(await saved('Contacts.vcf'));
    expect(all).toHaveLength(2);

    const first = all[0] ?? '';
    await open(page, first);
    await contactsButton('export');
    expect(names(await saved(`${first}.vcf`))).toEqual([first]);

    // A group goes out with the card that makes it.
    const group = await page.evaluate(() => {
      const select = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-contacts')?.shadowRoot?.querySelector<HTMLSelectElement>('.toolbar select');
      const option = [...(select?.options ?? [])].find((candidate) => candidate.value !== '');
      if (select == null || option === undefined) throw new Error('No group.');
      select.value = option.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return option.textContent.replaceAll(/[\u2068\u2069]/gu, '').split('(')[0]?.trim() ?? '';
    });
    await contactsButton('export-list');
    expect(await saved(`${group}.vcf`)).toMatch(/^KIND:group\r$/mu);
    expect(writes(started)).toEqual([]);
    await finish(started);
  });

  it('works by the keyboard, at 360 pixels, and for those who hear the page (R-UX-10, R-UX-30)', async () => {
    const started = await start();
    const { page } = started;
    const problems = async (step: string) => {
      expect(await screenProblems(page), step).toEqual([]);
    };
    await (await listButton(page, 'Export…')).focus();
    await page.keyboard.press('Enter');
    await listDialog(page, 'Export to a file');
    await problems('export');
    await page.keyboard.press('Escape');

    await (await listButton(page, 'Import…')).focus();
    await page.keyboard.press('Enter');
    await importText(page, 'Import from a file');
    await problems('choice');
    await giveAnother(page, fixture('broken.ics'));
    await importText(page, 'are new');
    // The heading has the focus, and is read out.
    expect(await focused(page)).toBe('h2 Import from broken.ics');
    await problems('preview');
    await page.setViewport({ width: 360, height: 640 });
    const overflow = await page.evaluate(() => {
      const dialog = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-import-dialog')?.shadowRoot?.querySelector('dialog');
      return dialog == null ? undefined : dialog.scrollWidth - dialog.clientWidth;
    });
    expect(overflow).toBe(0);
    await problems('preview, narrow');
    await (await page.waitForSelector('nm-shell >>> nm-import-dialog >>> button.import'))?.focus();
    await page.keyboard.press('Enter');
    await importText(page, '3 new events were imported into Home.');
    await problems('report');
    await page.keyboard.press('Escape');
    await importClosed(page);
    await finish(started);
  });
});
