// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/** The local preference that holds the calendar preferences. */
export const CALENDAR_PREFERENCES = 'calendar-preferences';
export const DEFAULT_CALENDAR_PREFERENCES = Object.freeze({
    view: undefined,
    weeks: 4,
    timeZone: undefined,
    firstDay: undefined,
    weekend: undefined,
    businessFrom: 8,
    businessTo: 18,
    hourCycle: undefined,
    background: [],
    birthdays: false,
});
const VIEWS = ['month', 'weeks', 'week', 'day', 'agenda'];
function whole(value, least, most) {
    return typeof value === 'number' && Number.isInteger(value) && value >= least && value <= most ? value : undefined;
}
/** Whether the platform knows a time zone by this name. */
export function isTimeZone(name) {
    try {
        return new Intl.DateTimeFormat('en', { timeZone: name }).resolvedOptions().timeZone !== '';
    }
    catch {
        return false;
    }
}
/** Reads stored preferences, falling back to the default for anything missing, unknown or impossible. */
export function readCalendarPreferences(value) {
    if (typeof value !== 'object' || value === null)
        return DEFAULT_CALENDAR_PREFERENCES;
    const { view, weeks, timeZone, firstDay, weekend, businessFrom, businessTo, hourCycle, background, birthdays } = value;
    const from = whole(businessFrom, 0, 23);
    const to = whole(businessTo, 1, 24);
    const hours = from !== undefined && to !== undefined && from < to ? { businessFrom: from, businessTo: to } : {};
    const days = Array.isArray(weekend) ? weekend.map((day) => whole(day, 1, 7)) : undefined;
    return {
        ...DEFAULT_CALENDAR_PREFERENCES,
        ...hours,
        view: VIEWS.includes(view) ? view : undefined,
        weeks: whole(weeks, 2, 8) ?? DEFAULT_CALENDAR_PREFERENCES.weeks,
        timeZone: typeof timeZone === 'string' && isTimeZone(timeZone) ? timeZone : undefined,
        firstDay: whole(firstDay, 1, 7),
        weekend: days?.every((day) => day !== undefined) === true ? [...new Set(days)].sort((a, b) => a - b) : undefined,
        hourCycle: hourCycle === 'h12' || hourCycle === 'h23' ? hourCycle : undefined,
        background: Array.isArray(background) ? [...new Set(background.filter((key) => typeof key === 'string'))].sort() : [],
        birthdays: birthdays === true,
    };
}
