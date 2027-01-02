// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Several contacts at once (R-PROTO-45): deleted, moved, put into groups and
// taken out, at most four writes at a time, each under its entity tag; what
// is left alone is named, what stops them all says so, and the whole is
// taken back (R-UX-8).

import { describe, expect, it } from 'vitest';
import { groupKey, hrefKey, memoryCacheProvider, Session, type SeveralReport, type WithChange } from '../../src/index.js';
import { severalAtOnce } from '../../src/session/several.js';
import { DavError } from '../../src/dav/errors.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { type ObjectServer } from '../support/object-server.js';
import { addressBooks, BASE, ORIGIN, PASSWORD, WRITES } from '../support/address-books.js';

const at = (name: string, book = 'contacts') => `/dav/alice/${book}/${name}.vcf`;
const id = (name: string, book?: string) => hrefKey(`${ORIGIN}${at(name, book)}`);
const WORK = hrefKey(`${ORIGIN}/dav/alice/work/`);
const person = (uid: string, ...lines: string[]) => ['BEGIN:VCARD', 'VERSION:4.0', `UID:${uid}`, `FN:Person ${uid}`, ...lines, 'X-UNKNOWN;X-A=1:kept', 'END:VCARD', ''].join('\r\n');
const group = (name: string, ...members: string[]) =>
  ['BEGIN:VCARD', 'VERSION:4.0', `UID:${name}`, 'KIND:group', `FN:${name}`, ...members.map((uid) => `MEMBER:urn:uuid:${uid}`), 'END:VCARD', ''].join('\r\n');
const names = (count: number) => Array.from({ length: count }, (_, i) => `p${String(i)}`);
const withoutRevision = (card: string | undefined) => card?.replace(/REV:.*\r\n/u, '');

/** An account whose address book "contacts" holds `count` people, and whatever else. */
async function people(count: number, more: (server: ObjectServer) => void = () => undefined) {
  const world = addressBooks();
  for (const name of names(count)) world.server.put(at(name), person(name));
  more(world.server);
  const session = new Session({ base: BASE, fetch: world.fetch, xml: nodeXmlParser, cache: memoryCacheProvider(), now: () => Date.parse('2027-01-01T10:00:00Z'), version: '1.2.0' });
  const state = await session.signIn({ username: 'alice', password: PASSWORD });
  if (state.status !== 'signed-in') throw new Error(state.status);
  await session.refresh();
  const since = world.requests.length;
  const writes = () => world.requests.slice(since).filter(({ method }) => WRITES.has(method)).map(({ method, url }) => `${method} ${new URL(url).pathname.replace('/dav/alice/', '')}`);
  const all = () => new Map([...world.server.objects].map(([path, { text }]) => [path, withoutRevision(text)]));
  const undo = ({ change }: WithChange<unknown>) => {
    if (change === undefined) throw new Error('nothing to take back');
    return session.undo(change);
  };
  return { ...world, session, writes, all, undo };
}
const counts = ({ done, left, untried, ended }: SeveralReport) => ({ done: done.length, left: left.map(({ id: one, reason }) => [one, reason]), untried: untried.length, ended: ended?.kind });

describe('severalAtOnce', () => {
  it('runs four at a time, tells how far it is, and notes what fails by itself', async () => {
    let now = 0;
    let most = 0;
    const told: number[] = [];
    const { failures, untried, ended } = await severalAtOnce(
      names(50),
      async (name) => {
        most = Math.max(most, (now += 1));
        await new Promise((resolve) => setTimeout(resolve));
        now -= 1;
        if (name === 'p7') throw new DavError('forbidden', 'No', { status: 403 });
      },
      { onProgress: ({ done, total }) => told.push(done / total) },
    );
    expect(most).toBe(4);
    expect([...failures].map(([name, { kind }]) => [name, kind])).toEqual([['p7', 'forbidden']]);
    expect([untried, ended]).toEqual([[], undefined]);
    expect(told).toEqual(Array.from({ length: 50 }, (_, i) => (i + 1) / 50));
  });

  it('stops when the user says so, once what is under way has ended', async () => {
    const stop = new AbortController();
    const ran: string[] = [];
    const { untried, ended } = await severalAtOnce(
      names(50),
      async (name) => {
        if (name === 'p9') stop.abort();
        await new Promise((resolve) => setTimeout(resolve));
        ran.push(name);
      },
      { signal: stop.signal },
    );
    expect(ended?.kind).toBe('aborted');
    expect(ran.length + untried.length).toBe(50);
    expect(ran).toContain('p9');
    expect(ran.length).toBeLessThanOrEqual(13);
  });

  it('does nothing for nobody', async () => {
    expect(await severalAtOnce([], () => Promise.reject(new Error('called')))).toEqual({ failures: new Map(), untried: [], ended: undefined });
  });
});

