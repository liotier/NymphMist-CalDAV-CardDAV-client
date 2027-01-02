// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Calendar views as custom elements. Importing this module registers
 * nothing: hosts call `defineCalendarViews()` from `./define.js`, or
 * register the classes under names of their choice.
 */
export { CalendarAgenda } from './agenda.js';
export { daysOf, daysRange, epochDay, monthRange, startOfWeek, weekOf, weekRange, weeksRange } from './dates.js';
export { type BusinessHours, CalendarDays } from './days.js';
export { type CalendarMoveDetail } from './grid.js';
export { Formats, type HourCycle } from './format.js';
export type { CalendarEntry, CalendarPlacement, CalendarRange, Weekday } from './model.js';
export { CalendarPicker } from './picker.js';
export { CalendarResults, type CalendarSection } from './results.js';
export { type CalendarText, ENGLISH } from './text.js';
export { type CalendarDayDetail, type CalendarEntryDetail, CalendarView } from './view.js';
export { CalendarWeeks } from './weeks.js';
