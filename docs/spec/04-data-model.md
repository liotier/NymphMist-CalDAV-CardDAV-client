# 4. Data model

## 4.1 Formats

- On the wire, objects are **iCalendar** ([RFC 5545](https://www.rfc-editor.org/rfc/rfc5545)) and **vCard** ([RFC 6350](https://www.rfc-editor.org/rfc/rfc6350) version 4.0, [RFC 2426](https://www.rfc-editor.org/rfc/rfc2426) version 3.0) text. They are not XML: only the WebDAV envelope (PROPFIND, REPORT, multistatus) is XML. XML forms of the data exist (xCal [RFC 6321](https://www.rfc-editor.org/rfc/rfc6321), xCard [RFC 6351](https://www.rfc-editor.org/rfc/rfc6351)) but servers rarely offer them; we do not use them.
- Inside the core, each object is held as a **lossless tree of content lines** ([ADR 0013](../decisions/0013-content-line-model.md)): components, and for each property its group, name, parameters and value as received, with the original lines. [ical.js](https://github.com/kewisch/ical.js) interprets values where interpretation is hard: recurrence rules and their expansion, time arithmetic, time zones known only from a VTIMEZONE. The JSON forms jCal ([RFC 7265](https://www.rfc-editor.org/rfc/rfc7265)) and jCard ([RFC 7095](https://www.rfc-editor.org/rfc/rfc7095)) are not the internal representation; they may be produced for a host application or a future JMAP transport.
- Editing screens work on **view models** derived from the parsed tree (an `EventDraft`, a `ContactDraft`). [JSCalendar](https://www.rfc-editor.org/rfc/rfc8984) and [JSContact](https://www.rfc-editor.org/rfc/rfc9553) inform the shape of these view models, but they are never the stored format: conversion to and from them is not lossless enough.

## 4.2 Round-trip rules

- **R-DATA-1** The object as last received from the server is the source of truth. An edit changes only the properties and parameters the user changed, and those of R-DATA-9; everything else is written back exactly as received.
- **R-DATA-2** Unknown properties, parameters, components and `X-` extensions are preserved, including Apple's `itemN.` property groups.
- **R-DATA-3** Untouched content lines are written back byte for byte, with line endings normalised to CRLF: parameters and values are never reordered, re-quoted, re-escaped or re-cased. The test corpus checks that serialising an untouched object reproduces its bytes, and that after an edit every content line outside the edited properties is unchanged.
- **R-DATA-4** Parameter values follow [RFC 6868](https://www.rfc-editor.org/rfc/rfc6868) encoding (`^n`, `^'`, `^^`) in both directions.
- **R-DATA-5** The UID of an existing object is never changed. New objects get a UUID from `crypto.randomUUID()`. The resource name is chosen independently of the UID (R-PROTO-30).
- **R-DATA-6** Objects written by NymphMist carry `PRODID:-//NymphMist//NymphMist <version>//EN`. PRODID identifies the product that produced the serialisation, so it is replaced at every write; in vCards it is set on new contacts and replaced where present.
- **R-DATA-7** Text values are stored as plain text. HTML variants found in the data (`X-ALT-DESC;FMTTYPE=text/html` from Outlook) are preserved but never rendered as HTML ([security](06-security.md) R-SEC-2).
- **R-DATA-8** Control characters not allowed by RFC 5545/6350 (and by XML 1.0, since objects travel inside XML reports) are removed from user input before writing.
- **R-DATA-9 Properties maintained on every write** - with R-DATA-6, the only changes besides the user's own (R-DATA-1). In events: `DTSTAMP` and `LAST-MODIFIED` are set to the time of the write (in a stored object, DTSTAMP is equivalent to LAST-MODIFIED, [RFC 5545 section 3.8.7.2](https://www.rfc-editor.org/rfc/rfc5545#section-3.8.7.2)); `SEQUENCE` is incremented when the user is the organiser, or the event has none, and DTSTART, DTEND, DURATION, RRULE, RDATE, EXDATE or STATUS changed ([RFC 5546 section 2.1.4](https://www.rfc-editor.org/rfc/rfc5546#section-2.1.4)). In vCards: `REV` is set. A VTIMEZONE is added where R-DATA-31 requires it.

## 4.3 Contacts (vCard)

- **R-DATA-10 Versions.** Read 3.0 and 4.0. Write an existing contact in its own version. New contacts: 4.0 if the address book's `supported-address-data` advertises it, 3.0 otherwise. Never convert existing contacts silently.
- **R-DATA-11 vCard 2.1** is accepted only on import, converted to the target version (QUOTED-PRINTABLE and CHARSET parameters decoded). The server never receives 2.1.
- **R-DATA-12 Groups.** Two incompatible models exist in the wild: vCard 4.0 `KIND:group` with `MEMBER:urn:uuid:...`, and Apple's 3.0 dialect `X-ADDRESSBOOKSERVER-KIND:group` with `X-ADDRESSBOOKSERVER-MEMBER`. Some clients use `CATEGORIES` as groups instead. All three are read. A group card's members are matched by UID among the contacts of its own address book, ignoring case and a `urn:uuid:` prefix (Apple writes upper-case UUIDs, vCard 4.0 writes URNs); members that match no contact are counted, not hidden. A group card and a category of the same name, ignoring case and accents, are displayed as one group. New groups are written in the model already present in the address book; failing that, `KIND:group` for 4.0 address books and Apple's dialect for 3.0 ones. DAVx5 users choose between "groups as separate vCards" and "groups as categories", so both must look right.
- **R-DATA-13 Custom labels.** Apple's `itemN.TEL` + `itemN.X-ABLabel` grouping provides custom labels for telephone numbers, e-mail addresses, addresses, URLs, related names (`X-ABRELATEDNAMES`) and dates (`X-ABDATE`). They are displayed and editable.
- **R-DATA-14 Photos.** `PHOTO` as `data:` URI (4.0), inline base64 with `ENCODING=b` (3.0) or external URI. Uploaded photos are resized in the browser to the server's `max-image-size` (or a sane default) before upload. An untouched photo is never re-encoded. External photo URIs are not fetched automatically ([security](06-security.md) R-SEC-21).
- **R-DATA-15 Fields.** All RFC 6350 properties are editable or at least displayed and preserved, plus: `X-PHONETIC-FIRST-NAME`/`X-PHONETIC-LAST-NAME`, `X-SOCIALPROFILE`, `X-ANNIVERSARY`, `X-ASSISTANT`/`X-MANAGER` and their Evolution variants, [RFC 6474](https://www.rfc-editor.org/rfc/rfc6474) (birth and death places), [RFC 6715](https://www.rfc-editor.org/rfc/rfc6715), [RFC 8605](https://www.rfc-editor.org/rfc/rfc8605) and [RFC 9554](https://www.rfc-editor.org/rfc/rfc9554) extensions (preserved). "Displayed" means that every property of a contact appears in its view, under a label derived from its TYPE parameters, its Apple label or its name, except technical properties that tell a reader nothing: `VERSION`, `PRODID`, `REV`, `UID`, `CREATED`, `CLIENTPIDMAP`, `JSPROP`, `SORT-STRING`, `PROFILE`, `NAME`, `CLASS`, the group markers and members (displayed as the group), Apple's `X-ABLabel`, `X-ABADR`, `X-ABShowAs` and `X-ABUID` (which qualify another property), and Evolution's and Thunderbird's display flags (`X-EVOLUTION-FILE-AS`, `X-EVOLUTION-LIST*`, `X-EVOLUTION-WANTS-HTML`, `X-MOZILLA-HTML`). Inline binary data of other properties (a sound, a key) is shown as present, not as its base64 text.
- **R-DATA-16 Normalisation on input only.** Values typed by the user are normalised (for example `TYPE=internet` on e-mail addresses for 3.0 compatibility); values received from the server are never normalised unless the user edits them.

## 4.4 Events (iCalendar)

- **R-DATA-20 Component scope.** NymphMist edits VEVENT only. A calendar object resource holds one type of component besides VTIMEZONE ([RFC 4791 section 4.1](https://www.rfc-editor.org/rfc/rfc4791#section-4.1)), but a calendar collection may hold event resources next to task (VTODO), journal (VJOURNAL) and other resources, which are preserved untouched. Resources that break the rule by mixing component types are non-conformant and treated as foreign (R-DATA-23).
- **R-DATA-21** Synchronisation stores every resource of a collection, since `sync-collection` ([RFC 6578](https://www.rfc-editor.org/rfc/rfc6578)) cannot filter by component; views display VEVENT only. Other resources are kept to be counted (R-PROTO-40) and protected (R-DATA-22). The time-range `calendar-query` fallback (3.4) filters on VEVENT.
- **R-DATA-22** No resource containing a VTODO or VJOURNAL is ever written or deleted by NymphMist, except as part of deleting a whole collection after the confirmation required by R-PROTO-40.
- **R-DATA-23** An event whose resource also contains non-VEVENT components (non-conformant, R-DATA-20) is displayed read-only: by R-DATA-22 it can be neither edited, moved nor deleted.
- **R-DATA-24 Time values.** DATE (all-day), floating DATE-TIME, UTC DATE-TIME and DATE-TIME with TZID are all supported. Floating times are displayed in the viewer's zone and stay floating when edited. An edited event keeps its TZID unless the user changes it.
- **R-DATA-25 Recurrence.** RRULE, RDATE, EXDATE and overrides (`RECURRENCE-ID`) are expanded with ical.js. Editing scopes:
  - *this occurrence*: create or update an override; deleting adds an EXDATE (and removes the override);
  - *this and following*: split the series - end the original with `UNTIL` (in UTC when DTSTART has a TZID, as RFC 5545 requires) and create a new series with a new UID, moving later overrides to it; a COUNT is divided between the two series, and RDATE and EXDATE values are distributed on either side of the split; `RANGE=THISANDFUTURE` is not used, server support being poor;
  - *all occurrences*: edit the master; when the start time moves, shift override `RECURRENCE-ID`s consistently.
- **R-DATA-26 Rules beyond the editor.** Recurrence rules the editor cannot represent (complex BYSETPOS combinations, [RFC 7529](https://www.rfc-editor.org/rfc/rfc7529) RSCALE...) are displayed correctly, shown as "custom rule" and preserved verbatim unless the user replaces them.
- **R-DATA-27 Alarms.** VALARM with DISPLAY, AUDIO and EMAIL actions; [RFC 9074](https://www.rfc-editor.org/rfc/rfc9074) properties (UID, ACKNOWLEDGED, RELATED-TO for snoozes, PROXIMITY) preserved. A DISPLAY alarm we create has a DESCRIPTION, which RFC 5545 requires.
- **R-DATA-28 Properties edited.** SUMMARY, LOCATION, DTSTART/DTEND or DURATION, time zone, recurrence, alarms, DESCRIPTION, URL, CATEGORIES (with suggestions from the collection), CLASS, TRANSP, STATUS, and [RFC 7986](https://www.rfc-editor.org/rfc/rfc7986) COLOR, CONFERENCE and IMAGE. Everything else is preserved.
- **R-DATA-29 Attendees (G11).** ATTENDEE and ORGANIZER with CN, ROLE, PARTSTAT, RSVP. The user's identity comes from `calendar-user-address-set`. When the user is an attendee and not the organiser, only their own PARTSTAT is editable. Invitations are sent only by servers that advertise `calendar-auto-schedule` (RFC 6638); elsewhere attendees are informational and the event can be exported as an `.ics` to send by mail.

## 4.5 Time zones

- **R-DATA-30 TZID resolution order** ([ADR 0009](../decisions/0009-time-zone-data.md)): an IANA name known to the platform; a Windows name mapped through CLDR's [windowsZones](https://github.com/unicode-org/cldr/blob/main/common/supplemental/windowsZones.xml); a legacy prefixed name (`/mozilla.org/.../Europe/Paris`, `/citadel.org/...`) reduced to its IANA suffix - these three are interpreted with the platform's time-zone database; otherwise the VTIMEZONE in the object, interpreted through ical.js; otherwise floating, with a visible warning.
- **R-DATA-31** Objects we write include a VTIMEZONE for each TZID they reference ([RFC 5545 section 3.6.5](https://www.rfc-editor.org/rfc/rfc5545#section-3.6.5)), so that clients without time-zone-by-reference support interpret them correctly. Existing VTIMEZONE components are kept as received; when an edit introduces a TZID, its VTIMEZONE is generated at runtime from the platform's time-zone database ([ADR 0009](../decisions/0009-time-zone-data.md)).
- **R-DATA-32** Display conversions use the platform's time-zone database through Temporal (R-QA-1). The default display zone is the browser's (`Intl.DateTimeFormat().resolvedOptions().timeZone`), overridable in preferences.

## 4.6 Import

- **R-DATA-40** `.ics` files containing one or many events; components sharing a UID (a master and its overrides) are grouped into one resource. `METHOD` (present in invitations and published feeds) is removed before storing, as RFC 4791 forbids it in stored objects.
- **R-DATA-41** `.vcf` files containing one or many vCards, versions 2.1, 3.0 and 4.0.
- **R-DATA-42** Character encoding: UTF-8 expected; a byte-order mark is accepted; a file that is not valid UTF-8 is decoded as Windows-1252 after asking the user. Malformed line folding is tolerated.
- **R-DATA-43** Before anything is written the user sees a preview: number of items, target collection, duplicates found (same UID already present), items that will be skipped (VTODO in an event import, invalid items with the reason), and events whose import would make the server notify attendees (R-DATA-47).
- **R-DATA-44** Duplicate policy, chosen in the preview: update the existing item, skip, or import as a copy with a new UID.
- **R-DATA-45** Imported items are written one by one with `If-None-Match: *` (or `If-Match` for updates), with progress, cancellation, and a final report listing failures with their reasons. A partial import leaves the collection consistent.
- **R-DATA-46** Import runs in a Web Worker for large files; the limits (size, number of items) are configurable with generous defaults (for instance 50 MB, 20,000 items).
- **R-DATA-47 Imports and scheduling.** On a server with implicit scheduling (R-PROTO-38), importing an event whose organiser is the user and which has attendees - typically one's own meetings during a migration between servers - would make the server invite every attendee again. The preview counts such events and offers to import them without notification, by marking their attendees `SCHEDULE-AGENT=NONE` ([RFC 6638 section 7.1](https://www.rfc-editor.org/rfc/rfc6638#section-7.1)). The parameter stays in the stored objects; its support is verified per server in the test matrix.

## 4.7 Export

- **R-DATA-50** A single event or contact, a selection, or a whole collection.
- **R-DATA-51** A calendar exports as one `.ics` VCALENDAR containing every object's components and the VTIMEZONEs they need, with `NAME` (RFC 7986) and `X-WR-CALNAME` set to the calendar name. An address book exports as one `.vcf` with every vCard concatenated, in their stored versions.
- **R-DATA-52** Export never includes components NymphMist cannot interpret, unless the user exports a whole collection, in which case everything is included.

## 4.8 Subscriptions (G9, later)

A subscription is a read-only calendar published as an iCalendar feed (`webcal://` URLs are `https://` URLs).

- **R-DATA-60 Storage of the list.** Where the server supports Apple-style subscribed collections (resource type `subscribed` with a `source` URL; Radicale since 3.9.3), the subscription lives there and follows the user. Otherwise it is stored in the preferences.
- **R-DATA-61 Fetching.** Third-party feed hosts almost never send CORS headers, so a browser cannot fetch them directly. Feeds are fetched through the deployment's optional feed fetcher, a stateless component with SSRF protections ([deployment](08-deployment.md) 8.4, [security](06-security.md) R-SEC-31). Without it, only feeds on CORS-enabled hosts work, and the interface says so.
- **R-DATA-62** Feeds are cached in IndexedDB and refreshed according to `REFRESH-INTERVAL` (RFC 7986) or `X-PUBLISHED-TTL`, with a floor (for instance 15 minutes).
- **R-DATA-63** Feed data goes through the same parser, time-zone resolution and rendering as server data, and the same hostile-input rules.

So subscriptions are cheap in rendering and expensive in transport: the fetcher, its SSRF defences and the refresh policy are the real work.

## 4.9 Free/busy (G10, later)

- **R-DATA-70 Own availability** is computed locally from the user's calendars (TRANSP, STATUS, CLASS).
- **R-DATA-71 Other people's availability** requires the server: a `free-busy-query` REPORT (RFC 4791 section 7.10) on calendars where the user holds the `read-free-busy` privilege (Radicale supports it since 3.2.3, with a dedicated permission since 3.8.2), or a VFREEBUSY request through the scheduling outbox (RFC 6638) where advertised.

Free/busy for others is therefore a scheduling feature that depends on server support and permissions, not a by-product of reading calendars.
