// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The alarms of an event (R-DATA-27), as its VALARM components say them.

import type { Component } from '../model/content-line.js';
import { findComponents, firstProperty, parameterValues } from '../model/edit.js';
import { readDuration, readTime, type DurationValue, type TimeValue } from './values.js';

/** A VALARM (R-DATA-27). */
export interface EventAlarm {
  /** ACTION, in upper case: DISPLAY, AUDIO, EMAIL or another. */
  readonly action: string;
  readonly trigger:
    | { readonly kind: 'relative'; readonly to: 'start' | 'end'; readonly offset: DurationValue }
    | { readonly kind: 'absolute'; readonly at: TimeValue };
}

/** An alarm that a program shows when its time comes. */
export interface ShownAlarm {
  readonly trigger: EventAlarm['trigger'];
  /** The user saw it, in this program or another, up to this instant, in seconds: it does not ring again for a time before. */
  readonly acknowledged: number | undefined;
}

export function readAlarm(alarm: Component): EventAlarm | undefined {
  const trigger = firstProperty(alarm, 'TRIGGER');
  if (trigger === undefined) return undefined;
  const action = firstProperty(alarm, 'ACTION')?.value.trim().toUpperCase() ?? '';
  const offset = readDuration(trigger.value);
  if (offset !== undefined) {
    const to = parameterValues(trigger, 'RELATED')[0]?.trim().toUpperCase() === 'END' ? 'end' : 'start';
    return { action, trigger: { kind: 'relative', to, offset } };
  }
  const at = readTime(trigger.value, undefined);
  return at === undefined ? undefined : { action, trigger: { kind: 'absolute', at } };
}

function acknowledgedAt(component: Component, name: string): number | undefined {
  const value = readTime(firstProperty(component, name)?.value ?? '', undefined);
  return value?.type === 'utc' ? value.wall : undefined;
}

/** Most events have none: they share this one. */
const NONE: readonly ShownAlarm[] = [];

/**
 * The alarms of an event to show the user: DISPLAY, and AUDIO, whose sound
 * is not played. An EMAIL is for the server to send. ACKNOWLEDGED says that
 * the user has seen an alarm (RFC 9074 section 6.1); Thunderbird says so of
 * all those of the event, in a property of its own.
 */
export function readShownAlarms(event: Component): readonly ShownAlarm[] {
  const alarms = findComponents(event, 'VALARM');
  if (alarms.length === 0) return NONE;
  const thunderbird = acknowledgedAt(event, 'X-MOZ-LASTACK');
  return alarms.flatMap((component) => {
    const alarm = readAlarm(component);
    if (alarm === undefined || (alarm.action !== 'DISPLAY' && alarm.action !== 'AUDIO')) return [];
    const seen = [acknowledgedAt(component, 'ACKNOWLEDGED'), thunderbird].filter((at) => at !== undefined);
    return [{ trigger: alarm.trigger, acknowledged: seen.length === 0 ? undefined : Math.max(...seen) }];
  });
}
