// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M4 acceptance: the corpus through the server matrix (R-DATA-3, R-DATA-13).
// Every vCard of the fixture corpus, in the dialects of Apple, Google,
// Evolution, DAVx5 and vCard 4.0, groups included, is stored on each server
// and read back in the version the address book is read in (R-DATA-10);
// then one item is changed, one removed and a note added, as the editor
// does, and saved under its entity tag. The request sent carries every
// line the edit did not touch exactly as it was read, in the same order;
// only the edited lines, the removed item's Apple qualifiers, REV and
// PRODID differ (R-DATA-9). The version read back after the write
// (R-PROTO-32) still holds every untouched line. The unit tests edit and
// remove every item of every card (packages/core/test/contacts/edit.test.ts);
// this test shows that what the servers return keeps that promise.

import { readdirSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  DavTransport,
  draftItems,
  editOperations,
  fetchObject,
  hrefKey,
  listCollections,
  parseComponent,
  parseComponents,
  productId,
  saveContact,
  serialise,
  vcardAccept,
  type CollectionInfo,
  type Component,
  type DraftItem,
  type SaveOutcome,
  type StoredObject,
  type Written,
} from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import type { Account, DavServer } from '../servers/stack.js';

const WRITE = { now: new Date('2026-12-16T10:00:00Z'), product: productId('0.1.0') };
const CORPUS = new URL('../fixtures/corpus/', import.meta.url);
const servers = inject('stack').servers;
/** Properties the editor maintains or derives rather than keeps (R-DATA-9, R-DATA-16). */
const MAINTAINED = new Set(['REV', 'PRODID']);
/**
 * Properties whose edited value stays valid: SabreDAV validates what it
 * receives and refuses with 415 a date that is no date, as an editor's
 * date field never writes. An e-mail address gets a prefix, text a suffix.
 */
const TEXT = ['EMAIL', 'ORG', 'TITLE', 'NOTE', 'ADR', 'NICKNAME', 'ROLE', 'FN'];

