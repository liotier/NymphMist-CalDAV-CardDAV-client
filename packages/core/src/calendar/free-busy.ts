// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Free/busy (4.9): when the owner of a calendar is busy, as its server tells
 * those who may not know with what (R-DATA-71), and the time that the user's
 * own events take and leave (R-DATA-70).
 */

import { DavError, kindForStatus } from '../dav/errors.js';
import { freeBusyBody } from '../dav/requests.js';
import type { DavTransport } from '../dav/transport.js';
import { parseComponents, serialise } from '../model/content-line.js';
import { component, findComponents, findProperties, parameterValues, property } from '../model/edit.js';
import { splitValue } from '../model/text.js';
import { DAY_SECONDS } from './civil.js';
import type { EventStatus } from './series.js';
import { formatTime, readPeriod } from './values.js';

/** A time when someone is busy, in seconds since 1970, in UTC. */
export interface BusyPeriod {
  readonly start: number;
  /** Excluded. */
  readonly end: number;
  readonly tentative: boolean;
}

/** Far more than a year holds: what follows is left out (R-SEC-24). */
const MAX_PERIODS = 10_000;

/** The periods of the VFREEBUSY components of a text, each once, in the order of time (RFC 5545 section 3.6.4). */
export function readFreeBusy(text: string): readonly BusyPeriod[] {
  const periods = new Map<string, BusyPeriod>();
  const properties = parseComponents(text).flatMap((calendar) => findComponents(calendar, 'VFREEBUSY').flatMap((answer) => findProperties(answer, 'FREEBUSY')));
  for (const freebusy of properties) {
    // A type that we do not know is a kind of busy (RFC 5545 section 3.2.9).
    const type = parameterValues(freebusy, 'FBTYPE')[0]?.toUpperCase() ?? 'BUSY';
    if (type === 'FREE') continue;
    for (const value of splitValue(freebusy.value, ',')) {
      const period = readPeriod(value, undefined);
      // In UTC, always (RFC 5545 section 3.8.2.6).
      if (period?.start.type !== 'utc') continue;
      const start = period.start.wall;
      const end = period.duration === undefined ? (period.end?.wall ?? start) : start + period.duration.days * DAY_SECONDS + period.duration.seconds;
      if (end > start) periods.set(`${String(start)} ${String(end)} ${type}`, { start, end, tentative: type === 'BUSY-TENTATIVE' });
    }
  }
  return [...periods.values()].sort((a, b) => a.start - b.start || a.end - b.end).slice(0, MAX_PERIODS);
}

/** Asks a calendar when its owner is busy (RFC 4791 section 7.10). */
export async function queryFreeBusy(
  transport: DavTransport,
  calendar: URL,
  range: { readonly from: Date; readonly to: Date },
  options: { readonly signal?: AbortSignal } = {},
): Promise<readonly BusyPeriod[]> {
  const response = await transport.report(calendar, '1', freeBusyBody(range.from, range.to), options);
  if (response.status !== 200) {
    throw new DavError(kindForStatus(response.status), `free-busy-query answered ${String(response.status)}`, { url: response.url.href, method: response.method, status: response.status });
  }
  return readFreeBusy(response.text);
}

/**
 * Periods as events, for a calendar to show: they have no title, since their
 * owner tells none. They stay in the cache, and are never written to a
 * server.
 */
export function busyEvents(periods: readonly BusyPeriod[]): readonly { readonly uid: string; readonly text: string }[] {
  return periods.map(({ start, end, tentative }) => {
    const [from, to] = [start, end].map((wall) => formatTime({ type: 'utc', wall })) as [string, string];
    const uid = `${from}-${to}${tentative ? '-tentative' : ''}`;
    const event = component('VEVENT', [
      property('UID', uid),
      property('DTSTAMP', from),
      property('DTSTART', from),
      property('DTEND', to),
      ...(tentative ? [property('STATUS', 'TENTATIVE')] : []),
    ]);
    return { uid, text: serialise(component('VCALENDAR', [property('VERSION', '2.0'), event])) };
  });
}

// ----- The user's own time (R-DATA-70) -----

/** Whether an event takes the time of its owner: not one that is cancelled, nor one that they declined. */
export function takesTime({ transparent, status, answer }: { readonly transparent: boolean; readonly status: EventStatus | undefined; readonly answer?: string | undefined }): boolean {
  return !transparent && status !== 'cancelled' && answer !== 'DECLINED';
}

/** A time on the wall clock of the display. */
export interface WallSpan {
  readonly start: Temporal.PlainDateTime;
  /** Excluded. */
  readonly end: Temporal.PlainDateTime;
}

/** What busy times leave of a span, without the rests that last less than `least` minutes. */
export function freeSpans({ start, end }: WallSpan, busy: readonly WallSpan[], least: number): readonly WallSpan[] {
  const compare = (a: Temporal.PlainDateTime, b: Temporal.PlainDateTime): number => Temporal.PlainDateTime.compare(a, b);
  const free: WallSpan[] = [];
  const keep = (from: Temporal.PlainDateTime, to: Temporal.PlainDateTime): void => {
    if (compare(to, from) > 0 && from.until(to).total('minutes') >= least) free.push({ start: from, end: to });
  };
  let from = start;
  for (const taken of [...busy].sort((a, b) => compare(a.start, b.start))) {
    if (compare(taken.start, end) >= 0) break;
    keep(from, taken.start);
    if (compare(taken.end, from) > 0) from = taken.end;
  }
  keep(from, end);
  return free;
}
