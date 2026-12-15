// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M4c: moving contacts between address books against the server matrix,
// through the reference proxy (R-PROTO-34). The move is a MOVE under the
// contact's own name, or a fresh one when that name is taken; the text and
// UID arrive unchanged; a server that holds the UID in the target refuses,
// and both address books stay as they were. The Destination header is an
// absolute path (RFC 4918 section 8.3): Radicale compares the host of an
// absolute URL with its own address, which behind the proxy differs (3.8).
// Everything happens in two address books created for the run.

import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  createObject,
  DavTransport,
  fetchObject,
  hrefKey,
  listCollections,
  moveContact,
  newContact,
  productId,
  serialise,
  vcardAccept,
  vcardVersion,
  type CollectionInfo,
  type MoveOutcome,
  type StoredObject,
  type Written,
} from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';
import type { Account, DavServer } from '../servers/stack.js';

const WRITE = { now: new Date('2026-12-15T10:00:00Z'), product: productId('0.1.0') };
/** Servers that refuse a UID the target address book already holds (RFC 6352 section 6.3.2.1, CARDDAV:no-uid-conflict). */
const REFUSES_DUPLICATE_UID: Readonly<Record<string, boolean>> = { radicale: true, baikal: false };
/** Servers that check If-Match on MOVE (RFC 4918 section 10.6 applies it to the source); Radicale does not (3.8). */
const CHECKS_IF_MATCH_ON_MOVE: Readonly<Record<string, boolean>> = { radicale: false, baikal: true };
const stack = inject('stack');

function account(server: DavServer, user: string): Account {
  const found = server.accounts.find((a) => a.user === user);
  if (found === undefined) throw new Error(`No account ${user}.`);
  return found;
}

function stored(written: Written): StoredObject {
  if (written.status !== 'stored') throw new Error(`Not read back: ${written.cause.message}`);
  return written.object;
}

function moved(outcome: MoveOutcome): StoredObject {
  if (outcome.status !== 'moved') throw new Error(`Not moved: ${outcome.status}`);
  expect(outcome.copied).toBe(false);
  return stored(outcome.written);
}

const fronts = [...stack.servers, ...(stack.caddy === undefined ? [] : [{ ...stack.caddy, name: 'radicale' as const, label: 'radicale behind Caddy' }])];

