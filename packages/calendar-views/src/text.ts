// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The words of the views. Dates, times and lists are formatted in the
 * locale of the view; everything else comes from here, so that the host
 * translates it with its own catalogue.
 */
export interface CalendarText {
  /** The name of the grid or list, for assistive technologies. */
  readonly calendar: string;
  /** The name of the date picker. */
  readonly picker: string;
  readonly untitled: string;
  /** Names an entry that the user draws, until the host has made it. */
  readonly newEntry: string;
  /** Names the row of entries that take whole days. */
  readonly allDay: string;
  /** Names the row of the time grid. */
  readonly timed: string;
  /** Names the column of the hours. */
  readonly time: string;
  /** Says that the range holds nothing. */
  readonly empty: string;
  readonly previousMonth: string;
  readonly nextMonth: string;
  /** "3 more": entries left out for want of room. */
  readonly more: (count: number) => string;
  /** "3 events": said of a day. */
  readonly count: (count: number) => string;
  /** The keys that move an entry, said of each that may be moved. */
  readonly moveKeys: string;
  /** What to do once an entry was moved with the keyboard. */
  readonly moveConfirm: string;
  /** Said when the user gives up moving an entry. */
  readonly moveCancelled: string;
  /** Said when the user tries to move an entry that may not be moved. */
  readonly fixed: string;
}

export const ENGLISH: CalendarText = Object.freeze({
  calendar: 'Calendar',
  picker: 'Choose a date',
  untitled: 'No title',
  newEntry: 'New event',
  allDay: 'All day',
  timed: 'By time',
  time: 'Time',
  empty: 'No events.',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  more: (count: number) => `${String(count)} more`,
  count: (count: number) => (count === 1 ? '1 event' : `${String(count)} events`),
  moveKeys: 'Alt and the arrow keys move it; Alt, Shift and the arrow keys change its end',
  moveConfirm: 'Enter to confirm, Escape to cancel',
  moveCancelled: 'Not moved',
  fixed: 'This event cannot be moved',
});
