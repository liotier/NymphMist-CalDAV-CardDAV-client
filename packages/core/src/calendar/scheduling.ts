// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Implicit scheduling (RFC 6638, R-PROTO-38): whether the server writes to
 * people by itself when an event is written or deleted, and to whom.
 */

import type { DavTransport } from '../dav/transport.js';
import type { Component, Property } from '../model/content-line.js';
import { findProperties, firstProperty, parameterValues } from '../model/edit.js';
import { ownAttendee, roleOf } from './draft.js';

/** Set in the `DAV` header by a server that sends invitations by itself (RFC 6638 section 2). */
export const AUTO_SCHEDULE = 'calendar-auto-schedule';

/** Set there by a server that keeps subscriptions as collections (R-DATA-60). */
export const SUBSCRIBED = 'calendarserver-subscribed';

/**
 * What the server advertises in the `DAV` header of an `OPTIONS` response
 * (RFC 4918 section 10.1), in lower case; `undefined` when it cannot be
 * told, for instance because the header is hidden from another origin.
 */
export async function serverFeatures(transport: DavTransport, url: string | URL, options: { readonly signal?: AbortSignal } = {}): Promise<ReadonlySet<string> | undefined> {
  const response = await transport.request({ method: 'OPTIONS', url, ...options });
  const header = response.status < 300 ? response.headers.get('DAV') : null;
  return header === null ? undefined : new Set(header.split(',').map((token) => token.trim().toLowerCase()));
}

export interface CalendarUser {
  /** CN, or the address without its scheme. */
  readonly name: string;
  readonly address: string;
}

/** Whom a scheduling server tells about a change of an event. */
export interface Notified {
  /** The user organises, and those invited are told; or the user is invited, and the organiser gets their answer. */
  readonly as: 'organizer' | 'attendee';
  readonly people: readonly CalendarUser[];
}

function user(property: Property): CalendarUser {
  const address = property.value.trim();
  return { name: parameterValues(property, 'CN')[0]?.trim() || address.replace(/^mailto:/iu, ''), address };
}

/** Whether the server handles this person: unless SCHEDULE-AGENT leaves it to the client, or to nobody (RFC 6638 section 7.1). */
function byServer(property: Property): boolean {
  const agent = parameterValues(property, 'SCHEDULE-AGENT')[0]?.trim().toUpperCase();
  return agent === undefined || agent === 'SERVER';
}

/** Whom a scheduling server would tell about a change of `event`; `undefined` when nobody. */
export function notifiedOf(event: Component, me: readonly string[]): Notified | undefined {
  const organizer = firstProperty(event, 'ORGANIZER');
  if (organizer === undefined) return undefined;
  const role = roleOf(event, me);
  const own = ownAttendee(event, me);
  const concerned = role === 'organizer' ? findProperties(event, 'ATTENDEE').filter((_, index) => index !== own) : role === 'attendee' ? [organizer] : [];
  const people = concerned.filter(byServer).map(user);
  return people.length === 0 || role === 'other' ? undefined : { as: role, people };
}
