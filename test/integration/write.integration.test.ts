// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M4a: the write path of contacts against the server matrix, through the
// reference proxy. A contact is created (R-PROTO-30), edited under its
// entity tag (R-PROTO-31) and read back after each write (R-PROTO-32); an
// edit made meanwhile by another client is merged, or reported as a
// conflict, never overwritten (R-UX-2 to R-UX-6); a contact deleted
// meanwhile can be re-created (R-UX-5); deletion is conditional
// (R-PROTO-33, R-UX-7). Lines the edit did not touch reach the server unchanged
// (R-DATA-3), Apple's labels included (R-DATA-13). Everything happens in an
// address book created for the run.

import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  createObject,
  DavTransport,
  deleteObject,
  draftItems,
  editContact,
  editOperations,
  fetchObject,
  newContact,
  parseComponent,
  productId,
  readContact,
  recreateObject,
  replay,
  serialise,
  stamp,
  updateObject,
  type DraftItem,
  type Operation,
  type StoredObject,
  type Written,
} from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import type { Account, DavServer } from '../servers/stack.js';

const WRITE = { now: new Date('2026-12-15T10:00:00Z'), product: productId('0.1.0') };
const servers = inject('stack').servers;

function account(server: DavServer, user: string): Account {
  const found = server.accounts.find((a) => a.user === user);
  if (found === undefined) throw new Error(`No account ${user}.`);
  return found;
}

function stored(written: Written): StoredObject {
  if (written.status !== 'stored') throw new Error(`Not read back: ${written.cause.message}`);
  return written.object;
}

/** The operations of an edit made through the draft of `text`. */
function operations(text: string, change: (items: DraftItem[]) => DraftItem[]): Operation[] {
  const items = draftItems(parseComponent(text));
  return editOperations(items, change(items));
}

function setNote(note: string) {
  return (items: DraftItem[]) => items.map((item) => (item.property === 'NOTE' ? { ...item, parts: [[note]] } : item));
}

/** Another client's edit: the server's text with a line replaced, put under its entity tag. */
async function otherClient(object: StoredObject, who: Account, from: string, to: string): Promise<void> {
  if (!object.text.includes(from)) throw new Error(`The stored text has no "${from}".`);
  const response = await dav(object.url, {
    method: 'PUT',
    credentials: who,
    headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'If-Match': object.etag },
    body: object.text.replace(from, to),
  });
  expect([200, 201, 204]).toContain(response.status);
}

