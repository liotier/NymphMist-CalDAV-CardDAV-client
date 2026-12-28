// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Behind a proxy that compresses what it serves. RFC 4791 section 5.3.4 and
// RFC 6352 section 6.3.2.3 want a strong entity tag; nginx makes the one of
// the header weak when it compresses the answer, and a condition on a weak
// tag never holds (RFC 9110 section 13.1.1). Every write that follows another
// must hold all the same (R-PROTO-32, 3.8).

import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  createContact,
  createEvent,
  DavTransport,
  deleteContact,
  deleteFromServer,
  draftItems,
  editOperations,
  emptyDraft,
  eventOperations,
  moveContact,
  openDraft,
  parseComponent,
  productId,
  saveContact,
  saveEvent,
  ZoneNames,
  type DraftItem,
  type EventDraft,
  type EventEdit,
  type EventTarget,
  type EventWrite,
  type StoredObject,
  type Written,
} from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { basicAuthorization } from '../../packages/core/src/dav/transport.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';

const WRITE: EventWrite = { now: new Date('2026-12-28T10:00:00Z'), product: productId('0.1.0'), names: new ZoneNames(), me: [] };
const servers = inject('stack').servers;

function stored(written: Written | undefined): StoredObject {
  if (written?.status !== 'stored') throw new Error(`Not read back: ${written?.cause.message ?? 'not written'}`);
  return written.object;
}

const item = (property: string, ...parts: string[]): DraftItem => ({ property, parts: parts.map((part) => [part]), label: { types: [], custom: undefined }, preferred: false, origin: undefined });

describe.each(servers.map((server) => [server.name, server] as const))('behind a proxy that compresses, on %s (R-PROTO-32)', (_name, server) => {
  const found = server.accounts.find(({ user }) => user === 'dave');
  if (found === undefined) throw new Error('No account dave.');
  const dave = found;
  const run = Math.random().toString(36).slice(2, 10);
  const names = { calendar: `compressed-${run}`, book: `compressed-book-${run}`, other: `compressed-other-${run}` };
  const at = (home: string, name: string) => new URL(`${home}${name}/`, server.compressed);
  const calendar = at(dave.calendarHome, names.calendar);
  const book = at(dave.addressbookHome, names.book);
  const other = at(dave.addressbookHome, names.other);
  const transport = new DavTransport({ base: new URL(server.contextPath, server.compressed), credentials: { username: dave.user, password: dave.password }, fetch, xml: nodeXmlParser });

  beforeAll(async () => {
    await seedAccount(
      { origin: server.origin, calendarHome: dave.calendarHome, addressbookHome: dave.addressbookHome, credentials: dave },
      [
        { name: names.calendar, kind: 'calendar', displayName: 'Compressed', components: ['VEVENT'], items: [] },
        { name: names.book, kind: 'addressbook', displayName: 'Compressed', items: [] },
        { name: names.other, kind: 'addressbook', displayName: 'Other', items: [] },
      ],
    );
  });
  afterAll(async () => {
    for (const url of [calendar, book, other]) await dav(url.href, { method: 'DELETE', credentials: dave });
  });

  const daily = (): EventDraft => ({
    ...emptyDraft({
      allDay: false,
      start: Temporal.PlainDateTime.from('2027-01-04T10:00'),
      end: Temporal.PlainDateTime.from('2027-01-04T10:30'),
      startZone: { type: 'zoned', tzid: 'Europe/Paris' },
      endZone: { type: 'zoned', tzid: 'Europe/Paris' },
    }),
    summary: 'Stand-up',
    repeat: { type: 'pattern', pattern: { frequency: 'DAILY', interval: 1, weekdays: [], weekStart: 0, on: 'date', end: { type: 'count', count: 6 } } },
  });

  const edit = (base: StoredObject, target: EventTarget, change: Partial<EventDraft>): EventEdit => {
    const draft = openDraft(parseComponent(base.text), target, WRITE);
    if (draft === undefined) throw new Error('Nothing to edit');
    return { base, target, operations: eventOperations(draft, { ...draft, ...change }), splitUid: crypto.randomUUID() };
  };

  it('meets a weak entity tag in the header of a GET, which is what this file is about', async () => {
    const created = stored(await createEvent(transport, calendar, { ...daily(), summary: 'Alone' }, WRITE));
    const response = await fetch(created.url, { headers: { Authorization: basicAuthorization({ username: dave.user, password: dave.password }), 'Accept-Encoding': 'gzip' } });
    expect(response.headers.get('ETag')).toMatch(/^W\//u);
    await response.text();
    expect(created.etag).toMatch(/^"/u);
    expect(await deleteFromServer(transport, created, { uid: '', original: undefined, scope: 'all' }, WRITE)).toEqual({ status: 'deleted' });
  });

  it('saves an event again and again, splits its series, and deletes occurrences, then all of it', async () => {
    const uid = crypto.randomUUID();
    const created = stored(await createEvent(transport, calendar, daily(), WRITE, { id: uid }));
    const all: EventTarget = { uid, original: undefined, scope: 'all' };
    const first = await saveEvent(transport, edit(created, all, { summary: 'Daily' }), WRITE);
    expect(first).toMatchObject({ status: 'saved', merged: false });
    const second = await saveEvent(transport, edit(stored(first.status === 'saved' ? first.written : undefined), all, { location: 'Room 2' }), WRITE);
    expect(second).toMatchObject({ status: 'saved', merged: false });
    const whole = stored(second.status === 'saved' ? second.written : undefined);
    const wall = (day: number): number => Date.UTC(2027, 0, day, 10) / 1000;
    const split = await saveEvent(transport, edit(whole, { uid, original: wall(7), scope: 'following' }, { summary: 'Later' }), WRITE);
    expect(split).toMatchObject({ status: 'saved', merged: false });
    if (split.status !== 'saved') return;
    const head = stored(split.written);
    expect(head.text).toContain('COUNT=3');
    const less = await deleteFromServer(transport, head, { uid, original: wall(5), scope: 'this' }, WRITE);
    expect(less.status).toBe('saved');
    if (less.status !== 'saved') return;
    expect(await deleteFromServer(transport, stored(less.written), all, WRITE)).toEqual({ status: 'deleted' });
  });

  it('saves a contact again, moves it, and deletes it', async () => {
    const created = stored(await createContact(transport, book, [item('FN', 'Ada Lovelace')], WRITE, { version: '3.0' }));
    const change = async (object: StoredObject, ...added: DraftItem[]): Promise<StoredObject> => {
      const items = draftItems(parseComponent(object.text));
      const outcome = await saveContact(transport, { base: object, operations: editOperations(items, [...items, ...added]) }, WRITE);
      expect(outcome).toMatchObject({ status: 'saved', merged: false });
      return stored(outcome.status === 'saved' ? outcome.written : undefined);
    };
    const twice = await change(await change(created, item('TEL', '+33 1 23 45 67 89')), item('EMAIL', 'ada@example.org'));
    const moved = await moveContact(transport, twice, other);
    expect(moved.status).toBe('moved');
    if (moved.status !== 'moved') return;
    expect(await deleteContact(transport, stored(moved.written))).toEqual({ status: 'deleted' });
  });
});
