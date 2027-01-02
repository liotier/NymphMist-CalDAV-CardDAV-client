// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The library used alone, with nothing else of NymphMist: a page that also
// serves as an example, and that the end-to-end tests drive
// (test/e2e/calendar-views.e2e.test.ts). `npm run demo` serves it.
//
// The address chooses what it shows: ?view=weeks&day=2027-03-04&locale=ar&dir=rtl

import { html, render } from 'lit';
import { defineCalendarViews } from '../src/define.js';
import {
  type CalendarDayDetail,
  type CalendarEntry,
  type CalendarEntryDetail,
  type CalendarMoveDetail,
  type CalendarPlacement,
  type CalendarRange,
  type CalendarSection,
  daysRange,
  epochDay,
  monthRange,
  weekOf,
  weekRange,
  weeksRange,
} from '../src/index.js';

defineCalendarViews();

const VIEWS = ['month', 'weeks', 'week', 'day', 'agenda', 'results'] as const;
type View = (typeof VIEWS)[number];

const parameters = new URLSearchParams(location.search);
const locale = parameters.get('locale') ?? 'en-GB';
const { firstDay, weekend } = weekOf(locale);
document.documentElement.dir = parameters.get('dir') ?? 'ltr';
document.documentElement.lang = locale;

const at = (text: string) => Temporal.PlainDateTime.from(text);
let entries: readonly CalendarEntry[] = [
  ...Array.from({ length: 10 }, (_, week) => {
    const start = at('2027-02-08T09:00').add({ weeks: week });
    return { id: `review-${String(week)}`, title: 'Weekly review', start, end: start.add({ hours: 1 }), allDay: false, color: '#1d5fa8', calendar: 'Work', location: 'Room 1', notes: ['Repeats'] };
  }),
  { id: 'conference', title: 'Conference', start: at('2027-03-02'), end: at('2027-03-05'), allDay: true, color: '#2e7d32', calendar: 'Work', movable: true },
  { id: 'holiday', title: 'Holiday', start: at('2027-03-04'), end: at('2027-03-16'), allDay: true, color: 'orange', calendar: 'Home' },
  { id: 'lunch', title: 'Lunch', start: at('2027-03-04T12:00'), end: at('2027-03-04T13:30'), allDay: false, color: 'orange', calendar: 'Home', location: 'Bistro', movable: true },
  { id: 'call', title: 'Call', start: at('2027-03-04T12:30'), end: at('2027-03-04T12:45'), allDay: false, color: '#1d5fa8', calendar: 'Work', status: 'tentative', notes: ['Tentative'], movable: true },
  { id: 'visit', title: 'Visit', start: at('2027-03-04T13:00'), end: at('2027-03-04T14:00'), allDay: false, color: '#1d5fa8', calendar: 'Work', status: 'cancelled', notes: ['Cancelled'] },
  { id: 'night', title: 'Night train', start: at('2027-03-05T22:00'), end: at('2027-03-06T07:00'), allDay: false, calendar: 'Home', free: true, movable: true },
  { id: 'untitled', title: '', start: at('2027-03-10T15:00'), end: at('2027-03-10T16:00'), allDay: false },
  // What a hostile calendar could hold: text and colours are data, never markup or style.
  { id: 'hostile', title: '<img src=x onerror=alert(1)>', start: at('2027-03-11T15:00'), end: at('2027-03-11T16:00'), allDay: false, color: 'red;background:url(https://example.test/)', location: 'javascript:alert(1)' },
];

let view: View = VIEWS.find((name) => name === parameters.get('view')) ?? 'month';
let day = Temporal.PlainDate.from(parameters.get('day') ?? '2027-03-04');
let range = rangeOf(undefined);
const creatable = parameters.get('create') !== 'no';
const opened: string[] = [];
const moved: string[] = [];

/** The range to show for the day: the host decides, with the functions of the library. */
function rangeOf(current: CalendarRange | undefined): CalendarRange {
  switch (view) {
    case 'month':
      return monthRange(day, firstDay);
    case 'weeks':
      return weeksRange(day, 4, firstDay, current);
    case 'week':
      return weekRange(day, firstDay);
    case 'day':
      return daysRange(day, 1);
    case 'agenda':
    case 'results':
      return daysRange(day, 28);
  }
}

function show(change: { readonly view?: View; readonly day?: Temporal.PlainDate }): void {
  const same = change.view === undefined || change.view === view;
  view = change.view ?? view;
  day = change.day ?? day;
  range = rangeOf(same ? range : undefined);
  draw();
}

