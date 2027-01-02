# Calendar views

Calendar views as custom elements, built with [Lit](https://lit.dev/): weeks (a month, or any number of weeks), a time grid (a week, or any number of days), an agenda, a list of entries of any days (the results of a search), and a small month to choose a date from.

They draw entries and report what the user does. They know no calendar protocol or file format, store nothing, send no request and never touch the address bar. Recurrences are expanded, and times put on the wall clock to display, before the entries reach them.

This package is the calendar of NymphMist, kept apart so that it can serve elsewhere ([ADR 0008](../../docs/development/decisions/0008-calendar-view-component.md)). It is not published yet, and its interfaces may still change.

## What they do

- **Keyboard and assistive technologies.** ARIA grids with a roving tab stop: the chosen day and its entries, not the hundred others. Every entry is named by its title, time, place and calendar. Targets are at least 24 px high.
- **Moving entries**, in the grids: by dragging them or one of their ends, with a finger after holding them for a third of a second, or with Alt (with Shift, their end) and the arrow keys, then Enter. Each step of the keyboard is announced.
- **Strict content security policies.** No `style` attribute, no style element, no HTML parsed from strings: they work under `style-src 'self'` and `require-trusted-types-for 'script'`.
- **Any language.** Dates and times come from `Intl`, words from the host; right-to-left layout and mirrored arrow keys follow `dir`.
- **Untrusted entries.** Text is only ever text, and a colour that is not one is dropped.
- **Light, dark and forced colours**, from the page's `color-scheme`.
- **Print.** A view shows every entry on paper, those behind "3 more" included. The page has to give it a sheet: in `@media print`, no height of its own, and in `--calendar-heading` the height of what is printed above it. The weeks then choose the largest text, from 8.25 down to 6.75 points, with which they hold on one sheet of A4 or Letter within margins of 10 mm; when even the smallest does not do, they go on to another sheet, week by week.

They use the platform as it is: Temporal, popovers, CSS anchor positioning, `color-mix()` and `Intl.Locale.getWeekInfo()`, hence Firefox 153 or Chromium 144, or later. There is no polyfill.

## Use

```ts
import { defineCalendarViews } from '@nymphmist/calendar-views/define.js';
import { monthRange, weekOf } from '@nymphmist/calendar-views';

defineCalendarViews();

const { firstDay, weekend } = weekOf('en-GB');
const view = document.createElement('calendar-weeks');

function show(day: Temporal.PlainDate) {
  const { from, to } = monthRange(day, firstDay);
  Object.assign(view, { day, month: day, from, weeks: from.until(to).days / 7, weekend, entries: entriesBetween(from, to) });
}

view.addEventListener('calendar-day-change', (event) => show(event.detail.day));
view.addEventListener('calendar-entry-open', (event) => open(event.detail.id));
show(Temporal.Now.plainDateISO());
document.body.append(view);
```

**The host decides where entries go.** A view never changes its entries either: when the user has moved one, it dispatches `calendar-entry-move` with the new time, and shows the entry where the host then says it is. A host that takes a moment to save gives the entry at its new time at once, and at the former one if it fails.

**The host makes new entries.** With `creatable`, the user draws one on free time: by dragging over it, or with two clicks for an hour, or for a day where the view has no hours; a finger rests for a third of a second first, so that a swipe still scrolls. The view then dispatches `calendar-entry-create` with the time, and forgets it: the host opens a form, or adds an entry at once. These are gestures of the pointer alone, so a host also offers a button that makes a new entry on the chosen day.

**The host decides which days are shown.** A view never changes its range: when the user moves to another day, it dispatches `calendar-day-change`, and the host gives it the day and the range that holds it. `monthRange`, `weeksRange`, `weekRange` and `daysRange` compute the usual ones. A complete host is in [`demo/main.ts`](demo/main.ts), served by `npm run demo` at the root of the repository.

Give each view a height: its content scrolls within.

### Entries

| Property | |
|---|---|
| `id` | Unique among the entries of the view |
| `title` | Empty: the host's word for "no title" |
| `start`, `end` | `Temporal.PlainDateTime`, on the wall clock to display; `end` is excluded |
| `allDay` | Whole days: only the dates count |
| `color` | Any CSS colour |
| `calendar`, `location` | Optional text |
| `status` | `'tentative'` (dashed edge) or `'cancelled'` (struck through) |
| `free` | Drawn without a fill |
| `background` | Paler, and the first to be left out of a day that has no room for all |
| `notes` | Further lines for the preview and the accessible name; say the status in words here |
| `movable` | The user may move it, and change its length |

Among the hours, an entry shows its title, then its times, then its place, in as many whole lines as its length has room for. Its preview and its accessible name have them all.

### Elements

| Element | Properties, besides the common ones | Events |
|---|---|---|
| `calendar-weeks` | `from`, `weeks`, `month` (sets back the days of other months), `weekend`, `creatable` | day change, day open, entry open, entry move, entry create |
| `calendar-days` | `from`, `days`, `weekend`, `businessHours` (`{ from, to }`, in hours), `creatable` | day change, day open, entry open, entry move, entry create |
| `calendar-agenda` | `from`, `days` | entry open |
| `calendar-results` | `sections` (`{ heading, entries }`, in the order to show), in place of `entries` | entry open |
| `calendar-picker` | `range` (days to mark), `firstDay` | day change |

Common properties: `entries`, `day` (the chosen day), `locale`, `hourCycle` (`'h12'` or `'h23'`), `timeZone` (only to tell the present), `text` (the words, English by default; see [`src/text.ts`](src/text.ts)). Without a locale or a time zone, those of the browser apply; what is no locale, hour cycle or time zone, as an attribute may hold (`en_GB`), counts as absent. The date picker takes no entries and no hour cycle.

| Event | Detail |
|---|---|
| `calendar-day-change` | `{ day }`: the user chose a day, shown or not |
| `calendar-day-open` | `{ day }`: the user asks for a day alone |
| `calendar-entry-open` | `{ id }` |
| `calendar-entry-move` | `{ id, start, end, allDay }`: the user left a movable entry there, by steps of 15 minutes; an entry dropped among the whole days becomes one |
| `calendar-entry-create` | `{ start, end, allDay }`: the user drew a new entry there, to the nearest 15 minutes; whole days where the view has no hours |

Events bubble and cross shadow roots.

The views have one method, `focusEntry(id)`: it gives the focus to the button of an entry, for a host that closes what the entry opened, and returns false when the view does not show it.

### Styles

| Custom property | |
|---|---|
| `--calendar-accent` | The present day, and entries without a colour |
| `--calendar-edge`, `--calendar-shade` | Lines; weekends and hours outside business |
| `--calendar-lane` | The height of an entry in a row of days; below 24 px, targets are too small for WCAG 2.2 |
| `--calendar-hour` | The height of an hour |

The frame of a view follows the `border-radius` of its element, so that it can be a card of its host.

Parts: `entry`, `preview`, `ghost` (an entry on its way, or a new one as it is drawn), `moving` (its new time, when moved by the keyboard).

## Rules for contributors

- Depend on Lit alone. ESLint refuses other imports.
- Borrow no code from other projects here, even under a compatible licence: this package may need a licence of its own one day.
- Layout and dates are pure functions (`src/layout.ts`, `src/dates.ts`), tested in Node.js; behaviour is tested in the browsers on the demonstration page (`test/e2e/calendar-views.e2e.test.ts`, at the root).
