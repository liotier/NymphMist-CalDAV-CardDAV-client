// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What an import would do (R-DATA-43), the choices for what is there already (R-DATA-44), and
// importing without telling anybody (R-DATA-47).

import { describe, expect, it } from 'vitest';
import { contentKey, countPlan, findComponents, findProperties, firstProperty, importSteps, parseComponent, planImport, type ImportChoices, type ImportPlan, type ImportStep, type ReadFile, type StoredObject } from '../../src/index.js';
import { ALICE, lines, readFixture, readText } from './support.js';

const TARGET = { collection: 'home', version: '4.0' } as const;
const SILENT: ImportChoices = { policy: 'skip', notify: false };

const calendar = (...components: string[]): string => lines('BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Another//EN') + components.join('') + lines('END:VCALENDAR');
const event = (uid: string, summary: string, ...more: string[]): string => lines('BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20261201T000000Z', 'DTSTART:20270101T100000Z', `SUMMARY:${summary}`, ...more, 'END:VEVENT');
const card = (uid: string, name: string, ...more: string[]): string => lines('BEGIN:VCARD', 'VERSION:3.0', ...(uid === '' ? [] : [`UID:${uid}`]), `FN:${name}`, `N:${name};;;;`, ...more, 'END:VCARD');
const stored = (name: string, text: string): StoredObject => ({ url: `https://dav.example.org/home/${name}`, etag: `"${name}"`, text });

const steps = (file: ReadFile, plan: ImportPlan, choices: ImportChoices): ImportStep[] => {
  let count = 0;
  return [...importSteps(file, plan, choices, { me: ALICE, uid: () => `copy-${String(++count)}` })];
};

describe('duplicates (R-DATA-43)', () => {
  const objects = [
    // The same event, as a server may write it back: other order, folds, stamps and zone definitions.
    stored('same.ics', lines('BEGIN:VCALENDAR', 'PRODID:-//Server//EN', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'SUMMARY:Sa', ' me', 'DTSTAMP:20261224T000000Z', 'DTSTART:20270101T100000Z', 'LAST-MODIFIED:20261224T000000Z', 'UID:sa', '\tme', 'END:VEVENT', 'END:VCALENDAR')),
    stored('newer.ics', calendar(event('newer', 'Newer here', 'SEQUENCE:3'))),
    stored('older.ics', calendar(event('older', 'Older here', 'SEQUENCE:1'))),
    stored('mixed.ics', calendar(event('mixed', 'With a task'), lines('BEGIN:VTODO', 'UID:mixed', 'END:VTODO'))),
    stored('broken.ics', 'BEGIN:VCALENDAR\r\nUID:broken\r\n'),
  ];
  const file = readText(calendar(event('same', 'Same'), event('newer', 'Older in the file', 'SEQUENCE:2'), event('older', 'Newer in the file', 'SEQUENCE:2'), event('mixed', 'Changed'), event('broken', 'Mended'), event('new', 'New')));

  it('are told by UID, and compared by what they say', async () => {
    const plan = await planImport(file, objects, TARGET);
    expect(plan.duplicates.map((duplicate) => duplicate && { name: duplicate.object.etag, same: duplicate.same, older: duplicate.older, kept: duplicate.kept })).toEqual([
      { name: '"same.ics"', same: true, older: false, kept: false },
      { name: '"newer.ics"', same: false, older: true, kept: false },
      { name: '"older.ics"', same: false, older: false, kept: false },
      { name: '"mixed.ics"', same: false, older: false, kept: true },
      { name: '"broken.ics"', same: false, older: false, kept: true },
      undefined,
    ]);
    expect(countPlan(plan)).toEqual({ added: 1, same: 1, differing: 4, older: 1, kept: 2 });
  });

  it('are skipped, updated or copied as chosen; what is the same is never written, nor an object with a task (R-DATA-44, R-DATA-22)', async () => {
    const plan = await planImport(file, objects, TARGET);
    const written = (policy: ImportChoices['policy']) =>
      steps(file, plan, { policy, notify: true }).map(({ text, over }) => {
        const [found] = findComponents(parseComponent(text), 'VEVENT');
        return [firstProperty(found ?? parseComponent(text), 'UID')?.value, firstProperty(found ?? parseComponent(text), 'SUMMARY')?.value, over?.etag];
      });
    expect(written('skip')).toEqual([['new', 'New', undefined]]);
    expect(written('update')).toEqual([
      ['newer', 'Older in the file', '"newer.ics"'],
      ['older', 'Newer in the file', '"older.ics"'],
      ['new', 'New', undefined],
    ]);
    expect(written('copy')).toEqual([
      ['copy-1', 'Older in the file', undefined],
      ['copy-2', 'Newer in the file', undefined],
      ['copy-3', 'Changed', undefined],
      ['copy-4', 'Mended', undefined],
      ['new', 'New', undefined],
    ]);
  });

  it('are told by what they say when the file names nothing', async () => {
    const contacts = readText(card('', 'Marie Curie', 'TEL;TYPE=CELL,PREF:1') + card('', 'Pierre Curie'));
    const plan = await planImport(contacts, [stored('m.vcf', card('from-an-earlier-import', 'Marie Curie', 'TEL;TYPE=pref;TYPE=cell:1', 'REV:20261201T000000Z'))], TARGET);
    expect(plan.duplicates.map((duplicate) => duplicate?.same)).toEqual([true, undefined]);
    expect(steps(contacts, plan, { policy: 'copy', notify: true }).map(({ index }) => index)).toEqual([1]);
  });

  it('compares contacts by REV, in either format', async () => {
    const contacts = readText(card('a', 'A', 'REV:20261201T000000Z') + card('b', 'B', 'REV:20261203T000000Z') + card('c', 'C'));
    const plan = await planImport(contacts, ['a', 'b', 'c'].map((uid) => stored(uid, card(uid, 'Other', 'REV:2026-12-02T00:00:00Z'))), TARGET);
    expect(plan.duplicates.map((duplicate) => duplicate?.older)).toEqual([true, false, false]);
  });

  it('can be given up', async () => {
    await expect(planImport(file, objects, TARGET, AbortSignal.abort())).rejects.toThrow();
  });
});

