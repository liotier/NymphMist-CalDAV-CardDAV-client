// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M15 acceptance, against the server matrix (R-PROTO-45): 500 contacts of
// 10,000 are moved, deleted and put into a group, and come back where they
// were with every line unchanged (R-DATA-3, R-UX-8); whom someone changed
// meanwhile is left alone; a network that falls says what was done.

import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { DEFAULT_CONTACT_PREFERENCES, hrefKey, Session, type SeveralReport, type UndoableChange, type WithChange } from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { provideCollection, type GeneratedItem } from '../servers/generated.js';
import { MANY_CONTACTS, MANY_GROUP, manyContacts } from '../servers/many-contacts.js';
import { seedAccount } from '../servers/seed.js';

const servers = inject('stack').servers;
/**
 * Radicale reads the whole address book for each card that comes into one, so
 * that 500 take minutes to come back to 10,000 others: at every change, 100
 * of them; `NM_SEVERAL=500` for the whole of the acceptance.
 */
const severalOn = (server: string): number => Number(process.env['NM_SEVERAL'] ?? (server === 'radicale' ? 100 : 500));
/** What a write maintains (R-DATA-9), and what a server may put in its place. */
const MAINTAINED = /^(?:PRODID|REV)[:;]/u;
const linesOf = (text: string): string[] =>
  text
    .replaceAll(/\r?\n[ \t]/gu, '')
    .split(/\r?\n/u)
    .filter((line) => line !== '' && !MAINTAINED.test(line))
    .toSorted();

