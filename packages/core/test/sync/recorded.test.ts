// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Discovery and the ctag fallback (3.4 step 3) replayed from responses
// recorded with Radicale 3.9.3 (test/fixtures/recorded/README.md). The edits
// that turn Radicale into a server without sync-collection are made here.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DavTransport, discover, hrefKey, MemoryStore, refresh, type CollectionInfo } from '../../src/index.js';
import { fakeFetch, type RecordedRequest } from '../support/fake-fetch.js';
import { nodeXmlParser } from '../support/node-xml.js';

const DIRECTORY = new URL('../../../../test/fixtures/recorded/radicale/', import.meta.url);
const BASE = 'https://dav.example.org/dav/';

interface Exchange {
  readonly file: string;
  readonly method: string;
  readonly path: string;
  readonly depth: string | null;
  readonly body: string | null;
  readonly status: number;
  readonly contentType: string | null;
}

const exchanges = JSON.parse(readFileSync(new URL('exchanges.json', DIRECTORY), 'utf8')) as Exchange[];

/** The root element of a request body, which tells a listing from a home-set PROPFIND. */
function shape(method: string, path: string, depth: string | null, body: string | null | undefined): string {
  const properties = [...(body ?? '').matchAll(/<\w+:([\w-]+)\/>/gu)].map((match) => match[1]).join(',');
  return `${method} ${path} ${depth ?? ''} ${properties}`;
}

interface Target {
  readonly path: string;
  readonly method: string;
  readonly depth: string | null;
}

type Edit = (target: Target, text: string) => string;

/** A fetch that answers from the recording, after `edit`. */
function replay(edit: Edit = (_target, text) => text) {
  const responses = new Map<string, { exchange: Exchange; text: string }>();
  for (const exchange of exchanges) {
    const text = readFileSync(new URL(exchange.file, DIRECTORY), 'utf8');
    responses.set(shape(exchange.method, exchange.path, exchange.depth, exchange.body), { exchange, text });
  }
  return fakeFetch((request: RecordedRequest) => {
    const path = new URL(request.url).pathname;
    const found = responses.get(shape(request.method, path, request.headers.get('Depth'), request.body));
    if (found === undefined) {
      return new Response(`no recording for ${request.method} ${path}`, { status: 599 });
    }
    return new Response(edit({ path, method: request.method, depth: request.headers.get('Depth') }, found.text), {
      status: found.exchange.status,
      headers: { 'Content-Type': found.exchange.contentType ?? 'text/xml' },
    });
  });
}

function transport(fetch: typeof globalThis.fetch): DavTransport {
  return new DavTransport({ base: BASE, credentials: { username: 'alice', password: 'x' }, fetch, xml: nodeXmlParser });
}

/** Radicale without RFC 6578: no sync token, no sync-collection report. */
function withoutSyncCollection(text: string): string {
  const edited = text
    .replaceAll(/<sync-token>[^<]*<\/sync-token>/gu, '')
    .replaceAll('<supported-report><report><sync-collection /></report></supported-report>', '');
  expect(edited).not.toBe(text);
  return edited;
}

const homeListing = (target: Target) => target.path === '/dav/alice/' && target.method === 'PROPFIND' && target.depth === '1';

function named(collections: readonly CollectionInfo[], name: string): CollectionInfo {
  const found = collections.find((collection) => collection.url.pathname === `/dav/alice/${name}/`);
  if (found === undefined) throw new Error(`No ${name}.`);
  return found;
}

describe('discovery from recorded Radicale responses (3.3)', () => {
  it('finds the principal, its home sets and the seeded collections', async () => {
    const { principal, collections } = await discover(transport(replay().fetch));
    expect(principal.url.href).toBe('https://dav.example.org/dav/alice/');
    expect(principal.calendarHomes.map(String)).toEqual(['https://dav.example.org/dav/alice/']);
    expect(principal.addressbookHomes.map(String)).toEqual(['https://dav.example.org/dav/alice/']);
    expect(collections.map((c) => [c.url.pathname, c.kind, c.eventCalendar, c.syncCollection]).sort()).toEqual([
      ['/dav/alice/contacts/', 'addressbook', false, true],
      ['/dav/alice/personal/', 'calendar', true, true],
      ['/dav/alice/tasks/', 'calendar', false, true],
    ]);
    expect(named(collections, 'personal')).toMatchObject({ displayName: 'Personal', components: ['VEVENT', 'VTODO'], readOnly: false });
  });
});