describe('Session.deleteContacts (R-PROTO-33, R-PROTO-45)', () => {
  it('deletes the versions in the cache, and brings them all back with every line (R-UX-8, R-DATA-3)', async () => {
    const { session, server, all, undo, writes } = await people(20);
    const before = all();
    const chosen = names(15).map((name) => id(name));
    const revision = () => (session.state.status === 'signed-in' ? session.state.revision : 0);
    const seen = revision();
    const report = await session.deleteContacts(chosen);
    expect(report).toMatchObject({ done: chosen, left: [], untried: [], ended: undefined });
    // The list is not made anew for each of them.
    expect(revision() - seen).toBeLessThanOrEqual(2);
    expect(server.objects.size).toBe(before.size - 15);
    expect(session.contacts?.get(id('p3'))).toBeUndefined();
    expect(writes()).toHaveLength(15);
    expect(await undo(report)).toBe('undone');
    expect(all()).toEqual(before);
    expect(session.contacts?.get(id('p3'))?.formattedName).toBe('Person p3');
    // Once only.
    expect(writes()).toHaveLength(30);
  });

  it('leaves alone and names whom someone changed, whom the account may not write, and who is gone', async () => {
    const { session, server, writes } = await people(3);
    server.put(at('p1'), person('p1', 'NOTE:Changed elsewhere'));
    const bob = id('bob', 'shared');
    const report = await session.deleteContacts([id('p0'), id('p1'), bob, id('nobody')]);
    expect(counts(report)).toEqual({ done: 1, left: [[id('p1'), 'changed'], [bob, 'read-only'], [id('nobody'), 'missing']], untried: 0, ended: undefined });
    expect(server.objects.get(at('p1'))?.text).toContain('Changed elsewhere');
    expect(writes()).not.toContain('DELETE shared/bob.vcf');
    // The newer version is there to be seen.
    const now = await session.startChange(id('p1'));
    expect(now.status === 'ready' && now.object.text).toContain('Changed elsewhere');
  });

  it('names whom the server refuses, and goes on with the others', async () => {
    const { session, server } = await people(10);
    server.before = ({ method, url }) => (method === 'DELETE' && url.endsWith('/p4.vcf') ? new Response(null, { status: 403 }) : undefined);
    const report = await session.deleteContacts(names(10).map((name) => id(name)));
    expect(counts(report)).toEqual({ done: 9, left: [[id('p4'), 'refused']], untried: 0, ended: undefined });
    expect(report.left[0]?.cause?.status).toBe(403);
  });

  it.each([
    [503, 'server-error'],
    [401, 'unauthorized'],
  ])('stops at a failure that all would meet (%i), says who was not tried, and takes back the others', async (status, kind) => {
    const { session, server, all, undo } = await people(40);
    const before = all();
    let left = 10;
    server.before = ({ method }) => (method === 'DELETE' && (left -= 1) < 0 ? new Response(null, { status }) : undefined);
    const report = await session.deleteContacts(names(40).map((name) => id(name)));
    expect(counts(report)).toEqual({ done: 10, left: [], untried: 30, ended: kind });
    expect(server.objects.size).toBe(before.size - 10);
    expect(session.state).toMatchObject(status === 401 ? { reauthentication: { status: 'needed' } } : { status: 'signed-in' });
    server.before = undefined;
    expect(await undo(report)).toBe('undone');
    expect(all()).toEqual(before);
  });

  it('is stopped by the user, and can be taken back so far; the undo too is stopped, and goes on', async () => {
    const { session, server, all } = await people(40);
    const before = all();
    const stop = new AbortController();
    const report = await session.deleteContacts(names(40).map((name) => id(name)), { signal: stop.signal, onProgress: ({ done }) => { if (done === 12) stop.abort(); } });
    expect(report.ended?.kind).toBe('aborted');
    expect(report.done.length + report.untried.length).toBe(40);
    expect(server.objects.size).toBe(before.size - report.done.length);
    const { change } = report;
    if (change === undefined) throw new Error('nothing to take back');
    const again = new AbortController();
    await expect(session.undo(change, { signal: again.signal, onProgress: ({ done }) => { if (done === 4) again.abort(); } })).rejects.toMatchObject({ kind: 'aborted' });
    expect(server.objects.size).toBeLessThan(before.size);
    expect(await session.undo(change)).toBe('undone');
    expect(all()).toEqual(before);
  });

  it('brings back the others when one address was taken since', async () => {
    const { session, server, undo } = await people(5);
    const report = await session.deleteContacts(names(5).map((name) => id(name)));
    server.put(at('p2'), person('other'));
    expect(await undo(report)).toBe('partly');
    expect(server.objects.get(at('p2'))?.text).toContain('UID:other');
    expect(server.objects.has(at('p4'))).toBe(true);
  });
});

