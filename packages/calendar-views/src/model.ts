// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/** When an entry takes place. */
export interface CalendarPlacement {
  readonly start: Temporal.PlainDateTime;
  /** Excluded: an entry that ends at midnight does not touch the day that starts then. */
  readonly end: Temporal.PlainDateTime;
  /** Whole days: only the dates of `start` and `end` count. */
  readonly allDay: boolean;
}

/**
 * One line of a calendar, as the views show it. The views know nothing of
 * where it comes from: recurrences are already expanded, and times are
 * already those of the wall clock to display.
 */
export interface CalendarEntry extends CalendarPlacement {
  /** Unique among the entries given to a view; the events name the entry by it. */
  readonly id: string;
  readonly title: string;
  /** Any CSS colour; one that the browser does not understand is ignored. */
  readonly color?: string | undefined;
  /** The name of the calendar, so that its colour is never the only way to tell it. */
  readonly calendar?: string | undefined;
  readonly location?: string | undefined;
  /** A tentative entry has a dashed edge; a cancelled one is struck through. */
  readonly status?: 'tentative' | 'cancelled' | undefined;
  /** The entry does not make its owner busy: drawn without a fill. */
  readonly free?: boolean | undefined;
  /** The entry is there for reference: paler, and the first to be left out of a day that has no room for all. */
  readonly background?: boolean | undefined;
  /** Anything else to say, in the preview and to assistive technologies: "repeats", a warning, the words for its status. */
  readonly notes?: readonly string[] | undefined;
  /** The user may move it and change its length, in the views that have a grid. */
  readonly movable?: boolean | undefined;
}

/** Days from `from`, included, to `to`, excluded. */
export interface CalendarRange {
  readonly from: Temporal.PlainDate;
  readonly to: Temporal.PlainDate;
}

/** A day of the week as ISO 8601 numbers it: 1 is Monday, 7 is Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