describe('synchronisation without sync-collection (3.4 step 3), from recorded Radicale responses', () => {
  const noSync: Edit = (target, text) => (homeListing(target) ? withoutSyncCollection(text) : text);

  it('lists ETags and fetches every member on the first refresh', async () => {
    const { fetch, requests } = replay(noSync);
    const dav = transport(fetch);
    const store = new MemoryStore();
    const { principal, collections } = await discover(dav);
    expect(collections.every((c) => !c.syncCollection && c.ctag !== undefined)).toBe(true);
    requests.length = 0;

    const result = await refresh(dav, store, principal.calendarHomes, { collections });
    expect(result.results.map((r) => r.method)).toEqual(['etag-listing', 'etag-listing', 'etag-listing']);
    expect(requests.some((r) => r.body?.includes('sync-collection') === true)).toBe(false);
    const sizes = await Promise.all(['personal', 'tasks', 'contacts'].map(async (name) => (await store.objects(hrefKey(named(collections, name).url))).size));
    expect(sizes).toEqual([3, 1, 2]);
    const contact = (await store.objects(hrefKey(named(collections, 'contacts').url))).get('https://dav.example.org/dav/alice/contacts/contact-v4.vcf');
    expect(contact?.etag).toBe('"babc1ccbc09ec5c0c35751f56b216efefd4495c26fab5898916b39f8e485ff46"');
    expect(contact?.text).toContain('FN:Ada Lovelace');
  });

  it('costs one PROPFIND per home set when no ctag changed (R-PROTO-22)', async () => {
    const { fetch, requests } = replay(noSync);
    const dav = transport(fetch);
    const store = new MemoryStore();
    const { principal, collections } = await discover(dav);
    await refresh(dav, store, principal.calendarHomes, { collections });
    requests.length = 0;
    const second = await refresh(dav, store, principal.calendarHomes);
    expect(second.results.every((r) => r.method === 'unchanged')).toBe(true);
    expect(requests.map((r) => `${r.method} ${new URL(r.url).pathname}`)).toEqual(['PROPFIND /dav/alice/']);
  });

  it('after a change elsewhere, fetches what changed and removes what is gone', async () => {
    const first = replay(noSync);
    const dav = transport(first.fetch);
    const store = new MemoryStore();
    const { principal, collections } = await discover(dav);
    await refresh(dav, store, principal.calendarHomes, { collections });
    const contactsCtag = named(collections, 'contacts').ctag ?? '';
    const v3Etag = '"f7abce31f71059206d051556847461195dc64ca3be15bf7850501f40e751cc9c"';

    // Another client changed contact-v3 and deleted contact-v4.
    const changed: Edit = (target, text) => {
      let edited = noSync(target, text);
      if (homeListing(target)) {
        edited = edited.replace(`<CS:getctag>${contactsCtag}</CS:getctag>`, '<CS:getctag>changed</CS:getctag>');
      }
      if (target.path === '/dav/alice/contacts/') {
        edited = edited
          .replace(/<response><href>\/dav\/alice\/contacts\/contact-v4\.vcf<\/href>.*?<\/response>/su, '')
          .replaceAll(v3Etag, '"v3-changed"')
          .replace('FN:Henri Poincar', 'FN:(edited) Henri Poincar');
      }
      return edited;
    };
    const second = replay(changed);
    const later = transport(second.fetch);
    const result = await refresh(later, store, principal.calendarHomes);
    const byName = (name: string) => result.results.find((r) => r.collection === hrefKey(named(collections, name).url));
    expect(byName('contacts')).toMatchObject({ method: 'etag-listing', fetched: 1, removed: 1, incomplete: false });
    expect(byName('personal')?.method).toBe('unchanged');
    expect(byName('tasks')?.method).toBe('unchanged');
    const contacts = await store.objects(hrefKey(named(collections, 'contacts').url));
    expect([...contacts.keys()]).toEqual(['https://dav.example.org/dav/alice/contacts/contact-v3.vcf']);
    expect(contacts.get('https://dav.example.org/dav/alice/contacts/contact-v3.vcf')).toMatchObject({ etag: '"v3-changed"' });
    expect(contacts.get('https://dav.example.org/dav/alice/contacts/contact-v3.vcf')?.text).toContain('(edited)');
    // Only the changed member was asked for.
    const multiget = second.requests.find((r) => r.body?.includes('addressbook-multiget') === true);
    expect(multiget?.body?.match(/<d:href>/gu)).toHaveLength(1);
  });
});