describe.each(fronts.map((server) => ['label' in server ? server.label : server.name, server] as const))('moving contacts on %s (M4c, R-PROTO-34)', (_label, server) => {
  const alice = account(server, 'alice');
  const run = Math.random().toString(36).slice(2, 10);
  const names = { from: `move-from-${run}`, to: `move-to-${run}` };
  const from = new URL(`${alice.addressbookHome}${names.from}/`, server.origin);
  const to = new URL(`${alice.addressbookHome}${names.to}/`, server.origin);
  const transport = new DavTransport({
    base: new URL(server.contextPath, server.origin),
    credentials: { username: alice.user, password: alice.password },
    fetch,
    xml: nodeXmlParser,
  });
  let source: CollectionInfo;
  let target: CollectionInfo;

  beforeAll(async () => {
    await seedAccount(
      { origin: server.origin, calendarHome: alice.calendarHome, addressbookHome: alice.addressbookHome, credentials: alice },
      [
        { name: names.from, kind: 'addressbook', displayName: 'Move from', items: [] },
        { name: names.to, kind: 'addressbook', displayName: 'Move to', items: [] },
      ],
    );
    const listed = await listCollections(transport, [new URL(alice.addressbookHome, server.origin)]);
    const find = (url: URL) => {
      const found = listed.find((c) => hrefKey(c.url) === hrefKey(url));
      if (found === undefined) throw new Error(`${url.href} is not listed.`);
      return found;
    };
    source = find(from);
    target = find(to);
  });

  afterAll(async () => {
    await dav(from.href, { method: 'DELETE', credentials: alice });
    await dav(to.href, { method: 'DELETE', credentials: alice });
  });

  async function created(name: string, uid = crypto.randomUUID()): Promise<StoredObject> {
    const version = vcardVersion(source) ?? '3.0';
    const text = serialise(
      newContact(
        [
          { property: 'FN', parts: [[name]], label: { types: [], custom: undefined }, preferred: false, origin: undefined },
          { property: 'NOTE', parts: [['Analyst']], label: { types: [], custom: undefined }, preferred: false, origin: undefined },
        ],
        { ...WRITE, version, uid },
      ),
    );
    return stored(await createObject(transport, from, 'vcard', text, { accept: vcardAccept(source) }));
  }

  const options = () => ({ accept: vcardAccept(target), maxResourceSize: target.maxResourceSize });
  const exists = async (url: string) => (await dav(url, { method: 'GET', credentials: alice })).status === 200;

  it('moves a contact under its own name with MOVE; its text arrives unchanged, and the source is gone', async () => {
    const object = await created('Ada Lovelace');
    const after = moved(await moveContact(transport, object, to, options()));
    const name = new URL(object.url).pathname.split('/').at(-1) ?? '';
    expect(after.url).toBe(new URL(name, to).href);
    expect(after.text.replaceAll('\r\n', '\n')).toBe((await fetchObject(transport, after.url, { accept: vcardAccept(source) })).text.replaceAll('\r\n', '\n'));
    expect(after.text).toContain('FN:Ada Lovelace');
    expect(await exists(object.url)).toBe(false);
  });

  it('takes a fresh name when its own is taken in the target, and leaves that object alone', async () => {
    const object = await created('Grace Hopper');
    const name = new URL(object.url).pathname.split('/').at(-1) ?? '';
    const squatter = (await created('Squatter')).text.replace(/^FN:.*$/mu, 'FN:Squatter in the target');
    expect((await dav(new URL(name, to).href, { method: 'PUT', credentials: alice, headers: { 'Content-Type': 'text/vcard; charset=utf-8' }, body: squatter })).status).toBeLessThan(300);
    const after = moved(await moveContact(transport, object, to, options()));
    expect(after.url).not.toBe(new URL(name, to).href);
    expect(after.text).toContain('FN:Grace Hopper');
    expect((await fetchObject(transport, new URL(name, to))).text).toContain('FN:Squatter in the target');
  });

  it('moves the version seen, or the newer one where the server ignores If-Match on MOVE, never losing it', async () => {
    const object = await created('Emmy Noether');
    const put = await dav(object.url, {
      method: 'PUT',
      credentials: alice,
      headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'If-Match': object.etag },
      body: object.text.replace('NOTE:Analyst', 'NOTE:Algebraist'),
    });
    expect(put.status).toBeLessThan(300);
    const outcome = await moveContact(transport, object, to, options());
    if (CHECKS_IF_MATCH_ON_MOVE[server.name] === true) {
      expect(outcome).toMatchObject({ status: 'changed', current: { text: expect.stringContaining('NOTE:Algebraist') as string } });
      expect(await exists(object.url)).toBe(true);
    } else {
      expect(moved(outcome).text).toContain('NOTE:Algebraist');
    }
  });

  it('leaves both address books unchanged where the server refuses a UID the target holds', async () => {
    const uid = crypto.randomUUID();
    const object = await created('Sophie Germain', uid);
    const twin = await createObject(transport, to, 'vcard', object.text, { accept: vcardAccept(target) });
    if (REFUSES_DUPLICATE_UID[server.name] === true) {
      await expect(moveContact(transport, object, to, options())).rejects.toMatchObject({ kind: 'conflict', status: 409 });
      expect(await exists(object.url)).toBe(true);
      expect(await exists(stored(twin).url)).toBe(true);
    } else {
      moved(await moveContact(transport, object, to, options()));
      expect(await exists(object.url)).toBe(false);
    }
  });

  it.runIf(server.name === 'radicale')('control: Radicale refuses an absolute Destination whose host and port differ from its own (502)', async () => {
    const object = await created('Marie Curie');
    const response = await dav(object.url, {
      method: 'MOVE',
      credentials: alice,
      headers: { Destination: new URL('control.vcf', to).href, Overwrite: 'F' },
    });
    // nginx forwards Host without its port and no X-Forwarded-Host (8.2); Caddy forwards both host and port.
    expect(response.status).toBe('label' in server ? 201 : 502);
  });
});
