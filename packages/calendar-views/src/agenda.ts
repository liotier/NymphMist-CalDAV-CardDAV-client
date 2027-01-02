// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { PropertyDeclarations, TemplateResult } from 'lit';
import { dateChanged, epochDay } from './dates.js';
import { compareEntries, daysTouched } from './layout.js';
import { CalendarListView, type ListLine } from './list.js';
import type { CalendarEntry } from './model.js';

/**
 * The entries of some days as a list, under the date of each day that has
 * any; an entry of several days is under each of them. It scrolls in the
 * height its host gives it.
 *
 * The list has one tab stop; the up and down arrow keys, Home and End move
 * between its entries.
 *
 * @fires calendar-entry-open - the user opened an entry; detail `{ id }`
 * @csspart entry - an entry
 * @csspart preview - the preview of an entry
 */
export class CalendarAgenda extends CalendarListView {
  static override properties: PropertyDeclarations = {
    ...CalendarListView.properties,
    from: { attribute: false, hasChanged: dateChanged },
    days: { type: Number },
  };

  /** The first day listed. */
  declare from: Temporal.PlainDate;
  declare days: number;

  constructor() {
    super();
    this.from = this.day;
    this.days = 28;
  }

  override render(): TemplateResult {
    const first = epochDay(this.from);
    const byDay = Array.from({ length: this.days }, (): CalendarEntry[] => []);
    for (const entry of [...this.entries].sort(compareEntries)) {
      const touched = daysTouched(entry);
      for (let day = Math.max(touched.first - first, 0); day <= Math.min(touched.last - first, this.days - 1); day++) byDay[day]?.push(entry);
    }
    const today = this.clock.today;
    return this.renderSections(
      byDay.flatMap((entries, day) => {
        if (entries.length === 0) return [];
        const date = this.from.add({ days: day });
        const heading = this.formats.day(date);
        return [{ heading, today: date.equals(today), lines: entries.map((entry) => this.#line(entry, date, heading)) }];
      }),
    );
  }

  #line(entry: CalendarEntry, date: Temporal.PlainDate, heading: string): ListLine {
    const { first, last } = daysTouched(entry);
    const when = first !== last ? this.formats.when(entry) : entry.allDay ? this.text.allDay : this.formats.times(entry);
    return { entry, key: `${date.toString()} ${entry.id}`, when, rest: [heading], details: [entry.location ?? ''] };
  }
}
