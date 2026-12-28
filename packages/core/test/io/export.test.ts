// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Export (R-DATA-50 to R-DATA-52), and the acceptance criterion of M7: what is exported and imported again is the same.

import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { EventDirectory } from '../../src/calendar/directory.js';
import { readEvents } from '../../src/calendar/series.js';
import { ZoneNames } from '../../src/calendar/zones.js';
import { contentKey, exportCalendar, exportContacts, exportInvitation, fileNameOf, findComponents, firstProperty, parseComponent, type Component } from '../../src/index.js';
import { fixture, lines, NOW, onlyItem, PRODUCT, readText } from './support.js';

const WHOLE = { now: NOW, product: PRODUCT, name: 'Work, home; and more', whole: true } as const;
const EVENTS = { now: NOW, product: PRODUCT, whole: false } as const;
const corpus = (extension: string): string[] =>
  readdirSync(fileURLToPath(new URL('../../../../test/fixtures/corpus/', import.meta.url)))
    .filter((name) => name.endsWith(extension))
    .map((name) => new TextDecoder().decode(fixture(`corpus/${name}`)));

const zone = (tzid: string, offset = '+0100'): string[] => ['BEGIN:VTIMEZONE', `TZID:${tzid}`, 'BEGIN:STANDARD', 'DTSTART:19700101T000000', `TZOFFSETFROM:${offset}`, `TZOFFSETTO:${offset}`, 'END:STANDARD', 'END:VTIMEZONE'];
const object = (uid: string, start: string, ...zones: string[]): string => lines('BEGIN:VCALENDAR', 'VERSION:2.0', ...zones, 'BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20261201T000000Z', `DTSTART${start}`, 'END:VEVENT', 'END:VCALENDAR');
const tzids = (calendar: Component): (string | undefined)[] => findComponents(calendar, 'VTIMEZONE').map((found) => firstProperty(found, 'TZID')?.value);
/** The instants at which the events of a calendar start. */
const starts = (calendar: Component): Record<string, string> =>
  Object.fromEntries(readEvents(calendar, new ZoneNames()).map(({ uid, master }) => [uid, new Date((master?.zone?.toInstant(master.start.wall) ?? 0) * 1000).toISOString()]));

describe('a calendar (R-DATA-51)', () => {
  it('is one VCALENDAR that names it, with every component of every object (R-DATA-52)', async () => {
    const { text, items, left } = await exportCalendar(corpus('.ics'), WHOLE);
    expect({ items, left }).toEqual({ items: corpus('.ics').length, left: 0 });
    const calendar = parseComponent(text);
    expect(firstProperty(calendar, 'NAME')?.value).toBe('Work\\, home\\; and more');
    expect(firstProperty(calendar, 'X-WR-CALNAME')?.value).toBe('Work\\, home\\; and more');
    expect(firstProperty(calendar, 'PRODID')?.value).toBe(PRODUCT);
    const names = new Set(calendar.children.flatMap((child) => (child.kind === 'component' ? child.name.toUpperCase() : [])));
    expect(names).toEqual(new Set(['VTIMEZONE', 'VEVENT', 'VTODO', 'VJOURNAL']));
  });

  it('defines each zone once, and before the events', async () => {
    const calendar = parseComponent((await exportCalendar(corpus('.ics'), WHOLE)).text);
    const defined = tzids(calendar);
    expect(new Set(defined).size).toBe(defined.length);
    const last = calendar.children.findLastIndex(({ name }) => name === 'VTIMEZONE');
    expect(last).toBeLessThan(calendar.children.findIndex((child) => child.kind === 'component' && child.name !== 'VTIMEZONE'));
  });

  it('keeps the definition on which all objects agree, byte for byte', async () => {
    const { text } = await exportCalendar([object('a', ';TZID=Europe/Paris:20270101T100000', ...zone('Europe/Paris')), object('b', ';TZID=Europe/Paris:20270701T100000', ...zone('Europe/Paris'))], WHOLE);
    expect(text).toContain(lines(...zone('Europe/Paris')));
    expect(tzids(parseComponent(text))).toEqual(['Europe/Paris']);
  });

  it('defines a zone from the platform when objects differ, or do not define it', async () => {
    for (const second of [zone('Europe/Paris', '+0200'), []]) {
      const { text } = await exportCalendar([object('a', ';TZID=Europe/Paris:19950701T100000', ...zone('Europe/Paris')), object('b', ';TZID=Europe/Paris:20270701T100000', ...second)], WHOLE);
      const calendar = parseComponent(text);
      expect(tzids(calendar)).toEqual(['Europe/Paris']);
      // Read by the definition alone, as another application would.
      const renamed = parseComponent(text.replaceAll('Europe/Paris', 'Custom'));
      expect(starts(renamed)).toEqual({ a: '1995-07-01T08:00:00.000Z', b: '2027-07-01T08:00:00.000Z' });
    }
  });

  it('keeps apart two zones that share a name which means nothing', async () => {
    const { text } = await exportCalendar(
      [object('a', ';TZID=Custom:20270101T100000', ...zone('Custom', '+0100')), object('b', ';TZID=Custom:20270101T100000', ...zone('Custom', '+0300')), object('c', ';TZID=Custom (2):20270101T100000', ...zone('Custom (2)', '+0500'))],
      WHOLE,
    );
    const calendar = parseComponent(text);
    expect(tzids(calendar)).toEqual(['Custom', 'Custom (3)', 'Custom (2)']);
    expect(starts(calendar)).toEqual({ a: '2027-01-01T09:00:00.000Z', b: '2027-01-01T07:00:00.000Z', c: '2027-01-01T05:00:00.000Z' });
  });

  it('ends every line with CRLF, folded ones included, whatever the server gave', async () => {
    const [source = ''] = corpus('.ics');
    const { text } = await exportCalendar([source.replaceAll('\r\n', '\n')], WHOLE);
    expect(text.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/u);
    expect(text).toBe((await exportCalendar([source], WHOLE)).text);
  });

  it('leaves out an object that cannot be read, and says so', async () => {
    expect(await exportCalendar(['BEGIN:VCALENDAR\r\n', object('a', ':20270101T100000Z')], WHOLE)).toMatchObject({ items: 1, left: 1 });
  });

  it('comes back the same when it is imported (acceptance of M7)', async () => {
    const sources = corpus('.ics').filter((text) => text.includes('BEGIN:VEVENT'));
    const file = readText((await exportCalendar(corpus('.ics'), WHOLE)).text);
    expect(file.name).toBe(WHOLE.name);
    expect(new Set(file.skipped.map(({ reason }) => reason))).toEqual(new Set(['task', 'journal']));
    const eventsOf = (text: string): string[] => findComponents(parseComponent(text), 'VEVENT').map((event) => contentKey(event)).sort();
    expect(file.items.flatMap(({ text }) => eventsOf(text)).sort()).toEqual(sources.flatMap(eventsOf).sort());
  });
});

