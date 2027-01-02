# 0018 - Recurrence expanded by our own code

- Status: Accepted
- Date: 2026-12-24
- Amends: [0013](0013-content-line-model.md) and [0009](0009-time-zone-data.md), which gave ical.js the recurrence rules, the time arithmetic and the embedded time zones

## Context

ADR 0013 kept ical.js "for what is hard and costly to rewrite". [Measured](../research/recurrence-engines.md) before it was used, it gives wrong occurrences for 279 of 3,000 ordinary rules, never returns on a rule that matches no date, and ignores RSCALE and SKIP, which R-DATA-26 asks to display correctly. An event shown on the wrong day is the worst defect a calendar can have after a lost one, and a rule comes from whoever sends an invitation.

## Options considered

- **ical.js with corrections**, sent upstream or kept here. The defects are in the iterator's design, not in one place; it also advances one occurrence at a time from DTSTART, so that a daily event of 1990 costs more every year.
- **rrule**: correct on the sample, but without a release since 2023 and without RFC 7529.
- **rrule-temporal**: nearly correct and maintained, but 223 KB with a copy of Temporal that both engines already have (ADR 0009), and no bound on its work that we control.
- **Our own expansion**, in the core.

## Decision

The core expands rules itself (`packages/core/src/calendar/`): `rule.ts` reads a rule, `expand.ts` gives its occurrences in a range, `series.ts` adds RDATE, EXDATE and overrides, `zones.ts` reads the VTIMEZONE of an object with the same expansion. ical.js is not a dependency any more.

- It follows the algorithm of [RFC 5545 section 3.3.10](https://www.rfc-editor.org/rfc/rfc5545#section-3.3.10): each period of the frequency gives a set of days, narrowed or widened by the BYxxx parts. A rule without COUNT starts at the period of the range displayed, whatever its age.
- Its work is bounded (R-SEC-24).
- Calendars other than the Gregorian (RSCALE) are those of the platform, through Temporal.
- It is compared with an independent implementation, on fixtures and on rules drawn at random (9.3). Where the two differ, hand-written tests cite the RFC.

## Reasons

- The part that is hard is knowing the right answer, and an independent reference gives it. The code itself is about 600 lines, reading of rules included.
- No library met three needs at once: right occurrences, bounded work, RFC 7529.
- The core has no runtime dependency left, hence nothing to audit there (R-SEC-50).

## Consequences

- Recurrence defects are ours to find and to correct. The comparison runs with the unit tests; the integration job of CI computes the reference again, so that the committed file cannot drift from it.
- The reference shares dateutil's defects and supports neither RSCALE nor SKIP: the expectations for those are written by hand.
- Two readers of one text, which ADR 0013 accepted as a risk, are one again.
