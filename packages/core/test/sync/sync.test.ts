// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { describe, expect, it, vi } from 'vitest';
import {
  DavError,
  DavTransport,
  hrefKey,
  MemoryStore,
  needsSync,
  refresh,
  syncCollection,
  type CollectionInfo,
  type StoreChange,
} from '../../src/index.js';
import { untilAborted } from '../support/fake-fetch.js';
import { gone, ms, ok, requestedHrefs, routes, type Route } from '../support/routes.js';
import { nodeXmlParser } from '../support/node-xml.js';

const BASE = 'https://dav.example.org/dav/';
const BOOK = '/dav/alice/book/';
const BOOK_URL = `https://dav.example.org${BOOK}`;

function transport(table: Readonly<Record<string, Route>>, timeoutMs?: number) {
  const fake = routes(table);
  const dav = new DavTransport({
    base: BASE,
    credentials: { username: 'alice', password: 'x' },
    fetch: fake.fetch,
    xml: nodeXmlParser,
    diagnoseCors: false,
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
  });
  return { dav, requests: fake.requests };
}

function book(overrides: Partial<CollectionInfo> = {}): CollectionInfo {
  return {
    url: new URL(BOOK_URL),
    kind: 'addressbook',
    displayName: 'Book',
    description: undefined,
    color: undefined,
    order: undefined,
    components: undefined,
    eventCalendar: false,
    addressData: [],
    privileges: undefined,
    busyOnly: false,
    readOnly: false,
    syncToken: 'server-token',
    ctag: 'ctag',
    syncCollection: true,
    maxResourceSize: undefined,
    timezone: undefined,
    ...overrides,
  };
}

const card = (name: string, version = '1') => `BEGIN:VCARD\nVERSION:4.0\nUID:${name}\nFN:${name} ${version}\nEND:VCARD\n`;
const etag = (name: string, version = '1') => `"${name}-${version}"`;

/** A multiget route answering from a map of resource name to version. */
function multiget(versions: Readonly<Record<string, string>>): Route {
  return (request) =>
    ms(
      requestedHrefs(request)
        .map((href) => {
          const name = href.split('/').pop()?.replace('.vcf', '') ?? '';
          const version = versions[name];
          return version === undefined
            ? gone(href)
            : ok(href, `<d:getetag>${etag(name, version)}</d:getetag><card:address-data>${card(name, version)}</card:address-data>`);
        })
        .join(''),
    );
}

const isSync = (request: { body: string | undefined }) => request.body?.includes('sync-collection') === true;
const tokenOf = (request: { body: string | undefined }) => /<d:sync-token>([^<]*)<\/d:sync-token>/u.exec(request.body ?? '')?.[1] ?? '';

async function contents(store: MemoryStore): Promise<Record<string, string>> {
  const objects = await store.objects(hrefKey(BOOK_URL));
  return Object.fromEntries([...objects.values()].map((o) => [(new URL(o.url).pathname.split('/').pop() ?? '').replace('.vcf', ''), o.etag]));
}

describe('needsSync (R-PROTO-22)', () => {
  it.each([
    ['never synchronised', book(), undefined, true],
    ['same sync token', book({ syncToken: 't' }), { syncToken: 't', ctag: 'old' }, false],
    ['other sync token', book({ syncToken: 't2' }), { syncToken: 't', ctag: 'ctag' }, true],
    ['same ctag, no token stored', book({ syncToken: 't' }), { syncToken: undefined, ctag: 'ctag' }, false],
    ['other ctag', book({ syncToken: undefined, ctag: 'c2' }), { syncToken: undefined, ctag: 'c1' }, true],
    ['neither token nor ctag', book({ syncToken: undefined, ctag: undefined }), { syncToken: undefined, ctag: undefined }, true],
  ] as const)('%s', (_label, collection, state, expected) => {
    expect(needsSync(collection, state)).toBe(expected);
  });
});

