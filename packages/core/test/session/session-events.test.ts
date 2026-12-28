// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Event writes through a session (M6): what can be changed (5.4, R-DATA-22,
// R-DATA-23, R-PROTO-32), and the cache, the calendar and the other tabs
// following each write (R-PROTO-32, R-ARCH-8); scheduling is asked about
// once (R-PROTO-38).

import { describe, expect, it } from 'vitest';
import {
  basicAuthorization,
  eventOperations,
  hrefKey,
  memoryCacheProvider,
  Session,
  type EditScope,
  type EventChange,
  type EventDraft,
  type EventEdit,
  type Occurrence,
} from '../../src/index.js';
import type { RecordedRequest } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { objectServer } from '../support/object-server.js';
import { ms, ok, requestedHrefs, routes, type Route } from '../support/routes.js';

const BASE = 'https://dav.example.org/dav/';
const HOME = '/dav/alice/';
const key = (path: string): string => hrefKey(`https://dav.example.org${path}`);
const [WORK, OTHER, SHARED, TASKS] = ['work', 'other', 'shared', 'tasks'].map((name) => key(`${HOME}${name}/`)) as [string, string, string, string];
const WRITES = new Set(['PUT', 'DELETE', 'MOVE']);

const calendar = (...lines: string[]): string => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...lines, 'END:VCALENDAR', ''].join('\r\n');
const event = (uid: string, summary: string, ...lines: string[]): string[] => ['BEGIN:VEVENT', `UID:${uid}`, 'DTSTART:20270105T100000Z', 'DTEND:20270105T110000Z', `SUMMARY:${summary}`, ...lines, 'END:VEVENT'];

/** Alice's calendars: "work" and "other", writable; "shared", read-only; "tasks", which takes no events. */
async function ready() {
  const server = objectServer();
  server.put(`${HOME}work/daily.ics`, calendar(...event('daily', 'Stand-up', 'RRULE:FREQ=DAILY;COUNT=6')));
  server.put(`${HOME}work/meeting.ics`, calendar(...event('meeting', 'Meeting', 'ORGANIZER:mailto:alice@example.org', 'ATTENDEE;CN=Bob:mailto:bob@example.org')));
  server.put(`${HOME}work/mixed.ics`, calendar(...event('mixed', 'Mixed'), 'BEGIN:VTODO', 'UID:mixed', 'END:VTODO'));
  server.put(`${HOME}shared/theirs.ics`, calendar(...event('theirs', 'Theirs')));
  const inside = (path: string) => [...server.objects].filter(([name]) => name.startsWith(path));
  const listing = () =>
    ok(HOME, '<d:resourcetype><d:collection/></d:resourcetype>') +
    ['work', 'other', 'shared', 'tasks']
      .map((name) =>
        ok(
          `${HOME}${name}/`,
          `<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><d:displayname>${name}</d:displayname>
           ${name === 'shared' ? '<d:current-user-privilege-set><d:privilege><d:read/></d:privilege></d:current-user-privilege-set>' : ''}
           <c:supported-calendar-component-set>${name === 'tasks' ? '' : '<c:comp name="VEVENT"/>'}<c:comp name="VTODO"/></c:supported-calendar-component-set>
           <cs:getctag>${inside(`${HOME}${name}/`).map(([, object]) => object.etag).join('|')}</cs:getctag>`,
        ),
      )
      .join('');
  const members = (path: string) => () => ms(ok(path, '<d:resourcetype><d:collection/></d:resourcetype>') + inside(path).map(([name, object]) => ok(name, `<d:getetag>${object.etag}</d:getetag>`)).join(''));
  const multiget: Route = (request) =>
    ms(
      requestedHrefs(request)
        .map((href) => {
          const object = server.objects.get(href);
          return object === undefined ? '' : ok(href, `<d:getetag>${object.etag}</d:getetag><c:calendar-data>${object.text}</c:calendar-data>`);
        })
        .join(''),
    );
  const homes = ok(
    HOME,
    `<d:current-user-principal><d:href>${HOME}</d:href></d:current-user-principal><c:calendar-home-set><d:href>${HOME}</d:href></c:calendar-home-set>
     <c:calendar-user-address-set><d:href>mailto:alice@example.org</d:href></c:calendar-user-address-set>`,
  );
  const scripted = routes({
    'PROPFIND /dav/': () => ms(ok('/dav/', `<d:current-user-principal><d:href>${HOME}</d:href></d:current-user-principal>`)),
    [`PROPFIND ${HOME}`]: (request) => ms(request.headers.get('Depth') === '0' ? homes : listing()),
    ...Object.fromEntries(['work', 'other', 'shared'].flatMap((name) => [[`PROPFIND ${HOME}${name}/`, members(`${HOME}${name}/`)], [`REPORT ${HOME}${name}/`, multiget]])),
    [`OPTIONS ${HOME}work/`]: () => new Response(null, { status: 200, headers: { DAV: '1, calendar-access, calendar-auto-schedule' } }),
  });
  const requests: RecordedRequest[] = [];
  const fetch: typeof globalThis.fetch = async (input, init = {}) => {
    const request: RecordedRequest = { url: input instanceof Request ? input.url : String(input), method: init.method ?? 'GET', headers: new Headers(init.headers), body: typeof init.body === 'string' ? init.body : undefined, init };
    requests.push(request);
    if (request.headers.get('Authorization') !== basicAuthorization({ username: 'alice', password: 'secret' })) return new Response('', { status: 401 });
    if (request.method === 'GET' || WRITES.has(request.method)) return server.handle(request) ?? new Response(null, { status: 405 });
    return scripted.fetch(input, init);
  };
  const session = new Session({ base: BASE, fetch, xml: nodeXmlParser, cache: memoryCacheProvider(), now: () => Date.parse('2027-01-01T10:00:00Z'), version: '1.2.0' });
  await session.signIn({ username: 'alice', password: 'secret' });
  await session.refresh();
  const occurrences = (): readonly Occurrence[] => session.events?.occurrences({ from: Temporal.PlainDate.from('2027-01-01'), to: Temporal.PlainDate.from('2027-02-01'), timeZone: 'UTC' }) ?? [];
  const shown = (collection = WORK) => occurrences().filter((item) => item.collection === collection && item.uid !== 'mixed').map(({ start, summary }) => `${String(start.day)} ${summary}`);
  const find = (uid: string, day = 5): Occurrence => {
    const found = occurrences().find((item) => item.uid === uid && item.start.day === day);
    if (found === undefined) throw new Error(`No ${uid} on ${String(day)}`);
    return found;
  };
  const change = async (uid: string, day?: number): Promise<EventChange> => {
    const start = await session.startEventChange(find(uid, day));
    if (start.status !== 'ready') throw new Error(start.reason);
    return start.change;
  };
  return { server, session, requests, shown, find, change };
}

