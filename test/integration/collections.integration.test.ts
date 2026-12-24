// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M4c, M6c: managing address books and calendars against the server matrix, through both
// reference proxies (specification 3.6). An address book is created by
// extended MKCOL (RFC 5689) with its name and InfCloud's colour, which
// discovery then reads; it is renamed and recoloured by PROPPATCH, and its
// colour removed; what deleting it would lose is counted, and DELETE
// removes it with its contacts. Baïkal refuses the colour at creation,
// which fails the whole MKCOL, and stores it by PROPPATCH (3.8): the
// address book is created without it, then coloured.

import { afterAll, describe, expect, inject, it } from 'vitest';
import {
  countContents,
  createCollection,
  createContact,
  DavTransport,
  deleteCollection,
  hrefKey,
  listCollections,
  productId,
  updateCollection,
  type CollectionInfo,
  type DraftItem,
} from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import type { Account, DavServer } from '../servers/stack.js';

const WRITE = { now: new Date('2026-12-16T10:00:00Z'), product: productId('0.1.0') };
const stack = inject('stack');
const fronts = [...stack.servers, ...(stack.caddy === undefined ? [] : [{ ...stack.caddy, label: 'radicale behind Caddy' }])];

/**
 * The statuses of the extended MKCOL that carries the colour, by server
 * (3.8): Radicale stores the colour as it creates; SabreDAV's CardDAV
 * back end refuses a property it does not know (400), so Baïkal creates
 * only when asked again without it.
 */
const MKCOL_STATUSES: Readonly<Record<string, readonly number[]>> = { radicale: [201], baikal: [400, 201] };

/** An object of one component: an event, a task or a journal entry. */
const object = (component: string, uid: string): string =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Another client//EN', `BEGIN:${component}`, `UID:${uid}`, 'DTSTAMP:20261201T090000Z', 'DTSTART:20261201T090000Z', `SUMMARY:${component}`, `END:${component}`, 'END:VCALENDAR', ''].join('\r\n');

function account(server: DavServer, user: string): Account {
  const found = server.accounts.find((a) => a.user === user);
  if (found === undefined) throw new Error(`No account ${user}.`);
  return found;
}

const item = (property: string, text: string): DraftItem => ({ property, parts: [[text]], label: { types: [], custom: undefined }, preferred: false, origin: undefined });