describe('an update from an invitation to one occurrence', () => {
  const series = calendar(
    lines('BEGIN:VEVENT', 'UID:s', 'DTSTAMP:20261201T000000Z', 'DTSTART:20270101T100000Z', 'RRULE:FREQ=DAILY;COUNT=5', 'SUMMARY:Daily', 'END:VEVENT'),
    lines('BEGIN:VEVENT', 'UID:s', 'DTSTAMP:20261201T000000Z', 'RECURRENCE-ID:20270102T100000Z', 'DTSTART:20270102T110000Z', 'SUMMARY:Second', 'END:VEVENT'),
  );
  const occurrence = (day: string, summary: string): string =>
    lines('BEGIN:VEVENT', 'UID:s', 'DTSTAMP:20261205T000000Z', `RECURRENCE-ID:${day}T100000Z`, `DTSTART;TZID=Europe/Paris:${day}T150000`, `SUMMARY:${summary}`, 'END:VEVENT');

  it('changes that occurrence and keeps the series', async () => {
    const file = readText(calendar(occurrence('20270102', 'Second, moved'), occurrence('20270103', 'Third, moved')));
    const [step] = steps(file, await planImport(file, [stored('s.ics', series)], TARGET), { policy: 'update', notify: true });
    const object = parseComponent(step?.text ?? '');
    expect(findComponents(object, 'VEVENT').map((found) => firstProperty(found, 'SUMMARY')?.value)).toEqual(['Daily', 'Second, moved', 'Third, moved']);
    expect(findComponents(object, 'VTIMEZONE').map((zone) => firstProperty(zone, 'TZID')?.value)).toEqual(['Europe/Paris']);
    // Zones come before the events that name them, as most readers expect.
    expect(object.children.findIndex(({ name }) => name === 'VTIMEZONE')).toBeLessThan(object.children.findIndex(({ name }) => name === 'VEVENT'));
  });
});

