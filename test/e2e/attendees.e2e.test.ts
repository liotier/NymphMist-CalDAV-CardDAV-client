// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M10, in the browser, on a server that tells nobody (R-DATA-29): people
// invited from the contacts or by an address, the user's own address asked
// for once, the invitation to send, and the invitations of others as the
// user answered them; and on one that knows when people are busy (R-DATA-71).

import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, BrowserContext, Page } from 'puppeteer-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { findProperties, findComponents, parameterValues, parseComponent } from '../../packages/core/src/index.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import type { Account } from '../servers/stack.js';
import { screenProblems } from './accessibility.js';
import { clean } from './contact-helpers.js';
import { choose, daySpot, dialogButtons, dialogText, drag, editorOpen, editorText, entries, entryCount, entrySpot, goTo, openEvent, press, retype, withLookups } from './event-helpers.js';
import { browserTargets, launch, openApplication, referenceServer, violations } from './harness.js';
import { applicationUrl, fromAccount, type Interception, multistatus, prepare, propstat, submitForm } from './sign-in-helpers.js';

const targets = await browserTargets();
const server = referenceServer();
const lena = ((): Account => {
  const found = server.accounts.find(({ user }) => user === 'lena');
  if (found === undefined) throw new Error('No account lena.');
  return found;
})();

const LIST = 'nm-shell >>> nm-collection-list >>> ';
const EDITOR = 'nm-shell >>> nm-calendar >>> nm-event-editor >>> ';
const EVENT = 'nm-shell >>> nm-calendar >>> nm-event-view >>> ';
const DAY = '2027-01-06';

const home = (path: string): string => `${server.origin}${path}`;

async function put(path: string, type: string, ...lines: readonly string[]): Promise<void> {
  const { status } = await dav(home(path), { method: 'PUT', credentials: lena, body: [...lines, ''].join('\r\n'), headers: { 'Content-Type': type } });
  expect(status).toBeLessThan(300);
}

const card = (uid: string, ...lines: readonly string[]): Promise<void> => put(`${lena.addressbookHome}people/${uid}.vcf`, 'text/vcard', 'BEGIN:VCARD', 'VERSION:3.0', `UID:${uid}`, ...lines, 'END:VCARD');

/** An invitation of Otto's, on a day of January 2027: one that the month shows whole. */
const invitation = (uid: string, day: string, ...lines: readonly string[]): Promise<void> =>
  put(
    `${lena.calendarHome}work/${uid}.ics`,
    'text/calendar',
    ...['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A client//EN', 'BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20270101T000000Z', `DTSTART:202701${day}T080000Z`, 'DURATION:PT1H'],
    ...['ORGANIZER;CN=Otto Hahn:mailto:otto@example.org', ...lines, 'END:VEVENT', 'END:VCALENDAR'],
  );

/** The only event of the calendar whose text holds `summary`. */
async function written(summary: string): Promise<string> {
  const response = await dav(home(`${lena.calendarHome}work/`), {
    method: 'REPORT',
    credentials: lena,
    headers: { Depth: '1' },
    body: '<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"/></c:filter></c:calendar-query>',
  });
  const found = [...(await response.text()).matchAll(/BEGIN:VCALENDAR[\s\S]*?END:VCALENDAR/gu)].map(([text]) => `${text.replaceAll('&#13;', '\r').replaceAll(/\r?\n/gu, '\r\n')}\r\n`).filter((text) => text.includes(`SUMMARY:${summary}`));
  expect(found).toHaveLength(1);
  return found[0] ?? '';
}

/** Who invites, and each of those invited, with the role and the answer. */
function people(text: string): { readonly organizer: string | undefined; readonly invited: readonly string[] } {
  const [event] = findComponents(parseComponent(text), 'VEVENT');
  const words = (name: string): string[] => (event === undefined ? [] : findProperties(event, name)).map((property) => [...['CN', 'ROLE', 'PARTSTAT'].map((parameter) => parameterValues(property, parameter)[0] ?? ''), property.value].filter((word) => word !== '').join(' '));
  return { organizer: words('ORGANIZER')[0], invited: words('ATTENDEE') };
}

