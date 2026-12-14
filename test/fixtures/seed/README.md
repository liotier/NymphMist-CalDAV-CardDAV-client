# Seed fixtures

Data written to every server of the test matrix at the start of the integration and end-to-end runs (`test/servers/seed.ts`, specification 9.3). The files are iCalendar and vCard with CRLF line endings, kept byte for byte (`.gitattributes`).

- `event-single.ics`, `event-recurring.ics` (with an exception date and an overridden occurrence), `task-in-mixed-calendar.ics`: the calendar "personal", which accepts events and tasks. The task carries an unknown property with a quoted, comma-separated parameter, one of the inputs of the [ical.js experiment](../../../docs/research/icaljs-round-trip.md).
- `task-only.ics`: the calendar "tasks", which accepts tasks only (R-DATA-21).
- `contact-v4.vcf`, `contact-v3.vcf`: the address book "contacts".
- `contact-bob.vcf`: the address book of the second account.

Names, addresses and numbers are fictitious; telephone numbers use the reserved French range +33 6 00.
