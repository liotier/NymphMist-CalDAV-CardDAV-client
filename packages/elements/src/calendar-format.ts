// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Events in words, and as the entries of the calendar views (R-ARCH-10):
// the one place where the core's occurrences meet that library.

import { type CalendarEntry, type CalendarText, Formats, type HourCycle } from '@nymphmist/calendar-views';
import {
  type Birthday,
  isTimeZone,
  parseRule,
  timeValue,
  writePattern,
  type CalendarPreferences,
  type CollectionInfo,
  type DraftTime,
  type EventAlarm,
  type EventIssue,
  type EventRecurrence,
  type Notified,
  type Occurrence,
  type Participant,
  type RecurrenceRule,
  type Repeat,
  type TimeValue,
} from '@nymphmist/core';
import { collectionName, safeColor } from './collection-format.js';
import type { MessageKey } from './i18n/en.js';
import type { Messages } from './i18n/messages.js';

const ISSUES: Readonly<Record<EventIssue, MessageKey>> = {
  'unknown-zone': 'calendar.issue.unknown-zone',
  rule: 'calendar.issue.rule',
  incomplete: 'calendar.issue.incomplete',
  end: 'calendar.issue.end',
  'same-uid': 'calendar.issue.same-uid',
};

/** The warnings of an occurrence, in words. */
export function issueTexts(issues: ReadonlySet<EventIssue>, t: Messages): string[] {
  return [...issues].map((issue) => t.format(ISSUES[issue]));
}

/** The title of an event; one of a calendar that tells no more than when its owner is busy says so (R-DATA-71). */
export function titleOf(summary: string, calendar: Pick<CollectionInfo, 'busyOnly'> | undefined, t: Messages): string {
  return summary !== '' ? summary : t.format(calendar?.busyOnly === true ? 'event-editor.busy.busy' : 'calendar.untitled');
}

/** An occurrence as the views take it. Its own colour, if it has one, replaces that of its calendar (RFC 7986). */
export function entryOf(
  occurrence: Occurrence,
  calendar: CollectionInfo | undefined,
  t: Messages,
  { movable = false, background = false }: { readonly movable?: boolean; readonly background?: boolean } = {},
): CalendarEntry {
  const { transparent, allDay, answer } = occurrence;
  // What the user declined is as good as cancelled for them, and what they have not answered yet, or not for good, is as open.
  const status = answer === 'DECLINED' ? 'cancelled' : occurrence.status === undefined || occurrence.status === 'confirmed' ? (answer === 'NEEDS-ACTION' || answer === 'TENTATIVE' ? 'tentative' : undefined) : occurrence.status;
  // Whole days are free by default in most programs: nothing worth a mark.
  const free = transparent && !allDay;
  return {
    id: occurrence.id,
    title: calendar?.busyOnly === true ? titleOf(occurrence.summary, calendar, t) : occurrence.summary,
    start: occurrence.start,
    end: occurrence.end,
    allDay,
    color: occurrence.color ?? safeColor(calendar?.color),
    calendar: calendar === undefined ? undefined : collectionName(calendar),
    location: occurrence.location,
    status,
    free,
    background,
    movable,
    notes: [
      ...(occurrence.recurring ? [t.format('calendar.note.repeats')] : []),
      ...statusTexts(occurrence, t),
      ...(free ? [t.format('calendar.note.free')] : []),
      ...issueTexts(occurrence.issues, t),
    ],
  };
}

/** The colour of birthdays, which are no calendar of the server to have one. */
export const BIRTHDAY_COLOR = '#AD1457';

/** A birthday as an entry of the views (R-DATA-72): for reference, as a calendar in the background, since it takes no time. */
export function birthdayEntryOf({ contact, name, date, age }: Birthday, t: Messages): CalendarEntry {
  const known = name ?? t.format('contact-list.no-name');
  return {
    id: `birthday ${date.toString()} ${contact}`,
    title: age === undefined || age === 0 ? known : t.format('calendar.birthday', { name: known, age }),
    start: date.toPlainDateTime(),
    end: date.add({ days: 1 }).toPlainDateTime(),
    allDay: true,
    color: BIRTHDAY_COLOR,
    calendar: t.format('calendar.birthdays'),
    background: true,
  };
}

