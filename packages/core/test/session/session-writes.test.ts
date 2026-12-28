// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Contact writes through a session (M4): what can be edited (5.4,
// R-PROTO-32, R-DATA-10), saves and their merges (R-UX-2 to R-UX-5),
// creation (R-PROTO-30, R-DATA-10), deletion (R-PROTO-33, R-UX-7), moves
// (R-PROTO-34), group membership (R-DATA-12), and the cache, the contact
// list and the other tabs following each write (R-PROTO-32, R-ARCH-8); a
// 401 asks for the password again (R-SIGN-10).

import { describe, expect, it } from 'vitest';
import {
  basicAuthorization,
  editOperations,
  hrefKey,
  memoryCacheProvider,
  Session,
  type ContactEditing,
  type DraftItem,
  type SessionState,
  type SignedIn,
  type TabCoordinator,
} from '../../src/index.js';
import type { RecordedRequest } from '../support/fake-fetch.js';
import { fakeTabs } from '../support/fake-tabs.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { objectServer, type ObjectServer } from '../support/object-server.js';
import { ms, ok, requestedHrefs, routes, type Route } from '../support/routes.js';

const BASE = 'https://dav.example.org/dav/';
const ORIGIN = 'https://dav.example.org';
const CONTACTS = hrefKey(`${ORIGIN}/dav/alice/contacts/`);
const SHARED = hrefKey(`${ORIGIN}/dav/alice/shared/`);
const WORK = hrefKey(`${ORIGIN}/dav/alice/work/`);
const PASSWORD = 'correct horse battery staple';
const WRITES = new Set(['PUT', 'DELETE', 'MOVE']);

const card = (uid: string, name: string, version = '4.0') =>
  [`BEGIN:VCARD`, `VERSION:${version}`, 'PRODID:-//Another client//EN', `UID:${uid}`, `FN:${name}`, 'NOTE:Analyst', 'END:VCARD', ''].join('\r\n');

/** Alice's address books: "contacts", writable and offering vCard 4.0; "shared", read-only; "work", writable, empty, in vCard 3.0. */
function world() {
  const server = objectServer();
  server.put('/dav/alice/contacts/ada.vcf', card('ada', 'Ada Lovelace'));
  server.put('/dav/alice/contacts/old.vcf', card('old', 'Old Card', '2.1'));
  server.put('/dav/alice/shared/bob.vcf', card('bob', 'Bob'));
  const state = { password: PASSWORD, refusePut: undefined as number | undefined };
  const inBook = (path: string) => [...server.objects].filter(([key]) => key.startsWith(path) && key !== path);
  const ctag = (path: string) => `<cs:getctag>${inBook(path).map(([, o]) => o.etag).join('|')}</cs:getctag>`;
  const homes = ok(
    '/dav/alice/',
    '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal><card:addressbook-home-set><d:href>/dav/alice/</d:href></card:addressbook-home-set>',
  );
  const v4 = '<card:supported-address-data><card:address-data-type content-type="text/vcard" version="3.0"/><card:address-data-type content-type="text/vcard" version="4.0"/></card:supported-address-data>';
  const readOnly = '<d:current-user-privilege-set><d:privilege><d:read/></d:privilege></d:current-user-privilege-set>';
  const listing = () =>
    ok('/dav/alice/', '<d:resourcetype><d:collection/></d:resourcetype>') +
    ok('/dav/alice/contacts/', `<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><d:displayname>Contacts</d:displayname>${v4}${ctag('/dav/alice/contacts/')}`) +
    ok('/dav/alice/shared/', `<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><d:displayname>Shared</d:displayname>${readOnly}${ctag('/dav/alice/shared/')}`) +
    ok('/dav/alice/work/', `<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><d:displayname>Work</d:displayname>${ctag('/dav/alice/work/')}`);
  const members = (path: string) => () =>
    ms(ok(path, '<d:resourcetype><d:collection/></d:resourcetype>') + inBook(path).map(([key, o]) => ok(key, `<d:getetag>${o.etag}</d:getetag>`)).join(''));
  const multiget: Route = (request) =>
    ms(
      requestedHrefs(request)
        .map((href) => {
          const object = server.objects.get(href);
          return object === undefined ? '' : ok(href, `<d:getetag>${object.etag}</d:getetag><card:address-data>${object.text}</card:address-data>`);
        })
        .join(''),
    );
  const scripted = routes({
    'PROPFIND /dav/': () => ms(ok('/dav/', '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal>')),
    'PROPFIND /dav/alice/': (request) => ms(request.headers.get('Depth') === '0' ? homes : listing()),
    'PROPFIND /dav/alice/contacts/': members('/dav/alice/contacts/'),
    'PROPFIND /dav/alice/shared/': members('/dav/alice/shared/'),
    'PROPFIND /dav/alice/work/': members('/dav/alice/work/'),
    'REPORT /dav/alice/contacts/': multiget,
    'REPORT /dav/alice/shared/': multiget,
    'REPORT /dav/alice/work/': multiget,
  });
  const requests: RecordedRequest[] = [];
  const fetch: typeof globalThis.fetch = async (input, init = {}) => {
    const request: RecordedRequest = {
      url: input instanceof Request ? input.url : String(input),
      method: init.method ?? 'GET',
      headers: new Headers(init.headers),
      body: typeof init.body === 'string' ? init.body : undefined,
      init,
    };
    requests.push(request);
    if (request.headers.get('Authorization') !== basicAuthorization({ username: 'alice', password: state.password })) {
      return new Response('', { status: 401 });
    }
    if (request.method === 'PUT' && state.refusePut !== undefined) return new Response(null, { status: state.refusePut });
    if (request.method === 'GET' || WRITES.has(request.method)) return server.handle(request) ?? new Response(null, { status: 405 });
    return scripted.fetch(input, init);
  };
  return { server, state, fetch, requests };
}