function edit(session: Session, change: EventChange, scope: EditScope, fields: Partial<EventDraft>): EventEdit {
  const draft = session.openEvent(change, scope);
  if (draft === undefined) throw new Error('Nothing to edit');
  const { object, uid, original } = change;
  return { base: object, target: { uid, original, scope }, operations: eventOperations(draft, { ...draft, ...fields }), splitUid: 'half' };
}

describe('Session.startEventChange', () => {
  it('gives the cached version, the scopes, and whom a change concerns (R-DATA-25, R-DATA-29, R-PROTO-38)', async () => {
    const { change } = await ready();
    expect(await change('daily', 7)).toMatchObject({ collection: WORK, uid: 'daily', scopes: ['this', 'following', 'all'], role: 'organizer', notified: undefined });
    expect(await change('meeting')).toMatchObject({ scopes: ['all'], role: 'organizer', notified: { as: 'organizer', people: [{ name: 'Bob' }] } });
  });

  it('refuses what cannot be written: a read-only calendar, a task beside, a stale version, an occurrence gone', async () => {
    const { session, server, change, find } = await ready();
    expect(await session.startEventChange(find('theirs'))).toEqual({ status: 'refused', reason: 'read-only' });
    expect(await session.startEventChange(find('mixed'))).toEqual({ status: 'refused', reason: 'foreign' });
    expect(await session.startEventChange({ ...find('daily'), original: 0 })).toEqual({ status: 'refused', reason: 'missing' });
    expect(await session.startEventChange({ ...find('daily'), resource: 'elsewhere' })).toEqual({ status: 'refused', reason: 'missing' });
    server.failGets.push(503);
    const outcome = await session.saveEvent(WORK, edit(session, await change('meeting'), 'all', { summary: 'Written' }));
    expect(outcome).toMatchObject({ status: 'saved', written: { status: 'stale' } });
    // Until the refresh, which the save started, has read it.
    expect(await session.startEventChange(find('meeting'))).toEqual({ status: 'refused', reason: 'stale' });
  });

  it('lets an event be copied where it cannot be written, the copy going elsewhere alone (5.1, R-DATA-22)', async () => {
    const { session, server, requests, shown, find } = await ready();
    const [theirs, mixed] = [server.objects.get(`${HOME}shared/theirs.ics`), server.objects.get(`${HOME}work/mixed.ics`)];
    for (const uid of ['theirs', 'mixed']) {
      const start = await session.startEventChange(find(uid), 'copy');
      if (start.status !== 'ready') throw new Error(start.reason);
      const { object, original } = start.change;
      const draft = session.openEvent(start.change, 'all');
      if (draft === undefined) throw new Error('Nothing to copy');
      const resource = await session.createEvent(OTHER, draft, { object, target: { uid, original, scope: 'all' } });
      expect(server.objects.get(new URL(resource, BASE).pathname)?.text).not.toContain('VTODO');
    }
    expect(shown(OTHER).toSorted()).toEqual(['5 Mixed', '5 Theirs']);
    expect(requests.filter(({ method }) => WRITES.has(method)).map(({ url }) => new URL(url).pathname.startsWith(`${HOME}other/`))).toEqual([true, true]);
    expect([server.objects.get(`${HOME}shared/theirs.ics`), server.objects.get(`${HOME}work/mixed.ics`)]).toEqual([theirs, mixed]);
  });
});

