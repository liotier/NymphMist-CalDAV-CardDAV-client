// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// What the calendar asks of the contacts, and the contacts of the calendar
// (4.12, 5.1, 5.2). Neither knows the other: the host that shows both hears
// the request, and passes it on.

import type { CalendarUser, Occurrence } from '@nymphmist/core';

/** Somebody to make a contact of, as an event names them. */
export interface NewContact {
  /** Empty when the event gives the address alone. */
  readonly name: string;
  readonly email: string;
}

/** The detail of `nm-contact-request`: a contact to show, by its key, or somebody to make one of. */
export type ContactRequestDetail = { readonly contact: string } | { readonly person: NewContact };

/** The detail of `nm-event-request`: an event to show, a text to search for, or the people to invite to a new one. */
export type EventRequestDetail = { readonly occurrence: Occurrence } | { readonly search: string } | { readonly people: readonly CalendarUser[] };

export function requestContact(element: EventTarget, detail: ContactRequestDetail): void {
  element.dispatchEvent(new CustomEvent<ContactRequestDetail>('nm-contact-request', { bubbles: true, composed: true, detail }));
}

export function requestEvent(element: EventTarget, detail: EventRequestDetail): void {
  element.dispatchEvent(new CustomEvent<EventRequestDetail>('nm-event-request', { bubbles: true, composed: true, detail }));
}