function signedIn(state: SessionState): SignedIn {
  if (state.status !== 'signed-in') throw new Error(`expected signed-in, got ${state.status}`);
  return state;
}

async function ready(options: { tabs?: TabCoordinator; before?: (server: ObjectServer) => void } = {}) {
  const w = world();
  options.before?.(w.server);
  const session = new Session({
    base: BASE,
    fetch: w.fetch,
    xml: nodeXmlParser,
    cache: memoryCacheProvider(),
    now: () => Date.parse('2026-12-15T10:00:00Z'),
    version: '1.2.0',
    ...(options.tabs === undefined ? {} : { tabs: options.tabs }),
  });
  signedIn(await session.signIn({ username: 'alice', password: PASSWORD }));
  await session.refresh();
  return { ...w, session };
}

const ADA = hrefKey(`${ORIGIN}/dav/alice/contacts/ada.vcf`);

async function editing(session: Session, id = ADA): Promise<ContactEditing> {
  const start = await session.startEdit(id);
  if (start.status !== 'editable') throw new Error(`refused: ${start.reason}`);
  return start.editing;
}

function withNote(items: readonly DraftItem[], text: string): DraftItem[] {
  return items.map((item) => (item.property === 'NOTE' ? { ...item, parts: [[text]] } : item));
}

describe('Session.startEdit (5.4, R-DATA-10, R-PROTO-32)', () => {
  it('gives the cached version and its items', async () => {
    const { session, server } = await ready();
    const edit = await editing(session);
    expect(edit).toMatchObject({ id: ADA, collection: CONTACTS, version: '4.0', object: { etag: server.objects.get('/dav/alice/contacts/ada.vcf')?.etag } });
    expect(edit.items.map((item) => item.property)).toEqual(['FN', 'NOTE']);
  });

  it.each([
    ['read-only', hrefKey(`${ORIGIN}/dav/alice/shared/bob.vcf`)],
    ['version', hrefKey(`${ORIGIN}/dav/alice/contacts/old.vcf`)],
    ['missing', hrefKey(`${ORIGIN}/dav/alice/contacts/nobody.vcf`)],
  ] as const)('refuses a contact: %s', async (reason, id) => {
    const { session } = await ready();
    expect(await session.startEdit(id)).toEqual({ status: 'refused', reason });
  });

  it('knows which address books take writes, and in which version new contacts are written (R-DATA-10)', async () => {
    const { session } = await ready();
    expect([session.canWrite(CONTACTS), session.canWrite(SHARED)]).toEqual([true, false]);
    expect(session.newContactVersion(CONTACTS)).toBe('4.0');
    expect(session.newContactVersion(SHARED)).toBe('3.0');
  });
});

