// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { defineCalendarViews } from '@nymphmist/calendar-views/define.js';
import { defineAll } from './define-parts.js';
import { NmCalendar } from './nm-calendar.js';
import { NmEventView } from './nm-event-view.js';

/** Registers the calendar, the view of an event and the calendar views that they are built on. */
export function defineCalendar(registry: CustomElementRegistry): void {
  defineCalendarViews(registry);
  defineAll(registry, { 'nm-calendar': NmCalendar, 'nm-event-view': NmEventView });
}
