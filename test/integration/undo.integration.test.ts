// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The last change taken back through the session (R-UX-8), against the server
// matrix: what a server keeps is what it had, as one more revision, also at
// the address of what has just been deleted; and nothing where the server has
// told someone of the change (R-PROTO-38).

import { afterEach, describe, expect, inject, it } from 'vitest';
import { editOperations, eventOperations, hrefKey, Session, type EventDraft, type UndoableChange } from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';

const servers = inject('stack').servers;
/** What every write maintains (R-DATA-9), and what a server may put in the place of ours. */
const MAINTAINED = /^(?:PRODID|DTSTAMP|LAST-MODIFIED|CREATED|REV|SEQUENCE)[:;]/u;

describe.each(servers.map((server) => [server.name, server] as const))('undo on %s (R-UX-8)', (_, server) => {
  const found = server.accounts.find(({ user }) => user === 'dave');
  if (found === undefined) throw new Error('No account dave.');
  const dave = found;
  const name = `undo-${Math.random().toString(36).slice(2, 10)}`;
  const [calendar, book] = [new URL(`${dave.calendarHome}${name}/`, server.origin), new URL(`${dave.addressbookHome}${name}-people/`, server.origin)];

  const text = async (url: URL): Promise<string> => {
    const answer = await dav(url.href, { method: 'GET', credentials: dave });
    return answer.status === 200 ? answer.text() : `status ${String(answer.status)}`;
  };
  const kept = async (url: URL): Promise<string[]> =>
    (await text(url))
      .replaceAll(/\r?\n[ \t]/gu, '')
      .split(/\r?\n/u)
      .filter((line) => line !== '' && !MAINTAINED.test(line))
      .toSorted();
  const put = async (url: URL, ...lines: readonly string[]): Promise<void> => {
    const { status } = await dav(url.href, { method: 'PUT', credentials: dave, body: [...lines, ''].join('\r\n'), headers: { 'Content-Type': url.href.endsWith('.vcf') ? 'text/vcard' : 'text/calendar' } });
    expect(status).toBe(201);
  };

  afterEach(async () => {
    for (const url of [calendar, book]) await dav(url.href, { method: 'DELETE', credentials: dave });
  });

  it('gives back what the server had, and is not offered where it has told someone', async () => {
    await seedAccount({ origin: server.origin, calendarHome: dave.calendarHome, addressbookHome: dave.addressbookHome, credentials: dave }, [
      { name, kind: 'calendar', displayName: 'Undo', components: ['VEVENT'], items: [] },
      { name: `${name}-people`, kind: 'addressbook', displayName: 'Undo', items: [] },
    ]);
    const [event, card] = [new URL(`daily-${name}.ics`, calendar), new URL(`lise-${name}.vcf`, book)];
    const start = Temporal.PlainDate.from('2027-05-03');
    const lines = [`UID:daily-${name}`, 'DTSTAMP:20270101T000000Z', 'DTSTART:20270503T080000Z', 'DTEND:20270503T083000Z', 'RRULE:FREQ=DAILY;COUNT=3', 'SUMMARY:Stand-up', 'X-ANOTHER;P=1:kept'];
    await put(event, 'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//A client//EN', 'BEGIN:VEVENT', ...lines, 'END:VEVENT', 'END:VCALENDAR');
    await put(card, 'BEGIN:VCARD', 'VERSION:3.0', 'PRODID:-//A client//EN', `UID:lise-${name}`, 'FN:Lise Meitner', 'N:Meitner;Lise;;;', 'X-ANOTHER:kept', 'END:VCARD');
    const [eventBefore, cardBefore] = [await kept(event), await kept(card)];

    const session = new Session({ base: new URL(server.contextPath, server.origin), xml: nodeXmlParser, fetch });
    await session.signIn({ username: dave.user, password: dave.password });
    await session.refresh();
    const collection = hrefKey(calendar);
    const occurrences = () => (session.events?.occurrences({ from: start, to: start.add({ days: 7 }), timeZone: 'UTC' }) ?? []).filter((occurrence) => occurrence.collection === collection);
    const change = async (day: number) => {
      const occurrence = occurrences()[day];
      if (occurrence === undefined) throw new Error('No occurrence');
      const started = await session.startEventChange(occurrence);
      if (started.status !== 'ready') throw new Error(started.reason);
      return started.change;
    };
    const save = async (edit: (draft: EventDraft) => EventDraft): Promise<UndoableChange | undefined> => {
      const started = await change(0);
      const draft = session.openEvent(started, 'all');
      if (draft === undefined) throw new Error('No draft');
      const outcome = await session.saveEvent(collection, { base: started.object, target: { uid: started.uid, original: started.original, scope: 'all' }, operations: eventOperations(draft, edit(draft)), splitUid: crypto.randomUUID() });
      expect(outcome.status).toBe('saved');
      return outcome.change;
    };
    const undo = (made: UndoableChange | undefined) => {
      if (made === undefined) throw new Error('Nothing to take back');
      return session.undo(made);
    };

    // An hour later, then back.
    const later = await save((draft) => ({ ...draft, time: { ...draft.time, start: draft.time.start.add({ hours: 1 }), end: draft.time.end.add({ hours: 1 }) } }));
    expect(await kept(event)).not.toEqual(eventBefore);
    expect(await undo(later)).toBe('undone');
    expect(await kept(event)).toEqual(eventBefore);
    expect(await text(event)).toMatch(/^SEQUENCE:2\r?$/mu);

    // One occurrence, then the whole series, deleted.
    const one = await session.deleteEvent(await change(1), 'this');
    expect(occurrences()).toHaveLength(2);
    expect(await undo(one.change)).toBe('undone');
    expect(await kept(event)).toEqual(eventBefore);
    const all = await session.deleteEvent(await change(0), 'all');
    expect(await text(event)).toBe('status 404');
    expect(await undo(all.change)).toBe('undone');
    expect(await kept(event)).toEqual(eventBefore);
    // As the next refresh finds it, too.
    await session.refresh();
    expect(occurrences()).toHaveLength(3);

    // A contact, deleted, then changed.
    const contact = async () => {
      const started = await session.startEdit(hrefKey(card));
      if (started.status !== 'editable') throw new Error(started.reason);
      return started.editing;
    };
    const { object } = await contact();
    const deleted = await session.deleteContact(hrefKey(book), object);
    expect(await text(card)).toBe('status 404');
    expect(await undo(deleted.change)).toBe('undone');
    expect(await kept(card)).toEqual(cardBefore);
    const { items, object: base } = await contact();
    const renamed = await session.saveContact(hrefKey(book), { base, operations: editOperations(items, items.map((item) => (item.property === 'FN' ? { ...item, parts: [['L. Meitner']] } : item))) });
    expect(await kept(card)).toContain('FN:L. Meitner');
    expect(await undo(renamed.change)).toBe('undone');
    expect(await kept(card)).toEqual(cardBefore);

    // Someone else's version is never written over.
    const mine = await session.saveContact(hrefKey(book), { base: (await contact()).object, operations: editOperations(items, items.map((item) => (item.property === 'FN' ? { ...item, parts: [['Lise']] } : item))) });
    await dav(card.href, { method: 'PUT', credentials: dave, body: (await text(card)).replace(/^FN:.*$/mu, 'FN:Theirs'), headers: { 'Content-Type': 'text/vcard' } });
    expect(await undo(mine.change)).toBe('changed');
    expect(await kept(card)).toContain('FN:Theirs');

    // Whoever the server has told of the change would have to be told again.
    if ((await session.schedules()) === true) {
      const guest = { name: 'Lise Meitner', address: 'mailto:lise@example.org', role: 'REQ-PARTICIPANT', answer: 'NEEDS-ACTION' };
      expect(await save((draft) => ({ ...draft, people: [guest] }))).toBeUndefined();
    }
  });
});
