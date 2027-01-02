// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Saving an edited contact (3.5, 5.5): the write under the base's entity tag
// (R-PROTO-31), the merge into a newer version (R-UX-2, R-UX-3), conflicts
// left to the user (R-UX-4, R-UX-6), the contact deleted meanwhile (R-UX-5),
// creation (R-PROTO-30, R-DATA-10), deletion (R-PROTO-33, R-UX-7), moves
// between address books (R-PROTO-34), and changes the program decides
// (group membership, R-DATA-12).

import { describe, expect, it } from 'vitest';
import {
  createContact,
  DavTransport,
  deleteContact,
  draftItems,
  editOperations,
  moveContact,
  parseComponent,
  productId,
  recreateContact,
  SAVE_ATTEMPTS,
  saveChange,
  saveContact,
  withCategory,
  type ContactEdit,
  type DraftItem,
  type SaveOutcome,
  type StoredObject,
} from '../../src/index.js';
import { fakeFetch } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { objectServer } from '../support/object-server.js';

const BASE = 'https://dav.example.org/dav/';
const BOOK = '/dav/alice/contacts/';
const PATH = `${BOOK}ada.vcf`;
const URL_ = `https://dav.example.org${PATH}`;
const WRITE = { now: new Date('2026-12-15T10:00:00Z'), product: productId('1.0.0') };
const CARD = [
  'BEGIN:VCARD',
  'VERSION:4.0',
  'UID:urn:uuid:3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  'FN:Ada Lovelace',
  'TEL;TYPE=home:+44 20 0000 0001',
  'NOTE:Analyst',
  'REV:20261201T000000Z',
  'END:VCARD',
  '',
].join('\r\n');

function setup() {
  const server = objectServer();
  const fake = fakeFetch((request) => server.handle(request) ?? new Response(null, { status: 405 }));
  const transport = new DavTransport({ base: BASE, fetch: fake.fetch, xml: nodeXmlParser });
  const etag = server.put(PATH, CARD);
  const base: StoredObject = { url: URL_, etag, text: CARD };
  return { server, fake, transport, base };
}

function edit(base: StoredObject, change: (items: DraftItem[]) => DraftItem[]): ContactEdit {
  const items = draftItems(parseComponent(base.text));
  return { base, operations: editOperations(items, change(items)) };
}

const note = (text: string) => (items: DraftItem[]) => items.map((item) => (item.property === 'NOTE' ? { ...item, parts: [[text]] } : item));
const phone = (text: string) => (items: DraftItem[]) => items.map((item) => (item.property === 'TEL' ? { ...item, parts: [[text]] } : item));

function saved(outcome: SaveOutcome) {
  if (outcome.status !== 'saved' || outcome.written.status !== 'stored') throw new Error(`Not saved: ${outcome.status}`);
  return { object: outcome.written.object, merged: outcome.merged };
}

