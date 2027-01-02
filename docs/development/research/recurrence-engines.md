# Recurrence engines compared

Conducted on 2026-12-24, at the start of M5, to check that ical.js could expand recurrence rules as [ADR 0013](../decisions/0013-content-line-model.md) had planned. The outcome led to [ADR 0018](../decisions/0018-own-recurrence-expansion.md).

## Method

3,000 rules were drawn at random from a fixed seed: every frequency from DAILY to YEARLY, with INTERVAL, COUNT, WKST and the BYxxx parts in combinations that people and programs write. The DTSTART of each is a date its rule matches, since [RFC 5545 section 3.8.5.3](https://www.rfc-editor.org/rfc/rfc5545#section-3.8.5.3) leaves the other case undefined. Each engine gave the first occurrences of each rule, compared with those of [python-dateutil](https://github.com/dateutil/dateutil) 4.0.0. The rules on which an engine differed were then read against the RFC, which is the judge, dateutil being only a witness. Separately, each engine was given rules built to be slow, and stopped after 15 seconds.

## Findings

| Engine | Rules that differ from dateutil | Hostile rules | RSCALE and SKIP ([RFC 7529](https://www.rfc-editor.org/rfc/rfc7529)) |
|---|---|---|---|
| [ical.js](https://github.com/kewisch/ical.js) 2.2.1 (MPL-2.0) | 279 | `FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30` and `FREQ=SECONDLY` from 2020 to today: stopped after 15 s | No |
| [rrule](https://github.com/jkbrzt/rrule) 2.8.1 (BSD-3-Clause) | 0 | - | No |
| [rrule-temporal](https://github.com/ggaabe/rrule-temporal) 2.3.2 (MIT) | 19, and 3 errors | `FREQ=SECONDLY`: an error | Yes |
| Ours | 16 | 11 ms at most in the Gregorian calendar | Yes |

- **ical.js is wrong on rules people write**, one in eleven here: INTERVAL ignored when MONTHLY meets BYMONTH, dates given twice, wrong days for `BYWEEKNO=1` and for BYMONTHDAY in yearly rules. A rule that matches nothing never returns, so that one invitation could freeze the application.
- **dateutil is wrong on weeks 52 and 53** at the turn of the year, which accounts for the 16 differences of our engine: all concern days that [Python's own `isocalendar()`](https://docs.python.org/3/library/datetime.html#datetime.date.isocalendar) places in week 52, as we do. rrule, a port of dateutil, repeats the error. The differences of rrule-temporal that were read concern the same weeks.
- **rrule** has had no release since 2023, and stops at RFC 5545.
- **rrule-temporal** is the best of the libraries. It weighs 223 KB, for it carries its own copy of Temporal, and refuses a rule that recurs every second, which the RFC allows.
- Starting in the middle of a series, as a calendar view does, our engine gave in all 3,000 cases the occurrences it gives when it starts from the first.

## Limits

The rules were drawn by us: they test combinations, not what calendars really hold. The reference used by the tests since then, [recurring-ical-events](https://github.com/niccokunzmann/python-recurring-ical-events) 3.10.3, rests on dateutil: it is independent of our code, not of dateutil's errors.