describe('Session.saveContact (R-PROTO-31, R-PROTO-32, R-UX-2 to R-UX-5)', () => {
  it('writes, keeps what the server returns, and tells the list and the other tabs', async () => {
    const tabs = fakeTabs();
    const { session, requests } = await ready({ tabs: tabs.tab() });
    tabs.announced.length = 0;
    const edit = await editing(session);
    const before = signedIn(session.state).revision;
    const outcome = await session.saveContact(edit.collection, { base: edit.object, operations: editOperations(edit.items, withNote(edit.items, 'Mathematician')) });
    expect(outcome).toMatchObject({ status: 'saved', merged: false, written: { status: 'stored' } });
    const record = await session.contact(ADA);
    expect(record?.contact?.fields.find((f) => f.property === 'NOTE')?.text).toBe('Mathematician');
    expect(session.contacts?.get(ADA)?.etag).not.toBe(edit.object.etag);
    expect(signedIn(session.state).revision).toBeGreaterThan(before);
    expect(tabs.announced).toContainEqual({ type: 'changed', cache: expect.any(String) as string });
    const put = requests.find((r) => r.method === 'PUT');
    expect(put?.body).toContain('PRODID:-//NymphMist//NymphMist 1.2.0//EN');
    expect(put?.body).toContain('REV:20261215T100000Z');
    expect(requests.filter((r) => r.method === 'GET').map((r) => r.headers.get('Accept'))).toEqual(['text/vcard; version=4.0']);
  });

  it('marks the contact stale when the write cannot be read back, and refreshes (R-PROTO-32)', async () => {
    const { session, server } = await ready();
    const edit = await editing(session);
    server.failGets.push(503);
    const outcome = await session.saveContact(edit.collection, { base: edit.object, operations: editOperations(edit.items, withNote(edit.items, 'Mathematician')) });
    expect(outcome).toMatchObject({ status: 'saved', written: { status: 'stale' } });
    expect(await session.startEdit(ADA)).toEqual({ status: 'refused', reason: 'stale' });
    await session.refresh();
    expect((await editing(session)).items.find((item) => item.property === 'NOTE')?.parts).toEqual([['Mathematician']]);
  });

  it('returns conflicts without writing, then saves the choices (R-UX-4)', async () => {
    const { session, server } = await ready();
    const edit = await editing(session);
    server.put('/dav/alice/contacts/ada.vcf', card('ada', 'Ada Lovelace').replace('NOTE:Analyst', 'NOTE:Poet'));
    const mine = { base: edit.object, operations: editOperations(edit.items, withNote(edit.items, 'Mathematician')) };
    const outcome = await session.saveContact(edit.collection, mine);
    if (outcome.status !== 'conflict') throw new Error(outcome.status);
    expect(server.objects.get('/dav/alice/contacts/ada.vcf')?.text).toContain('NOTE:Poet');
    const settled = await session.saveContact(edit.collection, { ...mine, theirs: outcome.theirs, choices: new Map([[0, 'theirs']]) });
    expect(settled).toMatchObject({ status: 'saved', merged: true });
    expect((await editing(session)).items.find((item) => item.property === 'NOTE')?.parts).toEqual([['Poet']]);
  });

  it('re-creates a contact deleted meanwhile (R-UX-5)', async () => {
    const { session, server } = await ready();
    const edit = await editing(session);
    server.remove('/dav/alice/contacts/ada.vcf');
    const mine = { base: edit.object, operations: editOperations(edit.items, withNote(edit.items, 'Mathematician')) };
    expect(await session.saveContact(edit.collection, mine)).toEqual({ status: 'deleted' });
    expect(await session.recreateContact(edit.collection, mine)).toMatchObject({ status: 'saved' });
    expect(server.objects.get('/dav/alice/contacts/ada.vcf')?.text).toContain('NOTE:Mathematician');
    expect((await session.contact(ADA))?.contact?.fields.find((f) => f.property === 'NOTE')?.text).toBe('Mathematician');
  });

  it('asks for the password again on a 401, and keeps the edit to save again (R-SIGN-10)', async () => {
    const { session, state } = await ready();
    const edit = await editing(session);
    state.password = 'changed';
    const mine = { base: edit.object, operations: editOperations(edit.items, withNote(edit.items, 'Mathematician')) };
    await expect(session.saveContact(edit.collection, mine)).rejects.toMatchObject({ kind: 'unauthorized' });
    expect(signedIn(session.state).reauthentication).toEqual({ status: 'needed' });
    await session.reauthenticate('changed');
    expect(await session.saveContact(edit.collection, mine)).toMatchObject({ status: 'saved' });
  });

  it('passes on what the server refuses, and changes nothing locally', async () => {
    const { session, state } = await ready();
    const edit = await editing(session);
    state.refusePut = 507;
    const mine = { base: edit.object, operations: editOperations(edit.items, withNote(edit.items, 'Mathematician')) };
    await expect(session.saveContact(edit.collection, mine)).rejects.toMatchObject({ kind: 'server-error' });
    expect((await editing(session)).object).toEqual(edit.object);
  });
});