/** Radicale schedules nothing: a server that does is imitated, which knows of Lise alone when she is busy, as `known` has it. */
const schedulingServer = (known: { busy: string }): Interception => {
  const outbox = `${lena.calendarHome}outbox/`;
  const href = (name: string, value: string): string => `<${name}><d:href>${value}</d:href></${name}>`;
  const principal = [href('d:current-user-principal', lena.calendarHome), href('c:calendar-home-set', lena.calendarHome), href('card:addressbook-home-set', lena.addressbookHome), href('c:calendar-user-address-set', 'mailto:lena@example.org'), href('c:schedule-outbox-URL', outbox)];
  return {
    dav: (method, path, depth) => {
      if (method === 'OPTIONS') return { status: 200, headers: { DAV: '1, 3, calendar-access, addressbook, calendar-auto-schedule' } };
      if (method === 'PROPFIND' && path === lena.calendarHome && depth === '0') return multistatus(propstat(lena.calendarHome, principal.join('')));
      if (method !== 'POST' || path !== outbox) return undefined;
      const time = `<c:request-status>2.0;Success</c:request-status><c:calendar-data>BEGIN:VCALENDAR\nBEGIN:VFREEBUSY\n${known.busy}END:VFREEBUSY\nEND:VCALENDAR\n</c:calendar-data>`;
      const responses = [[href('c:recipient', 'mailto:lise@work.example'), time], [href('c:recipient', 'mailto:otto@example.org'), '<c:request-status>3.7;Unknown</c:request-status>']];
      return { status: 200, body: `<?xml version="1.0"?><c:schedule-response xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">${responses.map((parts) => `<c:response>${parts.join('')}</c:response>`).join('')}</c:schedule-response>` };
    },
  };
};

/** Types in the field that has the focus. */
const type = (page: Page, text: string, ...keys: readonly ('Enter' | 'ArrowDown')[]): Promise<void> =>
  keys.reduce(async (before, key) => { await before; await page.keyboard.press(key); }, page.keyboard.type(text));

/** The people listed in the form, each as a line. */
const listedPeople = (page: Page): Promise<string[]> =>
  page.$$eval(`${EDITOR}.people .item`, (items) => items.map((item) => [item.querySelector('.who')?.textContent, ...[...item.querySelectorAll('select')].map((select) => select.selectedOptions[0]?.textContent)].join(' '))).then((texts) => texts.map(clean));

/** Which field has the focus. */
const at = (page: Page): Promise<string> =>
  page.evaluate(() => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement != null) active = active.shadowRoot.activeElement;
    return active?.getAttribute('data-field') ?? active?.tagName ?? '';
  });

beforeAll(async () => {
  for (const path of [`${lena.calendarHome}work/`, `${lena.addressbookHome}people/`]) await dav(home(path), { method: 'DELETE', credentials: lena });
  await seedAccount({ origin: server.origin, calendarHome: lena.calendarHome, addressbookHome: lena.addressbookHome, credentials: lena }, [
    { name: 'work', kind: 'calendar', displayName: 'Work', color: '#1565C0', components: ['VEVENT'], items: [] },
    { name: 'people', kind: 'addressbook', displayName: 'People', items: [] },
  ]);
  await card('lise', 'FN:Lise Meitner', 'N:Meitner;Lise;;;', 'EMAIL;TYPE=WORK:lise@work.example', 'EMAIL;TYPE=HOME:lise@home.example', 'CATEGORIES:Physicists');
  await card('otto', 'FN:Otto Hahn', 'N:Hahn;Otto;;;', 'EMAIL:otto@example.org', 'CATEGORIES:Physicists');
  await card('emmy', 'FN:Emmy Noether', 'N:Noether;Emmy;;;', 'EMAIL:emmy@example.org');
  await card('mute', 'FN:Lionel Mute', 'N:Mute;Lionel;;;', 'TEL:+49 30 901820');
});

