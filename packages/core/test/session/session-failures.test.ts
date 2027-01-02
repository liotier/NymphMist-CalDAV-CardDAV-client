// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What goes wrong on this side of the network keeps nobody from anything:
// a subscriber that throws (R-ARCH-5), a browser that does not take the local
// copy (R-ARCH-7), a write during a long refresh, and the tabs that follow it
// (R-PROTO-32, R-ARCH-8). The host hears of it (R-SEC-41).

import { describe, expect, it, vi } from 'vitest';
import {
  editOperations,
  hrefKey,
  Session,
  type ContactEdit,
  type ContactEditing,
  type Diagnostic,
  type SessionOptions,
  type SessionState,
  type SignedIn,
} from '../../src/index.js';
import { addressBooks, BASE, card, ORIGIN, PASSWORD } from '../support/address-books.js';
import { fakeTabs } from '../support/fake-tabs.js';
import { nodeXmlParser } from '../support/node-xml.js';
import { watchedCache } from '../support/watched-cache.js';

const ALICE = { username: 'alice', password: PASSWORD };
const book = (name: string) => hrefKey(`${ORIGIN}/dav/alice/${name}/`);
const [CONTACTS, SHARED, WORK] = [book('contacts'), book('shared'), book('work')];
const PATH = '/dav/alice/contacts/ada.vcf';
const ADA = hrefKey(`${ORIGIN}${PATH}`);

function setUp(options: Partial<SessionOptions> = {}) {
  const world = addressBooks();
  const diagnostics: Diagnostic[] = [];
  const open = (more: Partial<SessionOptions> = {}) =>
    new Session({ base: BASE, fetch: world.fetch, xml: nodeXmlParser, onDiagnostic: (diagnostic) => diagnostics.push(diagnostic), ...options, ...more });
  return { ...world, diagnostics, open, session: open() };
}

function signedIn(state: SessionState): SignedIn {
  if (state.status !== 'signed-in') throw new Error(`expected signed-in, got ${state.status}`);
  return state;
}

async function editing(session: Session): Promise<ContactEditing> {
  const start = await session.startEdit(ADA);
  if (start.status !== 'editable') throw new Error(`refused: ${start.reason}`);
  return start.editing;
}

function noting({ object, items }: ContactEditing, text: string): ContactEdit {
  return { base: object, operations: editOperations(items, items.map((item) => (item.property === 'NOTE' ? { ...item, parts: [[text]] } : item))) };
}

/** Holds the answers to some requests until `release` is called. */
function held(fetch: typeof globalThis.fetch, which: (method: string, path: string) => boolean) {
  const gate = Promise.withResolvers<undefined>();
  const waiting: string[] = [];
  const on = { value: false };
  const slow: typeof globalThis.fetch = async (input, init) => {
    const response = await fetch(input, init);
    const [method, path] = [init?.method ?? 'GET', new URL(input instanceof Request ? input.url : String(input)).pathname];
    if (on.value && which(method, path)) {
      waiting.push(`${method} ${path}`);
      await gate.promise;
    }
    return response;
  };
  return { fetch: slow, waiting, hold: () => { on.value = true; }, release: () => { on.value = false; gate.resolve(undefined); } };
}