describe('Session.createContact and deleteContact (R-PROTO-30, R-PROTO-33, R-UX-7)', () => {
  const items: DraftItem[] = [{ property: 'FN', parts: [['Grace Hopper']], label: { types: [], custom: undefined }, preferred: false, origin: undefined }];

  it('creates a contact in the version the address book takes, and lists it', async () => {
    const { session, server } = await ready();
    const id = await session.createContact(CONTACTS, items);
    expect(session.contacts?.get(id)?.formattedName).toBe('Grace Hopper');
    const stored = server.objects.get(new URL(id).pathname)?.text ?? '';
    expect(stored).toContain('VERSION:4.0');
    expect(stored).toMatch(/^UID;VALUE=text:[0-9a-f-]{36}\r$/mu);
  });

  it('finds a contact it created in vCard 4.0 in the group card that names it, whose member is a URN (R-DATA-12, ADR 0017)', async () => {
    const { session, server } = await ready();
    const id = await session.createContact(CONTACTS, items);
    const uid = /^UID;VALUE=text:(.*)\r$/mu.exec(server.objects.get(new URL(id).pathname)?.text ?? '')?.[1] ?? '';
    expect(await session.setMembership(id, 'Navy', true)).toEqual({ status: 'saved' });
    expect([...server.objects.values()].filter((o) => o.text.includes(`MEMBER:urn:uuid:${uid}\r\n`))).toHaveLength(1);
    expect([...(session.contacts?.members('group:navy', 'en') ?? [])]).toEqual([id]);
    expect(await session.setMembership(id, 'Navy', false)).toEqual({ status: 'saved' });
    expect([...(session.contacts?.members('group:navy', 'en') ?? [])]).toEqual([]);
  });

  it('refuses to create in a read-only address book', async () => {
    const { session, requests } = await ready();
    await expect(session.createContact(SHARED, items)).rejects.toMatchObject({ kind: 'forbidden' });
    expect(requests.some((r) => r.method === 'PUT')).toBe(false);
  });

  it('deletes or moves a contact it cannot edit, such as a vCard 2.1, from the version in the cache', async () => {
    const { session, server } = await ready();
    const old = hrefKey(`${ORIGIN}/dav/alice/contacts/old.vcf`);
    expect(await session.startEdit(old)).toEqual({ status: 'refused', reason: 'version' });
    const start = await session.startChange(old);
    if (start.status !== 'ready') throw new Error(start.reason);
    expect(start).toMatchObject({ collection: CONTACTS, object: { etag: server.objects.get('/dav/alice/contacts/old.vcf')?.etag } });
    expect(await session.startChange(hrefKey(`${ORIGIN}/dav/alice/shared/bob.vcf`))).toEqual({ status: 'refused', reason: 'read-only' });
    expect(await session.deleteContact(start.collection, start.object)).toEqual({ status: 'deleted' });
    expect(session.contacts?.get(old)).toBeUndefined();
  });

  it('deletes the version seen, and the list follows', async () => {
    const { session, server } = await ready();
    const edit = await editing(session);
    expect(await session.deleteContact(edit.collection, edit.object)).toEqual({ status: 'deleted' });
    expect(server.objects.has('/dav/alice/contacts/ada.vcf')).toBe(false);
    expect(session.contacts?.get(ADA)).toBeUndefined();
  });

  it('deletes nothing when the contact changed meanwhile, and shows the newer version (R-UX-7)', async () => {
    const { session, server } = await ready();
    const edit = await editing(session);
    server.put('/dav/alice/contacts/ada.vcf', card('ada', 'Ada King'));
    const outcome = await session.deleteContact(edit.collection, edit.object);
    expect(outcome).toMatchObject({ status: 'changed' });
    expect(server.objects.has('/dav/alice/contacts/ada.vcf')).toBe(true);
    expect(session.contacts?.get(ADA)?.formattedName).toBe('Ada King');
  });

  it('can be taken back: a deletion, a change, a creation (R-UX-8)', async () => {
    const { session, server, state } = await ready();
    const taken = async () => {
      const { lastChange } = session;
      if (lastChange === undefined) throw new Error('Nothing to take back');
      return session.undo(lastChange);
    };
    const path = '/dav/alice/contacts/ada.vcf';
    const was = server.objects.get(path)?.text ?? '';
    // One more revision (R-DATA-9), the rest as it was.
    const back = was.replace('PRODID:-//Another client//EN', 'PRODID:-//NymphMist//NymphMist 1.2.0//EN').replace('END:VCARD', 'REV:20261215T100000Z\r\nEND:VCARD');
    const first = await editing(session);
    await session.deleteContact(first.collection, first.object);
    expect(await taken()).toBe('undone');
    expect(server.objects.get(path)?.text).toBe(back);
    expect(session.contacts?.get(ADA)?.formattedName).toBe('Ada Lovelace');

    const second = await editing(session);
    await session.saveContact(CONTACTS, { base: second.object, operations: editOperations(second.items, withNote(second.items, 'Mathematician')) });
    const { lastChange } = session;
    if (lastChange === undefined) throw new Error('Nothing to take back');
    state.refusePut = 507;
    await expect(session.undo(lastChange)).rejects.toMatchObject({ status: 507 });
    expect(server.objects.get(path)?.text).toContain('Mathematician');
    state.refusePut = undefined;
    expect(await session.undo(lastChange)).toBe('undone');
    expect(server.objects.get(path)?.text).toBe(back);

    const id = await session.createContact(CONTACTS, second.items);
    expect(session.contacts?.get(id)).toBeDefined();
    expect(await taken()).toBe('undone');
    expect(session.contacts?.get(id)).toBeUndefined();
    expect(server.objects.has(new URL(id, BASE).pathname)).toBe(false);
  });

  it('puts back a card that it does not write, such as a vCard 2.1, as it was (R-UX-8)', async () => {
    const { session, server } = await ready();
    const path = '/dav/alice/contacts/old.vcf';
    const was = server.objects.get(path)?.text;
    const start = await session.startChange(hrefKey(`${ORIGIN}${path}`));
    if (start.status !== 'ready') throw new Error(start.reason);
    await session.deleteContact(start.collection, start.object);
    expect(server.objects.has(path)).toBe(false);
    if (session.lastChange === undefined) throw new Error('Nothing to take back');
    expect(await session.undo(session.lastChange)).toBe('undone');
    expect(server.objects.get(path)?.text).toBe(was);
  });

  it('writes nothing until asked', async () => {
    const { session, requests } = await ready();
    await editing(session);
    expect(requests.filter((r) => WRITES.has(r.method))).toEqual([]);
  });
});

