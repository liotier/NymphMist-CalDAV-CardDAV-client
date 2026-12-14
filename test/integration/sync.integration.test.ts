// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M1 acceptance: discovery (3.3) and synchronisation (3.4) under Node.js
// against the server matrix, through the reference proxy. Changes are made
// in an address book created for the run, so that the seeded data the other
// tests read stays as it is.

import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  DavTransport,
  discover,
  hrefKey,
  listCollections,
  MemoryStore,
  parseComponents,
  refresh,
  syncCollection,
  type CollectionInfo,
} from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import type { Account, DavServer } from '../servers/stack.js';

const FIXTURES = new URL('../fixtures/seed/', import.meta.url);
const WRITES = new Set(['PUT', 'DELETE', 'MOVE', 'COPY', 'PROPPATCH', 'MKCOL', 'MKCALENDAR', 'POST', 'LOCK', 'UNLOCK', 'ACL']);

function account(server: DavServer, user: string): Account {
  const found = server.accounts.find((a) => a.user === user);
  if (found === undefined) throw new Error(`No account ${user}.`);
  return found;
}

/** A transport whose fetch records every method it sends (R-PROTO-21). */
function instrumented(server: DavServer, who: Account) {
  const methods: string[] = [];
  const recording: typeof fetch = (input, init) => {
    methods.push(init?.method ?? 'GET');
    return fetch(input, init);
  };
  const transport = new DavTransport({
    base: new URL(server.contextPath, server.origin),
    credentials: { username: who.user, password: who.password },
    fetch: recording,
    xml: nodeXmlParser,
  });
  return { transport, methods };
}

function byName(collections: readonly CollectionInfo[], name: string): CollectionInfo {
  const found = collections.find((c) => c.url.pathname.endsWith(`/${name}/`));
  if (found === undefined) throw new Error(`No collection ${name} in ${collections.map((c) => c.url.pathname).join(', ')}`);
  return found;
}

const servers = inject('stack').servers;