describe.each(servers.map((server) => [server.name, server] as const))('writing contacts on %s (M4a)', (_name, server) => {
  const alice = account(server, 'alice');
  const scratch = `write-${Math.random().toString(36).slice(2, 10)}`;
  const book = new URL(`${alice.addressbookHome}${scratch}/`, server.origin);
  const transport = new DavTransport({
    base: new URL(server.contextPath, server.origin),
    credentials: { username: alice.user, password: alice.password },
    fetch,
    xml: nodeXmlParser,
  });

  beforeAll(async () => {
    await seedAccount(
      { origin: server.origin, calendarHome: alice.calendarHome, addressbookHome: alice.addressbookHome, credentials: alice },
      [{ name: scratch, kind: 'addressbook', displayName: 'Write test', items: [] }],
    );
  });

  afterAll(async () => {
    await dav(book.href, { method: 'DELETE', credentials: alice });
  });

  async function created(text: string): Promise<StoredObject> {
    return stored(await createObject(transport, book, 'vcard', text));
  }

  function fresh(version: '3.0' | '4.0'): string {
    return serialise(
      newContact(
        [
          { property: 'N', parts: [['Lovelace'], ['Ada'], [], [], []], label: { types: [], custom: undefined }, preferred: false, origin: undefined },
          { property: 'TEL', parts: [['+44 20 0000 0001']], label: { types: ['home'], custom: undefined }, preferred: true, origin: undefined },
          { property: 'NOTE', parts: [['Analyst']], label: { types: [], custom: undefined }, preferred: false, origin: undefined },
        ],
        { ...WRITE, version, uid: crypto.randomUUID() },
      ),
    );
  }

  it.each(['3.0', '4.0'] as const)('creates a vCard %s under a fresh name and stores what the server returns', async (version) => {
    const object = await created(fresh(version));
    expect(object.etag).not.toBe('');
    expect(object.url.startsWith(book.href)).toBe(true);
    expect(object.url.endsWith('.vcf')).toBe(true);
    const contact = readContact(parseComponent(object.text));
    expect(contact).toMatchObject({ version, formattedName: 'Ada Lovelace' });
    expect(contact.fields.find((f) => f.property === 'TEL')).toMatchObject({ text: '+44 20 0000 0001', preferred: true });
  });

  it('updates under the entity tag; every line it did not edit stays as the server had it (R-DATA-3)', async () => {
    const object = await created(fresh('4.0'));
    const ops = operations(object.text, setNote('Mathematician'));
    const edited = serialise(editContact(parseComponent(object.text), ops, WRITE));
    const after = stored(await updateObject(transport, object, 'vcard', edited));
    expect(after.etag).not.toBe(object.etag);
    expect(after.text).toContain('NOTE:Mathematician');
    const untouched = object.text.split('\r\n').filter((line) => line !== '' && !line.startsWith('NOTE') && !line.startsWith('REV') && !line.startsWith('PRODID'));
    const lines = after.text.split('\r\n');
    for (const line of untouched) expect(lines).toContain(line);
  });

  it('keeps Apple custom labels through an edit (R-DATA-13)', async () => {
    const apple = await readFile(new URL('../fixtures/corpus/apple-contact.vcf', import.meta.url), 'utf8');
    const object = await created(apple.replace(/^UID:.*$/mu, `UID:${crypto.randomUUID().toUpperCase()}`));
    const ops = operations(object.text, (items) =>
      items.map((item) => (item.property === 'TEL' ? { ...item, parts: [['+33 6 00 00 00 99']] } : item.property === 'EMAIL' ? { ...item, label: { types: [], custom: 'Laboratoire' } } : item)),
    );
    const after = stored(await updateObject(transport, object, 'vcard', serialise(editContact(parseComponent(object.text), ops, WRITE))));
    const contact = readContact(parseComponent(after.text));
    expect(contact.fields.find((f) => f.property === 'TEL')).toMatchObject({ text: '+33 6 00 00 00 99', label: { types: ['mobile'] } });
    expect(contact.fields.find((f) => f.property === 'EMAIL')?.label).toEqual({ types: [], custom: 'Laboratoire' });
    expect(contact.fields.find((f) => f.property === 'X-ABRELATEDNAMES')?.label).toEqual({ types: ['spouse'], custom: undefined });
    expect(contact.photos).toHaveLength(1);
  });

  it('merges an edit made meanwhile by another client, without conflict (R-UX-3)', async () => {
    const base = await created(fresh('4.0'));
    await otherClient(base, alice, '+44 20 0000 0001', '+44 20 0000 0002');
    const ops = operations(base.text, setNote('Mathematician'));
    const mine = serialise(editContact(parseComponent(base.text), ops, WRITE));

    await expect(updateObject(transport, base, 'vcard', mine)).rejects.toMatchObject({ kind: 'precondition-failed' });
    const theirs = await fetchObject(transport, base.url);
    const merged = replay(parseComponent(base.text), parseComponent(theirs.text), ops);
    expect(merged.conflicts).toEqual([]);
    const after = stored(await updateObject(transport, theirs, 'vcard', serialise(stamp(merged.card, WRITE))));
    const contact = readContact(parseComponent(after.text));
    expect(contact.fields.find((f) => f.property === 'TEL')?.text).toBe('+44 20 0000 0002');
    expect(contact.fields.find((f) => f.property === 'NOTE')?.text).toBe('Mathematician');
  });

  it('reports a conflict on the same field, writes nothing until the user chooses, and repeats if theirs changes again (R-UX-4, R-UX-6)', async () => {
    const base = await created(fresh('4.0'));
    await otherClient(base, alice, 'NOTE:Analyst', 'NOTE:Poet');
    const ops = operations(base.text, setNote('Mathematician'));
    const theirs = await fetchObject(transport, base.url);
    const merged = replay(parseComponent(base.text), parseComponent(theirs.text), ops);
    expect(merged.conflicts).toMatchObject([{ property: 'NOTE', mine: { parts: [['Mathematician']] }, theirs: { parts: [['Poet']] } }]);
    expect((await fetchObject(transport, base.url)).text).toContain('NOTE:Poet');

    // While the user chooses, the other client writes again: the save is refused, and the
    // same choices are replayed on the newest version.
    await otherClient(theirs, alice, '+44 20 0000 0001', '+44 20 0000 0002');
    const choices = new Map([[0, 'mine' as const]]);
    const chosen = replay(parseComponent(base.text), parseComponent(theirs.text), ops, choices);
    await expect(updateObject(transport, theirs, 'vcard', serialise(stamp(chosen.card, WRITE)))).rejects.toMatchObject({ kind: 'precondition-failed' });
    const newest = await fetchObject(transport, base.url);
    const again = replay(parseComponent(base.text), parseComponent(newest.text), ops, choices);
    expect(again.conflicts).toEqual([]);
    const after = stored(await updateObject(transport, newest, 'vcard', serialise(stamp(again.card, WRITE))));
    expect(after.text).toContain('NOTE:Mathematician');
    expect(after.text).toContain('+44 20 0000 0002');
  });

  it('offers to re-create a contact deleted meanwhile (R-UX-5)', async () => {
    const base = await created(fresh('4.0'));
    expect((await dav(base.url, { method: 'DELETE', credentials: alice })).status).toBeLessThan(300);
    const ops = operations(base.text, setNote('Mathematician'));
    const mine = serialise(editContact(parseComponent(base.text), ops, WRITE));
    await expect(updateObject(transport, base, 'vcard', mine)).rejects.toMatchObject({ kind: 'precondition-failed' });
    await expect(fetchObject(transport, base.url)).rejects.toMatchObject({ kind: 'not-found' });
    const again = stored(await recreateObject(transport, base.url, 'vcard', mine));
    expect(again.text).toContain('NOTE:Mathematician');
  });

  it('deletes only the version it knows (R-PROTO-33, R-UX-7)', async () => {
    const base = await created(fresh('3.0'));
    await otherClient(base, alice, 'NOTE:Analyst', 'NOTE:Poet');
    await expect(deleteObject(transport, base)).rejects.toMatchObject({ kind: 'precondition-failed' });
    const current = await fetchObject(transport, base.url);
    await deleteObject(transport, current);
    await expect(fetchObject(transport, base.url)).rejects.toMatchObject({ kind: 'not-found' });
  });
});