describe('Session.moveContact (R-PROTO-34, R-UX-7)', () => {
  const MOVED = hrefKey(`${ORIGIN}/dav/alice/work/ada.vcf`);

  it('offers the other address books the account may write, and none from a read-only one', async () => {
    const { session } = await ready();
    expect(session.moveTargets(CONTACTS).map((book) => hrefKey(book.url))).toEqual([WORK]);
    expect(session.moveTargets(SHARED)).toEqual([]);
  });

  it('moves the version seen; both address books, the list and the other tabs follow', async () => {
    const tabs = fakeTabs();
    const { session, server, requests } = await ready({ tabs: tabs.tab() });
    tabs.announced.length = 0;
    const edit = await editing(session);
    const outcome = await session.moveContact(CONTACTS, edit.object, WORK);
    expect(outcome).toMatchObject({ status: 'moved', copied: false, written: { status: 'stored' } });
    expect(server.objects.has('/dav/alice/contacts/ada.vcf')).toBe(false);
    expect(server.objects.get('/dav/alice/work/ada.vcf')?.text).toBe(card('ada', 'Ada Lovelace'));
    expect(session.contacts?.get(ADA)).toBeUndefined();
    expect(session.contacts?.get(MOVED)).toMatchObject({ collection: WORK, formattedName: 'Ada Lovelace' });
    expect(await session.startEdit(MOVED)).toMatchObject({ status: 'editable', editing: { collection: WORK } });
    expect(tabs.announced).toContainEqual({ type: 'changed', cache: expect.any(String) as string });
    // It is read back as the target is read: "work" advertises no vCard 4.0, so no version is asked for (R-DATA-10).
    expect(requests.filter((r) => r.method === 'GET').map((r) => r.headers.get('Accept'))).toEqual([null]);
  });

  it('moves nothing when the contact changed meanwhile, and shows the newer version (R-UX-7)', async () => {
    const { session, server } = await ready();
    const edit = await editing(session);
    server.put('/dav/alice/contacts/ada.vcf', card('ada', 'Ada King'));
    expect(await session.moveContact(CONTACTS, edit.object, WORK)).toMatchObject({ status: 'changed' });
    expect(server.objects.has('/dav/alice/work/ada.vcf')).toBe(false);
    expect(session.contacts?.get(ADA)?.formattedName).toBe('Ada King');
  });

  it('keeps the copy and the source when only the copy succeeded, and refreshes', async () => {
    const { session, server } = await ready();
    const edit = await editing(session);
    server.before = (request) => (request.method === 'MOVE' ? new Response(null, { status: 405 }) : request.method === 'DELETE' ? new Response(null, { status: 403 }) : undefined);
    const outcome = await session.moveContact(CONTACTS, edit.object, WORK);
    if (outcome.status !== 'copied') throw new Error(outcome.status);
    expect(outcome.cause.kind).toBe('forbidden');
    expect(session.contacts?.get(ADA)).toBeDefined();
    expect(session.contacts?.list({ preferences: signedIn(session.state).contactPreferences, locale: 'en' }).count).toBe(4);
  });

  it('refuses a read-only target, or the contact\'s own address book, without a request', async () => {
    const { session, requests } = await ready();
    const edit = await editing(session);
    await expect(session.moveContact(CONTACTS, edit.object, SHARED)).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(session.moveContact(CONTACTS, edit.object, CONTACTS)).rejects.toMatchObject({ kind: 'forbidden' });
    expect(requests.filter((r) => WRITES.has(r.method))).toEqual([]);
  });

  it('passes on what the server refuses, and changes nothing locally', async () => {
    const { session, server } = await ready();
    const edit = await editing(session);
    server.before = (request) => (request.method === 'MOVE' ? new Response(null, { status: 409 }) : undefined);
    await expect(session.moveContact(CONTACTS, edit.object, WORK)).rejects.toMatchObject({ kind: 'conflict' });
    expect(session.contacts?.get(ADA)?.etag).toBe(edit.object.etag);
  });
});

