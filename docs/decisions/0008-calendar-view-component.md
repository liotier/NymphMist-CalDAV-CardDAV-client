# 0008 - Calendar view component

- Status: Proposed (spike done on 2026-12-24, at the start of M5; the owner decides)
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
| Month displayed | 40 to 53 ms | 2 ms | 7 to 10 ms | 15 to 46 ms |
| Compressed size | 94 KB, its copy of Temporal included | 47 KB | 75 KB, its copy of Temporal included | 21 KB, Lit and the core's calendar code included |
| Licence | MIT | MIT declared; no licence file in the package | MIT; some features are paid | Ours |

Timings are one run on the developer's machine, and those of EventCalendar and Schedule-X leave out their first display. axe also reports the contrast of FullCalendar's default event colour, which a theme corrects, and in our prototype the accessible names of the cells, which must begin with their visible text.

- **EventCalendar and Schedule-X are ruled out** by criterion 2: passing it would mean loosening the policy that R-SEC-4 and R-SEC-6 protect, or giving up Shadow DOM (R-EMB-2).
- **FullCalendar 7 is a sound candidate**, which its version 6 was not: it no longer injects styles, and its layout is more finished than ours (overlaps, "more" lists, drag and drop). It fails criterion 1: a keyboard user crosses 134 stops to leave a month, and moving an event has no keyboard form. Correcting that means driving from outside the DOM that the library owns, whose class names change with each build.
- **Own views** cost their writing: about 1,000 lines for M5 by estimate, then 300 to 400 for drag and drop in M6, and the maintenance of both.

## Proposed decision

Own Lit views. Accessibility is a Must (R-UX-10, R-UX-11) and the one criterion that no library meets; it is also the hardest to add from outside. The keyboard form of moving and resizing has to be written by us in either case. The layout, which was feared to be the hard part, took 57 lines without a DOM in the prototype, hence can be tested in Node.js.

If the views prove costlier than estimated, FullCalendar 7 remains the fallback: it needs no change to the policy, to Shadow DOM or to the core, which gives it the occurrences of a range.