describe.each(targets)('$label', (target) => {
  let browser: Browser;
  let context: BrowserContext;
  let folder: string;

  beforeAll(async () => {
    browser = await launch(target, { timeZone: 'Europe/Paris' });
    folder = await mkdtemp(join(tmpdir(), 'nymphmist-invitations-'));
  });
  afterAll(async () => {
    await browser.close();
    await rm(folder, { recursive: true, force: true });
  });
  beforeEach(async () => {
    context = await browser.createBrowserContext({ downloadBehavior: { policy: 'allow', downloadPath: folder } });
  });
  afterEach(async () => {
    await context.close();
  });

  async function signedIn(interception: Interception = {}): Promise<{ readonly page: Page; readonly errors: readonly string[] }> {
    const { page, errors } = await openApplication(context, applicationUrl, {
      prepare: async (blank) => {
        await blank.setViewport({ width: 1280, height: 900 });
        await withLookups(blank);
        await prepare([], interception)(blank);
      },
    });
    await submitForm(page, { username: lena.user, password: lena.password });
    await page.waitForSelector(`${LIST}section`);
    await goTo(page, DAY);
    return { page, errors };
  }

  it('invites people from the contacts, by a group or by an address, and gives what to send them (R-DATA-29)', async () => {
    const summary = `Splitting the atom ${target.label}`;
    const { page, errors } = await signedIn();
    await press(page, 'New event', 'calendar');
    await retype(page, 'Title', summary);
    await page.focus(`${EDITOR}[data-field=person]`);

    // Whoever has no address of e-mail cannot be invited; whoever has two is there by each.
    await type(page, 'li');
    await vi.waitFor(async () => {
      expect((await page.$$eval(`${EDITOR}.found button`, (found) => found.map(({ textContent }) => textContent))).map(clean)).toEqual(['Lise Meitner lise@work.example', 'Lise Meitner lise@home.example']);
    });
    expect(clean(await editorText(page, '.found-count'))).toBe('2 found.');
    expect(await screenProblems(page)).toEqual([]);

    // The first invitation asks who invites; the next ones do not (R-PROTO-50).
    await type(page, '', 'ArrowDown', 'Enter');
    await vi.waitFor(async () => { expect(await at(page)).toBe('own-address'); });
    await type(page, '', 'Enter');
    expect(await listedPeople(page)).toEqual([]);
    await type(page, 'Lena', 'Enter');
    await vi.waitFor(async () => { expect(await editorText(page, '#about-person')).toBe('Invitations need an e-mail address of yours, to which people answer.'); });
    await type(page, ' Weber <lena@example.org>', 'Enter');
    await vi.waitFor(async () => { expect(await listedPeople(page)).toEqual(['Lise Meitner lise@work.example needed no answer yet']); });
    expect(await at(page)).toBe('person');
    expect(clean(await editorText(page, '.people'))).toContain('You invite as lena@example.org.');

    // A group, without whoever is there already; an address, with a name.
    await type(page, 'phys', 'Enter');
    await vi.waitFor(async () => { expect(await listedPeople(page)).toHaveLength(2); });
    await type(page, 'Marie Curie <marie@example.org>', 'Enter');
    await vi.waitFor(async () => { expect((await listedPeople(page)).slice(1)).toEqual(['Otto Hahn otto@example.org needed no answer yet', 'Marie Curie marie@example.org needed no answer yet']); });
    await vi.waitFor(async () => {
      expect(clean(await editorText(page, '.scheduling'))).toBe('The server tells nobody: Lise Meitner, Otto Hahn, and Marie Curie will not know of this change unless you tell them.');
    });
    expect(await screenProblems(page)).toEqual([]);

    // The organiser notes the answers that reach them otherwise.
    await page.select(`${EDITOR}[data-field=role-1]`, 'OPT-PARTICIPANT');
    await page.select(`${EDITOR}[data-field=answer-0]`, 'ACCEPTED');
    await press(page, 'Remove Marie Curie');
    await vi.waitFor(async () => { expect(await listedPeople(page)).toEqual(['Lise Meitner lise@work.example needed accepted', 'Otto Hahn otto@example.org optional no answer yet']); });

    // What is typed and not added yet is not lost at "Save": it invites, or is refused.
    await type(page, 'nobody');
    await press(page, 'Save');
    await vi.waitFor(async () => { expect(await editorText(page, '#about-person')).toBe('Nobody of that name in your contacts, and it is no e-mail address.'); });
    expect(await at(page)).toBe('person');
    await retype(page, 'Invite', 'emmy@example.org');
    await press(page, 'Save');
    await editorOpen(page, false);
    expect(people(await written(summary))).toEqual({
      organizer: 'Lena Weber mailto:lena@example.org',
      invited: ['Lise Meitner REQ-PARTICIPANT ACCEPTED mailto:lise@work.example', 'Otto Hahn OPT-PARTICIPANT NEEDS-ACTION mailto:otto@example.org', 'Emmy Noether REQ-PARTICIPANT NEEDS-ACTION mailto:emmy@example.org'],
    });

    // What to send, since the server sends nothing: a message to them all, and the invitation to attach.
    await openEvent(page, summary);
    const link = await page.waitForSelector(`${EVENT}.unsent a`);
    const mail = new URL((await link?.evaluate((a) => a.getAttribute('href'))) ?? '');
    expect(await screenProblems(page)).toEqual([]);
    expect(mail.pathname).toBe('lise@work.example,otto@example.org,emmy@example.org');
    expect(mail.searchParams.get('subject')).toBe(summary);
    expect(mail.searchParams.get('body')).toMatch(/^Splitting the atom .*\r\n.*January 6, 2027.*\(Europe\/Paris\)$/u);
    await page.click(`${EVENT}.unsent button`);
    const file = `${summary.replaceAll(/[^\p{L}\p{N}. ()-]/gu, '-')}.ics`;
    await vi.waitFor(async () => { expect(clean((await page.$eval(`${EVENT}.said`, ({ textContent }) => textContent)))).toMatch(/^Exported to Splitting the atom .*\.ics\.$/u); });
    await vi.waitFor(async () => { expect((await readdir(folder)).filter((name) => name.endsWith('.ics')), file).toHaveLength(1); });
    const [saved] = await readdir(folder);
    const invited = await readFile(join(folder, saved ?? ''), 'utf8');
    expect(invited).toContain('\r\nMETHOD:REQUEST\r\n');
    expect(people(invited)).toEqual(people(await written(summary)));
    expect(await screenProblems(page)).toEqual([]);

    // The form, open again, has them all, and gives up one.
    await press(page, 'Edit', 'calendar');
    await editorOpen(page, true);
    expect(await listedPeople(page)).toEqual(['Lise Meitner lise@work.example needed accepted', 'Otto Hahn otto@example.org optional no answer yet', 'Emmy Noether emmy@example.org needed no answer yet']);
    // An answer is to a time: it falls when the event moves, and comes back with the former time.
    const answer = async (): Promise<string | undefined> => (await listedPeople(page))[0];
    await choose(page, 'Start time', '15:00');
    await vi.waitFor(async () => { expect(await answer()).toBe('Lise Meitner lise@work.example needed no answer yet'); });
    expect(await editorText(page, '.again')).toBe('It takes place at another time: what people answered was for the former one, and they are asked again.');
    await choose(page, 'Start time', '08:00');
    await vi.waitFor(async () => { expect(await answer()).toBe('Lise Meitner lise@work.example needed accepted'); });
    expect(await editorText(page, '.again')).toBe('');
    await press(page, 'Remove Emmy Noether');
    await vi.waitFor(async () => { expect(clean(await editorText(page, '.scheduling'))).toContain('Emmy Noether'); });
    await press(page, 'Save');
    await editorOpen(page, false);
    expect(people(await written(summary)).invited.map((line) => line.split(':')[1])).toEqual(['lise@work.example', 'otto@example.org']);

    // A drag moves the event all the same, and says first what becomes of the answers.
    await drag(page, await entrySpot(page, [summary]), await daySpot(page, '2027-01-13'));
    expect(clean(await dialogText(page, 'calendar', 'Change'))).toContain('It takes place at another time: what people answered was for the former one, and they are asked again.');
    expect(await screenProblems(page)).toEqual([]);
    await press(page, 'Change it', 'calendar');
    await vi.waitFor(async () => { expect(people(await written(summary)).invited).toEqual(['Lise Meitner REQ-PARTICIPANT NEEDS-ACTION mailto:lise@work.example', 'Otto Hahn OPT-PARTICIPANT NEEDS-ACTION mailto:otto@example.org']); });
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('shows the invitations of others as the user answered them, once it knows who the user is (R-DATA-29)', async () => {
    await invitation('declined', '07', 'SUMMARY:Alchemy', 'ATTENDEE;PARTSTAT=DECLINED:mailto:lena@example.org');
    await invitation('unanswered', '08', 'SUMMARY:Transmutation', 'ATTENDEE:mailto:Lena@example.org', 'ATTENDEE;PARTSTAT=ACCEPTED;CN=Lise Meitner:mailto:lise@work.example');
    const { page, errors } = await signedIn();
    await entryCount(page, 'Alchemy', 1);
    expect((await entries(page)).join(' ')).not.toMatch(/you declined|waits for your answer/u);

    // Nobody else may invite to it: the form says who does.
    await openEvent(page, 'Transmutation');
    expect(await page.$(`${EVENT}.unsent`)).toBeNull();
    await press(page, 'Close', 'calendar');

    await fromAccount(page, '.preferences');
    const PREFERENCES = 'nm-shell >>> nm-preferences >>> ';
    const address = await page.waitForSelector(`${PREFERENCES}input.address`);
    await address?.type('lena');
    await page.keyboard.press('Tab');
    await vi.waitFor(async () => { expect(await page.$eval(`${PREFERENCES}#address-hint`, ({ textContent }) => textContent)).toBe('This is not an e-mail address: it is not kept.'); });
    await address?.type('@example.org');
    await page.keyboard.press('Tab');
    await vi.waitFor(async () => { expect(await page.$eval(`${PREFERENCES}#address-hint`, ({ textContent }) => textContent)).toMatch(/^Invitations to your events/u); });
    expect(await screenProblems(page)).toEqual([]);
    await page.click(`${PREFERENCES}form button`);

    await vi.waitFor(async () => {
      const names = await entries(page);
      expect(names.find((name) => name.includes('Alchemy'))).toContain('you declined');
      expect(names.find((name) => name.includes('Transmutation'))).toContain('waits for your answer');
    });
    await openEvent(page, 'Transmutation');
    expect(await page.$(`${EVENT}.unsent`)).toBeNull();
    expect(await dialogButtons(page)).toContain('Edit');
    await press(page, 'Edit', 'calendar');
    await editorOpen(page, true);
    expect(await page.$(`${EDITOR}[data-field=person]`)).toBeNull();
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('says who is busy at the time of the event, where the server knows (R-DATA-71)', async () => {
    const known = { busy: 'FREEBUSY:20270106T093000Z/20270106T103000Z\n' };
    const { page, errors } = await signedIn(schedulingServer(known));
    // What the form asks: the bodies of its requests, which no interception reads in both browsers.
    await page.evaluate(() => {
      const send = globalThis.fetch;
      const asked: string[] = [];
      Object.assign(globalThis, { asked });
      globalThis.fetch = (input, init) => {
        if (init?.method === 'POST') asked.push(init.body as string);
        return send(input, init);
      };
    });
    const lastAsked = async (): Promise<string[] | undefined> =>
      (await page.evaluate(() => (globalThis as unknown as { readonly asked: readonly string[] }).asked.at(-1)))?.split('\r\n').filter((line) => /^(?:DTSTART|DTEND|ORGANIZER|ATTENDEE)/u.test(line));
    await press(page, 'New event', 'calendar');
    await choose(page, 'Start time', '10:00');
    await page.focus(`${EDITOR}[data-field=person]`);
    // An address typed brings the name of the contact who has it.
    await type(page, 'lise@work.example', 'Enter');
    await type(page, 'otto@example.org', 'Enter');
    const busy = async (): Promise<string> => clean(await editorText(page, '.busy-people'));
    await vi.waitFor(async () => { expect(await busy()).toMatch(/^Busy at this time: Lise Meitner \(10:30.{1,3}11:30( AM)?\)\.$/u); });
    const people = ['ORGANIZER:mailto:lena@example.org', 'ATTENDEE:mailto:lise@work.example', 'ATTENDEE:mailto:otto@example.org'];
    await vi.waitFor(async () => { expect(await lastAsked()).toEqual(['DTSTART:20270106T090000Z', 'DTEND:20270106T100000Z', ...people]); });
    expect(await screenProblems(page)).toEqual([]);
    known.busy = '';
    await choose(page, 'Start time', '14:00');
    await vi.waitFor(async () => { expect(await busy()).toBe('Free at this time: Lise Meitner.'); });
    expect(await lastAsked()).toEqual(['DTSTART:20270106T130000Z', 'DTEND:20270106T140000Z', ...people]);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });
});
