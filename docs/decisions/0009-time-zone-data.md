# 0009 - Time-zone data source

- Status: Open (spike in M0)
- Date: 2026-12-14

## Context

Display conversions can rely on the browser's own time-zone database (Temporal, `Intl`). Writing objects, however, requires VTIMEZONE components (R-DATA-31), and reading objects requires mapping Windows and legacy TZIDs (R-DATA-30). InfCloud shipped a hand-maintained 785 KB snapshot from 2015, wrong for every zone changed since.

## Options

- Generate VTIMEZONE definitions at build time from current IANA tzdata, with a script of our own or with an existing converter.
- Reuse a maintained dataset in ical.js-compatible form: Thunderbird's zone data (MPL-2.0) or `@nextcloud/timezones` (licence to verify; a peer dependency of calendar-js).
- Windows names: CLDR [windowsZones.xml](https://github.com/unicode-org/cldr/blob/main/common/supplemental/windowsZones.xml) (Unicode licence), converted at build time.

## Requirements on the outcome

- Updated by an automated dependency process, not by hand.
- Loaded on demand (not in the first-screen budget, 9.4).
- Data for a zone are those in force today and for future dates; historical accuracy for past events comes from VTIMEZONE components already present in the objects.

## Decision

To be taken at the end of the M0 spike, recorded here.
