// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The VTIMEZONE of a zone that an edit introduces (R-DATA-31), generated from
// the changes of offset that the platform's database knows (ADR 0009). The
// changes that come back every year by one rule become an observance with an
// RRULE; the others are listed one by one.

import type { Component, Property } from '../model/content-line.js';
import { component, property } from '../model/edit.js';
import { encodeText } from '../model/text.js';
import { civilOf, DAY_SECONDS, dayOf, dayOfWall, daysInMonth, modulo, wallOf, weekdayOf } from './civil.js';
import { WEEKDAYS } from './rule.js';
import { formatOffset, formatTime } from './values.js';

/**
 * How many years after the event, or after today, the database is read for.
 * Weekdays fall on the same dates every 28 years: a rule that explains as
 * many years explains all those that follow. Only a rule that spills into the
 * next month (Egypt: the last Thursday of October at 24:00) has no single
 * form; its definition is exact for those years and near enough afterwards.
 */
const YEARS_AHEAD = 28;
/** A rule that held for fewer years than this, and ended, is a coincidence, or not worth an observance of its own. */
const SHORTEST_RUN = 4;
/** More changes than any zone has in the period read: two a year for a century and a half. */
const MAX_CHANGES = 300;

/** A change of offset, at a wall time of the offset before it. */
interface Change {
  readonly instant: number;
  readonly wall: number;
  readonly from: number;
  readonly to: number;
  readonly year: number;
  readonly month: number;
  readonly day: number;
  /** From 0 (Monday). */
  readonly weekday: number;
}

/** What a yearly rule may be, in a given month: the last such weekday, the first from a given day on, or a fixed day. */
type Form = { readonly kind: 'last' } | { readonly kind: 'from'; readonly day: number } | { readonly kind: 'fixed'; readonly day: number };

/** Changes that one yearly rule explains, one a year without a gap. */
interface Run {
  readonly changes: Change[];
  forms: readonly Form[];
}

function changesOf(id: string, from: number, to: number): { readonly initial: number; readonly changes: readonly Change[] } {
  const changes: Change[] = [];
  let at = Temporal.Instant.fromEpochMilliseconds(from * 1000).toZonedDateTimeISO(id);
  let offset = at.offsetNanoseconds / 1e9;
  const initial = offset;
  while (changes.length < MAX_CHANGES) {
    const next = at.getTimeZoneTransition('next');
    if (next === null || next.epochMilliseconds / 1000 >= to) break;
    at = next;
    const after = next.offsetNanoseconds / 1e9;
    if (after === offset) continue;
    const instant = next.epochMilliseconds / 1000;
    const wall = instant + offset;
    const day = dayOfWall(wall);
    changes.push({ instant, wall, from: offset, to: after, ...civilOf(day), weekday: weekdayOf(day) });
    offset = after;
  }
  return { initial, changes };
}

function formsOf(change: Change): Form[] {
  const forms: Form[] = [];
  if (change.day > daysInMonth(change.year, change.month) - 7) forms.push({ kind: 'last' });
  for (let day = Math.max(1, change.day - 6); day <= change.day && day + 6 <= daysInMonth(change.year, change.month); day++) forms.push({ kind: 'from', day });
  forms.push({ kind: 'fixed', day: change.day });
  return forms;
}

function sameForm(a: Form, b: Form): boolean {
  return a.kind === b.kind && (a.kind === 'last' || b.kind === 'last' || a.day === b.day);
}

/** The forms that explain the run and one more change. */
function common(run: Run, change: Change): readonly Form[] {
  const forms = formsOf(change);
  const weekday = run.changes[0]?.weekday === change.weekday;
  return run.forms.filter((form) => (form.kind === 'fixed' || weekday) && forms.some((other) => sameForm(form, other)));
}

function runsOf(changes: readonly Change[]): Run[] {
  const runs: Run[] = [];
  const open = new Map<string, Run>();
  for (const change of changes) {
    const key = [change.from, change.to, change.month, modulo(change.wall, DAY_SECONDS)].join();
    const run = open.get(key);
    const forms = run?.changes.at(-1)?.year === change.year - 1 ? common(run, change) : [];
    if (run !== undefined && forms.length > 0) {
      run.changes.push(change);
      run.forms = forms;
    } else {
      const fresh = { changes: [change], forms: formsOf(change) };
      runs.push(fresh);
      open.set(key, fresh);
    }
  }
  return runs;
}

