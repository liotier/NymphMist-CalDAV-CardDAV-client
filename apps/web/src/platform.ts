// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/** The first versions that have all of `REQUIRED`, to be said to whoever has an older one (R-QA-3, ADR 0006). */
export const FIRST_VERSIONS = { firefox: '153', chromium: '144', safari: '27.3' } as const;

/**
 * What the calendar cannot be shown without, and that browsers only
 * received lately. The browser is never asked for its name (R-QA-1).
 */
const REQUIRED: readonly (readonly [name: string, holder: object, key: string])[] = [
  ['Temporal', globalThis, 'Temporal'],
  ['Intl.Locale.prototype.getWeekInfo', Intl.Locale.prototype, 'getWeekInfo'],
  ['Intl.Locale.prototype.getTimeZones', Intl.Locale.prototype, 'getTimeZones'],
];

/** The names of the functions that the application needs and that this browser lacks (R-QA-3). */
export function missingFunctions(): string[] {
  return REQUIRED.filter(([, holder, key]) => !(key in holder)).map(([name]) => name);
}
