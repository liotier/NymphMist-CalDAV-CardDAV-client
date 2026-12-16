// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M4c: managing address books against the server matrix, through both
// reference proxies (specification 3.6). An address book is created by
// extended MKCOL (RFC 5689) with its name and InfCloud's colour, which
// discovery then reads; it is renamed and recoloured by PROPPATCH, and its
// colour removed; what deleting it would lose is counted, and DELETE
// removes it with its contacts. Baïkal refuses the colour at creation,
// which fails the whole MKCOL, and stores it by PROPPATCH (3.8): the
// address book is created without it, then coloured.

import { afterAll, describe, expect, inject, it } from 'vitest';
import {
  countMembers,
  createAddressBook,
  createContact,
  DavTransport,
  deleteCollection,
  hrefKey,
  listCollections,
  productId,
  updateAddressBook,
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
    const created = await createAddressBook(transport, book, { displayName: 'Travail & <amis>', color: '#1a2b3c' });
    // Exact for each server, so that a change in what it does is noticed (3.8).
    expect(statuses.filter((s) => s.method === 'MKCOL').map((s) => s.status)).toEqual(MKCOL_STATUSES[server.name]);
    expect(created.colorKept).toBe(true);
    let info = await listed();
    expect(info).toMatchObject({ kind: 'addressbook', displayName: 'Travail & <amis>' });
    // The colour reads back as written, or not at all when the server did not keep it.
    expect(info?.color).toBe(created.colorKept ? '#1A2B3CFF' : undefined);

    const renamed = await updateAddressBook(transport, book, { displayName: 'Famille', color: '#00ff00' });
    expect(renamed.colorKept).toBe(created.colorKept);
    info = await listed();
    expect(info?.displayName).toBe('Famille');
    expect(info?.color).toBe(renamed.colorKept ? '#00FF00FF' : undefined);

    await updateAddressBook(transport, book, { color: null });
    expect((await listed())?.color).toBeUndefined();
    await updateAddressBook(transport, book, { displayName: 'Famille et amis' });
    expect((await listed())?.displayName).toBe('Famille et amis');

    expect(await countMembers(transport, book)).toBe(0);
    for (const name of ['Ada Lovelace', 'Grace Hopper']) {
      const written = await createContact(transport, book, [item('FN', name)], WRITE, { version: '3.0' });
      expect(written.status).toBe('stored');
    }
    expect(await countMembers(transport, book)).toBe(2);

    await deleteCollection(transport, book);
    expect(await listed()).toBeUndefined();
    expect((await dav(book.href, { method: 'PROPFIND', credentials: alice, headers: { Depth: '0' } })).status).toBe(404);
    // Deleting what is already gone is done, not a failure.
    await deleteCollection(transport, book);
  });
});
