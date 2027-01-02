// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Everything shown of an event that is opened (R-DATA-27 to R-DATA-29),
// read from one VEVENT. Links are returned as written: whoever renders them
// goes through `safeLinkUrl` (R-SEC-3).

import type { Component, Property } from '../model/content-line.js';
import { findComponents, findProperties, firstProperty, parameterValues } from '../model/edit.js';
import { decodeText } from '../model/text.js';
import { readAlarm, type EventAlarm } from './alarms.js';
import { readableAddress } from './people.js';
import { parseRule, type RecurrenceRule } from './rule.js';
import { readCategories, readSummary, type EventSummary } from './series.js';
import { readTime, type TimeValue } from './values.js';

/** ORGANIZER or ATTENDEE (R-DATA-29). */
export interface Participant {
  readonly name: string | undefined;
  /** The e-mail address of a `mailto:` calendar address, else the address as written. */
  readonly address: string;
  /** PARTSTAT, in upper case; NEEDS-ACTION when absent (RFC 5545 section 3.2.12). */
  readonly participation: string;
  /** ROLE, in upper case; REQ-PARTICIPANT when absent (section 3.2.16). */
  readonly role: string;
  /** CUTYPE, in upper case; INDIVIDUAL when absent (section 3.2.3). */
  readonly type: string;
  /** Whether a server that schedules says that it could not deliver its last message to them (SCHEDULE-STATUS, RFC 6638 section 3.2.9). */
  readonly unreached: boolean;
}

export interface EventLink {
  readonly uri: string;
  readonly label: string | undefined;
}

export interface EventAttachment {
  /** `undefined` for a file held in the event itself. */
  readonly uri: string | undefined;
  readonly name: string | undefined;
}

/** How an event repeats, as its master says. */
export interface EventRecurrence {
  /** The rules that could be read; a single one, in practice. */
  readonly rules: readonly RecurrenceRule[];
  /** Whether RDATE adds occurrences. */
  readonly extraDates: boolean;
}

export interface EventDetails extends EventSummary {
  readonly description: string;
  readonly url: string | undefined;
  readonly categories: readonly string[];
  /** CLASS, in upper case; PUBLIC when absent (RFC 5545 section 3.8.1.3). */
  readonly classification: string;
  readonly conferences: readonly EventLink[];
  readonly attachments: readonly EventAttachment[];
  readonly organizer: Participant | undefined;
  readonly attendees: readonly Participant[];
  readonly alarms: readonly EventAlarm[];
  readonly start: TimeValue | undefined;
}

function parameterOf(property: Property, name: string): string | undefined {
  const value = parameterValues(property, name)[0]?.trim();
  return value === undefined || value === '' ? undefined : value;
}

function readParticipant(property: Property): Participant {
  return {
    name: parameterOf(property, 'CN'),
    address: readableAddress(property.value),
    participation: parameterOf(property, 'PARTSTAT')?.toUpperCase() ?? 'NEEDS-ACTION',
    role: parameterOf(property, 'ROLE')?.toUpperCase() ?? 'REQ-PARTICIPANT',
    type: parameterOf(property, 'CUTYPE')?.toUpperCase() ?? 'INDIVIDUAL',
    // 1.x: on its way, or there; 3.x and 5.x: refused, or lost.
    unreached: /^[35]\./u.test(parameterOf(property, 'SCHEDULE-STATUS') ?? ''),
  };
}

export function readRecurrence(event: Component): EventRecurrence | undefined {
  const written = findProperties(event, 'RRULE');
  const extraDates = findProperties(event, 'RDATE').length > 0;
  if (written.length === 0 && !extraDates) return undefined;
  const rules = written.flatMap((property) => {
    try {
      return parseRule(property.value);
    } catch {
      return [];
    }
  });
  return { rules, extraDates };
}

export function readDetails(event: Component): EventDetails {
  const start = firstProperty(event, 'DTSTART');
  const organizer = firstProperty(event, 'ORGANIZER');
  const url = firstProperty(event, 'URL')?.value.trim();
  return {
    ...readSummary(event),
    description: decodeText(firstProperty(event, 'DESCRIPTION')?.value ?? '').trim(),
    url: url === undefined || url === '' ? undefined : url,
    categories: readCategories(event),
    classification: firstProperty(event, 'CLASS')?.value.trim().toUpperCase() ?? 'PUBLIC',
    conferences: findProperties(event, 'CONFERENCE').map((property) => ({ uri: property.value.trim(), label: parameterOf(property, 'LABEL') })),
    attachments: findProperties(event, 'ATTACH').map((property) => ({
      uri: parameterOf(property, 'VALUE')?.toUpperCase() === 'BINARY' || property.value.trim().toLowerCase().startsWith('data:') ? undefined : property.value.trim(),
      // No standard parameter names an attachment; these two are widespread (RFC 8607 section 5.1, Apple).
      name: parameterOf(property, 'FILENAME') ?? parameterOf(property, 'X-APPLE-FILENAME'),
    })),
    organizer: organizer === undefined ? undefined : readParticipant(organizer),
    attendees: findProperties(event, 'ATTENDEE').map(readParticipant),
    alarms: findComponents(event, 'VALARM').flatMap((alarm) => readAlarm(alarm) ?? []),
    start: start === undefined ? undefined : readTime(start.value, parameterValues(start, 'TZID')[0]),
  };
}