describe.each(servers.map((server) => [server.name, server] as const))('discovery and synchronisation against %s', (_name, server) => {
  const alice = account(server, 'alice');
  const url = (path: string) => new URL(path, server.origin);
  const scratch = `sync-${Math.random().toString(36).slice(2, 10)}`;
  const scratchUrl = url(`${alice.addressbookHome}${scratch}/`);
  const allMethods: string[] = [];

  beforeAll(async () => {
    await seedAccount(
      {
        origin: server.origin,
        calendarHome: alice.calendarHome,
        addressbookHome: alice.addressbookHome,
        credentials: alice,
      },
      [{ name: scratch, kind: 'addressbook', displayName: 'Sync test', items: ['contact-v4.vcf', 'contact-v3.vcf'] }],
    );
  });

  afterAll(async () => {
    await dav(scratchUrl.href, { method: 'DELETE', credentials: alice });
    // No request made by the core during this file wrote anything (R-PROTO-21).
    expect(allMethods.filter((method) => WRITES.has(method))).toEqual([]);
    expect(new Set(allMethods)).toEqual(new Set(['PROPFIND', 'REPORT']));
  });

  it('discovers the principal, the home sets and the seeded collections (3.3)', async () => {
    const { transport, methods } = instrumented(server, alice);
    const { principal, collections } = await discover(transport);
    allMethods.push(...methods);
    expect(hrefKey(principal.url)).toBe(hrefKey(url(alice.principal)));
    expect(principal.calendarHomes.map((h) => hrefKey(h))).toEqual([hrefKey(url(alice.calendarHome))]);
    expect(principal.addressbookHomes.map((h) => hrefKey(h))).toEqual([hrefKey(url(alice.addressbookHome))]);

    const personal = byName(collections, 'personal');
    expect(personal).toMatchObject({ kind: 'calendar', displayName: 'Personal', eventCalendar: true, readOnly: false, syncCollection: true });
    expect(personal.components).toEqual(['VEVENT', 'VTODO']);
    expect(personal.color?.toUpperCase().startsWith('#2E7D32')).toBe(true);
    expect(personal.ctag).toBeDefined();

    // A task list is listed, but never as an event calendar (3.3 step 5).
    const tasks = byName(collections, 'tasks');
    expect(tasks).toMatchObject({ kind: 'calendar', eventCalendar: false, components: ['VTODO'] });

    const contacts = byName(collections, 'contacts');
    expect(contacts).toMatchObject({ kind: 'addressbook', displayName: 'Contacts', eventCalendar: false, syncCollection: true });
    expect(contacts.addressData.map((type) => type.contentType)).toContain('text/vcard');
  });

  it('never lists another account\'s collections', async () => {
    const bob = account(server, 'bob');
    const { transport, methods } = instrumented(server, bob);
    const { collections } = await discover(transport);
    allMethods.push(...methods);
    expect(collections.map((c) => c.displayName)).toEqual(['Bob contacts']);
  });

  it('synchronises every collection, then refreshes with one request per home set (3.4, R-PROTO-22)', async () => {
    const { transport, methods } = instrumented(server, alice);
    const store = new MemoryStore();
    const { principal } = await discover(transport);
    const homes = [...principal.calendarHomes, ...principal.addressbookHomes];

    const first = await refresh(transport, store, homes);
    const synchronised = new Map(first.results.map((r) => [r.collection, r]));
    const counts = async (name: string) => (await store.objects(hrefKey(byName(first.collections, name).url))).size;
    expect(await counts('personal')).toBe(3);
    expect(await counts('tasks')).toBe(1);
    expect(await counts('contacts')).toBe(2);
    expect(synchronised.get(hrefKey(byName(first.collections, 'personal').url))?.method).toBe('sync-collection');

    // What was stored is the server's text, readable by the content-line model.
    for (const name of ['personal', 'tasks', 'contacts']) {
      for (const object of (await store.objects(hrefKey(byName(first.collections, name).url))).values()) {
        expect(() => parseComponents(object.text), object.url).not.toThrow();
        expect(object.etag).not.toBe('');
      }
    }
    const task = [...(await store.objects(hrefKey(byName(first.collections, 'personal').url))).values()].find((o) =>
      o.url.endsWith('task-in-mixed-calendar.ics'),
    );
    expect(task?.text).toContain('BEGIN:VTODO');

    methods.length = 0;
    const second = await refresh(transport, store, homes);
    expect(second.results.every((r) => r.method === 'unchanged')).toBe(true);
    expect(methods).toEqual(new Array(new Set(homes.map((h) => hrefKey(h))).size).fill('PROPFIND'));
    allMethods.push(...methods);
  });

  it('fetches what changed and removes what was deleted', async () => {
    const { transport, methods } = instrumented(server, alice);
    const store = new MemoryStore();
    const scratchInfo = () => listCollections(transport, [url(alice.addressbookHome)]).then((all) => byName(all, scratch));

    const initial = await syncCollection(transport, store, await scratchInfo(), { batchSize: 1 });
    expect(initial).toMatchObject({ method: 'sync-collection', fetched: 2, removed: 0, incomplete: false });

    // Changes made by another client.
    const v3 = await readFile(new URL('contact-v3.vcf', FIXTURES), 'utf8');
    const bob = await readFile(new URL('contact-bob.vcf', FIXTURES), 'utf8');
    const edit = await dav(`${scratchUrl.href}contact-v3.vcf`, {
      method: 'PUT',
      credentials: alice,
      headers: { 'Content-Type': 'text/vcard; charset=utf-8' },
      body: v3.replace(/^FN:.*$/mu, 'FN:Changed elsewhere'),
    });
    expect([200, 201, 204]).toContain(edit.status);
    const added = await dav(`${scratchUrl.href}added.vcf`, {
      method: 'PUT',
      credentials: alice,
      headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'If-None-Match': '*' },
      body: bob,
    });
    expect(added.status).toBe(201);
    const removed = await dav(`${scratchUrl.href}contact-v4.vcf`, { method: 'DELETE', credentials: alice });
    expect([200, 204]).toContain(removed.status);

    const next = await syncCollection(transport, store, await scratchInfo());
    expect(next).toMatchObject({ method: 'sync-collection', fetched: 2, removed: 1, tokenReset: false, incomplete: false });
    const objects = [...(await store.objects(hrefKey(scratchUrl))).values()];
    expect(objects.map((o) => new URL(o.url).pathname.split('/').pop()).sort()).toEqual(['added.vcf', 'contact-v3.vcf']);
    expect(objects.find((o) => o.url.endsWith('contact-v3.vcf'))?.text).toContain('FN:Changed elsewhere');

    // The ETag comparison reaches the same state (3.4 step 3).
    const listing = new MemoryStore();
    const viaListing = await syncCollection(transport, listing, await scratchInfo(), { useSyncCollection: false });
    expect(viaListing).toMatchObject({ method: 'etag-listing', fetched: 2, removed: 0 });
    expect(new Map([...(await listing.objects(hrefKey(scratchUrl)))].map(([k, o]) => [k, o.etag]))).toEqual(
      new Map([...(await store.objects(hrefKey(scratchUrl)))].map(([k, o]) => [k, o.etag])),
    );
    allMethods.push(...methods);
  });

  it('starts again from nothing when the server does not know the stored token (3.4 step 2)', async () => {
    const { transport, methods } = instrumented(server, alice);
    const store = new MemoryStore();
    const contacts = byName(await listCollections(transport, [url(alice.addressbookHome)]), 'contacts');
    const key = hrefKey(contacts.url);
    await syncCollection(transport, store, contacts);
    const reference = new Map([...(await store.objects(key))].map(([k, o]) => [k, o.etag]));
    const realToken = (await store.state(key))?.syncToken ?? '';

    const forgotten = ['http://nymphmist.invalid/sync/forgotten'];
    if (server.name === 'radicale') {
      // Radicale's tokens name a stored state: a well-formed unknown one is what a cleared cache yields.
      forgotten.push(`${realToken.slice(0, realToken.lastIndexOf('/') + 1)}${'0'.repeat(64)}`);
    }
    for (const token of forgotten) {
      await store.apply(key, {
        state: { syncToken: token, ctag: undefined },
        upserts: [{ url: new URL('stale.vcf', contacts.url).href, etag: '"stale"', text: 'BEGIN:VCARD\r\nEND:VCARD\r\n' }],
      });
      const result = await syncCollection(transport, store, contacts);
      expect(result, token).toMatchObject({ method: 'sync-collection', tokenReset: true, removed: 1, incomplete: false });
      expect(new Map([...(await store.objects(key))].map(([k, o]) => [k, o.etag]))).toEqual(reference);
      expect((await store.state(key))?.syncToken).not.toBe(token);
    }
    allMethods.push(...methods);
  });
});
