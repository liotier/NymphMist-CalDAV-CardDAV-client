# 0008 - Calendar view component

- Status: Accepted (2026-12-24, by the owner, after the spike at the start of M5)
- Date: 2026-12-14

## Context

The month, multi-week, week, day and agenda views are the largest single piece of interface. Writing them from scratch is feasible with Lit; the hard parts are the layout of overlapping events, drag and drop with resize, and their accessible keyboard equivalents.

## Candidates

| Candidate | Licence | Notes |
|---|---|---|
| [FullCalendar](https://fullcalendar.io/license) standard packages (v6/v7) | MIT (premium packages separate) | Mature; used by Nextcloud Calendar (6.1.x). Multi-week through a custom day-grid duration. Weight and Shadow DOM integration to evaluate. Version 6 injects `<style>` elements and needs a [CSP nonce](https://fullcalendar.io/docs/content-security-policy) to pass `style-src`; a per-request nonce requires server-side templating, which a static deployment lacks, so criterion 2 is probably not met. |
| [EventCalendar](https://github.com/vkurko/calendar) (vkurko) | MIT according to secondary sources - verify the LICENSE file | API close to FullCalendar's, small (about 39 KB compressed reported), adopted by Tiki after FullCalendar's licence change. |
| [Schedule-X](https://github.com/schedule-x/schedule-x) core | MIT core, paid premium plugins | Modern; check which needed features are premium. |
| Own Lit views | AGPL (ours) | Full control of accessibility, CSP and Shadow DOM; cost of layout and drag-and-drop. |

## Criteria

1. Accessibility: grid semantics or equivalent, full keyboard operation including moving and resizing events, screen-reader announcements (R-UX-10, R-UX-11).
2. Works inside Shadow DOM and under the strict CSP (no inline `style` attributes in markup; CSSOM manipulation is acceptable).
3. Time zones and recurrence stay in our core: the component receives absolute instants and a display zone, nothing more.
4. Multi-week view, right-to-left, locale-driven week start.
5. Size, maintenance, licence compatible with the AGPL.

## Spike

Conducted on 2026-12-24 in Firefox 162 and Chromium 159, with the same results in both but for timings. Each candidate was built into a page of its own and shown inside a shadow root, under the exact Content Security Policy of the reference deployment, with 1,000 events, in a browser running in Asia/Tokyo and a display in Europe/Paris. Among the events: three that overlap, one of four days, and one whose title is an `<img onerror>` element. Our own views were a prototype of 157 lines over the core's occurrences: month, three weeks, week and list.

| | FullCalendar 7.2.0 | EventCalendar 5.24.2 | Schedule-X 4.9.2 | Own Lit views (prototype) |
|---|---|---|---|---|
| Shadow root | Works | Works | No event appears; they do in the same page without a shadow root | Works |
| Our policy | No violation | Does not start: Svelte's Trusted Types policy is refused. With that policy allowed, another `innerHTML` is refused and the titles of the week view are missing | An `innerHTML` is refused | No violation |
| Hostile title | Inert text | Inert text | Inert text | Inert text |
| Display zone other than the browser's | Right | Right | Right | Right: the core computes it |
| Three-week view | Yes | Yes | No | Yes |
| Structure for assistive technologies | Table, rows, cells, lists of events | Table with broken nesting (axe: critical) | Buttons without structure | Grid, rows, cells |
| Tab stops in the month | 134: every event and every day number | None on events, as configured | 113: every event | 4: the grid, then the events of the current day |
| Arrow keys | None in its code | None in its code | No effect from an event | From day to day |
| Change to the week view | 61 to 71 ms | 42 to 54 ms, titles missing | 127 to 141 ms, without a shadow root | 16 to 22 ms |
| Compressed size | 94 KB, its copy of Temporal included | 47 KB | 75 KB, its copy of Temporal included | 21 KB, Lit and the core's calendar code included |
| Licence | MIT | MIT declared; no licence file in the package | MIT; some features are paid | Ours |

Timings are of one or two runs on the developer's machine. axe also reports the contrast of FullCalendar's default event colour, which a theme corrects, and in our prototype the accessible names of the cells, which must begin with their visible text.

- **EventCalendar and Schedule-X are ruled out** by criterion 2: passing it would mean loosening the policy that R-SEC-4 and R-SEC-6 protect, or giving up Shadow DOM (R-EMB-2).
- **FullCalendar 7 is a sound candidate**, which its version 6 was not: it no longer injects styles, and its layout is more finished than ours (overlaps, "more" lists, drag and drop). It fails criterion 1: a keyboard user crosses 134 stops to leave a month, and moving an event has no keyboard form. Correcting that means driving from outside the DOM that the library owns, whose class names are generated.
- **Own views** cost their writing: about 1,000 lines for M5 by estimate, then 300 to 400 for drag and drop in M6, and the maintenance of both.

## Decision

Own Lit views, in a package that is a library of its own.

**Own views.** Accessibility is a Must (R-UX-10, R-UX-11) and the one criterion that no library meets; it is also the hardest to add from outside. The keyboard form of moving and resizing has to be written by us in either case. The layout, which was feared to be the hard part, took 57 lines without a DOM in the prototype, hence can be tested in Node.js.

**A library of its own.** The owner wants to be able to offer the views to other projects one day. The boundary is therefore drawn from the first line, and checked by tools rather than by good intentions (R-ARCH-10):

- `packages/calendar-views` depends on Lit and on nothing else: not on the core, the elements or the application. ESLint refuses any other import, and the package's `rootDir` any relative path that leaves it.
- It knows neither CalDAV nor iCalendar. It receives entries (a title, a start and an end on the wall clock of the display, a colour, a calendar's name) and dispatches events (a day was chosen, an entry was opened, or moved). Recurrences, time zones, storage and synchronisation stay in the core; words come from the host, dates from `Intl`.
- Nothing in it bears the name of NymphMist but the scope of the package: elements are `calendar-*`, custom properties `--calendar-*`.
- It has its own unit tests, its own documentation, and a demonstration page that uses it alone, which the end-to-end tests build and drive under our policy.
- `nm-calendar`, in `packages/elements`, is the only place where the two meet.

**Licence.** The library is under AGPL-3.0-or-later like the rest ([ADR 0012](0012-licence.md)). Few projects can adopt a component under the AGPL, so offering it widely would probably mean another licence for this package, a decision for that day. To keep it possible, **no borrowed code enters this package**, so that its copyright stays with its contributors; and once it has outside contributors, their agreement will be needed too, unless contribution terms provide for it.

**No project of its own for now** (owner, 2026-12-24). The library is a young dependency: production is what hardens such a thing, and it has seen none. It stays in this repository, where a change of its interface and of its one user is a single commit, and is not advertised. `git subtree split` extracts it with its history the day it deserves better; an npm package can also be published from here, as [Lit does](https://github.com/lit/lit#lit-monorepo). The owner is content with the AGPL for it, then too: the rule against borrowed code stays because it costs nothing and keeps the choice open, not because another licence is planned.

## Consequences

- The library is not published: the package stays private, without a build of its own, without a promise of stable interfaces. Publishing it would add a compiled distribution, type declarations, versioning, and the choice of licence above.
- A little code exists twice, such as the directive that sets CSS properties through the CSSOM (some 30 lines): the price of independence.
- The estimate of 1,000 lines for M5 was low: the library holds about 2,100, of which some 650 are styles, and comments. The prototype had neither previews, date picker, business hours, folding of whole days, nor narrow screens. So was that of 300 to 400 lines for moving and resizing in M6: they take some 680, comments and styles included, of which the pointer, the keyboard and the finger are 370 and the arithmetic of days and hours 115.
- If the views prove too costly to maintain, FullCalendar 7 remains the fallback: it needs no change to the policy, to Shadow DOM or to the core, which gives it the occurrences of a range.