describe('Session.moveContacts (R-PROTO-34, R-PROTO-45)', () => {
  it('moves them, and returns them all to the address they had', async () => {
    const { session, server, all, undo, writes } = await people(12);
    const before = all();
    const chosen = names(12).map((name) => id(name));
    const report = await session.moveContacts(chosen, WORK);
    expect(report).toMatchObject({ done: chosen, left: [], untried: [], ended: undefined });
    expect(session.contacts?.get(id('p3', 'work'))?.collection).toBe(WORK);
    expect(session.contacts?.get(id('p3'))).toBeUndefined();
    expect(server.objects.get(at('p3', 'work'))?.text).toBe(person('p3'));
    expect(await undo(report)).toBe('undone');
    expect(all()).toEqual(before);
    expect(session.contacts?.get(id('p3', 'work'))).toBeUndefined();
    expect(writes().every((write) => write.startsWith('MOVE'))).toBe(true);
  });

  it('does both on a server that moves nothing, by copies and deletions', async () => {
    const { session, server, all, undo } = await people(6);
    const before = all();
    server.before = ({ method }) => (method === 'MOVE' ? new Response(null, { status: 501 }) : undefined);
    const report = await session.moveContacts(names(6).map((name) => id(name)), WORK);
    expect(counts(report)).toEqual({ done: 6, left: [], untried: 0, ended: undefined });
    expect([...server.objects.keys()].filter((path) => path.startsWith('/dav/alice/work/'))).toHaveLength(6);
    expect(await undo(report)).toBe('undone');
    expect(all()).toEqual(before);
  });

  it('leaves where it is what the target has already, and what is there; names what was changed, deleted or only copied', async () => {
    const { session, server, undo } = await people(5, (objects) => { objects.put(at('there', 'work'), person('there')); });
    server.put(at('p1'), person('p1', 'NOTE:Changed elsewhere'));
    server.remove(at('p2'));
    server.before = ({ method, url }) => {
      if (method === 'MOVE') return url.endsWith('/p3.vcf') ? new Response(null, { status: 409 }) : url.endsWith('/p4.vcf') ? new Response(null, { status: 501 }) : undefined;
      return method === 'DELETE' ? new Response(null, { status: 403 }) : undefined;
    };
    const report = await session.moveContacts(['p0', 'p1', 'p2', 'p3', 'p4'].map((name) => id(name)).concat(id('there', 'work')), WORK);
    expect(counts(report)).toEqual({
      done: 2,
      left: [[id('p1'), 'changed'], [id('p2'), 'missing'], [id('p3'), 'refused'], [id('p4'), 'copied']],
      untried: 0,
      ended: undefined,
    });
    server.before = undefined;
    // Changed in its new place: it stays there.
    server.put(at('p0', 'work'), person('p0', 'NOTE:Since'));
    expect(await undo(report)).toBe('changed');
    expect(server.objects.has(at('p0', 'work'))).toBe(true);
    expect(server.objects.has(at('p0'))).toBe(false);
  });

  it('takes back the move of one contact too (R-UX-8)', async () => {
    const { session, all, undo } = await people(2);
    const before = all();
    const start = await session.startChange(id('p0'));
    if (start.status !== 'ready') throw new Error(start.reason);
    const outcome = await session.moveContact(start.collection, start.object, WORK);
    expect(outcome).toMatchObject({ status: 'moved' });
    expect(await undo(outcome)).toBe('undone');
    expect(all()).toEqual(before);
  });

  it('refuses an address book that the account may not write', async () => {
    const { session } = await people(1);
    await expect(session.moveContacts([id('p0')], hrefKey(`${ORIGIN}/dav/alice/shared/`))).rejects.toMatchObject({ kind: 'forbidden' });
  });
});

