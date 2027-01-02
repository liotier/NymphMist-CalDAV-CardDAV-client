// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { singleTab, type TabCoordinator, webTabs } from '@nymphmist/core';

/** The channel on which the tabs of this origin speak (R-ARCH-8). */
const TABS_CHANNEL = 'nymphmist';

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

/**
 * The other tabs of the application (R-ARCH-8). Firefox, told to keep nothing
 * for the site, throws where the channel is made: no tab shares anything with
 * another then.
 */
export function otherTabs(): TabCoordinator {
  try {
    return webTabs(navigator.locks, new BroadcastChannel(TABS_CHANNEL));
  } catch {
    return singleTab();
  }
}