const dayChanged = (event: CustomEvent<CalendarDayDetail>) => {
  show({ day: event.detail.day });
};
const dayOpened = (event: CustomEvent<CalendarDayDetail>) => {
  show({ view: 'day', day: event.detail.day });
};
const entryOpened = (event: CustomEvent<CalendarEntryDetail>) => {
  opened.push(event.detail.id);
  draw();
};
/** The host decides: this one gives the entry the place that the user chose. */
const entryMoved = (event: CustomEvent<CalendarMoveDetail>) => {
  const { id, start, end, allDay } = event.detail;
  entries = entries.map((entry) => (entry.id === id ? { ...entry, start, end, allDay } : entry));
  moved.push(`${id} ${start.toString({ smallestUnit: 'minute' })}/${end.toString({ smallestUnit: 'minute' })}${allDay ? ' whole days' : ''}`);
  draw();
};

/** Here too, the host decides: this one takes the new entry as the user drew it. */
const entryDrawn = (event: CustomEvent<CalendarPlacement>) => {
  const { start, end, allDay } = event.detail;
  const id = `new-${String(entries.filter((entry) => entry.id.startsWith('new-')).length + 1)}`;
  entries = [...entries, { id, title: 'New event', start, end, allDay, movable: true }];
  moved.push(`${id} ${start.toString({ smallestUnit: 'minute' })}/${end.toString({ smallestUnit: 'minute' })}${allDay ? ' whole days' : ''}`);
  draw();
};

function current() {
  const days = epochDay(range.to) - epochDay(range.from);
  switch (view) {
    case 'month':
    case 'weeks':
      return html`<calendar-weeks
        class="view"
        .entries=${entries}
        .day=${day}
        .from=${range.from}
        .weeks=${days / 7}
        .month=${view === 'month' ? day : undefined}
        .weekend=${weekend}
        locale=${locale}
        ?creatable=${creatable}
        @calendar-day-change=${dayChanged}
        @calendar-day-open=${dayOpened}
        @calendar-entry-open=${entryOpened}
        @calendar-entry-move=${entryMoved}
        @calendar-entry-create=${entryDrawn}
      ></calendar-weeks>`;
    case 'week':
    case 'day':
      return html`<calendar-days
        class="view"
        .entries=${entries}
        .day=${day}
        .from=${range.from}
        .days=${days}
        .weekend=${weekend}
        locale=${locale}
        ?creatable=${creatable}
        @calendar-day-change=${dayChanged}
        @calendar-day-open=${dayOpened}
        @calendar-entry-open=${entryOpened}
        @calendar-entry-move=${entryMoved}
        @calendar-entry-create=${entryDrawn}
      ></calendar-days>`;
    case 'agenda':
      return html`<calendar-agenda class="view" .entries=${entries} .from=${range.from} .days=${days} locale=${locale} @calendar-entry-open=${entryOpened}></calendar-agenda>`;
    case 'results':
      return html`<calendar-results class="view" .sections=${sections()} locale=${locale} @calendar-entry-open=${entryOpened}></calendar-results>`;
  }
}

/** What a search for "e" could give: the entries from the day on, then the others, the latest first. */
function sections(): readonly CalendarSection[] {
  const found = entries.filter(({ title }) => title.includes('e')).sort((a, b) => Temporal.PlainDateTime.compare(a.start, b.start));
  const coming = ({ end }: CalendarEntry) => Temporal.PlainDateTime.compare(end, day.toPlainDateTime()) > 0;
  return [
    { heading: 'Upcoming', entries: found.filter(coming) },
    { heading: 'Past', entries: found.filter((entry) => !coming(entry)).reverse() },
    { heading: 'Nothing here', entries: [] },
  ];
}

function draw(): void {
  const main = document.querySelector('main');
  if (main === null) return;
  render(
    html`
      <nav aria-label="Views">
        ${VIEWS.map(
          (name) => html`<button
            type="button"
            aria-pressed=${name === view}
            @click=${() => {
              show({ view: name });
            }}
          >
            ${name}
          </button>`,
        )}
        <output class="opened">${opened.join(' ')}</output>
        <output class="moved">${moved.join(', ')}</output>
      </nav>
      <calendar-picker .day=${day} .range=${range} .firstDay=${firstDay} locale=${locale} @calendar-day-change=${dayChanged}></calendar-picker>
      ${current()}
    `,
    main,
  );
}

draw();