describe('an event (R-DATA-50)', () => {
  it('goes with its occurrences and its zones, without a calendar name', async () => {
    const [invitation = ''] = readText(new TextDecoder().decode(fixture('import/outlook-invitation.ics'))).items.map(({ text }) => text);
    const { text } = await exportCalendar([invitation], EVENTS);
    expect(contentKey(parseComponent(text))).toBe(contentKey(parseComponent(invitation)));
    expect(tzids(parseComponent(text))).toEqual(['Romance Standard Time']);
    expect(text).not.toContain('X-WR-CALNAME');
  });

  it('goes without the task that shares its object (R-DATA-52)', async () => {
    const mixed = object('a', ':20270101T100000Z').replace('END:VCALENDAR', 'BEGIN:VTODO\r\nUID:a\r\nEND:VTODO\r\nEND:VCALENDAR');
    expect((await exportCalendar([mixed], EVENTS)).text).not.toContain('VTODO');
  });
});

describe('an invitation (R-DATA-29, RFC 5546 section 3.2.2)', () => {
  const event = (...more: string[]): string[] => ['BEGIN:VEVENT', 'UID:a', 'DTSTAMP:20261201T000000Z', 'DTSTART;TZID=Europe/Paris:20270105T100000', ...more, 'END:VEVENT'];
  const invited = ['ORGANIZER;SCHEDULE-AGENT=CLIENT:mailto:me@example.org', 'ATTENDEE;PARTSTAT=NEEDS-ACTION;SCHEDULE-STATUS="1.2,3.7";CN=Lise:mailto:lise@example.org'];
  const alarm = ['BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT15M', 'DESCRIPTION:D', 'END:VALARM'];
  const calendar = (...events: string[][]): string => lines('BEGIN:VCALENDAR', 'VERSION:2.0', ...zone('Europe/Paris'), ...events.flat(), 'END:VCALENDAR');

  it('is a request with the event and its zone, without the reminders of the organiser nor the notes of a server', async () => {
    const { text, items, left } = await exportInvitation(calendar(event('SUMMARY:Tea', ...invited, ...alarm)), { now: NOW, product: PRODUCT });
    expect({ items, left }).toEqual({ items: 1, left: 0 });
    const file = parseComponent(text);
    expect(firstProperty(file, 'METHOD')?.value).toBe('REQUEST');
    expect(tzids(file)).toEqual(['Europe/Paris']);
    expect(text).toContain('ORGANIZER:mailto:me@example.org\r\nATTENDEE;PARTSTAT=NEEDS-ACTION;CN=Lise:mailto:lise@example.org\r\n');
    expect(text).not.toMatch(/VALARM|SCHEDULE-/u);
  });

  it('leaves out the occurrences to which nobody is invited', async () => {
    const series = calendar(event('RRULE:FREQ=WEEKLY', 'SUMMARY:Tea', 'ORGANIZER:mailto:me@example.org'), event('RECURRENCE-ID;TZID=Europe/Paris:20270112T100000', 'SUMMARY:Tea with Lise', ...invited));
    const { text } = await exportInvitation(series, { now: NOW, product: PRODUCT });
    expect(findComponents(parseComponent(text), 'VEVENT').map((found) => firstProperty(found, 'SUMMARY')?.value)).toEqual(['Tea with Lise']);
  });

  it('says of an occurrence from which everybody was removed that it does not take place', async () => {
    const occurrence = (time: string, ...more: string[]): string[] =>
      event(`RECURRENCE-ID;TZID=Europe/Paris:${time}`, ...more).map((line) => (line.startsWith('DTSTART') ? `DTSTART;TZID=Europe/Paris:${time}` : line));
    const series = calendar(
      event('RRULE:FREQ=WEEKLY', 'SUMMARY:Tea', ...invited, ...alarm),
      occurrence('20270112T100000', 'SUMMARY:Alone', 'ORGANIZER:mailto:me@example.org'),
      occurrence('20270119T100000', 'SUMMARY:Tea and cake', ...invited),
    );
    const { text } = await exportInvitation(series, { now: NOW, product: PRODUCT });
    const events = findComponents(parseComponent(text), 'VEVENT');
    expect(events.map((found) => firstProperty(found, 'SUMMARY')?.value)).toEqual(['Tea', 'Tea and cake']);
    expect(text.match(/^EXDATE.*$/gmu)).toEqual(['EXDATE;TZID=Europe/Paris:20270112T100000']);
    // As Lise has it, once imported.
    const directory = new EventDirectory();
    directory.apply('hers', { upserts: [{ url: 'https://dav.example.org/hers/a.ics', etag: '"1"', text: onlyItem(readText(text, { me: ['mailto:lise@example.org'] })).text }] });
    const january = directory.occurrences({ from: Temporal.PlainDate.from('2027-01-01'), to: Temporal.PlainDate.from('2027-01-31'), timeZone: 'Europe/Paris' });
    expect(january.map(({ start, summary }) => `${String(start.day)} ${summary}`)).toEqual(['5 Tea', '19 Tea and cake', '26 Tea']);
  });

  it('is read by the import as an event to add (R-DATA-43)', async () => {
    const { text } = await exportInvitation(calendar(event('SUMMARY:Tea', ...invited)), { now: NOW, product: PRODUCT });
    const file = readText(text, { me: ['mailto:lise@example.org'] });
    expect(file.skipped).toEqual([]);
    expect(onlyItem(file)).toMatchObject({ title: 'Tea' });
  });
});

