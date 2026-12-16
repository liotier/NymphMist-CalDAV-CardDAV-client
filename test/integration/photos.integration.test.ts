// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M4c: contact photos against the server matrix, through both reference
// proxies (R-DATA-14). A photo of the size the editor writes is stored in
// the form of each vCard version, inline base64 with ENCODING=b in 3.0 and
// a data: URI in 4.0, and reads back as the same picture; replacing it
// leaves the other lines as they were (R-DATA-3); removing it removes it.
// Everything happens in an address book created for the run.

import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  createContact,
  DavTransport,
  draftItems,
  editOperations,
  hrefKey,
  listCollections,
  parseComponent,
  productId,
  readContact,
  saveContact,
  vcardVersion,
  type CollectionInfo,
  type DraftItem,
  type SaveOutcome,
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

function saved(outcome: SaveOutcome): StoredObject {
  if (outcome.status !== 'saved') throw new Error(`Not saved: ${outcome.status}`);
  return stored(outcome.written);
}

/** A JPEG-like payload of about the size the editor writes (R-DATA-14): base64 of `size` random bytes after a JPEG signature. */
function jpeg(size: number): string {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  return `data:image/jpeg;base64,${Buffer.from(bytes).toString('base64')}`;
}

const item = (property: string, text: string): DraftItem => ({ property, parts: [[text]], label: { types: [], custom: undefined }, preferred: false, origin: undefined });

function photoOf(text: string): string | undefined {
  const photo = readContact(parseComponent(text)).photos[0];
  return photo?.kind === 'inline' ? photo.source : undefined;
}

describe.each(fronts.map((server) => ['label' in server ? server.label : server.name, server] as const))('contact photos on %s (M4c, R-DATA-14)', (_label, server) => {
  const alice = account(server, 'alice');
  const scratch = `photos-${Math.random().toString(36).slice(2, 10)}`;
  const book = new URL(`${alice.addressbookHome}${scratch}/`, server.origin);
  const transport = new DavTransport({
    base: new URL(server.contextPath, server.origin),
    credentials: { username: alice.user, password: alice.password },
    fetch,
    xml: nodeXmlParser,
  });
  let info: CollectionInfo;

  beforeAll(async () => {
    await seedAccount(
      { origin: server.origin, calendarHome: alice.calendarHome, addressbookHome: alice.addressbookHome, credentials: alice },
      [{ name: scratch, kind: 'addressbook', displayName: 'Photos test', items: [] }],
    );
    const listed = (await listCollections(transport, [new URL(alice.addressbookHome, server.origin)])).find((c) => hrefKey(c.url) === hrefKey(book));
    if (listed === undefined) throw new Error('The scratch address book is not listed.');
    info = listed;
  });

  afterAll(async () => {
    await dav(book.href, { method: 'DELETE', credentials: alice });
  });

  it.each(['3.0', '4.0'] as const)('stores, replaces and removes a photo in vCard %s', async (version) => {
    // Radicale advertises no vCard 4.0 but stores the 4.0 contacts of other
    // clients, which the editor edits: the photo is written in 4.0 all the
    // same, and asked for in 4.0 where the server converts (R-DATA-10).
    const accept = version === '4.0' && vcardVersion(info) === '4.0' ? 'text/vcard; version=4.0' : undefined;
    const first = jpeg(45_000);
    const created = stored(
      await createContact(transport, book, [item('FN', 'Ada Lovelace'), item('NOTE', 'Keep me'), item('PHOTO', first)], WRITE, { version, accept }),
    );
    expect(photoOf(created.text)).toBe(first);
    const unfolded = created.text.replaceAll(/\r\n[ \t]/gu, '');
    // Radicale escapes the data: URI as text (data:image/jpeg\;base64\,), which reads back as the same URI (3.8).
    expect(unfolded).toMatch(version === '3.0' ? /^PHOTO;ENCODING=b;TYPE=JPEG:\/9j\/4/imu : /^PHOTO:data:image\/jpeg\\?;base64\\?,\/9j\/4/mu);

    const second = jpeg(50_000);
    const items = draftItems(parseComponent(created.text));
    const replacing = editOperations(items, items.map((i) => (i.property === 'PHOTO' ? { ...i, parts: [[second]] } : i)));
    expect(replacing).toHaveLength(1);
    const replaced = saved(await saveContact(transport, { base: created, operations: replacing }, WRITE, { accept }));
    expect(photoOf(replaced.text)).toBe(second);
    expect(readContact(parseComponent(replaced.text)).photos).toHaveLength(1);
    expect(replaced.text).toContain('NOTE:Keep me');

    const after = draftItems(parseComponent(replaced.text));
    const removing = editOperations(after, after.filter((i) => i.property !== 'PHOTO'));
    const removed = saved(await saveContact(transport, { base: replaced, operations: removing }, WRITE, { accept }));
    expect(readContact(parseComponent(removed.text)).photos).toEqual([]);
    expect(removed.text).toContain('NOTE:Keep me');
  });
});