describe('copies of contacts and their groups (R-DATA-12, R-DATA-44)', () => {
  it('writes groups last, and points them to the copies', async () => {
    const group = lines('BEGIN:VCARD', 'VERSION:4.0', 'UID:g', 'KIND:group', 'FN:Physicists', 'MEMBER:urn:uuid:a', 'MEMBER:urn:uuid:b', 'MEMBER:mailto:c@example.org', 'END:VCARD');
    const file = readText(group + card('a', 'A') + card('b', 'B'));
    const plan = await planImport(file, [stored('a.vcf', card('a', 'Another A'))], TARGET);
    const written = steps(file, plan, { policy: 'copy', notify: true });
    expect(written.map(({ index }) => index)).toEqual([1, 2, 0]);
    expect(firstProperty(parseComponent(written[0]?.text ?? ''), 'UID')?.value).toBe('copy-1');
    expect(findProperties(parseComponent(written[2]?.text ?? ''), 'MEMBER').map(({ value }) => value)).toEqual(['urn:uuid:copy-1', 'urn:uuid:b', 'mailto:c@example.org']);
  });

  it('writes a card of 2.1 in the version of the address book (R-DATA-10, R-DATA-11)', async () => {
    const file = readFixture('outlook-21.vcf');
    for (const version of ['3.0', '4.0'] as const) {
      const [step] = steps(file, await planImport(file, [], { ...TARGET, version }), SILENT);
      expect(firstProperty(parseComponent(step?.text ?? ''), 'VERSION')?.value).toBe(version);
    }
  });
});

