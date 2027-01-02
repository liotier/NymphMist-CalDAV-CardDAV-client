# 0004 - ical.js, with jCal and jCard as internal representation

- Status: Superseded by [0013](0013-content-line-model.md) on 2026-12-14: a round-trip experiment showed that ical.js's serialiser damages untouched parameters ([research note](../research/icaljs-round-trip.md)). ical.js remains a dependency, for values and recurrence.
- Date: 2026-12-14

## Context

InfCloud parsed iCalendar and vCard with hand-written regular expressions and regenerated objects from templates, keeping unknown lines in an "unprocessed" bucket. The SabreDAV client guides advise against hand-parsing and recommend keeping the original object and sending it back modified. Regular-expression parsers applied to untrusted data also carry denial-of-service risks.

## Decision

Use [ical.js](https://github.com/kewisch/ical.js) for parsing, serialising, recurrence expansion and time-zone handling of both iCalendar and vCard. Hold objects in the core as jCal ([RFC 7265](https://www.rfc-editor.org/rfc/rfc7265)) and jCard ([RFC 7095](https://www.rfc-editor.org/rfc/rfc7095)); derive editing view models from them and apply edits back to the tree.

## Reasons

- Maintained, used by Thunderbird and (through calendar-js) by Nextcloud; ES module; no dependencies.
- Handles both formats and recurrence, replacing three separate components in InfCloud.
- A tree that is mutated in place preserves what we do not understand (R-DATA-1, R-DATA-2).
- MPL-2.0, compatible with the AGPL ([MPL FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/)).

## Consequences

- vCard 2.1 is outside ical.js's scope; import converts it with dedicated code (R-DATA-11).
- Nextcloud's calendar-js (AGPL-3.0-or-later), a convenience layer over ical.js, may be borrowed from; its README states it is maintained only for Nextcloud, so it is not taken as a dependency.
- The round-trip test corpus (9.3) is the guard against regressions in ical.js updates.