describe('Session.changeGroups (R-DATA-12, R-PROTO-45)', () => {
  const text = (server: ObjectServer, path: string) => server.objects.get(path)?.text ?? '';

  it('writes once the card of a group that 200 join, and takes them out again', async () => {
    const { session, server, writes, all, undo } = await people(200, (objects) => { objects.put(at('physics'), group('Physics', 'p3', 'other')); });
    const before = all();
    const chosen = names(200).map((name) => id(name));
    const report = await session.changeGroups(chosen, [{ name: 'physics', member: true }]);
    expect(counts(report)).toEqual({ done: 200, left: [], untried: 0, ended: undefined });
    expect(writes()).toEqual(['PUT contacts/physics.vcf']);
    expect(text(server, at('physics')).match(/^MEMBER/gmu)).toHaveLength(201);
    expect(session.contacts?.members(groupKey('Physics'), 'en')?.size).toBe(200);
    expect(await undo(report)).toBe('undone');
    expect(all()).toEqual(before);
    await session.changeGroups(chosen, [{ name: 'Physics', member: false }]);
    expect(text(server, at('physics')).match(/^MEMBER.*/gmu)).toEqual(['MEMBER:urn:uuid:other']);
  });

  it('writes each contact once, whatever the number of groups that are categories, and only those that change', async () => {
    const { session, server, writes, all, undo } = await people(3, (objects) => {
      objects.put(at('p0'), person('p0', 'CATEGORIES:Family,Chess'));
      objects.put(at('p1'), person('p1', 'CATEGORIES:Friends'));
    });
    const before = all();
    const report = await session.changeGroups(['p0', 'p1', 'p2'].map((name) => id(name)), [
      { name: 'Friends', member: true },
      { name: 'Choir', member: true },
      { name: 'Chess', member: false },
    ]);
    expect(counts(report)).toEqual({ done: 3, left: [], untried: 0, ended: undefined });
    expect(writes().sort()).toEqual(['PUT contacts/p0.vcf', 'PUT contacts/p1.vcf', 'PUT contacts/p2.vcf']);
    expect(text(server, at('p0'))).toMatch(/CATEGORIES:Family,Friends,Choir\r\n/u);
    expect(text(server, at('p1'))).toMatch(/CATEGORIES:Friends,Choir\r\n/u);
    expect(await undo(report)).toBe('undone');
    expect(all()).toEqual(before);
    const done = writes().length;
    const nothing = await session.changeGroups([id('p0')], [{ name: 'Family', member: true }]);
    expect(counts(nothing)).toMatchObject({ done: 1 });
    expect(writes()).toHaveLength(done);
    expect(nothing.change).toBeUndefined();
  });

  it('makes one card for a group that is not there yet, which goes when taken back', async () => {
    const { session, server, all, writes, undo } = await people(3);
    const before = all();
    const report = await session.changeGroups(['p0', 'p1', 'p2'].map((name) => id(name)), [{ name: 'Choir', member: true }]);
    expect(writes()).toHaveLength(1);
    const made = [...server.objects.values()].find((object) => object.text.includes('FN:Choir'));
    expect(made?.text.match(/^MEMBER/gmu)).toHaveLength(3);
    expect(await undo(report)).toBe('undone');
    expect(all()).toEqual(before);
  });

  it('keeps what someone else wrote into the card meanwhile, when it is changed and when that is taken back', async () => {
    const { session, server, undo } = await people(2, (objects) => { objects.put(at('physics'), group('Physics')); });
    server.put(at('physics'), group('Physics', 'elsewhere'));
    const report = await session.changeGroups([id('p0'), id('p1')], [{ name: 'Physics', member: true }]);
    expect(text(server, at('physics')).match(/uuid:\w+/gu)).toEqual(['uuid:elsewhere', 'uuid:p0', 'uuid:p1']);
    expect(await undo(report)).toBe('undone');
    expect(text(server, at('physics')).match(/uuid:\w+/gu)).toEqual(['uuid:elsewhere']);
  });

  it('names those of a card that the server refuses, and keeps out of a card whom it could not write', async () => {
    const { session, server } = await people(3, (objects) => {
      objects.put(at('p0'), person('p0', 'CATEGORIES:Physics'));
      objects.put(at('physics'), group('Physics'));
      objects.put(at('chess'), group('Chess'));
    });
    server.remove(at('p1'));
    server.before = ({ method, url }) => (method === 'PUT' && url.endsWith('/chess.vcf') ? new Response(null, { status: 403 }) : undefined);
    const report = await session.changeGroups(['p0', 'p1', 'p2'].map((name) => id(name)), [{ name: 'Physics', member: true }]);
    expect(counts(report)).toEqual({ done: 2, left: [[id('p1'), 'missing']], untried: 0, ended: undefined });
    expect(text(server, at('physics')).match(/uuid:\w+/gu)).toEqual(['uuid:p0', 'uuid:p2']);
    expect(counts(await session.changeGroups([id('p0'), id('p2')], [{ name: 'Chess', member: true }]))).toMatchObject({ done: 0, left: [[id('p0'), 'refused'], [id('p2'), 'refused']] });
  });

  it('says who was not tried when the server takes nothing more', async () => {
    const { session, server } = await people(30, (objects) => { objects.put(at('p0'), person('p0', 'CATEGORIES:Physics')); });
    let left = 5;
    server.before = ({ method }) => (method === 'PUT' && (left -= 1) < 0 ? new Response(null, { status: 507 }) : undefined);
    const report = await session.changeGroups(names(30).map((name) => id(name)), [{ name: 'Physics', member: true }]);
    expect(counts(report)).toMatchObject({ done: 6, left: [], untried: 24 });
    expect(report.ended?.status).toBe(507);
  });
});
