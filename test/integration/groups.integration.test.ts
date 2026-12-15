// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M4c: group membership against the server matrix, through both reference
// proxies, nginx and Caddy (R-DATA-12). New group cards in both models are
// stored and read back as groups; members are added to and removed from an
// Apple group card and a KIND:group card, other lines staying as they were
// (R-DATA-3); a category is added and removed; a change made meanwhile to
// the group card is kept (R-UX-6). Everything happens in an address book
// created for the run.

import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  cardModels,
  createObject,
  DavTransport,
  hrefKey,
  listCollections,
  newContact,
  newGroupCard,
  parseComponent,
  productId,
  readContact,
  saveChange,
  serialise,
  vcardAccept,
  vcardVersion,
  withCategory,
  withMember,
  type ChangeOutcome,
  type CollectionInfo,
  type StoredObject,
  type Written,
} from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import type { Account, DavServer } from '../servers/stack.js';

const WRITE = { now: new Date('2026-12-15T10:00:00Z'), product: productId('0.1.0') };
const stack = inject('stack');
const fronts = [...stack.servers, ...(stack.caddy === undefined ? [] : [{ ...stack.caddy, label: 'radicale behind Caddy' }])];

function account(server: DavServer, user: string): Account {
  const found = server.accounts.find((a) => a.user === user);
  if (found === undefined) throw new Error(`No account ${user}.`);
  return found;
}

function stored(written: Written): StoredObject {
  if (written.status !== 'stored') throw new Error(`Not read back: ${written.cause.message}`);
  return written.object;
}

function saved(outcome: ChangeOutcome): StoredObject {
  if (outcome.status !== 'saved') throw new Error(`Not saved: ${outcome.status}`);
  return stored(outcome.written);
}

describe.each(fronts.map((server) => ['label' in server ? server.label : server.name, server] as const))('group membership on %s (M4c, R-DATA-12)', (_label, server) => {
  const alice = account(server, 'alice');
  const scratch = `groups-${Math.random().toString(36).slice(2, 10)}`;
  const book = new URL(`${alice.addressbookHome}${scratch}/`, server.origin);
  const transport = new DavTransport({
    base: new URL(server.contextPath, server.origin),
    credentials: { username: alice.user, password: alice.password },
    fetch,
    xml: nodeXmlParser,
  });
  let info: CollectionInfo;
  let read: { readonly accept: string | undefined };

  beforeAll(async () => {
    await seedAccount(
      { origin: server.origin, calendarHome: alice.calendarHome, addressbookHome: alice.addressbookHome, credentials: alice },
      [{ name: scratch, kind: 'addressbook', displayName: 'Groups test', items: [] }],
    );
    const listed = (await listCollections(transport, [new URL(alice.addressbookHome, server.origin)])).find((c) => hrefKey(c.url) === hrefKey(book));
    if (listed === undefined) throw new Error('The scratch address book is not listed.');
    info = listed;
    read = { accept: vcardAccept(info) };
  });

  afterAll(async () => {
    await dav(book.href, { method: 'DELETE', credentials: alice });
  });

  async function created(text: string): Promise<StoredObject> {
    return stored(await createObject(transport, book, 'vcard', text, read));
  }

  const contact = (name: string, uid = crypto.randomUUID()) =>
    serialise(
      newContact([{ property: 'FN', parts: [[name]], label: { types: [], custom: undefined }, preferred: false, origin: undefined }], {
        ...WRITE,
        version: vcardVersion(info) ?? '3.0',
        uid,
      }),
    );

  it.each([
    ['4.0', 'kind'],
    ['3.0', 'apple'],
  ] as const)('stores a new group card in vCard %s (%s), read back as a group with its member', async (version, model) => {
    const uid = crypto.randomUUID();
    const group = await created(serialise(newGroupCard('Comité', [uid], { ...WRITE, version, model, uid: crypto.randomUUID() })));
    const parsed = readContact(parseComponent(group.text));
    expect(parsed).toMatchObject({ kind: 'group', formattedName: 'Comité' });
    expect(parsed.members.map((member) => member.toLowerCase())).toEqual([`urn:uuid:${uid}`]);
  });

  it("adds and removes a member of an Apple group card in Apple's dialect, other lines staying as they were (R-DATA-3)", async () => {
    const apple = await readFile(new URL('../fixtures/corpus/apple-group.vcf', import.meta.url), 'utf8');
    const group = await created(apple.replace(/^UID:.*$/mu, `UID:${crypto.randomUUID().toUpperCase()}`));
    const before = group.text.split('\r\n').filter((line) => line !== '' && !/^(?:REV|PRODID):/u.test(line));
    const uid = crypto.randomUUID();
    const joined = saved(await saveChange(transport, group, (items, card) => withMember(items, uid, true, cardModels(card)), WRITE, read));
    const lines = joined.text.split('\r\n');
    for (const line of before) expect(lines).toContain(line);
    expect(readContact(parseComponent(joined.text)).members.map((m) => m.toLowerCase())).toContain(`urn:uuid:${uid}`);
    const left = saved(await saveChange(transport, joined, (items, card) => withMember(items, uid, false, cardModels(card)), WRITE, read));
    expect(readContact(parseComponent(left.text)).members.map((m) => m.toLowerCase())).not.toContain(`urn:uuid:${uid}`);
  });

  it('adds a member to a KIND:group card, keeping a change made there meanwhile (R-UX-6)', async () => {
    const vcard4 = await readFile(new URL('../fixtures/corpus/vcard4-group.vcf', import.meta.url), 'utf8');
    const group = await created(vcard4.replace(/^UID:.*$/mu, `UID:urn:uuid:${crypto.randomUUID()}`));
    const put = await dav(group.url, {
      method: 'PUT',
      credentials: alice,
      headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'If-Match': group.etag },
      body: group.text.replace('END:VCARD', 'NOTE:Changed elsewhere\r\nEND:VCARD'),
    });
    expect(put.status).toBeLessThan(300);
    const uid = crypto.randomUUID();
    const after = saved(await saveChange(transport, group, (items, card) => withMember(items, uid, true, cardModels(card)), WRITE, read));
    const read4 = readContact(parseComponent(after.text));
    expect(read4.members.map((m) => m.toLowerCase())).toContain(`urn:uuid:${uid}`);
    expect(after.text).toContain('NOTE:Changed elsewhere');
  });

  it('adds a category to a contact and removes it', async () => {
    const object = await created(contact('Ada Lovelace'));
    const joined = saved(await saveChange(transport, object, (items) => withCategory(items, 'Famille', true), WRITE, read));
    expect(readContact(parseComponent(joined.text)).categories).toEqual(['Famille']);
    const left = saved(await saveChange(transport, joined, (items) => withCategory(items, 'famille', false), WRITE, read));
    expect(readContact(parseComponent(left.text)).categories).toEqual([]);
  });
});
