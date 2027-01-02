// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Search over events (5.1): what is searched in an event, and which of its
// occurrences are shown for it. As for contacts, every term of the query
// must occur in the text, ignoring case and accents.

import { foldText } from '../contacts/search.js';
import type { Component } from '../model/content-line.js';
import { findProperties, firstProperty, parameterValues } from '../model/edit.js';
import { decodeText } from '../model/text.js';
import { DAY_SECONDS } from './civil.js';
import { extentOf, occurrencesOf, readCategories, type EventIssue, type EventSeries, type EventVersion, type SeriesOccurrence } from './series.js';
import { MAX_WORK, Work } from './work.js';
import type { Zone } from './zones.js';

/** The folded terms of a query, split on white space. */
export function eventTerms(query: string): string[] {
  return foldText(query)
    .split(/\s+/u)
    .filter((term) => term !== '');
}

/** The text of an event that a search looks through: what the event shows once opened. */
export function eventSearchText(event: Component): string {
  const text = (name: string): string => decodeText(firstProperty(event, name)?.value ?? '');
  const people = [...findProperties(event, 'ORGANIZER'), ...findProperties(event, 'ATTENDEE')].flatMap((property) => [
    ...parameterValues(property, 'CN'),
    // Without its scheme, else "mail" would find every meeting.
    property.value.trim().replace(/^mailto:/iu, ''),
  ]);
  const links = [...findProperties(event, 'URL'), ...findProperties(event, 'CONFERENCE')].flatMap((property) => [property.value.trim(), ...parameterValues(property, 'LABEL')]);
  const files = findProperties(event, 'ATTACH').flatMap((property) => [...parameterValues(property, 'FILENAME'), ...parameterValues(property, 'X-APPLE-FILENAME')]);
  const parts = [text('SUMMARY'), text('LOCATION'), text('DESCRIPTION'), ...readCategories(event), ...people, ...links, ...files];
  return parts.filter((part) => part !== '').join('\n');
}

/** The occurrences that stand for a series among the results. */
export interface NearestOccurrences {
  /** Not over yet: at most one, unless `each`. */
  readonly coming: readonly SeriesOccurrence[];
  readonly past: readonly SeriesOccurrence[];
  readonly issues: ReadonlySet<EventIssue>;
}

/**
 * How far from the present an occurrence of a rule is looked for, in steps:
 * a rule that repeats every hour is found in the first, one that repeats on
 * 29 February in the third.
 */
const REACH = [2, 62, 731, 4_400, 36_600].map((days) => days * DAY_SECONDS);

/** What the nearest occurrences of an event may cost: each step is a range of its own. */
export const NEAREST_WORK = 2 * REACH.length * MAX_WORK;

/** Wall times and instants differ by less than a day, taken twice. */
const MARGIN = 2 * DAY_SECONDS;

/**
 * The occurrences of a series to show for the versions that a search
 * accepts. When the event itself is among them, the series is shown by its
 * next occurrence and by its last one before the present; when only
 * occurrences changed on their own are, by each of these. An event whose
 * occurrences take too much to compute (R-SEC-24) is shown by its first
 * date: it is found, whatever its rule.
 */
export function nearestOccurrences(series: EventSeries, now: number, display: Zone, accepts: (version: EventVersion) => boolean, work = new Work(NEAREST_WORK)): NearestOccurrences {
  const { master, overrides, dates } = series;
  const accepted = overrides.filter(accepts);
  const whole = (master !== undefined && accepts(master)) || accepted.some(({ andFuture }) => andFuture);
  if (!whole && accepted.length === 0) return { coming: [], past: [], issues: new Set() };

  const today = display.toWall(now);
  const isOver = ({ allDay, start, end }: SeriesOccurrence): boolean => {
    const at = allDay ? today : now;
    // Without duration, it is over once it has started.
    return end <= at && start < at;
  };
  const sorted = (found: readonly SeriesOccurrence[]): SeriesOccurrence[] => found.filter(({ version }) => accepts(version)).sort((a, b) => a.start - b.start);

  // Everything but what the rules give has a date of its own.
  const versions = whole ? [...(master === undefined ? [] : [master]), ...accepted] : accepted;
  const starts = [...versions.map(({ start }) => start.wall), ...(whole ? dates.map(({ start }) => start.wall) : [])];
  const longest = [...versions, ...dates].reduce((most, { span }) => Math.max(most, span === undefined ? 0 : extentOf(span)), 0);
  const first = starts.reduce((a, b) => Math.min(a, b)) - MARGIN;
  const last = starts.reduce((a, b) => Math.max(a, b)) + longest + MARGIN;

  if (!whole || series.rules.length === 0) {
    const { occurrences, issues } = occurrencesOf(whole ? series : { ...series, rules: [], dates: [] }, { from: first, to: last, display }, work);
    const all = sorted(occurrences);
    const coming = all.filter((occurrence) => !isOver(occurrence));
    const past = all.filter(isOver).reverse();
    return whole ? { coming: coming.slice(0, 1), past: past.slice(0, 1), issues } : { coming, past, issues };
  }

  const issues = new Set<EventIssue>();
  const search = (from: number, to: number): SeriesOccurrence[] => {
    const found = occurrencesOf(series, { from, to, display }, work);
    for (const issue of found.issues) issues.add(issue);
    return sorted(found.occurrences);
  };
  let coming: SeriesOccurrence | undefined;
  let past: SeriesOccurrence | undefined;
  let near = 0;
  for (const far of REACH) {
    coming ??= search(now + near, now + far).find((occurrence) => !isOver(occurrence));
    // What is over but began before this step is found in the next one too: the latest to start is wanted, not the latest to end.
    if (past === undefined && now - near > first) past = search(Math.max(now - far, first), now - near).findLast(isOver);
    near = far;
  }
  if (coming === undefined && past === undefined && issues.has('incomplete')) {
    const [only] = sorted(occurrencesOf({ ...series, rules: [], dates: [] }, { from: first, to: last, display }).occurrences);
    return only === undefined || isOver(only) ? { coming: [], past: only === undefined ? [] : [only], issues } : { coming: [only], past: [], issues };
  }
  return { coming: coming === undefined ? [] : [coming], past: past === undefined ? [] : [past], issues };
}