describe('saveContact (R-PROTO-31, R-UX-2 to R-UX-6)', () => {
  it('writes the edit under the base entity tag and keeps what the server returns', async () => {
    const { server, fake, transport, base } = setup();
    const { object, merged } = saved(await saveContact(transport, edit(base, note('Mathematician')), WRITE, { vcard: '4.0' }));
    expect(merged).toBe(false);
    expect(object.text).toContain('NOTE:Mathematician');
    expect(object.text).toContain('REV:20261215T100000Z');
    expect(object.etag).toBe(server.objects.get(PATH)?.etag);
    const [put, get] = fake.requests;
    expect(put?.headers.get('If-Match')).toBe(base.etag);
    expect(get?.headers.get('Accept')).toBe('text/vcard; version=4.0');
  });

  it('merges into the version someone else wrote meanwhile, and says so (R-UX-3)', async () => {
    const { server, transport, base } = setup();
    server.put(PATH, CARD.replace('+44 20 0000 0001', '+44 20 0000 0002'));
    const { object, merged } = saved(await saveContact(transport, edit(base, note('Mathematician')), WRITE));
    expect(merged).toBe(true);
    expect(object.text).toContain('NOTE:Mathematician');
    expect(object.text).toContain('+44 20 0000 0002');
  });

  it('writes nothing when the other version already holds the edit', async () => {
    const { server, fake, transport, base } = setup();
    const etag = server.put(PATH, CARD.replace('NOTE:Analyst', 'NOTE:Mathematician'));
    const outcome = saved(await saveContact(transport, edit(base, note('Mathematician')), WRITE));
    // Most likely what an attempt of the user's wrote, whose answer was lost: nobody else's change to speak of.
    expect(outcome).toMatchObject({ merged: false, object: { etag } });
    expect(fake.requests.filter((r) => r.method === 'PUT')).toHaveLength(1);
  });

  it('returns the conflicts and writes nothing; the choices then write against that version (R-UX-4, R-UX-6)', async () => {
    const { server, fake, transport, base } = setup();
    server.put(PATH, CARD.replace('NOTE:Analyst', 'NOTE:Poet'));
    const mine = edit(base, note('Mathematician'));
    const outcome = await saveContact(transport, mine, WRITE);
    if (outcome.status !== 'conflict') throw new Error(outcome.status);
    expect(outcome.conflicts).toMatchObject([{ property: 'NOTE', mine: { parts: [['Mathematician']] }, theirs: { parts: [['Poet']] } }]);
    expect(server.objects.get(PATH)?.text).toContain('NOTE:Poet');
    expect(fake.requests.filter((r) => r.method === 'PUT')).toHaveLength(1);

    const settled = saved(await saveContact(transport, { ...mine, theirs: outcome.theirs, choices: new Map([[0, 'mine']]) }, WRITE));
    expect(settled.object.text).toContain('NOTE:Mathematician');
    expect(fake.requests.at(-2)?.headers.get('If-Match')).toBe(outcome.theirs.etag);
  });

  it('follows a version that changed again while the user chose, with the same choices (R-UX-4)', async () => {
    const { server, transport, base } = setup();
    server.put(PATH, CARD.replace('NOTE:Analyst', 'NOTE:Poet'));
    const mine = edit(base, note('Mathematician'));
    const first = await saveContact(transport, mine, WRITE);
    if (first.status !== 'conflict') throw new Error(first.status);
    server.put(PATH, CARD.replace('NOTE:Analyst', 'NOTE:Poet').replace('+44 20 0000 0001', '+44 20 0000 0003'));
    const { object } = saved(await saveContact(transport, { ...mine, theirs: first.theirs, choices: new Map([[0, 'mine']]) }, WRITE));
    expect(object.text).toContain('NOTE:Mathematician');
    expect(object.text).toContain('+44 20 0000 0003');
  });

  it('asks again when the field in question changed once more while the user chose (R-UX-4, R-UX-6)', async () => {
    const { server, transport, base } = setup();
    server.put(PATH, CARD.replace('NOTE:Analyst', 'NOTE:Poet'));
    const mine = edit(base, note('Mathematician'));
    const first = await saveContact(transport, mine, WRITE);
    if (first.status !== 'conflict') throw new Error(first.status);
    const later = CARD.replace('NOTE:Analyst', 'NOTE:Translator');
    server.put(PATH, later);
    const chosen = { ...mine, choices: new Map([[0, 'mine' as const]]) };
    const second = await saveContact(transport, { ...chosen, theirs: first.theirs }, WRITE);
    expect(second).toMatchObject({ status: 'conflict', conflicts: [{ property: 'NOTE', theirs: { parts: [['Translator']] } }] });
    expect(server.objects.get(PATH)?.text).toBe(later);
    if (second.status !== 'conflict') return;
    expect(saved(await saveContact(transport, { ...chosen, theirs: second.theirs }, WRITE)).object.text).toContain('NOTE:Mathematician');
  });

  it('asks again when the item in question was removed while the user chose (R-UX-4)', async () => {
    const { server, transport, base } = setup();
    server.put(PATH, CARD.replace('+44 20 0000 0001', '+44 20 0000 0007'));
    const mine = edit(base, phone('+44 20 0000 0009'));
    const first = await saveContact(transport, mine, WRITE);
    if (first.status !== 'conflict') throw new Error(first.status);
    server.put(PATH, CARD.replace(/^TEL.*0001\r\n/mu, ''));
    expect(await saveContact(transport, { ...mine, theirs: first.theirs, choices: new Map([[0, 'both']]) }, WRITE)).toMatchObject({ status: 'conflict', conflicts: [{ property: 'TEL', theirs: undefined }] });
  });

  it('reports new conflicts when the newer version contradicts another operation', async () => {
    const { server, transport, base } = setup();
    server.put(PATH, CARD.replace('NOTE:Analyst', 'NOTE:Poet'));
    const mine = edit(base, (items) => phone('+44 20 0000 0009')(note('Mathematician')(items)));
    const first = await saveContact(transport, mine, WRITE);
    if (first.status !== 'conflict') throw new Error(first.status);
    expect(first.conflicts.map((c) => c.property)).toEqual(['NOTE']);
    server.put(PATH, CARD.replace('NOTE:Analyst', 'NOTE:Poet').replace('+44 20 0000 0001', '+44 20 0000 0007'));
    const noteChoice = new Map([[first.conflicts[0]?.operation ?? -1, 'mine' as const]]);
    const second = await saveContact(transport, { ...mine, theirs: first.theirs, choices: noteChoice }, WRITE);
    expect(second).toMatchObject({ status: 'conflict', conflicts: [{ property: 'TEL' }] });
  });

  it('reports a contact deleted meanwhile; re-creating it writes the edit at its address (R-UX-5)', async () => {
    const { server, fake, transport, base } = setup();
    server.remove(PATH);
    const mine = edit(base, note('Mathematician'));
    expect(await saveContact(transport, mine, WRITE)).toEqual({ status: 'deleted' });
    const { object } = saved(await recreateContact(transport, mine, WRITE));
    expect(object.url).toBe(URL_);
    expect(object.text).toContain('NOTE:Mathematician');
    expect(fake.requests.at(-2)?.headers.get('If-None-Match')).toBe('*');
  });

  it('merges into a contact someone re-created meanwhile instead of re-creating it', async () => {
    const { server, transport, base } = setup();
    server.remove(PATH);
    const mine = edit(base, note('Mathematician'));
    expect((await saveContact(transport, mine, WRITE)).status).toBe('deleted');
    server.put(PATH, CARD.replace('+44 20 0000 0001', '+44 20 0000 0004'));
    const { object, merged } = saved(await recreateContact(transport, mine, WRITE));
    expect(merged).toBe(true);
    expect(object.text).toContain('+44 20 0000 0004');
    expect(object.text).toContain('NOTE:Mathematician');
  });

  it('gives up after a version that keeps changing', async () => {
    const { server, transport, base } = setup();
    let version = 0;
    server.before = (request) => {
      if (request.method === 'PUT') {
        version += 1;
        server.put(PATH, CARD.replace('+44 20 0000 0001', `+44 20 0000 01${String(version).padStart(2, '0')}`));
      }
      return undefined;
    };
    await expect(saveContact(transport, edit(base, note('Mathematician')), WRITE)).rejects.toMatchObject({ kind: 'precondition-failed' });
    expect(version).toBe(SAVE_ATTEMPTS);
  });

  it('reports a write it could not read back as stale (R-PROTO-32)', async () => {
    const { server, transport, base } = setup();
    server.failGets.push(503);
    const outcome = await saveContact(transport, edit(base, note('Mathematician')), WRITE);
    expect(outcome).toMatchObject({ status: 'saved', merged: false, written: { status: 'stale', url: URL_ } });
    expect(server.objects.get(PATH)?.text).toContain('NOTE:Mathematician');
  });

  it('throws what the server refuses', async () => {
    const { server, transport, base } = setup();
    server.before = () => new Response(null, { status: 403 });
    await expect(saveContact(transport, edit(base, note('Mathematician')), WRITE)).rejects.toMatchObject({ kind: 'forbidden' });
  });
});

