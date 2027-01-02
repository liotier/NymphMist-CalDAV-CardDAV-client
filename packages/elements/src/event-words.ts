// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The fields of an event draft in words: their names, the values that they
// may take, and what a conflict compares (R-UX-4).

import type { Formats } from '@nymphmist/calendar-views';
import { readableAddress, type DraftTime, type DraftZone, type EventConflict } from '@nymphmist/core';
import { alarmText, answerText, repeatTexts } from './calendar-format.js';
import { zoneKey } from './event-editing.js';
import { en, type MessageKey } from './i18n/en.js';
import type { Messages } from './i18n/messages.js';

/** The names of the fields. */
export const FIELD_NAMES: Readonly<Record<EventConflict['field'], MessageKey>> = {
  summary: 'event-editor.title',
  location: 'event-view.location',
  description: 'event-view.description',
  url: 'event-editor.url',
  conference: 'event-editor.conference',
  color: 'event-editor.color',
  classification: 'event-editor.privacy',
  transparent: 'event-editor.busy',
  status: 'event-view.status',
  participation: 'event-editor.answer',
  time: 'event-view.when',
  repeat: 'event-editor.repeat',
  alarms: 'event-view.alarms',
  people: 'event-view.attendees',
};

/** The word for a value among those the catalogue names, or the value as it is written. */
function wordFor(prefix: string, value: string, t: Messages): string {
  const key = `${prefix}.${value}`;
  return Object.hasOwn(en, key) ? t.format(key as MessageKey) : value;
}

export function statusText(status: string, t: Messages): string {
  return wordFor('event-editor.status', status || 'none', t);
}

export function privacyText(classification: string, t: Messages): string {
  return wordFor('event-editor.privacy', classification, t);
}

export function colorText(color: string, t: Messages): string {
  return wordFor('event-editor.color', color || 'none', t);
}

export function busyText(transparent: boolean, t: Messages): string {
  return t.format(transparent ? 'event-editor.busy.free' : 'event-editor.busy.busy');
}

export function zoneText(zone: DraftZone, t: Messages): string {
  return zone.type === 'zoned' ? zone.tzid : zone.type === 'utc' ? 'UTC' : t.format('event-editor.zone.floating');
}

/** When an event takes place, with its zone or zones. */
export function timeInWords(time: DraftTime, t: Messages, formats: Formats): string {
  const { allDay, startZone, endZone } = time;
  const when = formats.when(time, { year: true });
  if (allDay) return when;
  const zones = zoneKey(startZone) === zoneKey(endZone) ? [startZone] : [startZone, endZone];
  return `${when} (${zones.map((zone) => zoneText(zone, t)).join(', ')})`;
}

const ROLES: Readonly<Record<string, MessageKey>> = {
  'REQ-PARTICIPANT': 'event-editor.role.required',
  'OPT-PARTICIPANT': 'event-editor.role.optional',
  CHAIR: 'event-editor.role.chair',
  'NON-PARTICIPANT': 'event-editor.role.informed',
};

/** ROLE in words (RFC 5545 section 3.2.16); one that is not known counts as the usual one. */
export function roleText(role: string, t: Messages): string {
  return t.format(ROLES[role] ?? 'event-editor.role.required');
}

/** One side of a conflict in one line. `time` is when the event takes place, on which a repetition rests. */
export function conflictText(conflict: EventConflict, side: 'mine' | 'theirs', time: DraftTime, t: Messages, formats: Formats, timeZone: string): string {
  const say = (): string | undefined => {
    switch (conflict.field) {
      case 'alarms': {
        const alarm = conflict[side];
        return alarm && alarmText(alarm, t, formats, timeZone);
      }
      case 'people': {
        const person = conflict[side];
        return person && `${person.name || readableAddress(person.address)}: ${roleText(person.role, t)}, ${answerText(person.answer, t)}`;
      }
      case 'time': {
        const own = conflict[side];
        return own && timeInWords(own, t, formats);
      }
      case 'repeat': {
        const repeat = conflict[side];
        return repeat && repeatTexts(repeat, time, t, formats).join('. ');
      }
      case 'transparent':
        return busyText(conflict[side] === true, t);
      case 'participation':
        return answerText(conflict[side] ?? '', t);
      case 'status':
        return statusText(conflict[side] ?? '', t);
      case 'classification':
        return privacyText(conflict[side] ?? '', t);
      case 'color':
        return colorText(conflict[side] ?? '', t);
      default:
        return conflict[side]?.trim();
    }
  };
  const words = say();
  if (words === undefined) return t.format('conflict.removed');
  return words === '' ? t.format('event-editor.conflict.nothing') : words;
}