/** What is said of an event that may not take place, or that the user may not attend; nothing is left to answer once it is cancelled. */
export function statusTexts({ status, answer }: Pick<Occurrence, 'status' | 'answer'>, t: Messages): string[] {
  return [
    ...(status === 'tentative' ? [t.format('calendar.note.tentative')] : []),
    ...(status === 'cancelled' ? [t.format('calendar.note.cancelled')] : []),
    ...(answer === 'DECLINED' ? [t.format('calendar.note.declined')] : []),
    ...(answer === 'TENTATIVE' && status !== 'cancelled' ? [t.format('calendar.note.perhaps')] : []),
    ...(answer === 'NEEDS-ACTION' && status !== 'cancelled' ? [t.format('calendar.note.unanswered')] : []),
  ];
}

/** The zone in which times are shown (R-DATA-32): that of the user, else of the host, else of the browser. */
export function displayZone({ timeZone }: Pick<CalendarPreferences, 'timeZone'>, host: string | undefined): string {
  return timeZone ?? defaultZone(host);
}

/** The zone of whoever chose none. */
export function defaultZone(host: string | undefined): string {
  return host !== undefined && isTimeZone(host) ? host : browserTimeZone();
}

/** The region whose habits are followed: that which the host names, else that of the browser. */
export function defaultRegion(host: string | undefined): string {
  return host !== undefined && localeOf(host) !== undefined ? host : browserRegion();
}

/** How dates and times are written: in the language of the interface, with the habits of the region and the user's clock. */
export function displayFormats({ hourCycle }: Pick<CalendarPreferences, 'hourCycle'>, t: Messages, host: string | undefined): Formats {
  const region = defaultRegion(host);
  return new Formats(displayLocale(t.locale, region), hourCycle ?? hourCycleOf(region));
}

/** An instant of the recent past in a zone: the time of today, or the day too. */
export function momentText(at: Date, formats: Formats, zone: string): string {
  const time = Temporal.Instant.fromEpochMilliseconds(at.getTime()).toZonedDateTimeISO(zone).toPlainDateTime();
  const day = time.toPlainDate();
  return day.equals(Temporal.Now.plainDateISO(zone)) ? formats.time(time) : formats.list([formats.day(day), formats.time(time)]);
}

/** How long before an event starts, or since it did: "in 10 minutes"; nothing for one that lasts whole days. */
export function startText({ allDay, startsAt }: Pick<Occurrence, 'allDay' | 'startsAt'>, now: number, t: Messages, locale: string): string | undefined {
  if (allDay) return undefined;
  const minutes = Math.round((startsAt - now) / 60_000);
  if (minutes === 0) return t.format('reminders.now');
  const [value, unit] =
    Math.abs(minutes) < 60 ? ([minutes, 'minute'] as const) : Math.abs(minutes) < 24 * 60 ? ([Math.round(minutes / 60), 'hour'] as const) : ([Math.round(minutes / (24 * 60)), 'day'] as const);
  return new Intl.RelativeTimeFormat(locale).format(value, unit);
}

/** The words of the views, from our catalogue (R-UX-20). */
export function calendarText(t: Messages): CalendarText {
  return {
    calendar: t.format('calendar.label'),
    picker: t.format('calendar.picker'),
    untitled: t.format('calendar.untitled'),
    newEntry: t.format('event.new'),
    allDay: t.format('calendar.all-day'),
    timed: t.format('calendar.timed'),
    time: t.format('calendar.time'),
    empty: t.format('calendar.empty'),
    previousMonth: t.format('calendar.previous-month'),
    nextMonth: t.format('calendar.next-month'),
    more: (count) => t.format('calendar.more', { count }),
    count: (count) => t.format('calendar.count', { count }),
    moveKeys: t.format('calendar.place.keys'),
    moveConfirm: t.format('calendar.place.confirm'),
    moveCancelled: t.format('calendar.place.cancelled'),
    fixed: t.format('calendar.place.fixed'),
  };
}