describe('createContact (R-PROTO-30, R-DATA-5, R-DATA-10)', () => {
  const items: DraftItem[] = [
    { property: 'FN', parts: [['Grace Hopper']], label: { types: [], custom: undefined }, preferred: false, origin: undefined },
    { property: 'EMAIL', parts: [['grace@example.org']], label: { types: [], custom: undefined }, preferred: false, origin: undefined },
  ];

  it('creates the contact in the version given, under its UID, and reads it back', async () => {
    const { server, transport } = setup();
    const written = await createContact(transport, BOOK, items, WRITE, { version: '3.0', id: 'fixed-uid' });
    expect(written).toMatchObject({ status: 'stored', object: { url: `https://dav.example.org${BOOK}fixed-uid.vcf` } });
    const text = server.objects.get(`${BOOK}fixed-uid.vcf`)?.text ?? '';
    expect(text.split('\r\n')).toEqual(
      expect.arrayContaining(['VERSION:3.0', 'UID:fixed-uid', 'FN:Grace Hopper', 'EMAIL;TYPE=internet:grace@example.org', 'N:;;;;']),
    );
  });

  it('draws a UUID when it is given none', async () => {
    const { server, transport } = setup();
    await createContact(transport, BOOK, items, WRITE, { version: '4.0' });
    const path = [...server.objects.keys()].find((key) => key !== PATH) ?? '';
    const uuid = /([0-9a-f-]{36})\.vcf$/u.exec(path)?.[1] ?? 'none';
    expect(server.objects.get(path)?.text).toContain(uuid);
  });
});

