// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { CalendarAgenda } from './agenda.js';
import { CalendarDays } from './days.js';
import { CalendarPicker } from './picker.js';
import { CalendarResults } from './results.js';
import { CalendarWeeks } from './weeks.js';

const ELEMENTS: ReadonlyArray<readonly [string, CustomElementConstructor]> = [
  ['calendar-agenda', CalendarAgenda],
  ['calendar-days', CalendarDays],
  ['calendar-picker', CalendarPicker],
  ['calendar-results', CalendarResults],
  ['calendar-weeks', CalendarWeeks],
];

/** Registers the views under their default names, once. A host that wants other names registers the classes itself. */
export function defineCalendarViews(registry: CustomElementRegistry = customElements): void {
  for (const [name, constructor] of ELEMENTS) {
    if (registry.get(name) === undefined) registry.define(name, constructor);
  }
}