describe('importing without telling anybody (R-DATA-47)', () => {
  const people = ['ORGANIZER:mailto:alice@example.org', 'ATTENDEE;CN=Alice:mailto:alice@example.org', 'ATTENDEE;CN=Bob:mailto:bob@example.org', 'ATTENDEE;SCHEDULE-AGENT=CLIENT:mailto:carol@example.org'];
  const mine = readText(calendar(event('mine', 'Mine', ...people)));
  const theirs = readText(calendar(event('theirs', 'Theirs', 'ORGANIZER:mailto:bob@example.org', 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:alice@example.org', 'ATTENDEE:mailto:carol@example.org')));
  const marked = (step: ImportStep | undefined) => {
    const [found] = findComponents(parseComponent(step?.text ?? ''), 'VEVENT');
    return (found?.children ?? []).flatMap((child) => (child.kind === 'property' && ['ORGANIZER', 'ATTENDEE'].includes(child.name) ? `${child.value} ${child.parameters.find(({ name }) => name === 'SCHEDULE-AGENT')?.values.join() ?? '-'}` : []));
  };

  it('marks those whom the user invites, but not the user, nor those that the client handles', async () => {
    const [step] = steps(mine, await planImport(mine, [], TARGET), SILENT);
    expect(marked(step)).toEqual(['mailto:alice@example.org -', 'mailto:alice@example.org -', 'mailto:bob@example.org CLIENT', 'mailto:carol@example.org CLIENT']);
  });

  it('marks the organiser when the user is invited', async () => {
    const [step] = steps(theirs, await planImport(theirs, [], TARGET), SILENT);
    expect(marked(step)).toEqual(['mailto:bob@example.org CLIENT', 'mailto:alice@example.org -', 'mailto:carol@example.org -']);
  });

  it('writes CLIENT for a NONE of the file, which some servers do not respect', async () => {
    const quiet = readText(calendar(event('quiet', 'Quiet', 'ORGANIZER:mailto:alice@example.org', 'ATTENDEE;SCHEDULE-AGENT=NONE:mailto:bob@example.org')));
    const [step] = steps(quiet, await planImport(quiet, [], TARGET), SILENT);
    expect(marked(step)).toEqual(['mailto:alice@example.org -', 'mailto:bob@example.org CLIENT']);
  });

  it('leaves an invitation without an answer as it is, so that the answer can be sent', async () => {
    const open = readText(calendar(event('open', 'Open', 'ORGANIZER:mailto:bob@example.org', 'ATTENDEE;PARTSTAT=NEEDS-ACTION:mailto:alice@example.org')));
    const [step] = steps(open, await planImport(open, [], TARGET), SILENT);
    expect(step?.text).toBe(open.items[0]?.text);
  });

  it('finds the event the same when the file is imported again, whatever the server noted', async () => {
    const [step] = steps(mine, await planImport(mine, [], TARGET), SILENT);
    const told = (mine.items[0]?.text ?? '').replace('ATTENDEE;CN=Bob', 'ATTENDEE;SCHEDULE-STATUS=1.1;CN=Bob');
    for (const text of [step?.text ?? '', told]) {
      expect(countPlan(await planImport(mine, [stored('mine.ics', text)], TARGET))).toMatchObject({ added: 0, same: 1, differing: 0 });
    }
  });

  it('changes nothing when the user wants them told', async () => {
    const [step] = steps(mine, await planImport(mine, [], TARGET), { ...SILENT, notify: true });
    expect(step?.text).toBe(mine.items[0]?.text);
  });
});

describe('contentKey', () => {
  const key = (text: string): string => contentKey(parseComponent(text));

  it('sees through what servers rewrite', () => {
    expect(key(card('a', 'A', 'X-ANDROID-CUSTOM:relation\\;Regina\\;14', 'TEL;type=home;type=PREF:1'))).toBe(key(card('a', 'A', 'TEL;TYPE=pref,home:1', 'X-ANDROID-CUSTOM:relation;Regina;14')));
    expect(key(card('a', 'A', 'ORG:a\\;b'))).not.toBe(key(card('a', 'A', 'ORG:a;b')));
  });

  it('sees through what Thunderbird rewrites when it exports a calendar or an address book', () => {
    const alarm = (trigger: string): string[] => ['BEGIN:VALARM', 'ACTION:DISPLAY', trigger, 'END:VALARM'];
    const ours = event('a', 'One, two', 'RRULE:FREQ=WEEKLY;UNTIL=20270127T133000Z;INTERVAL=1;BYDAY=WE;WKST=MO', 'CATEGORIES:Reading,Fun', 'EXDATE;TZID=Europe/Paris:20270402T080000,20270404T080000', ...alarm('TRIGGER;RELATED=START;VALUE=DURATION:-P1D'));
    const theirs = event('a', 'One\\, two', 'CATEGORIES:Fun', 'CATEGORIES:Reading', 'EXDATE;TZID=Europe/Paris:20270404T080000', 'EXDATE;TZID=Europe/Paris:20270402T080000', 'RRULE:FREQ=WEEKLY;BYDAY=WE;UNTIL=20270127T133000Z', ...alarm('TRIGGER:-P1D'));
    expect(key(calendar(theirs))).toBe(key(calendar(ours)));
    expect(key(card('a', 'A', 'BDAY;VALUE=DATE:1980-02-29', 'GEO:geo:46.77\\,-71.28', 'TEL:tel:+33600000001'))).toBe(key(card('a', 'A', 'BDAY:1980-02-29', 'GEO:geo:46.77,-71.28', 'TEL;VALUE=uri:tel:+33600000001')));
  });

  it('tells real differences', () => {
    const base = calendar(event('a', 'A', 'LOCATION:Here'));
    for (const other of [event('a', 'B', 'LOCATION:Here'), event('b', 'A', 'LOCATION:Here'), event('a', 'A'), event('a', 'A', 'LOCATION;LANGUAGE=en:Here'), event('a', 'A', 'LOCATION:Here', 'BEGIN:VALARM', 'TRIGGER:-PT5M', 'END:VALARM'), event('a', 'A', 'LOCATION:Here', 'CATEGORIES:a')]) {
      expect(key(calendar(other))).not.toBe(key(base));
    }
  });
});