/** Each vCard of the corpus, one resource each; CardDAV requires a UID (RFC 6352 section 5.1), which the copy sent gets if it has none. */
const cards = readdirSync(CORPUS)
  .filter((file) => file.endsWith('.vcf'))
  .sort()
  .flatMap((file) => {
    const components = parseComponents(readFileSync(new URL(file, CORPUS), 'utf8'));
    return components.map((component, n) => {
      let text = serialise(component);
      if (!/^UID[;:]/imu.test(text)) {
        const uid = /^VERSION:4\.0$/imu.test(text) ? `urn:uuid:${crypto.randomUUID()}` : crypto.randomUUID();
        text = text.replace(/\r\nEND:VCARD\r\n$/u, `\r\nUID:${uid}\r\nEND:VCARD\r\n`);
      }
      return [`${file}${components.length > 1 ? ` #${String(n + 1)}` : ''}`, text] as const;
    });
  });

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

/** The child index of each draft item: its position among the base's properties of that name. */
function indexOf(base: Component, item: DraftItem): number {
  const same = base.children.flatMap((child, index) => (child.kind === 'property' && child.name.toUpperCase() === item.property ? [index] : []));
  const index = same[item.origin ?? -1];
  if (index === undefined) throw new Error(`No ${item.property} ${String(item.origin)} in the base.`);
  return index;
}

/** The physical lines of the base's properties other than `touched` and the maintained ones, in order. */
function untouchedLines(base: Component, touched: ReadonlySet<number>): string[] {
  return base.children.flatMap((child, index) => {
    if (child.kind !== 'property' || touched.has(index) || MAINTAINED.has(child.name.toUpperCase())) return [];
    return [...(child.raw ?? [])];
  });
}

function isSubsequence(needles: readonly string[], haystack: readonly string[]): boolean {
  let at = 0;
  for (const line of haystack) if (line === needles[at]) at++;
  return at === needles.length;
}

const lines = (text: string) => text.split('\r\n').filter((line) => line !== '');

describe.each(servers.map((server) => [server.name, server] as const))('the corpus edited on %s (M4 acceptance, R-DATA-3)', (_name, server) => {
  const alice = account(server, 'alice');
  const scratch = `corpus-${Math.random().toString(36).slice(2, 10)}`;
  const book = new URL(`${alice.addressbookHome}${scratch}/`, server.origin);
  const sent: string[] = [];
  const recording: typeof fetch = (input, init) => {
    if (init?.method === 'PUT' && typeof init.body === 'string') sent.push(init.body);
    return fetch(input, init);
  };
  const transport = new DavTransport({
    base: new URL(server.contextPath, server.origin),
    credentials: { username: alice.user, password: alice.password },
    fetch: recording,
    xml: nodeXmlParser,
  });
  let read: { readonly accept: string | undefined };

  beforeAll(async () => {
    await seedAccount(
      { origin: server.origin, calendarHome: alice.calendarHome, addressbookHome: alice.addressbookHome, credentials: alice },
      [{ name: scratch, kind: 'addressbook', displayName: 'Corpus test', items: [] }],
    );
    const info: CollectionInfo | undefined = (await listCollections(transport, [new URL(alice.addressbookHome, server.origin)])).find(
      (c) => hrefKey(c.url) === hrefKey(book),
    );
    if (info === undefined) throw new Error('The scratch address book is not listed.');
    read = { accept: vcardAccept(info) };
  });

  afterAll(async () => {
    await dav(book.href, { method: 'DELETE', credentials: alice });
  });

  it.each(cards)('%s: changes one item, removes another, adds a note, and leaves every other line as read', async (_file, text) => {
    const url = new URL(`${crypto.randomUUID()}.vcf`, book).href;
    const put = await dav(url, { method: 'PUT', credentials: alice, headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'If-None-Match': '*' }, body: text });
    expect(put.status).toBeLessThan(300);
    const object = await fetchObject(transport, url, read);
    const base = parseComponent(object.text);
    const items = draftItems(base);

    // The first text item, in the order of TEXT, is changed; the last item that is no name is removed; a note is added.
    const named = (item: DraftItem) => item.property === 'N' || item.property === 'FN';
    const changed = TEXT.map((property) => items.find((item) => item.property === property)).find((item) => item !== undefined);
    if (changed === undefined) throw new Error('Nothing to edit.');
    const edited = (text: string) => (changed.property === 'EMAIL' ? `edited.${text}` : `${text} (edited)`);
    const removed = items.findLast((item) => !named(item) && item !== changed);
    const draft: DraftItem[] = items
      .filter((item) => item !== removed)
      .map((item) => (item === changed ? { ...item, parts: item.parts.map((part, i) => (i === 0 ? part.map((t, j) => (j === 0 ? edited(t) : t)) : part)) } : item));
    draft.push({ property: 'NOTE', parts: [['Edited by the M4 acceptance test']], label: { types: [], custom: undefined }, preferred: false, origin: undefined });
    const operations = editOperations(items, draft);
    expect(operations.length).toBe(removed === undefined ? 2 : 3);

    // The lines the edit touches: the changed and removed properties, and the Apple qualifiers of the removed one.
    const touched = new Set<number>([indexOf(base, changed)]);
    if (removed !== undefined) {
      const index = indexOf(base, removed);
      touched.add(index);
      const property = base.children[index];
      const group = property?.kind === 'property' ? property.group?.toLowerCase() : undefined;
      base.children.forEach((child, i) => {
        if (group !== undefined && child.kind === 'property' && child.group?.toLowerCase() === group) touched.add(i);
      });
    }
    const untouched = untouchedLines(base, touched);
    // VERSION and UID at least, BEGIN and END being the component's: the check is never empty.
    expect(untouched.length).toBeGreaterThanOrEqual(2);

    sent.length = 0;
    const after = saved(await saveContact(transport, { base: object, operations }, WRITE, read));
    expect(sent).toHaveLength(1);
    // What NymphMist sent: every untouched line byte for byte, in order (R-DATA-3).
    expect(isSubsequence(untouched, lines(sent[0] ?? ''))).toBe(true);
    // What the server holds afterwards: every untouched line still there.
    const kept = new Set(lines(after.text));
    expect(untouched.filter((line) => !kept.has(line))).toEqual([]);
    expect(after.text).toContain('Edited by the M4 acceptance test');
  });
});
