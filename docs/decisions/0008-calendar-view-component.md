# 0008 - Calendar view component

- Status: Open (spike at the start of M5, once the core's occurrence API exists - criterion 3 is about that API)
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

## Decision

To be taken at the end of the spike, recorded here.
