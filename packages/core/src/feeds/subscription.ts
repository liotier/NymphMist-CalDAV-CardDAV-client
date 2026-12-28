// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The subscriptions that the preferences keep (R-DATA-60), for the servers
 * that have no collections for them. Everywhere else they are collections
 * like those of the server, with an address of their own under the
 * principal, which no request ever uses.
 */

import type { CollectionInfo } from '../dav/discovery.js';
import { hrefKey } from '../dav/href.js';
import { readFeedAddress } from './feed.js';

export interface Subscription {
  /** Drawn at random; the last segment of its address here. */
  readonly id: string;
  /** Where the calendar is published. */
  readonly source: string;
  readonly name: string;
  /** `#rrggbb`. */
  readonly color?: string | undefined;
}

const COLOR = /^#[\da-f]{6}(?:[\da-f]{2})?$/iu;
const ID = /^[\w-]{1,64}$/u;

/** The subscriptions of a stored value; what is none is left out. */
export function readSubscriptions(value: unknown): readonly Subscription[] {
  if (!Array.isArray(value)) return [];
  const found = new Map<string, Subscription>();
  for (const item of value as readonly unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const { id, source, name, color } = item as Readonly<Record<string, unknown>>;
    const address = typeof source === 'string' ? readFeedAddress(source) : undefined;
    if (typeof id !== 'string' || !ID.test(id) || address === undefined) continue;
    found.set(id, {
      id,
      source: address.href,
      name: typeof name === 'string' && name.trim() !== '' ? name.trim() : address.hostname,
      ...(typeof color === 'string' && COLOR.test(color) ? { color } : {}),
    });
  }
  return [...found.values()];
}

/** The directory under which the subscriptions of the preferences have their addresses. */
export function subscriptionHome(principal: URL): URL {
  return new URL('nymphmist-subscriptions/', `${hrefKey(principal)}/`);
}

/** A collection whose events are published at `source`: a calendar that nobody writes here. */
export function publishedCalendar(url: URL, source: URL, displayName: string | undefined, color: string | undefined): CollectionInfo {
  return {
    url,
    source,
    kind: 'calendar',
    displayName,
    description: undefined,
    color,
    order: undefined,
    components: ['VEVENT'],
    eventCalendar: true,
    addressData: [],
    privileges: undefined,
    busyOnly: false,
    readOnly: true,
    syncToken: undefined,
    ctag: undefined,
    syncCollection: false,
    maxResourceSize: undefined,
    timezone: undefined,
  };
}

/** A subscription of the preferences, as the list of collections shows it. */
export function subscribedCalendar({ id, source, name, color }: Subscription, principal: URL): CollectionInfo {
  return publishedCalendar(new URL(`${id}/`, subscriptionHome(principal)), new URL(source), name, color);
}