function resolved(locale: string): string {
  return new Intl.DateTimeFormat(locale).resolvedOptions().locale;
}

/** Whether the browser knows the habits of a locale, which it otherwise replaces by those of the language alone: American ones for "en-FR". */
function isKnown(locale: Intl.Locale): boolean {
  return locale.region === undefined || new Intl.Locale(resolved(locale.toString())).region === locale.region;
}

/**
 * The locale to write dates in: the language of the interface with the
 * habits of the user's region. Someone in France reading the interface in
 * English gets "Thursday 4 March", not "Thursday, March 4", nor "jeudi 4
 * mars" amid English words. World English stands in for a region whose
 * English the browser does not know.
 */
export function displayLocale(language: string, preferred: string): string {
  const interfaceLocale = new Intl.Locale(language);
  const regional = localeOf(preferred);
  if (regional === undefined) return language;
  if (regional.language === interfaceLocale.language && isKnown(regional)) return regional.toString();
  const region = regional.maximize().region;
  if (region === undefined) return language;
  const wanted = new Intl.Locale(language, { region }).toString();
  if (resolved(wanted) === wanted) return wanted;
  return interfaceLocale.language === 'en' ? 'en-001' : language;
}

/** The clock of a locale: 12 or 24 hours; that of its region when its language is a foreign one there, as in "en-FR". */
export function hourCycleOf(preferred: string): HourCycle {
  const locale = localeOf(preferred);
  const known = locale?.region === undefined || isKnown(locale) ? locale : new Intl.Locale('und', { region: locale.region }).maximize();
  const cycle = new Intl.DateTimeFormat(known?.toString(), { hour: 'numeric' }).resolvedOptions().hourCycle;
  return cycle === 'h23' || cycle === 'h24' ? 'h23' : 'h12';
}

/** The zone of the browser, hence usually of the computer. */
export function browserTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The time zones of a country, by the names that the browser gives them; none for what is no country. */
function zonesOf(region: string): readonly string[] {
  return new Intl.Locale('und', { region }).getTimeZones() ?? [];
}

function isSameZone(one: string, other: string): boolean {
  const start = new Temporal.Instant(0n);
  return start.toZonedDateTimeISO(one).equals(start.toZonedDateTimeISO(other));
}

/**
 * The tag whose region sets how dates are written, when neither the user nor
 * the host chose one (5.1): that of the browser, unless it says no more than
 * English or American English, which is how browsers come, while the clock of
 * the computer is set to another country. Then this country's: "en-FR".
 */
export function regionalTag(language: string, zone: string, zones = zonesOf): string {
  const locale = localeOf(language);
  if (locale?.language !== 'en' || (locale.region ?? 'US') !== 'US' || !isTimeZone(zone) || zones('US').includes(zone)) return language;
  const letters = Array.from({ length: 26 }, (_, at) => String.fromCharCode(65 + at));
  const regions = letters.flatMap((first) => letters.map((second) => first + second));
  // By its name first, which is quick; then under another name of the same zone, "Asia/Calcutta" for "Asia/Kolkata".
  const region = regions.find((code) => zones(code).includes(zone)) ?? regions.find((code) => zones(code).some((other) => isSameZone(other, zone)));
  // A former code gives the present one: "DD" is before "DE".
  return region === undefined ? language : new Intl.Locale('en', { region }).toString();
}

let browserHabits: { readonly language: string; readonly zone: string; readonly tag: string } | undefined;

/** `regionalTag` for this browser. */
export function browserRegion(): string {
  const [language, zone] = [navigator.language, browserTimeZone()];
  if (browserHabits?.language !== language || browserHabits.zone !== zone) browserHabits = { language, zone, tag: regionalTag(language, zone) };
  return browserHabits.tag;
}

function localeOf(tag: string): Intl.Locale | undefined {
  try {
    return new Intl.Locale(tag);
  } catch {
    return undefined;
  }
}