describe('Session.setMembership (R-DATA-12)', () => {
  const vcard = (...lines: string[]) => ['BEGIN:VCARD', ...lines, 'END:VCARD', ''].join('\r\n');
  const members = (session: Session, name: string) => [...(session.contacts?.members(`group:${name}`, 'en') ?? [])];
  const holding = (server: ObjectServer, text: string) => [...server.objects].filter(([, o]) => o.text.includes(text));

  it('creates a KIND:group card in a vCard 4.0 address book that holds no group, then removes the member from it', async () => {
    const { session, server } = await ready();
    expect(await session.setMembership(ADA, 'Famille', true)).toEqual({ status: 'saved' });
    const [created] = holding(server, 'KIND:group');
    expect(created?.[0]).toMatch(/^\/dav\/alice\/contacts\/[0-9a-f-]{36}\.vcf$/u);
    expect(created?.[1].text.split('\r\n')).toEqual(expect.arrayContaining(['VERSION:4.0', 'FN:Famille', 'MEMBER:urn:uuid:ada']));
    expect(members(session, 'famille')).toEqual([ADA]);
    // The contact itself is not written.
    expect(server.objects.get('/dav/alice/contacts/ada.vcf')?.text).toBe(card('ada', 'Ada Lovelace'));

    expect(await session.setMembership(ADA, 'famille', false)).toEqual({ status: 'saved' });
    expect(holding(server, 'MEMBER:')).toEqual([]);
    expect(holding(server, 'FN:Famille')).toHaveLength(1);
    expect(members(session, 'famille')).toEqual([]);
  });

  it("adds a member in Apple's dialect to the address book's Apple group card, keeping a change made there meanwhile", async () => {
    const group = vcard('VERSION:3.0', 'UID:labo', 'FN:Laboratoire', 'N:Laboratoire;;;;', 'X-ADDRESSBOOKSERVER-KIND:group', 'X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:old');
    const { session, server } = await ready({ before: (s) => s.put('/dav/alice/contacts/labo.vcf', group) });
    server.put('/dav/alice/contacts/labo.vcf', group.replace('END:VCARD', 'NOTE:Changed elsewhere\r\nEND:VCARD'));
    expect(await session.setMembership(ADA, 'LABORATOIRE', true)).toEqual({ status: 'saved' });
    const lines = server.objects.get('/dav/alice/contacts/labo.vcf')?.text.split('\r\n') ?? [];
    expect(lines).toEqual(expect.arrayContaining(['X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:old', 'X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:ada', 'NOTE:Changed elsewhere']));
    expect(lines.some((line) => line.startsWith('MEMBER'))).toBe(false);
    expect(members(session, 'laboratoire')).toContain(ADA);
  });

  it('adds a category where the address book uses categories, and removes it', async () => {
    const { session, server } = await ready({
      before: (s) => s.put('/dav/alice/contacts/eve.vcf', vcard('VERSION:4.0', 'UID:eve', 'FN:Eve', 'CATEGORIES:Amis')),
    });
    await session.setMembership(ADA, 'Voisins', true);
    expect(server.objects.get('/dav/alice/contacts/ada.vcf')?.text).toContain('CATEGORIES:Voisins');
    expect(holding(server, 'KIND:group')).toEqual([]);
    expect(members(session, 'voisins')).toEqual([ADA]);
    await session.setMembership(ADA, 'voisins', false);
    expect(server.objects.get('/dav/alice/contacts/ada.vcf')?.text).not.toContain('CATEGORIES');
  });

  it('updates both models where the address book uses both for that group', async () => {
    const group = vcard('VERSION:4.0', 'UID:urn:uuid:g', 'KIND:group', 'FN:Club');
    const { session, server } = await ready({
      before: (s) => {
        s.put('/dav/alice/contacts/club.vcf', group);
        s.put('/dav/alice/contacts/eve.vcf', vcard('VERSION:4.0', 'UID:eve', 'FN:Eve', 'CATEGORIES:club'));
      },
    });
    await session.setMembership(ADA, 'Club', true);
    expect(server.objects.get('/dav/alice/contacts/club.vcf')?.text).toContain('MEMBER:urn:uuid:ada');
    expect(server.objects.get('/dav/alice/contacts/ada.vcf')?.text).toContain('CATEGORIES:Club');
    await session.setMembership(ADA, 'Club', false);
    expect(server.objects.get('/dav/alice/contacts/club.vcf')?.text).not.toContain('MEMBER');
    expect(server.objects.get('/dav/alice/contacts/ada.vcf')?.text).not.toContain('CATEGORIES');
  });

  it("writes a new group of a vCard 3.0 address book in Apple's dialect", async () => {
    const { session, server } = await ready({ before: (s) => s.put('/dav/alice/work/ann.vcf', vcard('VERSION:3.0', 'UID:ANN', 'FN:Ann', 'N:;Ann;;;')) });
    await session.setMembership(hrefKey(`${ORIGIN}/dav/alice/work/ann.vcf`), 'Équipe', true);
    const [created] = holding(server, 'X-ADDRESSBOOKSERVER-KIND:group');
    expect(created?.[0].startsWith('/dav/alice/work/')).toBe(true);
    expect(created?.[1].text.split('\r\n')).toEqual(expect.arrayContaining(['VERSION:3.0', 'FN:Équipe', 'N:Équipe;;;;', 'X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:ANN']));
  });

  it('gives a contact without UID a category, since no group card can name it', async () => {
    const { session, server } = await ready({ before: (s) => s.put('/dav/alice/contacts/nouid.vcf', vcard('VERSION:4.0', 'FN:No UID')) });
    await session.setMembership(hrefKey(`${ORIGIN}/dav/alice/contacts/nouid.vcf`), 'Famille', true);
    expect(server.objects.get('/dav/alice/contacts/nouid.vcf')?.text).toContain('CATEGORIES:Famille');
    expect(holding(server, 'KIND:group')).toEqual([]);
  });

  it('refuses a contact of a read-only address book, without a request', async () => {
    const { session, requests } = await ready();
    await expect(session.setMembership(hrefKey(`${ORIGIN}/dav/alice/shared/bob.vcf`), 'Famille', true)).rejects.toMatchObject({ kind: 'forbidden' });
    expect(requests.filter((r) => WRITES.has(r.method))).toEqual([]);
  });
});