describe('sync-collection (3.4 steps 1, 2 and 4)', () => {
  it('follows a truncated response with the new token, and the last word on a member wins (RFC 6578 section 3.6)', async () => {
    const { dav, requests } = transport({
      [`REPORT ${BOOK}`]: (request) => {
        if (isSync(request)) {
          return tokenOf(request) === ''
            ? ms(
                ok(`${BOOK}a.vcf`, `<d:getetag>${etag('a')}</d:getetag>`) +
                  ok(`${BOOK}b.vcf`, `<d:getetag>${etag('b')}</d:getetag>`) +
                  gone(BOOK, 507),
                'round-1',
              )
            : ms(gone(`${BOOK}b.vcf`) + ok(`${BOOK}c.vcf`, `<d:getetag>${etag('c')}</d:getetag>`), 'round-2');
        }
        return multiget({ a: '1', c: '1' })(request, undefined);
      },
    });
    const store = new MemoryStore();
    const result = await syncCollection(dav, store, book());
    expect(result).toMatchObject({ method: 'sync-collection', fetched: 2, removed: 0, tokenReset: false, incomplete: false });
    expect(await contents(store)).toEqual({ a: etag('a'), c: etag('c') });
    expect((await store.state(hrefKey(BOOK_URL)))?.syncToken).toBe('round-2');
    expect(requests.filter(isSync).map(tokenOf)).toEqual(['', 'round-1']);
  });

  it('fetches only members whose ETag changed, and removes those reported gone', async () => {
    const store = new MemoryStore();
    const key = hrefKey(BOOK_URL);
    await store.apply(key, {
      upserts: ['a', 'b', 'c'].map((name) => ({ url: `${BOOK_URL}${name}.vcf`, etag: etag(name), text: card(name) })),
      state: { syncToken: 'known', ctag: 'old' },
    });
    const { dav, requests } = transport({
      [`REPORT ${BOOK}`]: (request) =>
        isSync(request)
          ? ms(
              ok(`${BOOK}a.vcf`, `<d:getetag>${etag('a')}</d:getetag>`) +
                ok(`${BOOK}b.vcf`, `<d:getetag>${etag('b', '2')}</d:getetag>`) +
                gone(`${BOOK}c.vcf`) +
                gone(`${BOOK}never-known.vcf`),
              'next',
            )
          : multiget({ b: '2' })(request, undefined),
    });
    const compared = vi.spyOn(store, 'etags');
    const result = await syncCollection(dav, store, book({ syncToken: 'next' }));
    expect(result).toMatchObject({ fetched: 1, removed: 1, tokenReset: false });
    expect(await contents(store)).toEqual({ a: etag('a'), b: etag('b', '2') });
    // The store reads a record whole, photo included: it is asked for the members reported, and for no other.
    expect(compared.mock.calls).toEqual([[key, ['a', 'b', 'c', 'never-known'].map((name) => hrefKey(`${BOOK_URL}${name}.vcf`))]]);
    expect(requestedHrefs(requests[1] ?? { url: '', method: '', headers: new Headers(), body: undefined, init: {} })).toEqual([`${BOOK}b.vcf`]);
  });

  it.each([403, 409, 400, 412])('forgets a token the server answers %i to, and starts again from nothing (3.4 step 2)', async (code) => {
    const store = new MemoryStore();
    const key = hrefKey(BOOK_URL);
    await store.apply(key, {
      upserts: [
        { url: `${BOOK_URL}a.vcf`, etag: etag('a'), text: card('a') },
        { url: `${BOOK_URL}stale.vcf`, etag: '"stale"', text: card('stale') },
      ],
      state: { syncToken: 'forgotten', ctag: undefined },
    });
    const { dav, requests } = transport({
      [`REPORT ${BOOK}`]: (request) => {
        if (!isSync(request)) {
          return multiget({ b: '1' })(request, undefined);
        }
        return tokenOf(request) === 'forgotten'
          ? new Response('<d:error xmlns:d="DAV:"><d:valid-sync-token/></d:error>', { status: code })
          : ms(ok(`${BOOK}a.vcf`, `<d:getetag>${etag('a')}</d:getetag>`) + ok(`${BOOK}b.vcf`, `<d:getetag>${etag('b')}</d:getetag>`), 'fresh');
      },
    });
    const result = await syncCollection(dav, store, book());
    expect(result).toMatchObject({ method: 'sync-collection', tokenReset: true, fetched: 1, removed: 1 });
    expect(await contents(store)).toEqual({ a: etag('a'), b: etag('b') });
    expect(requests.filter(isSync).map(tokenOf)).toEqual(['forgotten', '']);
  });

  it('falls back to the ETag listing when the server refuses sync-collection outright', async () => {
    const { dav } = transport({
      [`REPORT ${BOOK}`]: (request) => (isSync(request) ? new Response('', { status: 501 }) : multiget({ a: '1' })(request, undefined)),
      [`PROPFIND ${BOOK}`]: () =>
        ms(
          ok(BOOK, `<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype>`) +
            ok(`${BOOK}a.vcf`, `<d:getetag>${etag('a')}</d:getetag><d:resourcetype/>`) +
            ok(`${BOOK}sub/`, `<d:resourcetype><d:collection/></d:resourcetype>`),
        ),
    });
    const store = new MemoryStore();
    const result = await syncCollection(dav, store, book());
    expect(result).toMatchObject({ method: 'etag-listing', fetched: 1 });
    expect(await store.state(hrefKey(BOOK_URL))).toEqual({ syncToken: undefined, ctag: 'ctag' });
  });

  it.each([
    [401, 'unauthorized'],
    [408, 'unexpected-status'],
    [429, 'unexpected-status'],
    [500, 'server-error'],
  ])('reports a %i as an error, not as a forgotten token', async (code, kind) => {
    const store = new MemoryStore();
    await store.apply(hrefKey(BOOK_URL), { state: { syncToken: 'known', ctag: undefined } });
    const { dav } = transport({ [`REPORT ${BOOK}`]: () => new Response('', { status: code }) });
    const error = await syncCollection(dav, store, book()).catch((e: unknown) => e);
    expect((error as DavError).kind).toBe(kind);
    expect((await store.state(hrefKey(BOOK_URL)))?.syncToken).toBe('known');
  });

  it('refuses a multistatus without sync token, and a truncation that makes no progress', async () => {
    const without = transport({ [`REPORT ${BOOK}`]: () => ms(ok(`${BOOK}a.vcf`, '<d:getetag>"a"</d:getetag>')) });
    expect(((await syncCollection(without.dav, new MemoryStore(), book()).catch((e: unknown) => e)) as DavError).kind).toBe('unexpected-response');
    const stuck = transport({ [`REPORT ${BOOK}`]: (request) => ms(gone(BOOK, 507), tokenOf(request) === '' ? 'same' : 'same') });
    expect(((await syncCollection(stuck.dav, new MemoryStore(), book()).catch((e: unknown) => e)) as DavError).kind).toBe('unexpected-response');
  });
});