describe('deleteContact (R-PROTO-33, R-UX-7)', () => {
  it('deletes the version the user saw', async () => {
    const { server, transport, base } = setup();
    expect(await deleteContact(transport, base)).toEqual({ status: 'deleted' });
    expect(server.objects.has(PATH)).toBe(false);
  });

  it('deletes nothing when someone changed the contact meanwhile, and returns that version', async () => {
    const { server, transport, base } = setup();
    const etag = server.put(PATH, CARD.replace('NOTE:Analyst', 'NOTE:Poet'));
    const outcome = await deleteContact(transport, base);
    expect(outcome).toMatchObject({ status: 'changed', current: { etag } });
    expect(server.objects.has(PATH)).toBe(true);
  });

  it('counts a contact already gone as deleted', async () => {
    const { server, transport, base } = setup();
    server.remove(PATH);
    expect(await deleteContact(transport, base)).toEqual({ status: 'deleted' });
  });
});

describe('moveContact (R-PROTO-34)', () => {
  const WORK = '/dav/alice/work/';
  const moved = (outcome: Awaited<ReturnType<typeof moveContact>>) => {
    if (outcome.status !== 'moved' || outcome.written.status !== 'stored') throw new Error(`Not moved: ${outcome.status}`);
    return { object: outcome.written.object, copied: outcome.copied };
  };

  it('moves the version seen under its own name, with Overwrite: F, If-Match and an absolute path as Destination, then reads it back', async () => {
    const { server, fake, transport, base } = setup();
    const { object, copied } = moved(await moveContact(transport, base, WORK, { vcard: '4.0' }));
    expect(copied).toBe(false);
    expect(object).toEqual({ url: `https://dav.example.org${WORK}ada.vcf`, etag: base.etag, text: CARD });
    expect(server.objects.has(PATH)).toBe(false);
    const [move, get] = fake.requests;
    expect(move?.method).toBe('MOVE');
    expect(move?.url).toBe(URL_);
    expect([move?.headers.get('Destination'), move?.headers.get('Overwrite'), move?.headers.get('If-Match')]).toEqual([`${WORK}ada.vcf`, 'F', base.etag]);
    expect([get?.method, get?.url, get?.headers.get('Accept')]).toEqual(['GET', `https://dav.example.org${WORK}ada.vcf`, 'text/vcard; version=4.0']);
  });

  it('takes a fresh name when its own is taken in the target, and leaves the other object alone', async () => {
    const { server, transport, base } = setup();
    const other = server.put(`${WORK}ada.vcf`, CARD.replace('Ada Lovelace', 'Ada Byron'));
    const { object } = moved(await moveContact(transport, base, WORK, { name: () => 'fresh' }));
    expect(object.url).toBe(`https://dav.example.org${WORK}fresh.vcf`);
    expect(server.objects.get(`${WORK}ada.vcf`)?.etag).toBe(other);
    expect(server.objects.has(PATH)).toBe(false);
  });

  it('moves nothing when someone changed the contact meanwhile, and returns that version (R-UX-7)', async () => {
    const { server, transport, base } = setup();
    const etag = server.put(PATH, CARD.replace('NOTE:Analyst', 'NOTE:Poet'));
    expect(await moveContact(transport, base, WORK)).toMatchObject({ status: 'changed', current: { etag } });
    expect([...server.objects.keys()]).toEqual([PATH]);
  });

  it('reports a contact deleted meanwhile', async () => {
    const { server, transport, base } = setup();
    server.remove(PATH);
    expect(await moveContact(transport, base, WORK)).toEqual({ status: 'gone' });
  });

  it.each([400, 405, 501, 502])('copies, then deletes, on a server that answers MOVE with %i', async (status) => {
    const { server, fake, transport, base } = setup();
    server.before = (request) => (request.method === 'MOVE' ? new Response(null, { status }) : undefined);
    const { object, copied } = moved(await moveContact(transport, base, WORK, { name: () => 'copy' }));
    expect(copied).toBe(true);
    expect(object).toMatchObject({ url: `https://dav.example.org${WORK}copy.vcf`, text: CARD });
    expect(server.objects.has(PATH)).toBe(false);
    const writes = fake.requests.filter((r) => r.method !== 'GET').map((r) => [r.method, r.headers.get('If-None-Match') ?? r.headers.get('If-Match')]);
    expect(writes).toEqual([
      ['MOVE', base.etag],
      ['PUT', '*'],
      ['DELETE', base.etag],
    ]);
  });

  it('leaves both address books unchanged when the target refuses the copy', async () => {
    const { server, transport, base } = setup();
    server.before = (request) => (request.method === 'MOVE' ? new Response(null, { status: 405 }) : request.method === 'PUT' ? new Response(null, { status: 409 }) : undefined);
    await expect(moveContact(transport, base, WORK)).rejects.toMatchObject({ kind: 'conflict' });
    expect([...server.objects.keys()]).toEqual([PATH]);
  });

  it('reports a partial failure when the copy succeeded and the source cannot be deleted', async () => {
    const { server, transport, base } = setup();
    server.before = (request) => (request.method === 'MOVE' ? new Response(null, { status: 501 }) : request.method === 'DELETE' ? new Response(null, { status: 503 }) : undefined);
    const outcome = await moveContact(transport, base, WORK, { name: () => 'copy' });
    expect(outcome).toMatchObject({ status: 'copied', written: { status: 'stored' }, cause: { kind: 'server-error' } });
    expect([...server.objects.keys()].sort()).toEqual([PATH, `${WORK}copy.vcf`]);
  });

  it('throws what the server refuses, such as a UID the target already holds (409), and changes nothing', async () => {
    const { server, transport, base } = setup();
    server.before = (request) => (request.method === 'MOVE' ? new Response('<d:error xmlns:d="DAV:" xmlns:cr="urn:ietf:params:xml:ns:carddav"><cr:no-uid-conflict/></d:error>', { status: 409 }) : undefined);
    await expect(moveContact(transport, base, WORK)).rejects.toMatchObject({ kind: 'conflict', status: 409 });
    expect([...server.objects.keys()]).toEqual([PATH]);
  });

  it('refuses to move a contact into its own address book, without a request', async () => {
    const { fake, transport, base } = setup();
    await expect(moveContact(transport, base, BOOK)).rejects.toMatchObject({ kind: 'conflict' });
    expect(fake.requests).toEqual([]);
  });
});