describe.each(servers.map((server) => [server.name, server] as const))('several contacts of 10,000 on %s (R-PROTO-45)', (_, server) => {
  const found = server.accounts.find(({ user }) => user === 'vera');
  if (found === undefined) throw new Error('No account vera.');
  const vera = found;
  const book = new URL(`${vera.addressbookHome}several/`, server.origin);
  const other = new URL(`${vera.addressbookHome}elsewhere/`, server.origin);
  const SEVERAL = severalOn(server.name);
  const cards = manyContacts();
  const url = (name: string, parent = book) => new URL(name, parent);
  const idOf = (name: string) => hrefKey(url(name));
  // One in twenty, of all the shapes that the generator gives; some are in the group, which is a card.
  const chosen = cards.slice(0, MANY_CONTACTS).filter((_card, index) => index % (MANY_CONTACTS / SEVERAL) === 0);
  const ids = chosen.map(({ name }) => idOf(name));
  const group = cards.at(-1)?.text ?? '';
  const memberUids = new Set([...group.matchAll(/^MEMBER:urn:uuid:(.+)\r?$/gmu)].map(([, uid]) => uid));
  const isMember = ({ name }: GeneratedItem) => memberUids.has(name.replace('.vcf', ''));

  let session: Session;
  /** The requests that write, in order; after `most` of them the network falls. */
  const writes: { readonly method: string; readonly path: string }[] = [];
  let most: number | undefined;
  let fallen = false;

  const textOf = async (name: string, parent = book): Promise<string | undefined> => {
    const answer = await dav(url(name, parent).href, { method: 'GET', credentials: vera });
    return answer.status === 200 ? answer.text() : undefined;
  };
  const listed = () => session.contacts?.list({ preferences: DEFAULT_CONTACT_PREFERENCES, locale: 'en' }).total;
  /** What the server served at first: Radicale orders lines and parameters its own way. */
  const before = new Map<string, string[]>();
  const served = async (name: string, parent = book) => linesOf((await textOf(name, parent)) ?? '');
  /** The contacts chosen and the group are as they were, and nobody is there twice. */
  async function unchanged(): Promise<void> {
    const different: string[] = [];
    for (const [name, lines] of before) if ((await served(name)).join('\n') !== lines.join('\n')) different.push(name);
    expect(different).toEqual([]);
    expect(listed()).toBe(MANY_CONTACTS);
  }
  /** What the last action changed. */
  let change: UndoableChange | undefined;
  const last = (): UndoableChange => {
    if (change === undefined) throw new Error('Nothing to take back');
    return change;
  };
  const written = async (action: () => Promise<WithChange<SeveralReport>>): Promise<SeveralReport> => {
    writes.length = 0;
    const started = performance.now();
    const { change: made, ...report } = await action();
    change = made;
    console.info(`${server.name}: ${String(report.done.length)} contacts, ${String(writes.length)} writes, ${(performance.now() - started).toFixed(0)} ms.`);
    return report;
  };
  const undone = async (): Promise<void> => {
    const started = performance.now();
    expect(await session.undo(last())).toBe('undone');
    console.info(`${server.name}: taken back in ${(performance.now() - started).toFixed(0)} ms.`);
  };
  const groupWrites = () => writes.filter(({ path }) => path.endsWith('/several/group.vcf'));

  beforeAll(async () => {
    if (server.name === 'radicale') {
      await provideCollection(server, 'vera', { name: 'several', properties: { tag: 'VADDRESSBOOK', 'D:displayname': 'Several' }, items: cards });
    } else {
      await seedAccount({ origin: server.origin, calendarHome: vera.calendarHome, addressbookHome: vera.addressbookHome, credentials: vera }, [{ name: 'several', kind: 'addressbook', displayName: 'Several', items: [] }]);
      const started = performance.now();
      await Promise.all(
        Array.from({ length: 4 }, async (_lane, lane) => {
          for (let index = lane; index < cards.length; index += 4) {
            const card = cards[index];
            if (card === undefined) continue;
            const { status } = await dav(url(card.name).href, { method: 'PUT', credentials: vera, body: card.text, headers: { 'Content-Type': 'text/vcard; charset=utf-8' } });
            if (status !== 201) throw new Error(`PUT ${card.name}: HTTP ${String(status)}`);
          }
        }),
      );
      console.info(`${server.name}: ${String(cards.length)} cards written in ${(performance.now() - started).toFixed(0)} ms.`);
    }
    await seedAccount({ origin: server.origin, calendarHome: vera.calendarHome, addressbookHome: vera.addressbookHome, credentials: vera }, [{ name: 'elsewhere', kind: 'addressbook', displayName: 'Elsewhere', items: [] }]);
    for (const { name } of [...chosen, ...cards.slice(-1)]) before.set(name, await served(name));
    session = new Session({
      base: new URL(server.contextPath, server.origin),
      xml: nodeXmlParser,
      fetch: async (input, init) => {
        const method = init?.method ?? 'GET';
        if (fallen) throw new TypeError('The network has fallen.');
        if (['PUT', 'DELETE', 'MOVE', 'COPY'].includes(method)) {
          writes.push({ method, path: new URL(input instanceof Request ? input.url : input).pathname });
          fallen = writes.length === most;
        }
        return fetch(input, init);
      },
    });
    await session.signIn({ username: vera.user, password: vera.password });
    await session.refresh();
  }, 600_000);
  afterAll(async () => {
    for (const { href } of [book, other]) await dav(href, { method: 'DELETE', credentials: vera });
  }, 120_000);

  /** Someone else adds a note to the first of them, unknown to the session. */
  async function changedElsewhere(): Promise<{ readonly name: string; readonly lines: readonly string[]; readonly restore: () => Promise<void> }> {
    const [one] = chosen;
    if (one === undefined) throw new Error('No contact.');
    const put = async (body: string): Promise<void> => {
      expect((await dav(url(one.name).href, { method: 'PUT', credentials: vera, body, headers: { 'Content-Type': 'text/vcard; charset=utf-8' } })).ok).toBe(true);
    };
    await put(one.text.replace('END:VCARD', 'NOTE:Changed elsewhere\r\nEND:VCARD'));
    const lines = await served(one.name);
    expect(lines).toContain('NOTE:Changed elsewhere');
    return {
      name: one.name,
      lines,
      restore: async () => {
        expect(await served(one.name)).toEqual(lines);
        await put(one.text);
        await session.refresh();
      },
    };
  }

  it('moves them, and returns them', { timeout: 300_000 }, async () => {
    const changed = await changedElsewhere();
    const told: number[] = [];
    const report = await written(() => session.moveContacts(ids, hrefKey(other), { onProgress: ({ done }) => told.push(done) }));
    expect(report).toMatchObject({ untried: [], ended: undefined });
    // Radicale ignores the condition of a MOVE, and moves the newer version (3.8).
    const left = server.name === 'radicale' ? [] : [[idOf(changed.name), 'changed']];
    expect(report.left.map(({ id, reason }) => [id, reason])).toEqual(left);
    expect(await served(changed.name, server.name === 'radicale' ? other : book)).toEqual(changed.lines);
    expect(report.done).toHaveLength(SEVERAL - left.length);
    expect(told.at(-1)).toBe(SEVERAL);
    // The card of their group is not written (R-PROTO-34, R-PROTO-37).
    expect(groupWrites()).toEqual([]);
    const sample = chosen.at(-1)?.name ?? '';
    expect(await served(sample, other)).toEqual(before.get(sample));
    expect(await textOf(sample)).toBeUndefined();
    await undone();
    await changed.restore();
    await unchanged();
  });

  it('deletes them but for the one that someone changed, and brings them back', { timeout: 300_000 }, async () => {
    const changed = await changedElsewhere();
    const report = await written(() => session.deleteContacts(ids));
    expect(report).toMatchObject({ untried: [], ended: undefined });
    expect(report.left.map(({ id, reason }) => [id, reason])).toEqual([[idOf(changed.name), 'changed']]);
    expect(report.done).toHaveLength(SEVERAL - 1);
    expect(groupWrites()).toEqual([]);
    expect(listed()).toBe(MANY_CONTACTS - SEVERAL + 1);
    await undone();
    await changed.restore();
    await unchanged();
  });

  it('puts 200 into the group that is a card, which is written once', { timeout: 120_000 }, async () => {
    const joining = cards.slice(0, MANY_CONTACTS).filter((card) => !isMember(card)).slice(0, 200).map(({ name }) => idOf(name));
    expect(joining).toHaveLength(200);
    const report = await written(() => session.changeGroups(joining, [{ name: MANY_GROUP.name, member: true }]));
    expect(report).toMatchObject({ left: [], untried: [], ended: undefined });
    expect(writes).toHaveLength(1);
    expect(groupWrites()).toHaveLength(1);
    // Baïkal serves it in vCard 3.0 to whom asks for no version, with the members under Apple's name.
    expect(((await textOf('group.vcf')) ?? '').match(/^(?:X-ADDRESSBOOKSERVER-)?MEMBER/gmu)).toHaveLength(MANY_GROUP.size + 200);
    await undone();
    await unchanged();
  });

  it('says what was done when the network falls, and takes that back', { timeout: 300_000 }, async () => {
    most = SEVERAL / 5;
    const report = await written(() => session.deleteContacts(ids));
    most = undefined;
    fallen = false;
    expect(report.ended?.kind).toBe('network');
    expect(report.untried.length).toBeGreaterThan(SEVERAL / 2);
    expect(report.done.length + report.left.length + report.untried.length).toBe(SEVERAL);
    // What is said to be done is gone, and the others are there.
    const gone = new Set(report.done);
    const wrong: string[] = [];
    for (const { name } of chosen) if (((await textOf(name)) === undefined) !== gone.has(idOf(name))) wrong.push(name);
    expect(wrong).toEqual([]);
    await undone();
    await session.refresh();
    await unchanged();
  });
});
