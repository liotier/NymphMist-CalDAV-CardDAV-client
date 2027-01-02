// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M4a: the write path of contacts against the server matrix, through the
// reference proxy. A contact is created (R-PROTO-30), edited under its
// entity tag (R-PROTO-31) and read back after each write (R-PROTO-32); an
// edit made meanwhile by another client is merged, or reported as a
// conflict, never overwritten (R-UX-2 to R-UX-6); a contact deleted
// meanwhile can be re-created (R-UX-5); deletion is conditional
// (R-PROTO-33, R-UX-7). Lines the edit did not touch reach the server unchanged
// (R-DATA-3), Apple's labels included (R-DATA-13). Contacts are read in the
// version the address book advertises (R-DATA-10), which SabreDAV converts
// them to (3.8). Everything happens in an address book created for the run.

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
  hrefKey,
  listCollections,
  MemoryStore,
  newContact,
  newGroupCard,
  parseComponent,
  productId,
  readContact,
  recreateObject,
  replay,
  serialise,
  stamp,
  syncCollection,
  updateObject,
  vcardVersion,
  type CollectionInfo,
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
/** Servers that convert every vCard to the version asked for, 3.0 by default (3.8). */
const CONVERTS: Readonly<Record<string, boolean>> = { radicale: false, baikal: true };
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

  let info: CollectionInfo;
  /** The version the address book is read in (R-DATA-10), and in which contacts are created there. */
  let version: '3.0' | '4.0';
  let read: { readonly vcard: '4.0' | undefined };

  beforeAll(async () => {
    await seedAccount(
      { origin: server.origin, calendarHome: alice.calendarHome, addressbookHome: alice.addressbookHome, credentials: alice },
      [{ name: scratch, kind: 'addressbook', displayName: 'Write test', items: [] }],
    );
    const listed = (await listCollections(transport, [new URL(alice.addressbookHome, server.origin)])).find((c) => hrefKey(c.url) === hrefKey(book));
    if (listed === undefined) throw new Error('The scratch address book is not listed.');
    info = listed;
    version = vcardVersion(info) ?? '3.0';
    read = { vcard: vcardVersion(info) };
  });

  afterAll(async () => {
    await dav(book.href, { method: 'DELETE', credentials: alice });
  });

  async function created(text: string): Promise<StoredObject> {
    return stored(await createObject(transport, book, 'vcard', text, read));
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

  it('creates a contact in the version the address book advertises, and reads it back in that version (R-DATA-10)', async () => {
    const object = await created(fresh(version));
    expect(object.etag).not.toBe('');
    expect(object.url.startsWith(book.href)).toBe(true);
    expect(object.url.endsWith('.vcf')).toBe(true);
    const contact = readContact(parseComponent(object.text));
    expect(contact).toMatchObject({ version, formattedName: 'Ada Lovelace' });
    expect(contact.fields.find((f) => f.property === 'TEL')).toMatchObject({ text: '+44 20 0000 0001', preferred: true });
  });

  it('reads a contact stored in the other version as stored, or converted where the server converts (3.8)', async () => {
    const other = version === '4.0' ? '3.0' : '4.0';
    const url = new URL(`${crypto.randomUUID()}.vcf`, book).href;
    const put = await dav(url, { method: 'PUT', credentials: alice, headers: { 'Content-Type': 'text/vcard; charset=utf-8' }, body: fresh(other) });
    expect(put.status).toBeLessThan(300);
    const object = await fetchObject(transport, url, read);
    const expected = CONVERTS[server.name] === true && vcardVersion(info) !== undefined ? version : other;
    expect(readContact(parseComponent(object.text)).version).toBe(expected);
    // Synchronisation asks for the same version (3.4 step 4). XML parsing turns CRLF into LF (XML 1.0 section 2.11).
    const store = new MemoryStore();
    await syncCollection(transport, store, info);
    const synchronised = await store.object(hrefKey(book), hrefKey(url));
    expect(synchronised?.text.replaceAll('\r\n', '\n')).toBe(object.text.replaceAll('\r\n', '\n'));
  });

  it('updates under the entity tag; every line it did not edit stays as the server had it (R-DATA-3)', async () => {
    const object = await created(fresh(version));
    const ops = operations(object.text, setNote('Mathematician'));
    const edited = serialise(editContact(parseComponent(object.text), ops, WRITE));
    const after = stored(await updateObject(transport, object, 'vcard', edited, read));
    expect(after.etag).not.toBe(object.etag);
    expect(after.text).toContain('NOTE:Mathematician');
    const untouched = object.text.split('\r\n').filter((line) => line !== '' && !line.startsWith('NOTE') && !line.startsWith('REV') && !line.startsWith('PRODID'));
    const lines = after.text.split('\r\n');
    for (const line of untouched) expect(lines).toContain(line);
  });

  /** A vCard put under its entity tag by a client that writes the UID as `uid` says, with a note. */
  async function rewritten(object: StoredObject, uid: string): Promise<number> {
    const body = object.text.replace(/^UID[^\r\n]*/mu, `UID:${uid}`).replace('END:VCARD', 'X-EDITED:elsewhere\r\nEND:VCARD');
    const response = await dav(object.url, {
      method: 'PUT',
      credentials: alice,
      headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'If-Match': object.etag },
      body,
    });
    return response.status;
  }

  it('creates vCard 4.0 cards that a client writing their UID bare can edit (R-DATA-5, ADR 0017)', async () => {
    const uid = crypto.randomUUID();
    const contact = await created(fresh('4.0').replace(/^(UID;VALUE=text:).*$/mu, `$1${uid}`));
    expect(await rewritten(contact, uid)).toBeLessThan(300);
    expect((await fetchObject(transport, contact.url, read)).text).toContain('X-EDITED:elsewhere');
    const own = crypto.randomUUID();
    const group = await created(serialise(newGroupCard('Analysts', [uid], { ...WRITE, version: '4.0', model: 'kind', uid: own })));
    expect(await rewritten(group, own)).toBeLessThan(300);
    expect(readContact(parseComponent((await fetchObject(transport, group.url, read)).text)).members.map((m) => m.toLowerCase())).toEqual([`urn:uuid:${uid}`]);
  });

  it.runIf(server.name === 'radicale')('refuses a UID that lost its urn:uuid: prefix (3.8)', async () => {
    const uid = crypto.randomUUID();
    const contact = await created(fresh('4.0').replace(/^UID.*$/mu, `UID:urn:uuid:${uid}`));
    expect(await rewritten(contact, uid)).toBe(409);
    expect(await rewritten(contact, `urn:uuid:${uid}`)).toBeLessThan(300);
  });

  it('keeps Apple custom labels through an edit (R-DATA-13)', async () => {
    const apple = await readFile(new URL('../fixtures/corpus/apple-contact.vcf', import.meta.url), 'utf8');
    const object = await created(apple.replace(/^UID:.*$/mu, `UID:${crypto.randomUUID().toUpperCase()}`));
    const ops = operations(object.text, (items) =>
      items.map((item) => (item.property === 'TEL' ? { ...item, parts: [['+33 6 00 00 00 99']] } : item.property === 'EMAIL' ? { ...item, label: { types: [], custom: 'Laboratoire' } } : item)),
    );
    const after = stored(await updateObject(transport, object, 'vcard', serialise(editContact(parseComponent(object.text), ops, WRITE)), read));
    const contact = readContact(parseComponent(after.text));
    expect(contact.fields.find((f) => f.property === 'TEL')).toMatchObject({ text: '+33 6 00 00 00 99', label: { types: ['mobile'] } });
    expect(contact.fields.find((f) => f.property === 'EMAIL')?.label).toEqual({ types: [], custom: 'Laboratoire' });
    expect(contact.fields.find((f) => f.property === 'X-ABRELATEDNAMES')?.label).toEqual({ types: ['spouse'], custom: undefined });
    expect(contact.photos).toHaveLength(1);
  });

  it.each(['3.0', '4.0'] as const)('writes a birthday without its year in vCard %s, then with it (R-DATA-17)', async (cardVersion) => {
    const dated = async (object: StoredObject, value: string) => {
      const item: DraftItem = { property: 'BDAY', parts: [[value]], label: { types: [], custom: undefined }, preferred: false, origin: undefined };
      const ops = operations(object.text, (items) =>
        items.some(({ property }) => property === 'BDAY') ? items.map((one) => (one.property === 'BDAY' ? { ...one, parts: item.parts } : one)) : [...items, item],
      );
      const after = stored(await updateObject(transport, object, 'vcard', serialise(editContact(parseComponent(object.text), ops, WRITE)), read));
      return { after, date: readContact(parseComponent(after.text)).fields.find(({ property }) => property === 'BDAY')?.date };
    };
    const yearless = await dated(await created(fresh(cardVersion)), '--0412');
    expect(yearless.date).toEqual({ year: undefined, month: 4, day: 12 });
    expect((await dated(yearless.after, '1960-04-12')).date).toEqual({ year: 1960, month: 4, day: 12 });
  });

  it('merges an edit made meanwhile by another client, without conflict (R-UX-3)', async () => {
    const base = await created(fresh(version));
    await otherClient(base, alice, '+44 20 0000 0001', '+44 20 0000 0002');
    const ops = operations(base.text, setNote('Mathematician'));
    const mine = serialise(editContact(parseComponent(base.text), ops, WRITE));

    await expect(updateObject(transport, base, 'vcard', mine, read)).rejects.toMatchObject({ kind: 'precondition-failed' });
    const theirs = await fetchObject(transport, base.url, read);
    const merged = replay(parseComponent(base.text), parseComponent(theirs.text), ops);
    expect(merged.conflicts).toEqual([]);
    const after = stored(await updateObject(transport, theirs, 'vcard', serialise(stamp(merged.card, WRITE)), read));
    const contact = readContact(parseComponent(after.text));
    expect(contact.fields.find((f) => f.property === 'TEL')?.text).toBe('+44 20 0000 0002');
    expect(contact.fields.find((f) => f.property === 'NOTE')?.text).toBe('Mathematician');
  });

  it('reports a conflict on the same field, writes nothing until the user chooses, and repeats if theirs changes again (R-UX-4, R-UX-6)', async () => {
    const base = await created(fresh(version));
    await otherClient(base, alice, 'NOTE:Analyst', 'NOTE:Poet');
    const ops = operations(base.text, setNote('Mathematician'));
    const theirs = await fetchObject(transport, base.url, read);
    const merged = replay(parseComponent(base.text), parseComponent(theirs.text), ops);
    expect(merged.conflicts).toMatchObject([{ property: 'NOTE', mine: { parts: [['Mathematician']] }, theirs: { parts: [['Poet']] } }]);
    expect((await fetchObject(transport, base.url, read)).text).toContain('NOTE:Poet');

    // While the user chooses, the other client writes again: the save is refused, and the
    // same choices are replayed on the newest version.
    await otherClient(theirs, alice, '+44 20 0000 0001', '+44 20 0000 0002');
    const choices = new Map([[0, 'mine' as const]]);
    const chosen = replay(parseComponent(base.text), parseComponent(theirs.text), ops, choices);
    await expect(updateObject(transport, theirs, 'vcard', serialise(stamp(chosen.card, WRITE)), read)).rejects.toMatchObject({ kind: 'precondition-failed' });
    const newest = await fetchObject(transport, base.url, read);
    const again = replay(parseComponent(base.text), parseComponent(newest.text), ops, choices);
    expect(again.conflicts).toEqual([]);
    const after = stored(await updateObject(transport, newest, 'vcard', serialise(stamp(again.card, WRITE)), read));
    expect(after.text).toContain('NOTE:Mathematician');
    expect(after.text).toContain('+44 20 0000 0002');
  });

  it('offers to re-create a contact deleted meanwhile (R-UX-5)', async () => {
    const base = await created(fresh(version));
    expect((await dav(base.url, { method: 'DELETE', credentials: alice })).status).toBeLessThan(300);
    const ops = operations(base.text, setNote('Mathematician'));
    const mine = serialise(editContact(parseComponent(base.text), ops, WRITE));
    await expect(updateObject(transport, base, 'vcard', mine, read)).rejects.toMatchObject({ kind: 'precondition-failed' });
    await expect(fetchObject(transport, base.url, read)).rejects.toMatchObject({ kind: 'not-found' });
    const again = stored(await recreateObject(transport, base.url, 'vcard', mine, read));
    expect(again.text).toContain('NOTE:Mathematician');
  });

  it('deletes only the version it knows (R-PROTO-33, R-UX-7)', async () => {
    const base = await created(fresh(version));
    await otherClient(base, alice, 'NOTE:Analyst', 'NOTE:Poet');
    await expect(deleteObject(transport, base)).rejects.toMatchObject({ kind: 'precondition-failed' });
    const current = await fetchObject(transport, base.url, read);
    await deleteObject(transport, current);
    await expect(fetchObject(transport, base.url, read)).rejects.toMatchObject({ kind: 'not-found' });
  });
});
