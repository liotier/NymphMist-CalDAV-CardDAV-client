// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Seeded data of the server matrix (9.3), written through the reference
// proxy: a calendar mixing events and a task, a task-only calendar
// (R-DATA-21) and address books, from test/fixtures/seed/.

import { readFile } from 'node:fs/promises';
import { dav, escapeXml, type Credentials } from './dav.js';

const FIXTURES = new URL('../fixtures/seed/', import.meta.url);

export interface SeedCollection {
  /** Last path segment of the collection, under the account's home. */
  readonly name: string;
  readonly kind: 'calendar' | 'addressbook';
  readonly displayName: string;
  readonly color?: string;
  /** supported-calendar-component-set (RFC 4791 section 5.2.3). */
  readonly components?: readonly string[];
  /** Fixture files, also used as resource names. */
  readonly items: readonly string[];
}

export const SEED: Readonly<Record<string, readonly SeedCollection[]>> = {
  alice: [
    {
      name: 'personal',
      kind: 'calendar',
      displayName: 'Personal',
      color: '#2E7D32',
      components: ['VEVENT', 'VTODO'],
      items: ['event-single.ics', 'event-recurring.ics', 'task-in-mixed-calendar.ics'],
    },
    { name: 'tasks', kind: 'calendar', displayName: 'Tasks', components: ['VTODO'], items: ['task-only.ics'] },
    { name: 'contacts', kind: 'addressbook', displayName: 'Contacts', items: ['contact-v4.vcf', 'contact-v3.vcf'] },
  ],
  bob: [{ name: 'contacts', kind: 'addressbook', displayName: 'Bob contacts', items: ['contact-bob.vcf'] }],
};

export interface SeedTarget {
  readonly origin: string;
  readonly calendarHome: string;
  readonly addressbookHome: string;
  readonly credentials: Credentials;
}

function mkcalendarBody(collection: SeedCollection): string {
  const components = (collection.components ?? []).map((name) => `<c:comp name="${escapeXml(name)}"/>`).join('');
  const color = collection.color === undefined ? '' : `<i:calendar-color>${escapeXml(collection.color)}</i:calendar-color>`;
  return `<?xml version="1.0" encoding="utf-8"?>
<c:mkcalendar xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:i="http://apple.com/ns/ical/">
  <d:set><d:prop>
    <d:displayname>${escapeXml(collection.displayName)}</d:displayname>${color}
    <c:supported-calendar-component-set>${components}</c:supported-calendar-component-set>
  </d:prop></d:set>
</c:mkcalendar>`;
}

/** Extended MKCOL (RFC 5689), as CardDAV clients create address books. */
function mkcolBody(collection: SeedCollection): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<d:mkcol xmlns:d="DAV:" xmlns:a="urn:ietf:params:xml:ns:carddav">
  <d:set><d:prop>
    <d:resourcetype><d:collection/><a:addressbook/></d:resourcetype>
    <d:displayname>${escapeXml(collection.displayName)}</d:displayname>
  </d:prop></d:set>
</d:mkcol>`;
}

async function expectStatus(response: Response, expected: readonly number[], what: string): Promise<void> {
  if (!expected.includes(response.status)) {
    const body = await response.text();
    throw new Error(`${what}: HTTP ${String(response.status)}\n${body.slice(0, 2000)}`);
  }
}

export async function seedAccount(target: SeedTarget, collections: readonly SeedCollection[]): Promise<void> {
  for (const collection of collections) {
    const home = collection.kind === 'calendar' ? target.calendarHome : target.addressbookHome;
    const url = new URL(`${home}${collection.name}/`, target.origin).href;
    const created = await dav(url, {
      method: collection.kind === 'calendar' ? 'MKCALENDAR' : 'MKCOL',
      credentials: target.credentials,
      body: collection.kind === 'calendar' ? mkcalendarBody(collection) : mkcolBody(collection),
    });
    await expectStatus(created, [201], `create ${url}`);
    for (const item of collection.items) {
      const content = await readFile(new URL(item, FIXTURES), 'utf8');
      const put = await dav(`${url}${item}`, {
        method: 'PUT',
        credentials: target.credentials,
        headers: {
          'Content-Type': item.endsWith('.vcf') ? 'text/vcard; charset=utf-8' : 'text/calendar; charset=utf-8',
          'If-None-Match': '*',
        },
        body: content,
      });
      await expectStatus(put, [201, 204], `PUT ${url}${item}`);
    }
  }
}