describe('A subscriber that throws (R-ARCH-5)', () => {
  it('keeps neither the sign-in, nor the refresh, nor the other subscribers from going on', async () => {
    const { session, diagnostics } = setUp();
    const heard: string[] = [];
    session.subscribe((state) => {
      if (state.status === 'signed-in') throw new TypeError('a defect of the host');
    });
    session.subscribe((state) => heard.push(state.status));
    expect((await session.signIn(ALICE)).status).toBe('signed-in');
    await session.refresh();
    expect(signedIn(session.state).sync.lastSuccess).toBeDefined();
    expect(session.contacts?.get(ADA)).toBeDefined();
    expect(heard.slice(0, 2)).toEqual(['signing-in', 'signed-in']);
    expect(diagnostics[0]).toMatchObject({ during: 'listener', error: { kind: 'internal', message: 'TypeError: a defect of the host' } });
  });

  it('is an uncaught error, as an event listener is, for a host that asks for no diagnostics', () => {
    const { open } = setUp();
    const later = vi.spyOn(globalThis, 'queueMicrotask').mockImplementation(() => undefined);
    try {
      const session = new Session({ base: BASE, fetch: () => Promise.reject(new TypeError('offline')), xml: nodeXmlParser });
      session.subscribe(() => {
        throw new TypeError('a defect of the host');
      });
      session.signOut();
      expect(later).toHaveBeenCalledOnce();
      expect(later.mock.calls[0]?.[0]).toThrow('a defect of the host');
      expect(open().state).toEqual({ status: 'signed-out' });
    } finally {
      later.mockRestore();
    }
  });

  it('hears every state in order, also those that another subscriber makes as it hears of one', async () => {
    const { session } = setUp();
    const heard: string[] = [];
    session.subscribe((state) => {
      if (state.status === 'signed-in') session.signOut();
    });
    session.subscribe((state) => heard.push(state.status));
    await session.signIn(ALICE);
    expect(heard).toEqual(['signing-in', 'signed-in', 'signed-out']);
    expect(session.state.status).toBe('signed-out');
  });
});

describe('A browser that does not take the local copy (R-ARCH-7)', () => {
  it('signs in when nothing can be read from it, and says so to the host', async () => {
    const cache = watchedCache();
    cache.refused.add('preference').add('setPreference');
    const { session, diagnostics } = setUp({ cache: cache.provider });
    expect((await session.signIn(ALICE)).status).toBe('signed-in');
    await session.refresh();
    expect(session.contacts?.get(ADA)).toBeDefined();
    expect(diagnostics.length).toBeGreaterThan(0);
    expect(new Set(diagnostics.map(({ during, error }) => `${during} ${error.kind}`))).toEqual(new Set(['cache storage']));
  });

  it('takes the choices of the user for this tab', async () => {
    const cache = watchedCache();
    const { session } = setUp({ cache: cache.provider });
    await session.signIn(ALICE);
    await session.refresh();
    cache.refused.add('setPreference');
    await session.setContactPreferences({ nameOrder: 'family-first' });
    await session.setApplicationPreferences({ reminders: 'none' });
    await session.setShown([CONTACTS]);
    await session.dismissReminders([{ id: 'one', at: Date.now() }]);
    expect(signedIn(session.state)).toMatchObject({ contactPreferences: { nameOrder: 'family-first' }, applicationPreferences: { reminders: 'none' }, shown: new Set([CONTACTS]) });
    expect(signedIn(session.state).dismissedReminders.has('one')).toBe(true);
  });

  it('tells a refresh that could not be kept apart from a fault of the server (7.4)', async () => {
    const cache = watchedCache();
    const { session, server } = setUp({ cache: cache.provider });
    await session.signIn(ALICE);
    await session.refresh();
    cache.refused.add('apply');
    server.put(PATH, card('ada', 'Ada King'));
    await session.refresh();
    expect(signedIn(session.state).sync).toMatchObject({ error: { kind: 'storage' }, failed: [] });
  });

  it('holds what the server took for written, and lets the next edit start from it (R-PROTO-32)', async () => {
    const cache = watchedCache();
    const { session, server, diagnostics } = setUp({ cache: cache.provider });
    await session.signIn(ALICE);
    await session.refresh();
    cache.refused.add('apply');
    const edit = await editing(session);
    expect(await session.saveContact(CONTACTS, noting(edit, 'Mathematician'))).toMatchObject({ status: 'saved', merged: false });
    await vi.waitFor(() => {
      expect(diagnostics).toMatchObject([{ during: 'cache', error: { kind: 'storage' } }]);
    });
    const again = await editing(session);
    expect(again.object.etag).toBe(server.objects.get(PATH)?.etag);
    expect(await session.saveContact(CONTACTS, noting(again, 'Countess'))).toMatchObject({ status: 'saved', merged: false });
    // Once the browser takes it again, a refresh brings what someone else has written since.
    cache.refused.clear();
    server.put(PATH, card('ada', 'Ada King'));
    await session.refresh();
    expect((await session.contact(ADA))?.contact?.formattedName).toBe('Ada King');
  });

  it('keeps the report of an action on several contacts (R-PROTO-45)', async () => {
    const cache = watchedCache();
    const { session, server } = setUp({ cache: cache.provider });
    await session.signIn(ALICE);
    await session.refresh();
    cache.refused.add('apply');
    const old = hrefKey(`${ORIGIN}/dav/alice/contacts/old.vcf`);
    const report = await session.deleteContacts([ADA, old]);
    expect(report).toMatchObject({ done: [ADA, old], left: [], untried: [], ended: undefined });
    expect(session.contacts?.get(ADA)).toBeUndefined();
    expect(report.change && (await session.undo(report.change))).toBe('undone');
    expect(server.objects.has(PATH)).toBe(true);
    expect(session.contacts?.get(ADA)).toBeDefined();
  });
});