describe('writes of events', () => {
  it('appear in the calendar as the server holds them (R-PROTO-32)', async () => {
    const { session, change, shown } = await ready();
    expect(await session.saveEvent(WORK, edit(session, await change('daily', 7), 'this', { summary: 'Demo' }))).toMatchObject({ status: 'saved' });
    expect(shown()).toEqual(['5 Meeting', '5 Stand-up', '6 Stand-up', '7 Demo', '8 Stand-up', '9 Stand-up', '10 Stand-up']);
  });

  it('show both halves of a split at once (R-DATA-25)', async () => {
    const { session, change, shown, server } = await ready();
    const { revision } = session.state as { revision: number };
    expect(await session.saveEvent(WORK, edit(session, await change('daily', 8), 'following', { summary: 'Review' }))).toMatchObject({ status: 'saved' });
    expect(shown()).toEqual(['5 Meeting', '5 Stand-up', '6 Stand-up', '7 Stand-up', '8 Review', '9 Review', '10 Review']);
    expect(server.objects.get(`${HOME}work/half.ics`)?.text).toContain('PRODID:-//NymphMist');
    expect((session.state as { revision: number }).revision).toBeGreaterThan(revision);
  });

  it('re-create an event deleted meanwhile (R-UX-5)', async () => {
    const { session, server, change, shown } = await ready();
    const mine = edit(session, await change('meeting'), 'all', { summary: 'Kept' });
    server.remove(`${HOME}work/meeting.ics`);
    expect(await session.saveEvent(WORK, mine)).toEqual({ status: 'deleted' });
    expect(await session.recreateEvent(WORK, mine)).toMatchObject({ status: 'saved' });
    expect(shown()).toContain('5 Kept');
  });

  it('create, also as a copy, in calendars that take events only (R-PROTO-30)', async () => {
    const { session, change, shown } = await ready();
    const daily = await change('daily', 8);
    const draft = session.openEvent(daily, 'this');
    if (draft === undefined) throw new Error('No draft');
    const target = { uid: daily.uid, original: daily.original, scope: 'this' } as const;
    const id = await session.createEvent(OTHER, { ...draft, summary: 'Copy' }, { object: daily.object, target });
    expect(id.startsWith(OTHER)).toBe(true);
    expect(shown(OTHER)).toEqual(['8 Copy']);
    for (const collection of [SHARED, TASKS]) await expect(session.createEvent(collection, draft)).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('delete an occurrence, then the event (R-DATA-25, R-UX-7)', async () => {
    const { session, server, change, shown } = await ready();
    expect(await session.deleteEvent(await change('daily', 6), 'this')).toMatchObject({ status: 'saved' });
    expect(shown()).toEqual(['5 Meeting', '5 Stand-up', '7 Stand-up', '8 Stand-up', '9 Stand-up', '10 Stand-up']);
    const seen = await change('daily', 7);
    server.put(`${HOME}work/daily.ics`, calendar(...event('daily', 'Theirs', 'RRULE:FREQ=DAILY;COUNT=2')));
    expect(await session.deleteEvent(seen, 'all')).toMatchObject({ status: 'changed' });
    expect(shown()).toEqual(['5 Meeting', '5 Theirs', '6 Theirs']);
    expect(await session.deleteEvent(await change('daily'), 'all')).toEqual({ status: 'deleted' });
    expect(shown()).toEqual(['5 Meeting']);
  });

  it('move an event to another calendar of the account (R-PROTO-34)', async () => {
    const { session, change, shown } = await ready();
    expect(session.moveTargets(WORK).map(({ url }) => hrefKey(url))).toEqual([OTHER]);
    expect(session.moveTargets(SHARED)).toEqual([]);
    expect(await session.moveEvent(await change('meeting'), OTHER)).toMatchObject({ status: 'moved' });
    expect(shown()).not.toContain('5 Meeting');
    expect(shown(OTHER)).toEqual(['5 Meeting']);
    await expect(session.moveEvent(await change('daily'), SHARED)).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('can be taken back: a move, a deletion, an occurrence, a creation (R-UX-8)', async () => {
    const { session, server, change, shown, find } = await ready();
    const start = shown();
    const taken = async () => {
      const { lastChange } = session;
      if (lastChange === undefined) throw new Error('Nothing to take back');
      return session.undo(lastChange);
    };
    expect(session.lastChange).toBeUndefined();

    const moved = await change('daily', 7);
    const [edit] = session.placeEvent(moved, find('daily', 7), { start: Temporal.PlainDateTime.from('2027-01-12T15:00'), end: Temporal.PlainDateTime.from('2027-01-12T16:00'), allDay: false, timeZone: 'UTC' });
    if (edit === undefined) throw new Error('No edit');
    const { object, uid, original } = moved;
    await session.saveEvent(WORK, { base: object, target: { uid, original, scope: edit.scope }, operations: edit.operations, splitUid: 'half' });
    expect(shown()).toContain('12 Stand-up');
    expect(await taken()).toBe('undone');
    expect(shown()).toEqual(start);
    const text = server.objects.get(`${HOME}work/daily.ics`)?.text;
    expect(text).toContain('LAST-MODIFIED:20270101T100000Z');
    expect(text).toContain('PRODID:-//NymphMist');

    await session.deleteEvent(await change('daily', 8), 'this');
    expect(await taken()).toBe('undone');
    expect(shown()).toEqual(start);
    await session.deleteEvent(await change('daily'), 'all');
    expect(shown()).toEqual(['5 Meeting']);
    expect(await taken()).toBe('undone');
    expect(shown()).toEqual(start);

    const draft = session.openEvent(await change('daily', 8), 'this');
    if (draft === undefined) throw new Error('No draft');
    await session.createEvent(OTHER, { ...draft, summary: 'New' });
    expect(shown(OTHER)).toEqual(['8 New']);
    expect(await taken()).toBe('undone');
    expect(shown(OTHER)).toEqual([]);
  });

  it('are not taken back over what someone wrote since (R-UX-6, R-UX-8)', async () => {
    const { session, server, change, shown, requests } = await ready();
    await session.saveEvent(WORK, edit(session, await change('daily'), 'all', { summary: 'Mine' }));
    const { lastChange } = session;
    server.put(`${HOME}work/daily.ics`, calendar(...event('daily', 'Theirs')));
    const theirs = server.objects.get(`${HOME}work/daily.ics`);
    if (lastChange === undefined) throw new Error('Nothing to take back');
    expect(await session.undo(lastChange)).toBe('changed');
    expect(requests.findLast(({ method }) => WRITES.has(method))?.headers.get('If-Match')).toBe(lastChange.after?.etag);
    expect(server.objects.get(`${HOME}work/daily.ics`)).toEqual(theirs);
    await session.refresh();
    expect(shown()).toEqual(['5 Meeting', '5 Theirs']);

    await session.deleteEvent(await change('daily'), 'all');
    const deletion = session.lastChange;
    server.put(`${HOME}work/daily.ics`, calendar(...event('daily', 'Again')));
    if (deletion === undefined) throw new Error('Nothing to take back');
    expect(await session.undo(deletion)).toBe('changed');
    expect(server.objects.get(`${HOME}work/daily.ics`)?.text).toContain('Again');
  });

  it('are not offered to be taken back when it takes more than one resource, someone else, or a guess (R-UX-8)', async () => {
    const { session, server, change } = await ready();
    // A series split in two.
    await session.saveEvent(WORK, edit(session, await change('daily', 8), 'following', { summary: 'Review' }));
    expect(session.lastChange).toBeUndefined();
    // Someone else's change merged into it.
    const mine = edit(session, await change('daily', 5), 'all', { summary: 'Mine' });
    const text = server.objects.get(`${HOME}work/daily.ics`)?.text ?? '';
    server.put(`${HOME}work/daily.ics`, text.replace('SUMMARY:', 'LOCATION:Theirs\r\nSUMMARY:'));
    expect(await session.saveEvent(WORK, mine)).toMatchObject({ status: 'saved', merged: true });
    expect(session.lastChange).toBeUndefined();
    // A server that has told the people invited of it.
    await session.saveEvent(WORK, edit(session, await change('meeting'), 'all', { summary: 'Told' }));
    expect(session.lastChange).toBeUndefined();
    // Written, but what the server holds is not known.
    server.failGets.push(503);
    await session.saveEvent(WORK, edit(session, await change('daily', 5), 'all', { summary: 'Unread' }));
    expect(session.lastChange).toBeUndefined();
    // Moved elsewhere.
    await session.moveEvent(await change('meeting'), OTHER);
    expect(session.lastChange).toBeUndefined();
  });

  it('ask once whether the server sends invitations (R-PROTO-38)', async () => {
    const { session, requests } = await ready();
    expect(await Promise.all([session.schedules(), session.schedules()])).toEqual([true, true]);
    expect(requests.filter(({ method }) => method === 'OPTIONS')).toHaveLength(1);
  });
});
