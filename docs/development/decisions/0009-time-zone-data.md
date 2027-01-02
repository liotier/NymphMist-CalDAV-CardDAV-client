# 0009 - Time-zone model and data source

- Status: Accepted (decided by the owner on 2026-12-14; validated in M5 and M6); amended by [0018](0018-own-recurrence-expansion.md): embedded definitions are read by our own code, no longer through ical.js
- Date: 2026-12-14

## Context

Display conversions can rely on the browser's own time-zone database. Writing objects, however, requires VTIMEZONE components (R-DATA-31), and reading objects requires mapping Windows and legacy TZIDs (R-DATA-30). InfCloud shipped a hand-maintained 785 KB snapshot from 2015, wrong for every zone changed since.

Temporal ships in both blocking engines, Firefox 139 and Chromium 144, including `Temporal.ZonedDateTime.prototype.getTimeZoneTransition` ([MDN browser-compat-data](https://github.com/mdn/browser-compat-data), version 8.1.13). The browser therefore carries a current IANA database, updated with the browser itself.

Two questions follow:

1. Which definition governs the local times of an object whose TZID names a known zone: the VTIMEZONE embedded in the object, or the platform's database ?
2. Where do the VTIMEZONE definitions we write come from ?

## Options considered

- Ship VTIMEZONE definitions derived from IANA tzdata: generated at build time with a script of our own or an existing converter, or reused from a maintained dataset (Thunderbird's zone data, MPL-2.0; `@nextcloud/timezones`). This means a dataset to keep current and weight in the bundle.
- Generate them from the platform's database at runtime. Nothing is shipped and nothing has to be updated.

## Decision

1. **Governing definition.** A TZID that names an IANA zone known to the platform - directly, through CLDR's Windows mapping, or after stripping a legacy prefix - is interpreted with the platform's database through Temporal. The VTIMEZONE embedded in the object is used only for a TZID the platform does not know (for example Outlook's "Customized Time Zone"). Embedded definitions are often reduced to the rules in force when the object was written, while the platform has the full history and the current rules. This reverses the earlier assumption that historical accuracy comes from embedded definitions.
2. **VTIMEZONE for writing** is generated at runtime from the platform's transitions (`getTimeZoneTransition`). The yearly rule observed over recent years is expressed as RRULE-based STANDARD and DAYLIGHT observances; zones without daylight saving get a single STANDARD observance. No time-zone data is shipped.
3. **Windows names**: CLDR [windowsZones.xml](https://github.com/unicode-org/cldr/blob/main/common/supplemental/windowsZones.xml) (Unicode licence), converted into a small table by `scripts/generate-windows-zones.mjs` from the [cldr-core](https://www.npmjs.com/package/cldr-core) package, a development dependency; a unit test fails when an update of the package changes the table.
4. Existing VTIMEZONE components are never modified or removed (R-DATA-1). A generated one is added only when an edit introduces a TZID that the object did not reference.

## Consequences

- No time-zone data in the bundle except the Windows table; nothing in the first-screen budget (9.4).
- Resolution of TZIDs is tested with the read-only calendars (M5), the generated VTIMEZONEs with event editing (M6), as below.
- Displayed times follow the browser's tzdb version; two browsers with different versions may disagree on a recently changed zone, as any two clients do.
- Temporal is required, which R-QA-1 permits; no `Intl`-only fallback is written.

## Validation of the generated definitions (M6)

`packages/core/test/calendar/definition.test.ts` generates the definitions of 24 zones - with and without daylight saving, of both hemispheres, with half-hour changes, and with rules that changed recently - and compares, change by change:

- with the platform's own transitions, over the period that a definition covers: they agree for every zone;
- with the definitions that [vzic](https://github.com/libical/vzic) makes from tzdata, as packaged in [timezones-ical-library](https://www.npmjs.com/package/timezones-ical-library) (Apache-2.0), a development dependency that the tests alone use: they agree except for America/Santiago, America/Nuuk, Africa/Cairo and Asia/Jerusalem. The rules of these zones ("the Friday before the last Sunday") have no plain form in an RRULE, and vzic writes an approximation. `zdump`, which reads the IANA rules themselves, sides with our definitions in all four.

Two limits remain:

- the transitions of the next 28 years are read, the period after which weekdays and dates repeat; a rule that spills into another month only now and then, such as Egypt's in autumn, is written with a list of dates that ends there;
- a definition says what the platform knew when it was written. A government that changes its rules later makes it wrong for the clients that read it, as it does every VTIMEZONE; NymphMist itself reads the platform's rules (decision 1).
