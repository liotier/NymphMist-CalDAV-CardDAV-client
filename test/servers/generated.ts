// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What the generated collections of the performance budgets share (9.4):
// a deterministic generator, content lines, and Radicale's storage. Writing
// thousands of resources through the proxy would take minutes, so they are
// written into Radicale's file system storage; Baïkal does not get them.
// Radicale then parses each file once, at the first request that lists them
// (about 3 ms each), a cost that resources written through PUT never pay:
// provideCollection() pays it before any measurement, and only in the test
// files that need the account.

import { access, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { basicAuthorization } from './dav.js';
import type { DavServer } from './stack.js';

/** A resource: its name and its text, CRLF-terminated. */
export interface GeneratedItem {
  readonly name: string;
  readonly text: string;
}

/** mulberry32: a small deterministic generator, so that every run sees the same data. */
export function generator(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(random: () => number, values: readonly T[]): T {
  const value = values[Math.floor(random() * values.length)];
  if (value === undefined) throw new Error('Empty choice.');
  return value;
}

/** Folds a content line at 75 octets (RFC 5545 section 3.1, RFC 6350 section 3.2), never inside a UTF-8 sequence. */
export function foldLine(line: string): string {
  const bytes = Buffer.from(line, 'utf8');
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let start = 0;
  let limit = 75;
  while (start < bytes.length) {
    let end = Math.min(bytes.length, start + limit);
    while (end < bytes.length && ((bytes[end] ?? 0) & 0xc0) === 0x80) end -= 1;
    parts.push(bytes.subarray(start, end).toString('utf8'));
    start = end;
    limit = 74;
  }
  return parts.join('\r\n ');
}

export function escapeText(text: string): string {
  return text.replaceAll('\\', '\\\\').replaceAll(',', '\\,').replaceAll(';', '\\;');
}

export interface GeneratedCollection {
  readonly name: string;
  /** Radicale's own properties of the collection: its `tag`, and WebDAV properties by prefixed name. */
  readonly properties: Readonly<Record<string, string>>;
  readonly items: readonly GeneratedItem[];
}

/**
 * Writes a collection of `user` into Radicale's storage, once per run,
 * then lists it, so that Radicale has parsed every item before a test
 * measures anything. Radicale lists its folders at each request, so the
 * running server sees the files written.
 */
export async function provideCollection(server: DavServer, user: string, collection: GeneratedCollection): Promise<void> {
  const account = server.accounts.find((a) => a.user === user);
  if (server.storage === undefined || account === undefined) throw new Error(`${server.name} cannot hold the account ${user}.`);
  const principal = join(server.storage, 'collection-root', user);
  const folder = join(principal, collection.name);
  const ready = join(principal, '.nymphmist-ready');
  const exists = (path: string): Promise<boolean> => access(path).then(() => true, () => false);
  if (await exists(ready)) return;
  await mkdir(folder, { recursive: true });
  if (!(await exists(join(principal, '.Radicale.props')))) await writeFile(join(principal, '.Radicale.props'), '{}');
  for (const item of collection.items) await writeFile(join(folder, item.name), item.text);
  await writeFile(join(folder, '.Radicale.props'), JSON.stringify(collection.properties));
  // What discovery and synchronisation ask for: every item's entity tag, then the collection's ctag and sync token.
  const home = collection.properties['tag'] === 'VCALENDAR' ? account.calendarHome : account.addressbookHome;
  const url = new URL(`${home}${collection.name}/`, server.origin);
  const requests = [
    ['1', '<d:getetag/>'],
    ['0', '<d:sync-token/><cs:getctag/>'],
  ] as const;
  for (const [depth, properties] of requests) {
    const response = await fetch(url, {
      method: 'PROPFIND',
      headers: { Authorization: basicAuthorization(account), Depth: depth, 'Content-Type': 'application/xml; charset=utf-8' },
      body: `<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:cs="http://calendarserver.org/ns/"><d:prop>${properties}</d:prop></d:propfind>`,
      signal: AbortSignal.timeout(180_000),
    });
    const body = await response.text();
    if (response.status !== 207) throw new Error(`Listing ${collection.name} of ${user}: HTTP ${String(response.status)}\n${body.slice(0, 2000)}`);
  }
  await writeFile(ready, '');
}
