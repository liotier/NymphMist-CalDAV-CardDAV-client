# Fixtures

| Folder | Content | Used by |
|---|---|---|
| `corpus/` | iCalendar and vCard objects covering the dialects NymphMist must preserve | byte-level round-trip tests (R-DATA-3), `packages/core/test/model/` |
| `hostile/` | Objects built to attack a client: markup and scripts in values, `javascript:` and other dangerous URLs, hostile colours, time zones and participants, invalid UTF-8; events made to keep it busy for ever (below) | model tests; `packages/core/test/calendar/hostile.test.ts` (R-SEC-24); rendering tests in `test/e2e/contacts.e2e.test.ts` and `calendar.e2e.test.ts` (R-SEC-1, R-SEC-3, R-SEC-21, R-SEC-24) |
| `import/` | Files to import: invitations, vCard 2.1, other encodings, broken files (below) | `packages/core/test/io/` (R-DATA-40 to R-DATA-47), `test/integration/import-export.integration.test.ts` |
| `recurrence/` | Recurring events: the examples of RFC 5545 section 3.8.5.3 (`rfc5545-examples.ics`), and time zones, clock changes, EXDATE, RDATE and overrides (`cases.ics`). `expected.json` holds the occurrences that an independent implementation finds in them, in `corpus/` and in `seed/`, and those of rules drawn at random; `test/reference/occurrences.py` writes it, never a person | `packages/core/test/calendar/` (R-DATA-25), `test/integration/recurrence-reference.integration.test.ts` |
| `recorded/` | Responses captured verbatim from Radicale through the reference proxy ([its README](recorded/README.md)) | replay tests of discovery and of the ctag fallback, `packages/core/test/sync/` |
| `seed/` | Data written to the test servers at the start of each integration and end-to-end run ([its README](seed/README.md)) | `test/servers/` |
| `thunderbird/` | Files exchanged with Thunderbird (below) | `packages/core/test/io/thunderbird.test.ts` (R-DATA-43) |

Every `.ics` and `.vcf` file has CRLF line endings and is kept byte for byte (`.gitattributes`). Names, addresses, telephone numbers and identifiers are invented, and no test contacts any of them. An invented number may still belong to someone, so none of them should ever be dialled.

## Events that would stop a client

Each of these events, of a few hundred bytes, once took seconds to compute at each display, or left the calendar without any event (R-SEC-24). Those that take megabytes, such as an event with a date in every year or five hundred rules, are made by the tests and not stored.

| File | What it asks for |
|---|---|
| `duration-beyond-time.ics` | a duration of almost a thousand million days, which leads to a date that the platform refuses |
| `months-apart.ics` | the month that comes twelve million months later |
| `every-second.ics` | every second of every day of the year, as three lists that multiply each other |
| `alarms-far-apart.ics` | an alarm ten thousand years before each occurrence, and another as long after |
| `changing-zone.ics` | a time zone whose clocks change every second |

## The corpus is synthetic, for now

The objects in `corpus/` were written for this project. Each is modelled on what a producer is known to emit - its PRODID, its extension properties, its folding and quoting habits - but none is an export captured from that producer. They exercise the parser on the features that matter; they do not prove compatibility with real files. Anonymised real exports are welcome and will be added beside them, named after their producer and version.