describe('A write during a refresh (R-PROTO-32, R-ARCH-8)', () => {
  /** A session whose refresh has read the contacts, and waits for the answer of the address book after them. */
  async function midway(answers: (method: string, path: string) => boolean, change: (server: ReturnType<typeof addressBooks>['server']) => void = () => undefined) {
    const cache = watchedCache();
    const world = addressBooks();
    const slow = held(world.fetch, answers);
    const session = new Session({ base: BASE, fetch: slow.fetch, xml: nodeXmlParser, cache: cache.provider });
    await session.signIn(ALICE);
    await session.refresh();
    change(world.server);
    slow.hold();
    const refreshed = session.refresh();
    await vi.waitFor(() => {
      expect(slow.waiting).toHaveLength(1);
    });
    return { ...world, cache, session, refreshed, release: slow.release, kept: async () => (await cache.provider.open(new URL(BASE), 'alice')).object(CONTACTS, ADA) };
  }

  it('ends as soon as the server has it, and is seen at once', async () => {
    const { session, server, refreshed, release, kept } = await midway((method, path) => method === 'PROPFIND' && path.endsWith('/shared/'), (objects) => {
      objects.put('/dav/alice/shared/bob.vcf', card('bob', 'Robert'));
    });
    const edit = await editing(session);
    const { revision } = signedIn(session.state);
    expect(await session.saveContact(CONTACTS, noting(edit, 'Mathematician'))).toMatchObject({ status: 'saved' });
    expect(signedIn(session.state).sync.running).toBe(true);
    expect(signedIn(session.state).revision).toBe(revision + 1);
    expect((await session.contact(ADA))?.contact?.fields.find(({ property }) => property === 'NOTE')?.text).toBe('Mathematician');
    // The next edit starts from it, and the cache has it after the refresh.
    expect((await editing(session)).object.etag).toBe(server.objects.get(PATH)?.etag);
    expect((await kept())?.etag).toBe(edit.object.etag);
    release();
    await refreshed;
    await vi.waitFor(async () => {
      expect((await kept())?.etag).toBe(server.objects.get(PATH)?.etag);
    });
  });

  it('is not hidden by the version that the refresh had read before it', async () => {
    const { session, server, refreshed, release, kept } = await midway((method, path) => method === 'REPORT' && path.endsWith('/contacts/'), (objects) => {
      objects.put(PATH, card('ada', 'Ada King'));
    });
    // Read anew before it is deleted, as the editor does when it is told of the change.
    const current = { url: `${ORIGIN}${PATH}`, etag: server.objects.get(PATH)?.etag ?? '', text: server.objects.get(PATH)?.text ?? '' };
    expect(await session.deleteContact(CONTACTS, current)).toMatchObject({ status: 'deleted' });
    release();
    await refreshed;
    expect(session.contacts?.get(ADA)).toBeUndefined();
    await vi.waitFor(async () => {
      expect(await kept()).toBeUndefined();
    });
    expect(server.objects.has(PATH)).toBe(false);
  });

  it('gives way to what someone else wrote after it and the refresh brought, once another refresh has compared them', async () => {
    const { session, server, refreshed, release } = await midway((method, path) => method === 'PROPFIND' && path.endsWith('/contacts/'), (objects) => {
      objects.put(PATH, card('ada', 'Ada King'));
    });
    const outcome = await session.saveContact(CONTACTS, noting(await editing(session), 'Mathematician'));
    expect(outcome).toMatchObject({ status: 'saved', merged: true });
    server.put(PATH, card('ada', 'Ada, Countess of Lovelace'));
    release();
    await refreshed;
    await vi.waitFor(() => {
      expect(session.contacts?.get(ADA)?.formattedName).toBe('Ada, Countess of Lovelace');
    });
  });
});