describe.each(fronts.map((server) => ['label' in server ? server.label : server.name, server] as const))('managing address books on %s (M4c, R-PROTO-41, R-PROTO-42)', (_label, server) => {
  const alice = account(server, 'alice');
  const home = new URL(alice.addressbookHome, server.origin);
  const book = new URL(`${crypto.randomUUID()}/`, home);
  const statuses: { readonly method: string; readonly status: number }[] = [];
  const recording: typeof fetch = async (input, init) => {
    const response = await fetch(input, init);
    statuses.push({ method: init?.method ?? 'GET', status: response.status });
    return response;
  };
  const transport = new DavTransport({
    base: new URL(server.contextPath, server.origin),
    credentials: { username: alice.user, password: alice.password },
    fetch: recording,
    xml: nodeXmlParser,
  });
  const listed = async (): Promise<CollectionInfo | undefined> => (await listCollections(transport, [home])).find((c) => hrefKey(c.url) === hrefKey(book));

  afterAll(async () => {
    // Left behind only if a test failed before deleting it.
    await dav(book.href, { method: 'DELETE', credentials: alice });
  });

  it('creates, renames, recolours and deletes an address book with its contacts', async () => {
    const created = await createCollection(transport, 'addressbook', book, { displayName: 'Travail & <amis>', color: '#1a2b3c' });
    // Exact for each server, so that a change in what it does is noticed (3.8).
    expect(statuses.filter((s) => s.method === 'MKCOL').map((s) => s.status)).toEqual(MKCOL_STATUSES[server.name]);
    expect(created.colorKept).toBe(true);
    let info = await listed();
    expect(info).toMatchObject({ kind: 'addressbook', displayName: 'Travail & <amis>' });
    // The colour reads back as written, or not at all when the server did not keep it.
    expect(info?.color).toBe(created.colorKept ? '#1A2B3CFF' : undefined);

    const renamed = await updateCollection(transport, 'addressbook', book, { displayName: 'Famille', color: '#00ff00' });
    expect(renamed.colorKept).toBe(created.colorKept);
    info = await listed();
    expect(info?.displayName).toBe('Famille');
    expect(info?.color).toBe(renamed.colorKept ? '#00FF00FF' : undefined);

    await updateCollection(transport, 'addressbook', book, { color: null });
    expect((await listed())?.color).toBeUndefined();
    await updateCollection(transport, 'addressbook', book, { displayName: 'Famille et amis' });
    expect((await listed())?.displayName).toBe('Famille et amis');

    const contents = () => countContents(transport, { kind: 'addressbook', url: book, components: undefined });
    expect(await contents()).toEqual({ items: 0, tasks: 0, journals: 0 });
    for (const name of ['Ada Lovelace', 'Grace Hopper']) {
      const written = await createContact(transport, book, [item('FN', name)], WRITE, { version: '3.0' });
      expect(written.status).toBe('stored');
    }
    expect(await contents()).toEqual({ items: 2, tasks: 0, journals: 0 });

    await deleteCollection(transport, book);
    expect(await listed()).toBeUndefined();
    expect((await dav(book.href, { method: 'PROPFIND', credentials: alice, headers: { Depth: '0' } })).status).toBe(404);
    // Deleting what is already gone is done, not a failure.
    await deleteCollection(transport, book);
  });

  it('creates a calendar for events, renames, recolours and deletes it, tasks and journal entries counted (M6c, R-PROTO-40, R-PROTO-43)', async () => {
    const calendars = new URL(alice.calendarHome, server.origin);
    const own = new URL(`${crypto.randomUUID()}/`, calendars);
    const mixed = new URL(`${crypto.randomUUID()}/`, calendars);
    const info = async (url: URL) => (await listCollections(transport, [calendars])).find((c) => hrefKey(c.url) === hrefKey(url));
    const put = async (calendar: URL, component: string) => {
      const uid = crypto.randomUUID();
      const response = await dav(new URL(`${uid}.ics`, calendar).href, { method: 'PUT', credentials: alice, headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'If-None-Match': '*' }, body: object(component, uid) });
      expect(response.status).toBe(201);
    };
    try {
      // The colour is known to calendar back ends: created in one request.
      expect(await createCollection(transport, 'calendar', own, { displayName: 'Travail & <amis>', color: '#1a2b3c' })).toEqual({ colorKept: true });
      expect(statuses.filter((s) => s.method === 'MKCALENDAR').map((s) => s.status)).toEqual([201]);
      expect(await info(own)).toMatchObject({ kind: 'calendar', displayName: 'Travail & <amis>', color: '#1A2B3CFF', components: ['VEVENT'], eventCalendar: true, readOnly: false });
      expect(await updateCollection(transport, 'calendar', own, { displayName: 'Famille', color: '#00ff00' })).toEqual({ colorKept: true });
      expect(await info(own)).toMatchObject({ displayName: 'Famille', color: '#00FF00FF' });
      await updateCollection(transport, 'calendar', own, { color: null });
      expect((await info(own))?.color).toBeUndefined();
      await put(own, 'VEVENT');
      const listedOwn = await info(own);
      if (listedOwn === undefined) throw new Error('The calendar is not listed.');
      expect(await countContents(transport, listedOwn)).toEqual({ items: 1, tasks: 0, journals: 0 });
      await deleteCollection(transport, own);
      expect(await info(own)).toBeUndefined();

      // Another client's calendar, for everything.
      const made = await dav(mixed.href, {
        method: 'MKCALENDAR',
        credentials: alice,
        headers: { 'Content-Type': 'application/xml; charset=utf-8' },
        body: '<?xml version="1.0"?><c:mkcalendar xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:d="DAV:"><d:set><d:prop><c:supported-calendar-component-set><c:comp name="VEVENT"/><c:comp name="VTODO"/><c:comp name="VJOURNAL"/></c:supported-calendar-component-set></d:prop></d:set></c:mkcalendar>',
      });
      expect(made.status).toBe(201);
      for (const component of ['VEVENT', 'VEVENT', 'VEVENT', 'VTODO', 'VTODO', 'VJOURNAL']) await put(mixed, component);
      const listedMixed = await info(mixed);
      if (listedMixed === undefined) throw new Error('The calendar is not listed.');
      expect(await countContents(transport, listedMixed)).toEqual({ items: 3, tasks: 2, journals: 1 });
    } finally {
      for (const url of [own, mixed]) if ((await info(url)) !== undefined) await dav(url.href, { method: 'DELETE', credentials: alice });
    }
  });
});