| File | Modelled on | What it exercises |
|---|---|---|
| `apple-event.ics` | Apple Calendar | `X-APPLE-STRUCTURED-LOCATION` with quoted parameters holding commas and an apostrophe, VALARM with `ACKNOWLEDGED` (RFC 9074), escaped text, long folded lines |
| `google-event.ics` | Google Calendar | attendees with `X-NUM-GUESTS`, a quoted `CN` with a comma, an empty `LOCATION` |
| `outlook-event.ics` | Outlook | Windows TZID, quoted `TZID` parameter, `X-ALT-DESC;FMTTYPE=text/html`, `X-MICROSOFT-*`; folded at 74 octets with tab continuations |
| `thunderbird-legacy-event.ics` | Lightning before 2011 | `/mozilla.org/20050126_1/` TZID prefix, `X-MOZ-*` |
| `evolution-event.ics` | Evolution | `/freeassociation.sourceforge.net/` TZID prefix, `X-EVOLUTION-ALARM-UID` |
| `kde-event.ics` | KDE PIM | all-day yearly event, `X-KDE-*` |
| `tasks-org-task.ics` | tasks.org through DAVx5 | a VTODO with `RELATED-TO` and a TZID given by reference (RFC 7809), which must survive untouched (R-DATA-22) |
| `journal.ics` | - | a VJOURNAL |
| `recurrence-edge-cases.ics` | - | `RSCALE` and `SKIP` (RFC 7529), `RDATE;VALUE=PERIOD`, multi-valued `EXDATE`, an override |
| `rfc7986-properties.ics` | - | `NAME`, `COLOR`, `REFRESH-INTERVAL`, `CONFERENCE` with multi-valued `FEATURE`, `IMAGE` |
| `parameter-edge-cases.ics` | the [ical.js experiment](../../docs/development/research/icaljs-round-trip.md) | multi-valued and quoted parameters, RFC 6868 encodings, lower-case names, empty and repeated parameters, an unquoted double quote |
| `short-folds.ics` | producers that fold early | folds every 30 octets, through accented characters and a euro sign |
| `apple-contact.vcf`, `apple-group.vcf` | Apple Contacts | `itemN.` groups with `X-ABLabel`, `X-ABRELATEDNAMES`, `X-ABDATE`, lower-case `type=` parameters, inline photo, Apple groups (R-DATA-12, R-DATA-13) |
| `google-contact.vcf` | Google Contacts | vCard 3.0, `\:` escapes in URLs, categories |
| `davx5-contact.vcf` | DAVx5 on Android | phonetic names, `IMPP`, `X-SIP` |
| `evolution-contact.vcf` | Evolution | `X-EVOLUTION-*` properties and parameters |
| `vcard4-contact.vcf` | RFC 6350 section 8 | vCard 4.0: `VALUE=uri` telephone numbers, quoted `TYPE` lists, `PREF`, partial dates, `BIRTHPLACE` (RFC 6474) |
| `vcard4-group.vcf` | RFC 6350 | `KIND:group` with `MEMBER` |
| `two-vcards.vcf` | - | two objects in one file, one of them with lower-case names |

## The files to import are synthetic too

`import/` follows the same rule as the corpus: written for this project after what each producer is known to emit, none captured from it. `windows-1252.vcf` is the only file here that is not UTF-8.

| File | Modelled on | What it exercises |
|---|---|---|
| `outlook-invitation.ics` | Exchange and Outlook | `METHOD:REQUEST`, a Windows TZID with its definition from the year 1601, a weekly meeting with one occurrence moved to another day |
| `google-invitation.ics` | Google Calendar | `METHOD:REQUEST`, a time in New York between the clock changes of America and Europe, `X-NUM-GUESTS` |
| `apple-invitation.ics` | Apple Calendar | `METHOD:REQUEST`, an event across the hour that a clock change removes, a structured location |
| `windows-zones.ics` | booking sites | Windows TZIDs that the file does not define, one quoted; a zone that nobody knows; an event without UID; `X-WR-CALNAME` |
| `broken.ics` | - | each reason not to import something, beside three events that are imported; a wrapped line; a file cut short |
| `outlook-21.vcf` | Outlook | vCard 2.1: quoted-printable in Windows-1252 and in UTF-8, soft line breaks, a photo in base64 that ends at an empty line, `LABEL`, `GEO`, `X-MS-*` |
| `android-21.vcf` | Android | vCard 2.1: several cards, `X-ANDROID-CUSTOM`, base64 without indentation, a card without a name, one that names nobody, an `AGENT` |
| `windows-1252.vcf` | older exports | accents, typographic quotes and a euro sign in Windows-1252 |
| `broken.vcf` | - | two versions of one contact, missing FN, N and UID, a broken line, vCard 5.0, a file cut short |

## Files that Thunderbird wrote

`thunderbird/` holds the only files here that another program really wrote. `given.ics` and `given.vcf` are exports by NymphMist of the events and contacts of `corpus/`, `import/` and `recurrence/`; Thunderbird 153.9.0 ESR imported them on 2026-12-24, then exported them as `exported.ics` and `exported.vcf`, by the functions behind its menus. They show how it rewrites what it is given: defaults left out, lists cut into several properties, commas escaped in URIs, and what it does not keep.