describe('an address book (R-DATA-51)', () => {
  it('is every card, byte for byte, and comes back the same (acceptance of M7)', () => {
    const cards = corpus('.vcf').filter((text) => text.match(/^BEGIN:VCARD/gimu)?.length === 1);
    const { text, items, left } = exportContacts(cards);
    expect({ items, left }).toEqual({ items: cards.length, left: 0 });
    expect(text).toBe(cards.join(''));
    const file = readText(text);
    expect(file.skipped).toEqual([]);
    expect(file.items.map((item) => contentKey(parseComponent(item.text), { ignoreUid: !item.named }))).toEqual(cards.map((card, i) => contentKey(parseComponent(card), { ignoreUid: file.items[i]?.named === false })));
  });

  it('ends every line with CRLF, whatever the server gave, and leaves out what is no card', () => {
    expect(exportContacts(['BEGIN:VCARD\nFN:A\nEND:VCARD', '<html>', 'BEGIN:VCARD\r\nFN:B\r\nEND:VCARD\r\n\r\n'])).toEqual({ text: 'BEGIN:VCARD\r\nFN:A\r\nEND:VCARD\r\nBEGIN:VCARD\r\nFN:B\r\nEND:VCARD\r\n', items: 2, left: 1 });
  });
});

describe('fileNameOf', () => {
  it.each([
    ['Family', 'Family.ics'],
    ['  Réunion : 12/06 "A|B" <?*\\  ', 'Réunion 12 06 A B.ics'],
    ['../../etc/passwd', 'etc passwd.ics'],
    ['.hidden. ', 'hidden.ics'],
    ['...', 'calendar.ics'],
    ['', 'calendar.ics'],
    ['x'.repeat(200), `${'x'.repeat(80)}.ics`],
    ['🙂'.repeat(100), `${'🙂'.repeat(80)}.ics`],
  ])('%j gives %s', (title, name) => {
    expect(fileNameOf(title, '.ics', 'calendar')).toBe(name);
  });
});
