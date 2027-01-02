// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Two contacts made one through the session (R-DATA-74, R-PROTO-44), against
// the server matrix: what the server then holds, the group that named the
// contact deleted, the undo of it all (R-UX-8), and the pairs set aside, which
// another session finds (R-DATA-75).

import { afterEach, describe, expect, inject, it } from 'vitest';
import { hrefKey, Session, type ContactEditing } from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import { seedAccount } from '../servers/seed.js';

const servers = inject('stack').servers;
/** What every write maintains (R-DATA-9), and what a server may put in the place of ours. */
const MAINTAINED = /^(?:PRODID|REV)[:;]/u;
/** What has no case in a line: its name, and the kind of a card. Baïkal, which converts cards from one version to the other (3.8), writes both in capitals. */
const CASELESS = /^(?:X-ADDRESSBOOKSERVER-KIND:.*|[^:;]+)/u;

describe.each(servers.map((server) => [server.name, server] as const))('a merge on %s (R-DATA-74, R-PROTO-44)', (_, server) => {
  const found = server.accounts.find(({ user }) => user === 'erin');
  if (found === undefined) throw new Error('No account erin.');
  const erin = found;
  const name = `merge-${Math.random().toString(36).slice(2, 10)}`;
  const book = new URL(`${erin.addressbookHome}${name}/`, server.origin);
  const [marie, curie, physics] = [new URL('marie.vcf', book), new URL('curie.vcf', book), new URL('physics.vcf', book)];

  const get = async (url: URL): Promise<string> => {
    const answer = await dav(url.href, { method: 'GET', credentials: erin });
    return answer.status === 200 ? (await answer.text()).replaceAll(/\r?\n[ \t]/gu, '') : `status ${String(answer.status)}`;
  };
  const kept = async (url: URL): Promise<string[]> =>
    (await get(url))
      .split(/\r?\n/u)
      .filter((line) => line !== '' && !MAINTAINED.test(line))
      .map((line) => line.replace(CASELESS, (name) => name.toUpperCase()))
      .toSorted();
  const put = async (url: URL, uid: string, ...lines: readonly string[]): Promise<void> => {
    const body = ['BEGIN:VCARD', 'VERSION:3.0', 'PRODID:-//A client//EN', `UID:${uid}-${name}`, ...lines, 'END:VCARD', ''].join('\r\n');
    const { status } = await dav(url.href, { method: 'PUT', credentials: erin, body, headers: { 'Content-Type': 'text/vcard' } });
    expect(status).toBe(201);
  };
  const signIn = async (): Promise<Session> => {
    const session = new Session({ base: new URL(server.contextPath, server.origin), xml: nodeXmlParser, fetch });
    await session.signIn({ username: erin.user, password: erin.password });
    await session.refresh();
    return session;
  };
  /** The pairs of the address book of this test. */
  const pairs = (session: Session) => session.duplicates('en').filter(({ ids }) => ids.every((id) => id.startsWith(hrefKey(book))));

  afterEach(async () => {
    await dav(book.href, { method: 'DELETE', credentials: erin });
  });

  it('leaves one contact with what both held, in the group of the other, and gives both back', async () => {
    await seedAccount({ origin: server.origin, calendarHome: erin.calendarHome, addressbookHome: erin.addressbookHome, credentials: erin }, [{ name, kind: 'addressbook', displayName: 'Merge', items: [] }]);
    await put(marie, 'marie', 'FN:Marie Curie', 'N:Curie;Marie;;;', 'TEL;TYPE=WORK:+33 1 00 00 00 06', 'NOTE:Radium', 'ORG:Sorbonne', 'X-ANOTHER;P=1:kept');
    await put(curie, 'curie', 'FN:Marie Curie', 'N:Curie;Marie;;;', 'TEL:01 00 00 00 06', 'item1.EMAIL;TYPE=INTERNET:marie@example.org', 'item1.X-ABLabel:Laboratory');
    await put(physics, 'physics', 'FN:Physics', 'N:Physics;;;;', 'X-ADDRESSBOOKSERVER-KIND:group', `X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:curie-${name}`);
    const before = await Promise.all([marie, curie, physics].map(kept));

    const session = await signIn();
    expect(pairs(session)).toMatchObject([{ reasons: [{ kind: 'name' }, { kind: 'phone' }] }]);
    const editing = async (url: URL): Promise<ContactEditing> => {
      const start = await session.startEdit(hrefKey(url));
      if (start.status !== 'editable') throw new Error(start.reason);
      return start.editing;
    };
    const { change, ...outcome } = await session.mergeContacts(await editing(marie), await editing(curie));
    expect(outcome).toEqual({ status: 'merged', id: hrefKey(marie) });
    expect(await get(curie)).toBe('status 404');
    const merged = await get(marie);
    for (const line of ['X-ANOTHER;P=1:kept', 'NOTE:Radium', 'marie@example.org', 'Laboratory']) expect(merged).toContain(line);
    expect(merged.match(/^TEL/gmu)).toHaveLength(1);
    expect(await get(physics)).toContain(`urn:uuid:marie-${name}`);
    expect(await get(physics)).not.toContain(`curie-${name}`);
    // As the next refresh finds it, too.
    await session.refresh();
    expect(pairs(session)).toEqual([]);

    if (change === undefined) throw new Error('Nothing to take back');
    expect(await session.undo(change)).toBe('undone');
    expect(await Promise.all([marie, curie, physics].map(kept))).toEqual(before);

    await session.setDistinct([hrefKey(marie), hrefKey(curie)]);
    expect(pairs(session)).toEqual([]);
    await expect.poll(async () => pairs(await signIn()), { timeout: 10_000, interval: 500 }).toEqual([]);
    await session.setContactPreferences({ distinct: [] });
    expect(pairs(session)).toHaveLength(1);
  });
});