describe('Session.mergeContacts (R-DATA-74, R-PROTO-44)', () => {
  const person = (uid: string, ...lines: string[]) => ['BEGIN:VCARD', 'VERSION:4.0', `UID:${uid}`, 'FN:Marie Curie', ...lines, 'END:VCARD', ''].join('\r\n');
  const group = (name: string, ...members: string[]) =>
    ['BEGIN:VCARD', 'VERSION:4.0', `UID:${name}`, 'KIND:group', `FN:${name}`, ...members.map((uid) => `MEMBER:urn:uuid:${uid}`), 'END:VCARD', ''].join('\r\n');
  const at = (name: string, book = 'contacts') => `/dav/alice/${book}/${name}.vcf`;
  const id = (name: string, book?: string) => hrefKey(`${ORIGIN}${at(name, book)}`);
  const text = (server: ObjectServer, path: string) => server.objects.get(path)?.text;

  /** Two cards of Marie Curie in one address book, each in a group. */
  const pair = async () => {
    const all = await ready({
      before: (server) => {
        server.put(at('one'), person('one', 'TEL:+33100000006'));
        server.put(at('two'), person('two', 'TEL:01 00 00 00 06', 'EMAIL:marie@example.org'));
        server.put(at('physics'), group('Physics', 'two', 'ada'));
        server.put(at('chemistry'), group('Chemistry', 'one', 'two'));
      },
    });
    const writes = () => all.requests.filter(({ method }) => WRITES.has(method)).map(({ method, url }) => `${method} ${new URL(url).pathname.split('/').at(-1) ?? ''}`);
    return { ...all, writes, kept: await editing(all.session, id('one')), other: await editing(all.session, id('two')) };
  };

  it('finds the pair, in the address books that may be written, with its reasons (R-DATA-73)', async () => {
    const { session, server } = await pair();
    expect(session.duplicates('en')).toEqual([
      {
        ids: [id('one'), id('two')],
        reasons: [
          { kind: 'name', text: 'Marie Curie' },
          { kind: 'phone', text: '+33100000006' },
        ],
      },
    ]);
    // The same array until something changes, whatever asks for it.
    expect(session.duplicates('en')).toBe(session.duplicates('en'));
    server.put(at('three', 'shared'), person('three'));
    await session.refresh();
    expect(session.duplicates('en')).toHaveLength(1);
  });

  it('no longer proposes two people, here or in the next browser, until asked to (R-DATA-75)', async () => {
    const { session } = await pair();
    await session.setDistinct([id('two'), id('one')]);
    expect(session.duplicates('en')).toEqual([]);
    expect(signedIn(session.state).contactPreferences.distinct).toEqual([['one', 'two']]);
    await session.setContactPreferences({ distinct: [] });
    expect(session.duplicates('en')).toHaveLength(1);
  });

  it('writes the merged card, then the groups, and deletes last', async () => {
    const { session, server, writes, kept, other } = await pair();
    expect(await session.mergeContacts(kept, other)).toEqual({ status: 'merged', id: id('one') });
    expect(writes()).toEqual(['PUT one.vcf', 'PUT physics.vcf', 'PUT chemistry.vcf', 'DELETE two.vcf']);
    expect(text(server, at('one'))).toContain('EMAIL:marie@example.org');
    expect(text(server, at('one'))).toContain('REV:20261215T100000Z');
    expect(text(server, at('physics'))).toMatch(/MEMBER:urn:uuid:ada\r\nMEMBER:urn:uuid:one/u);
    expect(text(server, at('chemistry'))?.match(/MEMBER/gu)).toHaveLength(1);
    expect(server.objects.has(at('two'))).toBe(false);
    expect(session.contacts?.get(id('two'))).toBeUndefined();
    expect(session.duplicates('en')).toEqual([]);
  });

  it('is taken back, the deletion first (R-UX-8)', async () => {
    const { session, server, writes, kept, other } = await pair();
    const before = [at('one'), at('two'), at('physics'), at('chemistry')].map((path) => text(server, path));
    await session.mergeContacts(kept, other);
    const change = session.lastChange;
    if (change === undefined) throw new Error('nothing to take back');
    const done = writes().length;
    expect(await session.undo(change)).toBe('undone');
    expect(writes().slice(done)).toEqual(['PUT two.vcf', 'PUT chemistry.vcf', 'PUT physics.vcf', 'PUT one.vcf']);
    const withoutRevision = (card: string | undefined) => card?.replace(/REV:.*\r\n/u, '');
    expect([at('one'), at('two'), at('physics'), at('chemistry')].map((path) => withoutRevision(text(server, path)))).toEqual(before);
    expect(session.duplicates('en')).toHaveLength(1);
  });

  it('goes on taking back where a failure stopped it, and leaves alone what someone changed since', async () => {
    const { session, server, kept, other } = await pair();
    await session.mergeContacts(kept, other);
    const change = session.lastChange;
    if (change === undefined) throw new Error('nothing to take back');
    server.before = ({ method, url }) => (method === 'PUT' && url.endsWith('chemistry.vcf') ? new Response(null, { status: 503 }) : undefined);
    await expect(session.undo(change)).rejects.toMatchObject({ status: 503 });
    expect(server.objects.has(at('two'))).toBe(true);
    server.before = undefined;
    server.put(at('one'), person('one', 'NOTE:Changed elsewhere'));
    expect(await session.undo(change)).toBe('partly');
    expect(text(server, at('one'))).toContain('Changed elsewhere');
    expect(text(server, at('chemistry'))?.match(/MEMBER/gu)).toHaveLength(2);
  });

  it('writes nothing when either card changed since the user saw it', async () => {
    for (const name of ['one', 'two']) {
      const { session, server, kept, other } = await pair();
      server.put(at(name), person(name, 'NOTE:Changed elsewhere'));
      expect(await session.mergeContacts(kept, other)).toEqual({ status: 'changed' });
      expect(server.objects.has(at('two'))).toBe(true);
      expect(text(server, at('one'))).not.toContain('marie@example.org');
      expect((await editing(session, id(name))).object.text).toContain('Changed elsewhere');
      expect(session.lastChange).toBeUndefined();
    }
  });

  it('leaves nothing to merge when one of them was deleted meanwhile', async () => {
    const { session, server, kept, other } = await pair();
    server.remove(at('two'));
    expect(await session.mergeContacts(kept, other)).toEqual({ status: 'changed' });
    expect(session.duplicates('en')).toEqual([]);
    expect(text(server, at('one'))).not.toContain('marie@example.org');
  });

  it.each(['PUT physics.vcf', 'PUT chemistry.vcf', 'DELETE two.vcf'])('leaves both contacts when %s fails, and ends with one when merged again', async (failing) => {
    const { session, server, kept, other } = await pair();
    server.before = ({ method, url }) => (`${method} ${url.split('/').at(-1) ?? ''}` === failing ? new Response(null, { status: 503 }) : undefined);
    expect(await session.mergeContacts(kept, other)).toMatchObject({ status: 'both', id: id('one'), cause: { status: 503 } });
    expect(server.objects.has(at('two'))).toBe(true);
    expect(session.lastChange).toBeUndefined();
    server.before = undefined;
    expect(await session.mergeContacts(await editing(session, id('one')), await editing(session, id('two')))).toMatchObject({ status: 'merged' });
    expect(server.objects.has(at('two'))).toBe(false);
    expect(text(server, at('one'))?.match(/^EMAIL/gmu)).toHaveLength(1);
    for (const card of ['physics', 'chemistry']) expect(text(server, at(card))).not.toContain('uuid:two');
  });

  it('throws when nothing could be written', async () => {
    const { session, server, state, kept, other } = await pair();
    state.refusePut = 507;
    await expect(session.mergeContacts(kept, other)).rejects.toMatchObject({ status: 507 });
    expect(server.objects.has(at('two'))).toBe(true);
  });

  it('keeps the contact of the address book that the user chooses, which joins the groups of the other there', async () => {
    const { session, server, writes } = await ready({
      before: (objects) => {
        objects.put(at('one'), person('one', 'TEL:+33100000006'));
        objects.put(at('physics'), group('Physics', 'one'));
        objects.put(at('two', 'work'), person('two', 'EMAIL:marie@example.org').replace('VERSION:4.0', 'VERSION:3.0'));
      },
    }).then((all) => ({ ...all, writes: () => all.requests.filter(({ method }) => WRITES.has(method)).map(({ method, url }) => `${method} ${new URL(url).pathname.split('/').at(-2) ?? ''}`) }));
    const [kept, other] = [await editing(session, id('two', 'work')), await editing(session, id('one'))];
    expect(await session.mergeContacts(kept, other)).toEqual({ status: 'merged', id: id('two', 'work') });
    expect(writes()).toEqual(['PUT work', 'PUT work', 'DELETE contacts']);
    const made = [...server.objects].find(([path, object]) => path.startsWith('/dav/alice/work/') && object.text.includes('X-ADDRESSBOOKSERVER-KIND:group'));
    expect(made?.[1].text).toContain('FN:Physics');
    expect(made?.[1].text).toContain('X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:two');
    // A group was made: that is more than one can take back.
    expect(session.lastChange).toBeUndefined();
  });
});
