// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Import and export through a session: where a file can go, what is written and how (R-DATA-45), what the
// report says when the server refuses, the user cancels or the network fails, and the synchronisation that
// reads everything back at once (R-PROTO-32).

import { describe, expect, it } from 'vitest';
import { basicAuthorization, hrefKey, memoryCacheProvider, readImportFile, Session, type ImportChoices, type ImportFile, type ImportReport } from '../../src/index.js';
import type { RecordedRequest } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { objectServer } from '../support/object-server.js';
import { ms, ok, requestedHrefs, routes, type Route } from '../support/routes.js';

const ORIGIN = 'https://dav.example.org';
const BASE = `${ORIGIN}/dav/`;
const HOME = '/dav/alice/home/';
const FRIENDS = '/dav/alice/friends/';
const PASSWORD = 'correct horse battery staple';
const key = (path: string): string => hrefKey(`${ORIGIN}${path}`);

const event = (uid: string, summary: string): string => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `UID:${uid}`, 'DTSTAMP:20261201T000000Z', 'DTSTART:20270101T100000Z', `SUMMARY:${summary}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
const card = (uid: string, name: string): string => ['BEGIN:VCARD', 'VERSION:3.0', `UID:${uid}`, `FN:${name}`, `N:${name};;;;`, 'END:VCARD', ''].join('\r\n');
const ALL: ImportChoices = { policy: 'update', notify: false };

/** Alice's calendar "Home", her address book "Friends", and a calendar that she may only read. */
async function ready(options: { shown?: readonly string[] } = {}) {
  const server = objectServer();
  server.put(`${HOME}old.ics`, event('old', 'Old'));
  server.put(`${FRIENDS}ada.vcf`, card('ada', 'Ada'));
  const state = { password: PASSWORD, answer: undefined as ((request: RecordedRequest) => Response | undefined) | undefined };
  const inside = (path: string) => [...server.objects].filter(([name]) => name.startsWith(path));
  const listed = (path: string, type: string, name: string, more = ''): string =>
    ok(path, `<d:resourcetype><d:collection/>${type}</d:resourcetype><d:displayname>${name}</d:displayname><cs:getctag>${inside(path).map(([, { etag }]) => etag).join('|')}</cs:getctag>${more}`);
  const members = (path: string): Route => () => ms(ok(path, '<d:resourcetype><d:collection/></d:resourcetype>') + inside(path).map(([name, { etag }]) => ok(name, `<d:getetag>${etag}</d:getetag>`)).join(''));
  const multiget = (data: string): Route => (request) =>
    ms(requestedHrefs(request).map((href) => ok(href, `<d:getetag>${server.objects.get(href)?.etag ?? ''}</d:getetag><${data}>${server.objects.get(href)?.text ?? ''}</${data}>`)).join(''));
  const calendar = '<c:calendar/>';
  const scripted = routes({
    'PROPFIND /dav/': () => ms(ok('/dav/', '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal>')),
    'PROPFIND /dav/alice/': (request) =>
      ms(
        request.headers.get('Depth') === '0'
          ? ok('/dav/alice/', '<d:current-user-principal><d:href>/dav/alice/</d:href></d:current-user-principal><c:calendar-home-set><d:href>/dav/alice/</d:href></c:calendar-home-set><card:addressbook-home-set><d:href>/dav/alice/</d:href></card:addressbook-home-set>')
          : listed(HOME, calendar, 'Home') + listed(FRIENDS, '<card:addressbook/>', 'Friends') + listed('/dav/alice/team/', calendar, 'Team', '<d:current-user-privilege-set><d:privilege><d:read/></d:privilege></d:current-user-privilege-set>'),
      ),
    [`PROPFIND ${HOME}`]: members(HOME),
    [`PROPFIND ${FRIENDS}`]: members(FRIENDS),
    'PROPFIND /dav/alice/team/': members('/dav/alice/team/'),
    [`REPORT ${HOME}`]: multiget('c:calendar-data'),
    [`REPORT ${FRIENDS}`]: multiget('card:address-data'),
  });
  const requests: RecordedRequest[] = [];
  const fetch: typeof globalThis.fetch = async (input, init = {}) => {
    const request: RecordedRequest = { url: input instanceof Request ? input.url : String(input), method: init.method ?? 'GET', headers: new Headers(init.headers), body: typeof init.body === 'string' ? init.body : undefined, init };
    requests.push(request);
    init.signal?.throwIfAborted();
    const answer = state.answer?.(request);
    if (answer !== undefined) return answer;
    if (request.headers.get('Authorization') !== basicAuthorization({ username: 'alice', password: state.password })) return new Response('', { status: 401 });
    if (request.method === 'GET' || request.method === 'PUT') return server.handle(request) ?? new Response(null, { status: 405 });
    return scripted.fetch(input, init);
  };
  const session = new Session({ base: BASE, fetch, xml: nodeXmlParser, cache: memoryCacheProvider(), now: () => Date.parse('2026-12-24T12:00:00Z') });
  await session.signIn({ username: 'alice', password: PASSWORD });
  await session.refresh();
  if (options.shown !== undefined) await session.setShown(options.shown);
  requests.length = 0;
  const read = (text: string): ImportFile => readImportFile(new TextEncoder().encode(text), session.importOptions());
  /** Imports a text; the report, and the requests that wrote. */
  const run = async (text: string, path: string, choices = ALL, control: Parameters<Session['importItems']>[3] = {}): Promise<ImportReport> => {
    const file = read(text);
    const plan = await session.planImport(file, key(path));
    requests.length = 0;
    return session.importItems(file, plan, choices, control);
  };
  const puts = () => requests.filter(({ method }) => method === 'PUT');
  return { server, state, session, requests, read, run, puts };
}

const summaries = (session: Session): string[] =>
  (session.events?.occurrences({ from: Temporal.PlainDate.from('2027-01-01'), to: Temporal.PlainDate.from('2027-01-02'), timeZone: 'UTC' }) ?? []).map(({ summary }) => summary).sort();
const three = event('a', 'A') + event('b', 'B') + event('c', 'C');

describe('where a file can go', () => {
  it('is any collection shown that the account may write', async () => {
    const { session } = await ready();
    expect(session.importTargets('calendar').map(({ displayName }) => displayName)).toEqual(['Home']);
    expect(session.importTargets('addressbook').map(({ displayName }) => displayName)).toEqual(['Friends']);
  });

  it('is none that is hidden, whose content is not known', async () => {
    const { session } = await ready({ shown: [key(FRIENDS)] });
    expect(session.importTargets('calendar')).toEqual([]);
  });
});

describe('writing the items (R-DATA-45)', () => {
  it('creates and updates them one by one, under a condition, then reads them back at once (R-PROTO-32)', async () => {
    const { run, puts, requests, session, server } = await ready();
    const progress: string[] = [];
    const report = await run(event('new', 'New') + event('old', 'Old, changed'), HOME, ALL, { onProgress: ({ done, total }) => progress.push(`${String(done)}/${String(total)}`) });
    expect(report).toEqual({ created: 1, updated: 1, failures: [], left: 0, ended: undefined });
    expect(progress).toEqual(['1/2', '2/2']);
    expect(puts().map(({ url, headers }) => [new URL(url).pathname.replace(/[\da-f-]{36}/u, 'UUID'), headers.get('If-None-Match'), headers.get('If-Match')])).toEqual([
      [`${HOME}UUID.ics`, '*', null],
      [`${HOME}old.ics`, null, '"v1"'],
    ]);
    await session.refresh();
    expect(requests.filter(({ method }) => method === 'GET')).toEqual([]);
    expect(requests.filter(({ method, url }) => method === 'REPORT' && url.endsWith(HOME))).toHaveLength(1);
    expect(summaries(session)).toEqual(['New', 'Old, changed']);
    expect([...server.objects.values()].filter(({ text }) => text.includes('METHOD'))).toEqual([]);
  });

  it('writes nothing for what is there already', async () => {
    const { run, puts } = await ready();
    expect(await run(card('ada', 'Ada'), FRIENDS)).toEqual({ created: 0, updated: 0, failures: [], left: 0, ended: undefined });
    expect(puts()).toEqual([]);
  });

  it('goes on after a refusal, and reports it', async () => {
    const { run, state } = await ready();
    state.answer = ({ method, body }) => (method === 'PUT' && body?.includes('UID:b') === true ? new Response(null, { status: 403 }) : undefined);
    expect(await run(three, HOME)).toEqual({ created: 2, updated: 0, failures: [{ index: 1, kind: 'forbidden', status: 403 }], left: 0, ended: undefined });
  });

  it('never writes over a version that it has not seen (R-PROTO-31)', async () => {
    const { run, state, server } = await ready();
    state.answer = ({ method }) => {
      if (method === 'PUT') server.put(`${HOME}old.ics`, event('old', 'Changed on the phone'));
      return undefined;
    };
    expect(await run(event('old', 'From the file'), HOME)).toMatchObject({ updated: 0, failures: [{ index: 0, kind: 'precondition-failed', status: 412 }] });
    expect(server.objects.get(`${HOME}old.ics`)?.text).toContain('Changed on the phone');
  });

  it.each([
    ['the server is out of space', 507, 'server-error'],
    ['the server wants no more requests', 429, 'unexpected-status'],
  ])('ends when %s, and says what is left', async (_, status, ended) => {
    const { run, state, puts } = await ready();
    state.answer = ({ method, body }) => (method === 'PUT' && body?.includes('UID:b') === true ? new Response(null, { status }) : undefined);
    expect(await run(three, HOME)).toEqual({ created: 1, updated: 0, failures: [{ index: 1, kind: ended, status }], left: 1, ended });
    expect(puts()).toHaveLength(2);
  });

  it('ends when the password is refused, and asks for it (R-SIGN-10)', async () => {
    const { run, state, session } = await ready();
    state.answer = ({ method }) => (method === 'PUT' ? new Response(null, { status: 401 }) : undefined);
    expect(await run(three, HOME)).toMatchObject({ created: 0, left: 2, ended: 'unauthorized' });
    expect(session.state).toMatchObject({ status: 'signed-in', reauthentication: { status: 'needed' } });
  });

  it('ends when the network fails', async () => {
    const { run, state } = await ready();
    let down = false;
    state.answer = ({ method }) => {
      down ||= method === 'PUT';
      if (down) throw new TypeError('NetworkError');
      return undefined;
    };
    expect(await run(three, HOME)).toMatchObject({ created: 0, left: 2, ended: 'network' });
  });

  it('ends when the user cancels: what is written stays, and the rest is not', async () => {
    const { run, session, puts } = await ready();
    const cancel = new AbortController();
    const report = await run(three, HOME, ALL, { signal: cancel.signal, onProgress: () => { cancel.abort(); } });
    expect(report).toEqual({ created: 1, updated: 0, failures: [], left: 2, ended: 'aborted' });
    expect(puts()).toHaveLength(1);
    await session.refresh();
    expect(summaries(session)).toHaveLength(2);
  });
});

describe('export (R-DATA-50, R-DATA-51)', () => {
  it('gives a whole calendar, named, or a whole address book', async () => {
    const { session } = await ready();
    const calendar = await session.exportCollection(key(HOME));
    expect(calendar).toMatchObject({ items: 1, left: 0 });
    expect(calendar.text).toContain('X-WR-CALNAME:Home\r\n');
    expect(await session.exportCollection(key(FRIENDS))).toEqual({ text: card('ada', 'Ada'), items: 1, left: 0 });
  });

  it('gives chosen items, and counts one that is no longer there', async () => {
    const { session } = await ready();
    const file = await session.exportItems('calendar', [{ collection: key(HOME), id: key(`${HOME}old.ics`) }, { collection: key(HOME), id: key(`${HOME}gone.ics`) }]);
    expect(file).toMatchObject({ items: 1, left: 1 });
    expect(file.text).not.toContain('X-WR-CALNAME');
    expect((await session.exportItems('addressbook', [{ collection: key(FRIENDS), id: key(`${FRIENDS}ada.vcf`) }])).text).toBe(card('ada', 'Ada'));
  });
});