describe('What other tabs hear (R-ARCH-8)', () => {
  /** Two tabs of one account; the first may lose its connection when it comes to the address book "shared". */
  async function pair() {
    const tabs = fakeTabs();
    const world = addressBooks();
    for (let i = 0; i < 40; i += 1) world.server.put(`/dav/alice/contacts/p${String(i)}.vcf`, card(`p${String(i)}`, `Person ${String(i)}`));
    const { provider, calls } = watchedCache();
    const cut = { value: false };
    const first: typeof globalThis.fetch = (input, init) =>
      cut.value && new URL(input instanceof Request ? input.url : input).pathname.endsWith('/shared/') ? Promise.reject(new TypeError('offline')) : world.fetch(input, init);
    const open = async (fetch: typeof globalThis.fetch) => {
      const session = new Session({ base: BASE, fetch, xml: nodeXmlParser, cache: provider, tabs: tabs.tab() });
      await session.signIn(ALICE);
      await session.refresh();
      return session;
    };
    const [one, two] = [await open(first), await open(world.fetch)];
    await new Promise((resolve) => setTimeout(resolve, 20));
    calls.length = 0;
    tabs.announced.length = 0;
    const { name } = await provider.open(new URL(BASE), 'alice');
    return { ...world, tabs, cut, one, two, name, calls, read: () => calls.filter((call) => call.startsWith('objects ')) };
  }

  it('is which collections changed: they read no other', async () => {
    const { one, two, tabs, name, read } = await pair();
    await one.saveContact(CONTACTS, noting(await editing(one), 'Mathematician'));
    await vi.waitFor(() => {
      expect(two.contacts?.get(ADA)?.etag).toBe(one.contacts?.get(ADA)?.etag);
    });
    expect(tabs.announced).toEqual([{ type: 'changed', cache: name, collections: [CONTACTS] }]);
    expect(read()).toEqual([`objects ${CONTACTS}`]);
  });

  it('is which preferences changed: they read no collection', async () => {
    const { one, two, read } = await pair();
    await one.setContactPreferences({ nameOrder: 'family-first' });
    await vi.waitFor(() => {
      expect(signedIn(two.state).contactPreferences.nameOrder).toBe('family-first');
    });
    expect(read()).toEqual([]);
  });

  it('is read once for all that was written meanwhile, however many writes it was', async () => {
    const { one, two, tabs, read } = await pair();
    const ids = Array.from({ length: 40 }, (_, i) => hrefKey(`${ORIGIN}/dav/alice/contacts/p${String(i)}.vcf`));
    for (const id of ids) {
      const start = await one.startChange(id);
      if (start.status !== 'ready') throw new Error(start.reason);
      await one.deleteContact(CONTACTS, start.object);
    }
    await vi.waitFor(
      () => {
        expect(ids.filter((id) => two.contacts?.get(id) !== undefined)).toEqual([]);
      },
      { timeout: 3000 },
    );
    expect(two.contacts?.get(ADA)).toBeDefined();
    expect(tabs.announced).toHaveLength(40);
    // At once for the first, then for all the others.
    expect(read().length).toBeLessThanOrEqual(2);
  });

  it('may come from an earlier version, which does not say what changed: they read it all', async () => {
    const { tabs, name, read } = await pair();
    tabs.tab().announce({ type: 'changed', cache: name });
    await vi.waitFor(() => {
      expect(new Set(read())).toEqual(new Set([CONTACTS, SHARED, WORK].map((collection) => `objects ${collection}`)));
    });
  });

  it('is also what a refresh had changed when it was cut short', async () => {
    const { one, two, server, cut } = await pair();
    server.put(PATH, card('ada', 'Ada King'));
    server.put('/dav/alice/shared/bob.vcf', card('bob', 'Robert'));
    cut.value = true;
    await one.refresh();
    expect(signedIn(one.state).sync.error?.kind).toBe('network');
    await vi.waitFor(() => {
      expect(two.contacts?.get(ADA)?.formattedName).toBe('Ada King');
    });
  });
});
