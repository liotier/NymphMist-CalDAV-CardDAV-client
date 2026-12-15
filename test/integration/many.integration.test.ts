// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M3 acceptance, server side: the 10,000 contacts of the budget (9.4),
// written into Radicale's storage by the stack, synchronise under Node.js
// through the reference proxy, and the directory lists them all. The
// browser side of the budget is in test/e2e/contacts.e2e.test.ts.

import { beforeAll, describe, expect, inject, it } from 'vitest';
import {
  ContactDirectory,
  DavTransport,
  DEFAULT_CONTACT_PREFERENCES,
  discover,
  hrefKey,
  MemoryStore,
  parseComponent,
  readContact,
  syncCollection,
} from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { MANY_CONTACTS, MANY_GROUP, manyContacts, provideManyContacts } from '../servers/many-contacts.js';

const WRITES = new Set(['PUT', 'DELETE', 'MOVE', 'COPY', 'PROPPATCH', 'MKCOL', 'MKCALENDAR', 'POST', 'LOCK', 'UNLOCK', 'ACL']);

describe('the generated address book (9.4)', () => {
  it('is deterministic, and every card is a readable vCard', () => {
    const cards = manyContacts();
    expect(cards).toEqual(manyContacts());
    expect(cards).toHaveLength(MANY_CONTACTS + 1);
    const kinds = cards.map((card) => readContact(parseComponent(card.text)).kind);
    expect(kinds.filter((kind) => kind === 'group')).toHaveLength(1);
    const bytes = cards.reduce((sum, card) => sum + Buffer.byteLength(card.text), 0);
    // About 8 MB: some 400 bytes a card, and a 7 KB photo on one card in twenty.
    expect(bytes).toBeGreaterThan(3_000_000);
    expect(bytes).toBeLessThan(12_000_000);
  });
});

const server = inject('stack').servers.find((s) => s.name === 'radicale');

describe.runIf(server !== undefined)('10,000 contacts from Radicale (9.4, R-PROTO-21)', () => {
  if (server === undefined) return;
  const account = server.accounts.find((a) => a.user === 'many');

  beforeAll(async () => {
    await provideManyContacts(server);
  }, 240_000);

  it('synchronises them all and lists them, without a write', async () => {
    if (account === undefined) throw new Error('No account many.');
    const methods: string[] = [];
    const transport = new DavTransport({
      base: new URL(server.contextPath, server.origin),
      credentials: { username: account.user, password: account.password },
      fetch: (input, init) => {
        methods.push(init?.method ?? 'GET');
        return fetch(input, init);
      },
      xml: nodeXmlParser,
    });
    const started = performance.now();
    const { collections } = await discover(transport);
    const book = collections.find((c) => c.kind === 'addressbook');
    if (book === undefined) throw new Error('No address book.');
    const store = new MemoryStore();
    const result = await syncCollection(transport, store, book);
    const synchronised = performance.now() - started;
    expect(result).toMatchObject({ method: 'sync-collection', fetched: MANY_CONTACTS + 1, removed: 0, incomplete: false });

    const directory = new ContactDirectory();
    directory.replace(hrefKey(book.url), await store.objects(hrefKey(book.url)));
    const listing = directory.list({ preferences: DEFAULT_CONTACT_PREFERENCES, locale: 'fr' });
    const listed = performance.now() - started;
    expect(listing.total).toBe(MANY_CONTACTS);
    const group = directory.groups('fr').find((candidate) => candidate.name === MANY_GROUP.name);
    expect(group).toMatchObject({ size: MANY_GROUP.size, missing: 0 });
    expect(group?.cards).toHaveLength(1);
    expect(methods.filter((method) => WRITES.has(method))).toEqual([]);
    console.info(`10,000 contacts: synchronised in ${synchronised.toFixed(0)} ms, listed in ${listed.toFixed(0)} ms (Node.js, through nginx).`);
  }, 60_000);
});