describe('fetching content (3.4 step 4)', () => {
  const listing = (names: readonly string[]): Route => () =>
    ms(names.map((name) => ok(`${BOOK}${name}.vcf`, `<d:getetag>${etag(name)}</d:getetag>`)).join(''), 'token');

  it('asks for members in batches of the configured size', async () => {
    const names = ['a', 'b', 'c', 'd', 'e'];
    const { dav, requests } = transport({
      [`REPORT ${BOOK}`]: (request) => (isSync(request) ? listing(names)(request, undefined) : multiget(Object.fromEntries(names.map((n) => [n, '1'])))(request, undefined)),
    });
    const store = new MemoryStore();
    await syncCollection(dav, store, book(), { batchSize: 2 });
    expect(requests.filter((r) => !isSync(r)).map((r) => requestedHrefs(r).length)).toEqual([2, 2, 1]);
    expect(Object.keys(await contents(store)).sort()).toEqual(names);
  });

  it.each([
    ['advertises 4.0', [{ contentType: 'text/vcard', version: '3.0' }, { contentType: 'text/vcard', version: '4.0' }], 'version="4.0"'],
    ['advertises 3.0 only', [{ contentType: 'text/vcard', version: '3.0' }], undefined],
    ['advertises nothing', [], undefined],
  ] as const)('asks for vCard 4.0 when the address book %s (R-DATA-10, ADR 0016)', async (_label, addressData, expected) => {
    const { dav, requests } = transport({
      [`REPORT ${BOOK}`]: (request) => (isSync(request) ? listing(['a'])(request, undefined) : multiget({ a: '1' })(request, undefined)),
    });
    await syncCollection(dav, new MemoryStore(), book({ addressData }));
    const body = requests.find((r) => !isSync(r))?.body ?? '';
    const data = /<card:address-data[^>]*\/>/u.exec(body)?.[0] ?? '';
    expect(data).not.toBe('');
    if (expected === undefined) expect(data).toBe('<card:address-data/>');
    else expect(data).toContain(expected);
  });

  it('sends the next report while the previous answer is stored, and stores the answers in order (3.4 step 4)', async () => {
    const names = ['a', 'b', 'c', 'd', 'e'];
    const { dav, requests } = transport({
      [`REPORT ${BOOK}`]: (request) => (isSync(request) ? listing(names)(request, undefined) : multiget(Object.fromEntries(names.map((n) => [n, '1'])))(request, undefined)),
    });
    const sentWhenStored: number[] = [];
    const stored: string[][] = [];
    class SlowStore extends MemoryStore {
      override async apply(collection: string, change: StoreChange): Promise<void> {
        // Let the request ahead reach the server before this answer is stored.
        await new Promise((resolve) => setTimeout(resolve, 5));
        sentWhenStored.push(requests.filter((r) => !isSync(r)).length);
        stored.push((change.upserts ?? []).map((object) => object.url.split('/').pop() ?? ''));
        return super.apply(collection, change);
      }
    }
    await syncCollection(dav, new SlowStore(), book(), { batchSize: 2 });
    expect(stored.filter((batch) => batch.length > 0)).toEqual([
      ['a.vcf', 'b.vcf'],
      ['c.vcf', 'd.vcf'],
      ['e.vcf'],
    ]);
    // While the first batch was stored, the second had been asked for, and the third during the second.
    expect(sentWhenStored.slice(0, 3)).toEqual([2, 3, 3]);
  });

  it('aborts the report ahead when the synchronisation stops', async () => {
    const names = ['a', 'b', 'c', 'd'];
    let abortedAhead = false;
    const { dav } = transport({
      [`REPORT ${BOOK}`]: async (request, signal) => {
        if (isSync(request)) return listing(names)(request, signal);
        if (requestedHrefs(request).some((href) => href.endsWith('c.vcf'))) {
          try {
            return await untilAborted(signal);
          } finally {
            abortedAhead = signal?.aborted === true;
          }
        }
        return multiget(Object.fromEntries(names.map((n) => [n, '1'])))(request, signal);
      },
    });
    const stopped = new Error('stop');
    const error = await syncCollection(dav, new MemoryStore(), book(), {
      batchSize: 2,
      onChange: () => {
        throw stopped;
      },
    }).catch((e: unknown) => e);
    expect(error).toBe(stopped);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(abortedAhead).toBe(true);
  });

  it('halves the batch after a timeout and carries on', async () => {
    const names = ['a', 'b', 'c', 'd'];
    const { dav, requests } = transport(
      {
        [`REPORT ${BOOK}`]: (request, signal) => {
          if (isSync(request)) return listing(names)(request, signal);
          return requestedHrefs(request).length > 1 ? untilAborted(signal) : multiget(Object.fromEntries(names.map((n) => [n, '1'])))(request, signal);
        },
      },
      40,
    );
    const store = new MemoryStore();
    const result = await syncCollection(dav, store, book(), { batchSize: 4 });
    expect(result.fetched).toBe(4);
    expect(requests.filter((r) => !isSync(r)).map((r) => requestedHrefs(r).length)).toEqual([4, 2, 1, 1, 1, 1]);
  });

  it('keeps the previous state when the server leaves members out, so that they are asked for again', async () => {
    const store = new MemoryStore();
    await store.apply(hrefKey(BOOK_URL), { state: { syncToken: 'old', ctag: 'old' } });
    const { dav } = transport({
      [`REPORT ${BOOK}`]: (request) => (isSync(request) ? listing(['a', 'b'])(request, undefined) : multiget({ a: '1', b: '1' })(request, undefined)),
    });
    const silent = transport({
      [`REPORT ${BOOK}`]: (request) => (isSync(request) ? listing(['a', 'b'])(request, undefined) : ms(ok(`${BOOK}a.vcf`, `<d:getetag>${etag('a')}</d:getetag><card:address-data>${card('a')}</card:address-data>`))),
    });
    const partial = await syncCollection(silent.dav, store, book({ syncToken: 'token' }));
    expect(partial).toMatchObject({ fetched: 1, incomplete: true });
    expect(await store.state(hrefKey(BOOK_URL))).toEqual({ syncToken: 'old', ctag: 'old' });
    const complete = await syncCollection(dav, store, book({ syncToken: 'token' }));
    expect(complete).toMatchObject({ fetched: 1, incomplete: false });
    expect(Object.keys(await contents(store)).sort()).toEqual(['a', 'b']);
  });

  it('removes a member that disappeared between listing and fetch', async () => {
    const store = new MemoryStore();
    await store.apply(hrefKey(BOOK_URL), { upserts: [{ url: `${BOOK_URL}a.vcf`, etag: '"old"', text: card('a', 'old') }] });
    const { dav } = transport({
      [`REPORT ${BOOK}`]: (request) => (isSync(request) ? listing(['a'])(request, undefined) : multiget({})(request, undefined)),
    });
    const result = await syncCollection(dav, store, book());
    expect(result).toMatchObject({ fetched: 0, removed: 1, incomplete: false });
    expect(await contents(store)).toEqual({});
  });
});

