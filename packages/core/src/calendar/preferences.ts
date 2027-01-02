// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The user's choices for the calendar (5.1), which the server keeps with
// the other preferences (R-PROTO-50).

export type CalendarViewName = 'month' | 'weeks' | 'week' | 'day' | 'agenda';

/** `undefined` stands for the default, which the display takes from the locale, the configuration or the browser. */
export interface CalendarPreferences {
  /** The view where there is room for days side by side. */
  readonly view: CalendarViewName | undefined;
  /** The view where there is none, as on a telephone (R-UX-30). */
  readonly narrowView: CalendarViewName | undefined;
  /** How many weeks the view of several weeks shows, from 2 to 8. */
  readonly weeks: number;
  /** The IANA name of the zone that times are shown in (R-DATA-32). */
  readonly timeZone: string | undefined;
  /** The first day of the week, from 1 (Monday) to 7 (Sunday). */
  readonly firstDay: number | undefined;
  /** The days of the weekend, numbered likewise; an empty list for none. */
  readonly weekend: readonly number[] | undefined;
  /** The business hours, in whole hours since midnight. */
  readonly businessFrom: number;
  readonly businessTo: number;
  readonly hourCycle: 'h12' | 'h23' | undefined;
  /** The `hrefKey` of the calendars shown in the background, for reference: they stand back, and their alarms do not ring. */
  readonly background: readonly string[];
  /** The birthdays of the contacts are shown among the events (R-DATA-72). */
  readonly birthdays: boolean;
  /** The `hrefKey` of the calendar that the last new event went to, which the next one is offered. */
  readonly newEventCalendar: string | undefined;
}

/** The local preference that holds the calendar preferences. */
export const CALENDAR_PREFERENCES = 'calendar-preferences';

export const DEFAULT_CALENDAR_PREFERENCES: CalendarPreferences = Object.freeze({
  view: undefined,
  narrowView: undefined,
  weeks: 4,
  timeZone: undefined,
  firstDay: undefined,
  weekend: undefined,
  businessFrom: 8,
  businessTo: 18,
  hourCycle: undefined,
  background: [],
  birthdays: false,
  newEventCalendar: undefined,
});

const VIEWS: readonly unknown[] = ['month', 'weeks', 'week', 'day', 'agenda'];

const viewName = (value: unknown): CalendarViewName | undefined => (VIEWS.includes(value) ? (value as CalendarViewName) : undefined);

function whole(value: unknown, least: number, most: number): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= least && value <= most ? value : undefined;
}

/** Whether the platform knows a time zone by this name. */
export function isTimeZone(name: string): boolean {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: name }).resolvedOptions().timeZone !== '';
  } catch {
    return false;
  }
}

/** Reads stored preferences, falling back to the default for anything missing, unknown or impossible. */
export function readCalendarPreferences(value: unknown): CalendarPreferences {
  if (typeof value !== 'object' || value === null) return DEFAULT_CALENDAR_PREFERENCES;
  const { view, narrowView, weeks, timeZone, firstDay, weekend, businessFrom, businessTo, hourCycle, background, birthdays, newEventCalendar } = value as Record<string, unknown>;
  const from = whole(businessFrom, 0, 23);
  const to = whole(businessTo, 1, 24);
  const hours = from !== undefined && to !== undefined && from < to ? { businessFrom: from, businessTo: to } : {};
  const days = Array.isArray(weekend) ? weekend.map((day) => whole(day, 1, 7)) : undefined;
  return {
    ...DEFAULT_CALENDAR_PREFERENCES,
    ...hours,
    view: viewName(view),
    narrowView: viewName(narrowView),
    weeks: whole(weeks, 2, 8) ?? DEFAULT_CALENDAR_PREFERENCES.weeks,
    timeZone: typeof timeZone === 'string' && isTimeZone(timeZone) ? timeZone : undefined,
    firstDay: whole(firstDay, 1, 7),
    weekend: days?.every((day) => day !== undefined) === true ? [...new Set(days)].sort((a, b) => a - b) : undefined,
    hourCycle: hourCycle === 'h12' || hourCycle === 'h23' ? hourCycle : undefined,
    background: Array.isArray(background) ? [...new Set(background.filter((key) => typeof key === 'string'))].sort() : [],
    birthdays: birthdays === true,
    newEventCalendar: typeof newEventCalendar === 'string' ? newEventCalendar : undefined,
  };
}