function ruleOf(run: Run, until: number | undefined): string {
  const first = run.changes[0];
  if (first === undefined) return '';
  const day = WEEKDAYS[first.weekday] ?? '';
  // "The first Sunday from the 8th on" is the second Sunday.
  const ordinals = run.forms.flatMap((form) => (form.kind === 'from' && form.day % 7 === 1 ? [(form.day + 6) / 7] : []));
  const form = run.forms.find(({ kind }) => kind === 'last') ?? run.forms[0];
  let days = '';
  if (form?.kind === 'last') days = `BYDAY=-1${day}`;
  else if (ordinals[0] !== undefined) days = `BYDAY=${String(ordinals[0])}${day}`;
  else if (form?.kind === 'from') days = `BYDAY=${day};BYMONTHDAY=${Array.from({ length: 7 }, (_, i) => String(form.day + i)).join()}`;
  else if (form !== undefined) days = `BYMONTHDAY=${String(form.day)}`;
  const end = until === undefined ? '' : `UNTIL=${formatTime({ type: 'utc', wall: until })};`;
  return `FREQ=YEARLY;${end}BYMONTH=${String(first.month)};${days}`;
}

/** STANDARD or DAYLIGHT, a name that no computation uses: clocks put forward for less than a year. */
function nameOf(change: Change, next: Change | undefined): 'STANDARD' | 'DAYLIGHT' {
  return change.to > change.from && next !== undefined && next.instant - change.instant < 366 * DAY_SECONDS ? 'DAYLIGHT' : 'STANDARD';
}

function observance(name: string, from: number, to: number, start: number, rest: readonly Property[]): Component {
  return component(name, [
    property('DTSTART', formatTime({ type: 'floating', wall: start })),
    property('TZOFFSETFROM', formatOffset(from)),
    property('TZOFFSETTO', formatOffset(to)),
    ...rest,
  ]);
}

/**
 * The definition of a zone of the platform's database, right from `since` on.
 *
 * @param tzid the name that the object gives the zone
 * @param id its IANA name
 * @param since the instant of the first time that refers to it, in seconds
 * @param now in seconds
 * @throws RangeError when the platform does not know the zone
 */
export function zoneDefinition(tzid: string, id: string, since: number, now: number): Component {
  const year = (instant: number): number => civilOf(dayOfWall(instant)).year;
  const floor = Math.min(0, since - 366 * DAY_SECONDS);
  const horizon = Math.max(year(since), year(now)) + YEARS_AHEAD;
  const { initial, changes } = changesOf(id, floor, wallOf(dayOf(horizon + 1, 1, 1)));
  const inForce = changes.findLastIndex((change) => change.instant <= since);
  const needed = new Set(changes.slice(Math.max(0, inForce)));
  const following = new Map(changes.map((change, i) => [change, changes[i + 1]]));

  const observances: { readonly start: number; readonly item: Component }[] = [];
  const add = (start: number, item: Component) => observances.push({ start, item });
  if (inForce === -1) add(floor, observance('STANDARD', initial, initial, floor, []));
  /** Changes that no rule explains, by offsets and name. */
  const single = new Map<string, Change[]>();
  for (const run of runsOf(changes)) {
    const [first, last] = [run.changes[0], run.changes.at(-1)];
    if (first === undefined || last === undefined || !needed.has(last)) continue;
    const name = nameOf(first, following.get(first));
    const open = last.year === horizon;
    if (open && run.changes.length === 1) {
      // A last change alone, at the very end of what was read.
    } else if (open || run.changes.length >= SHORTEST_RUN) {
      add(first.wall, observance(name, first.from, first.to, first.wall, [property('RRULE', ruleOf(run, open ? undefined : last.instant))]));
      continue;
    }
    for (const change of run.changes) {
      if (!needed.has(change)) continue;
      const key = [name, change.from, change.to].join();
      single.set(key, [...(single.get(key) ?? []), change]);
    }
  }
  for (const [key, list] of single) {
    const [first, ...others] = list.toSorted((a, b) => a.instant - b.instant);
    if (first === undefined) continue;
    const dates = others.map((change) => formatTime({ type: 'floating', wall: change.wall }));
    add(first.wall, observance(key.split(',')[0] ?? 'STANDARD', first.from, first.to, first.wall, dates.length === 0 ? [] : [property('RDATE', dates.join())]));
  }
  return component('VTIMEZONE', [property('TZID', encodeText(tzid)), ...observances.sort((a, b) => a.start - b.start).map(({ item }) => item)]);
}