/** A length of time in the locale's words: "1 day, 2 hours". */
export function durationText(seconds: number, locale: string): string {
  const units = [
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1],
  ] as const;
  const parts: string[] = [];
  let rest = Math.abs(seconds);
  for (const [unit, size] of units) {
    const count = Math.floor(rest / size);
    // "10 days", not "1 week, 3 days".
    if (count === 0 || (unit === 'week' && rest % size !== 0)) continue;
    parts.push(new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(count));
    rest -= count * size;
  }
  return new Intl.ListFormat(locale, { type: 'unit' }).format(parts);
}

/** The wall time of a value: in the zone of the display for an instant, as written for any other. */
function plainOf(value: TimeValue, timeZone: string): Temporal.PlainDateTime {
  // A wall time is counted in seconds since 1 January 1970.
  return Temporal.Instant.fromEpochMilliseconds(value.wall * 1000)
    .toZonedDateTimeISO(value.type === 'utc' ? timeZone : 'UTC')
    .toPlainDateTime();
}

export function alarmText(alarm: EventAlarm, t: Messages, formats: Formats, timeZone: string): string {
  const { trigger } = alarm;
  if (trigger.kind === 'absolute') {
    const at = plainOf(trigger.at, timeZone);
    return formats.list([formats.day(at.toPlainDate()), formats.time(at)]);
  }
  const seconds = trigger.offset.days * 86_400 + trigger.offset.seconds;
  const end = trigger.to === 'end';
  if (seconds === 0) return t.format(end ? 'alarm.at-end' : 'alarm.at-start');
  const duration = durationText(seconds, formats.locale);
  if (seconds < 0) return t.format(end ? 'alarm.before-end' : 'alarm.before-start', { duration });
  return t.format(end ? 'alarm.after-end' : 'alarm.after-start', { duration });
}

const ANSWERS: Readonly<Record<string, MessageKey>> = {
  ACCEPTED: 'event-view.answer.accepted',
  DECLINED: 'event-view.answer.declined',
  TENTATIVE: 'event-view.answer.tentative',
  DELEGATED: 'event-view.answer.delegated',
  'NEEDS-ACTION': 'event-view.answer.none',
};

/** An answer to an invitation, in words; one we do not know as written. */
export function answerText(participation: string, t: Messages): string {
  const key = ANSWERS[participation];
  return key === undefined ? participation : t.format(key);
}

export function participantName(participant: Participant): string {
  const name = participant.name?.trim();
  return name === undefined || name === '' ? participant.address : name;
}

/** An attendee and their answer; an answer we do not know is shown as written. */
export function attendeeText(attendee: Participant, t: Messages): string {
  const answer = answerText(attendee.participation, t);
  return t.format(attendee.role === 'OPT-PARTICIPANT' ? 'event-view.attendee.optional' : 'event-view.attendee', { name: participantName(attendee), answer });
}

/**
 * Whom the server tells of a change by itself (R-PROTO-38); `schedules` is
 * what `Session.schedules()` answered.
 */
export function schedulingText({ as, people }: Notified, schedules: boolean | undefined, t: Messages, formats: Formats): string {
  const known = schedules === undefined ? 'maybe' : schedules ? 'yes' : 'no';
  return t.format(`scheduling.${as}.${known}`, { people: new Intl.ListFormat(formats.locale, { type: 'conjunction' }).format(people.map(({ name }) => name)) });
}

/** How an event repeats, one line for the pattern and one for its end; patterns beyond the common ones say so. */
export function recurrenceTexts(recurrence: EventRecurrence, t: Messages, formats: Formats, timeZone: string): string[] {
  const [rule, another] = recurrence.rules;
  if (rule === undefined || another !== undefined || recurrence.extraDates) return [t.format('recurrence.other')];
  const lines = [patternText(rule, t, formats)];
  if (rule.until !== undefined) lines.push(t.format('recurrence.until', { date: formats.day(plainOf(rule.until, timeZone).toPlainDate()) }));
  if (rule.count !== undefined) lines.push(t.format('recurrence.times', { count: rule.count }));
  return lines;
}