describe('refresh (R-PROTO-22)', () => {
  it('forgets collections that left the home set, and only those', async () => {
    const store = new MemoryStore();
    await store.apply('https://dav.example.org/dav/alice/old', { state: { syncToken: 't', ctag: undefined } });
    await store.apply('https://dav.example.org/dav/other/kept', { state: { syncToken: 't', ctag: undefined } });
    const { dav } = transport({ 'PROPFIND /dav/alice/': () => ms(ok('/dav/alice/', '<d:resourcetype><d:collection/></d:resourcetype>')) });
    const result = await refresh(dav, store, [new URL('https://dav.example.org/dav/alice/')]);
    expect(result.forgotten).toEqual(['https://dav.example.org/dav/alice/old']);
    expect(await store.collections()).toEqual(['https://dav.example.org/dav/other/kept']);
  });

  const BOOKS = ['a', 'b', 'c'];
  /** Three address books, some of which answer something else than their content. */
  const books = (answers: Readonly<Record<string, () => Response | Promise<Response>>>) =>
    transport({
      'PROPFIND /dav/alice/': () => ms(BOOKS.map((name) => ok(`/dav/alice/${name}/`, '<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><cs:getctag>1</cs:getctag>')).join('')),
      ...Object.fromEntries(BOOKS.map((name) => [`PROPFIND /dav/alice/${name}/`, answers[name] ?? (() => ms(''))])),
    });
  const HOME = [new URL('https://dav.example.org/dav/alice/')];

  it('goes on with the others when one collection fails, and says which', async () => {
    const { dav } = books({ a: () => new Response('', { status: 500 }) });
    const store = new MemoryStore();
    const result = await refresh(dav, store, HOME);
    expect(result.results.map((r) => r.collection)).toEqual(['https://dav.example.org/dav/alice/b', 'https://dav.example.org/dav/alice/c']);
    expect(result.failures).toMatchObject([{ collection: 'https://dav.example.org/dav/alice/a', error: { kind: 'server-error', status: 500 } }]);
    expect(await store.state('https://dav.example.org/dav/alice/a')).toBeUndefined();
  });

  it.each([
    ['refuses the credentials', () => new Response('', { status: 401 }), 'unauthorized'],
    [
      'cannot be reached',
      () => {
        throw new TypeError('Failed to fetch');
      },
      'network',
    ],
  ] as const)('stops at once when the server %s', async (_what, answer, kind) => {
    const { dav, requests } = books({ a: answer });
    await expect(refresh(dav, new MemoryStore(), HOME)).rejects.toMatchObject({ kind });
    expect(requests.some(({ url }) => url.endsWith('/b/'))).toBe(false);
  });

  it('stops when the server lets a second collection time out', async () => {
    const never = () => new Promise<Response>(() => undefined);
    const fake = routes({
      'PROPFIND /dav/alice/': () => ms(BOOKS.map((name) => ok(`/dav/alice/${name}/`, '<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype>')).join('')),
      'PROPFIND /dav/alice/a/': (_request, signal) => Promise.race([never(), untilAborted(signal)]),
      'PROPFIND /dav/alice/b/': (_request, signal) => Promise.race([never(), untilAborted(signal)]),
    });
    const dav = new DavTransport({ base: BASE, fetch: fake.fetch, xml: nodeXmlParser, diagnoseCors: false, timeoutMs: 20 });
    await expect(refresh(dav, new MemoryStore(), HOME)).rejects.toMatchObject({ kind: 'timeout' });
    expect(fake.requests.map(({ url }) => new URL(url).pathname)).toEqual(['/dav/alice/', '/dav/alice/a/', '/dav/alice/b/']);
  });

  it('synchronises only the collections the filter accepts', async () => {
    const { dav, requests } = transport({
      'PROPFIND /dav/alice/': () =>
        ms(
          ok('/dav/alice/a/', '<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><cs:getctag>1</cs:getctag>') +
            ok('/dav/alice/b/', '<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype><cs:getctag>1</cs:getctag>'),
        ),
      'PROPFIND /dav/alice/a/': () => ms(''),
    });
    const result = await refresh(dav, new MemoryStore(), [new URL('https://dav.example.org/dav/alice/')], {
      filter: (collection) => collection.url.pathname.endsWith('/a/'),
    });
    expect(result.results.map((r) => r.collection)).toEqual(['https://dav.example.org/dav/alice/a']);
    expect(requests.map((r) => new URL(r.url).pathname)).toEqual(['/dav/alice/', '/dav/alice/a/']);
  });
});
