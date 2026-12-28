// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * What a file to import holds (R-DATA-40 to R-DATA-47), as plain data: it is
 * read in a Web Worker and handed over by structured clone (R-DATA-46).
 */

import type { EventIssue } from '../calendar/series.js';
import type { WriteStamp } from '../product.js';

/** What the user is told of an event before it is imported. */
export interface ImportedTime {
  /** Milliseconds since 1970: an instant, or for a date or a floating time the same time read as UTC. */
  readonly start: number;
  /** Excluded. */
  readonly end: number;
  readonly kind: 'date' | 'floating' | 'instant';
  readonly recurring: boolean;
}

/** One object to write: an event with all its occurrences, or a contact. */
export interface ImportItem {
  /** Its UID, that of the file or, where the file gives none, a new one. */
  readonly uid: string;
  /** Whether the file gave no UID: importing it twice is then told by what the item says. */
  readonly named: boolean;
  /** The whole object, ready to be written. */
  readonly text: string;
  /** The same contact in vCard 4.0, for a card of version 2.1, which has to be converted (R-DATA-11). */
  readonly text4?: string;
  /** SUMMARY, or the name of the contact. */
  readonly title: string;
  readonly time?: ImportedTime;
  readonly issues?: readonly EventIssue[];
  /** Whom a server that schedules would write to at this import (R-DATA-47). */
  readonly notified?: 'attendees' | 'organizer';
  /** A group card, which names other contacts. */
  readonly group?: boolean;
}

/** Why something in the file is not imported (R-DATA-43). */
export type SkipReason =
  | 'task'
  | 'journal'
  /** Another component: free time, or one this application does not know. */
  | 'other'
  /** Broken: its lines cannot be read. */
  | 'unreadable'
  /** An event without a start, or a contact without anything to call it by. */
  | 'incomplete'
  /** An answer, a cancellation or another message about an event, not an event. */
  | 'message'
  /** vCalendar 1.0, from before iCalendar. */
  | 'old-format'
  /** The file holds a later version of the same item. */
  | 'repeated';

export interface SkippedItem {
  readonly reason: SkipReason;
  readonly title: string | undefined;
  /** Where it starts in the file, from 1. */
  readonly line: number;
}

export interface ImportFile {
  readonly kind: 'calendar' | 'addressbook';
  /** The name the file gives the collection it was exported from. */
  readonly name: string | undefined;
  /** Its colour likewise, `#rrggbb`, when it gives one (`X-APPLE-CALENDAR-COLOR`). */
  readonly color?: string;
  /** How often its publisher asks to look for a new version, in seconds (RFC 7986 section 5.7, or `X-PUBLISHED-TTL`). */
  readonly refreshSeconds?: number;
  readonly items: readonly ImportItem[];
  readonly skipped: readonly SkippedItem[];
}

/** Generous limits against files that would exhaust the browser (R-DATA-46). */
export interface ImportLimits {
  readonly bytes: number;
  readonly items: number;
}

export const DEFAULT_IMPORT_LIMITS: ImportLimits = { bytes: 50_000_000, items: 20_000 };

export class ImportError extends Error {
  override readonly name = 'ImportError';
  /** `nothing`: neither a calendar nor a contact is in the file. */
  readonly kind: 'too-large' | 'too-many' | 'nothing';

  constructor(kind: ImportError['kind'], message: string) {
    super(message);
    this.kind = kind;
  }
}

export interface ImportOptions extends WriteStamp {
  /** The user's addresses, to tell their own meetings (R-DATA-47). */
  readonly me: readonly string[];
  readonly limits?: ImportLimits;
  /** Draws the UID of an item that has none; `crypto.randomUUID()` by default. */
  readonly uid?: () => string;
  /** The file is a published calendar, read again and again (4.8): an item without a UID is known by its rank. */
  readonly published?: boolean;
  /** What whoever gives the file says that it is encoded in: believed of a file that is not UTF-8 (R-DATA-42). */
  readonly charset?: string | undefined;
}