describe('saveChange (R-DATA-12, R-UX-6)', () => {
  const join = (name: string) => (items: readonly DraftItem[]) => withCategory(items, name, true);

  it('writes a change computed from the version it knows, and nothing when that version is already as wanted', async () => {
    const { server, fake, transport, base } = setup();
    const outcome = await saveChange(transport, base, join('Famille'), WRITE);
    expect(outcome).toMatchObject({ status: 'saved', written: { status: 'stored' } });
    expect(server.objects.get(PATH)?.text).toContain('CATEGORIES:Famille');
    const after = await saveChange(transport, { url: URL_, etag: server.objects.get(PATH)?.etag ?? '', text: server.objects.get(PATH)?.text ?? '' }, join('famille'), WRITE);
    expect(after.status).toBe('unchanged');
    expect(fake.requests.filter((r) => r.method === 'PUT')).toHaveLength(1);
  });

  it('computes the change again from a version that conflicts with it, keeping both', async () => {
    const { server, transport } = setup();
    const etag = server.put(PATH, CARD.replace('NOTE:Analyst', 'CATEGORIES:Amis'));
    const known = { url: URL_, etag, text: server.objects.get(PATH)?.text ?? '' };
    server.put(PATH, CARD.replace('NOTE:Analyst', 'CATEGORIES:Amis,Club'));
    expect(await saveChange(transport, known, join('Famille'), WRITE)).toMatchObject({ status: 'saved' });
    expect(server.objects.get(PATH)?.text).toContain('CATEGORIES:Amis,Club,Famille');
  });

  it('reports an object deleted meanwhile', async () => {
    const { server, transport, base } = setup();
    server.remove(PATH);
    expect(await saveChange(transport, base, join('Famille'), WRITE)).toEqual({ status: 'gone' });
  });
});