/** The repetition of a draft in words, one line for the pattern and one for its end. */
export function repeatTexts(repeat: Repeat, time: DraftTime, t: Messages, formats: Formats): string[] {
  if (repeat.type === 'none') return [t.format('event-editor.repeat.none')];
  if (repeat.type === 'custom') return [t.format('recurrence.other')];
  // As floating, it ends on the very day that the pattern gives, whatever the zone.
  const start: TimeValue = { ...timeValue(time, 'start'), type: time.allDay ? 'date' : 'floating', tzid: undefined };
  return recurrenceTexts({ rules: [parseRule(writePattern(repeat.pattern, start, undefined))], extraDates: false }, t, formats, 'UTC');
}

/** The name of a weekday, from 0 (Monday) as rules count. */
export function weekdayName(weekday: number, formats: Formats, width: 'long' | 'short' = 'long'): string {
  // 5 January 1970 was a Monday.
  return formats.weekday(new Temporal.PlainDate(1970, 1, 5).add({ days: weekday }), width);
}

function patternText(rule: RecurrenceRule, t: Messages, formats: Formats): string {
  const { frequency, interval, byDay, byMonthDay } = rule;
  const other = t.format('recurrence.other');
  const beyond = [rule.bySecond, rule.byMinute, rule.byHour, rule.byYearDay, rule.byWeekNumber, rule.byMonth, rule.bySetPosition];
  // An event of 4 March that repeats FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=4 is as common as the short form.
  if (frequency === 'YEARLY' && rule.byMonth.length === 1 && byMonthDay.length === 1 && byDay.length === 0 && beyond.flat().length === 1) {
    return t.format('recurrence.yearly', { interval });
  }
  const [only] = byDay;
  const nth = byDay.length === 1 && byMonthDay.length === 0 && only !== undefined && (only.ordinal === -1 || (only.ordinal >= 1 && only.ordinal <= 5)) ? only : undefined;
  // "The fourth Thursday of November": without BYMONTH, the ordinal would count from the start of the year.
  const month = /^\d+$/u.test(rule.byMonth[0] ?? '') ? Number(rule.byMonth[0]) : 0;
  if (frequency === 'YEARLY' && nth !== undefined && rule.byMonth.length === 1 && month >= 1 && month <= 12 && beyond.flat().length === 1 && rule.calendar === undefined) {
    const name = new Intl.DateTimeFormat(formats.locale, { calendar: 'gregory', month: 'long' }).format(new Temporal.PlainDate(1970, month, 1));
    return t.format('recurrence.yearly-weekday', { interval, ordinal: nth.ordinal, weekday: weekdayName(nth.weekday, formats), month: name });
  }
  if (beyond.some((values) => values.length > 0) || rule.calendar !== undefined) return other;
  switch (frequency) {
    case 'DAILY':
      return byDay.length + byMonthDay.length === 0 ? t.format('recurrence.daily', { interval }) : other;
    case 'WEEKLY':
      if (byMonthDay.length > 0) return other;
      if (byDay.length === 0) return t.format('recurrence.weekly', { interval });
      return t.format('recurrence.weekly-on', { interval, days: formats.list(byDay.map((day) => weekdayName(day.weekday, formats))) });
    case 'MONTHLY': {
      const [monthDay] = byMonthDay;
      if (nth !== undefined) return t.format('recurrence.monthly-weekday', { interval, ordinal: nth.ordinal, weekday: weekdayName(nth.weekday, formats) });
      if (only !== undefined) return other;
      if (monthDay === undefined) return t.format('recurrence.monthly', { interval });
      if (byMonthDay.length > 1 || monthDay < -1) return other;
      return monthDay === -1 ? t.format('recurrence.monthly-last-day', { interval }) : t.format('recurrence.monthly-day', { interval, day: monthDay });
    }
    case 'YEARLY':
      return byDay.length + byMonthDay.length === 0 ? t.format('recurrence.yearly', { interval }) : other;
    default:
      return other;
  }
}
