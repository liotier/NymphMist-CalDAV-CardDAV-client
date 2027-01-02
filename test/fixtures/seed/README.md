# Seed fixtures

Data written to every server of the test matrix at the start of the integration and end-to-end runs (`test/servers/seed.ts`, specification 9.3). The files are iCalendar and vCard with CRLF line endings, kept byte for byte (`.gitattributes`).

- `event-single.ics`, `event-recurring.ics` (with an exception date and an overridden occurrence), `task-in-mixed-calendar.ics`: the calendar "personal", which accepts events and tasks. The task carries an unknown property with a quoted, comma-separated parameter, one of the inputs of the [ical.js experiment](../../../docs/development/research/icaljs-round-trip.md).
- `task-only.ics`: the calendar "tasks", which accepts tasks only (R-DATA-21).
- `contact-v4.vcf`, `contact-v3.vcf`: the address book "contacts".
- `contact-bob.vcf`: the address book of the second account.
- The account "carol" (M3) gets the contacts of the [corpus](../README.md) as their producers write them - Apple, Evolution, DAVx5, Google, vCard 4.0, an Apple group and a vCard 4.0 group - and, in an address book of its own, `../hostile/javascript-urls.vcf`. CardDAV requires a UID in every vCard ([RFC 6352 section 5.1](https://www.rfc-editor.org/rfc/rfc6352#section-5.1)) and Radicale refuses one without: the copy sent of a file that has none gets `UID:nymphmist-seed-<file name>`; the file itself stays as it is.
- The account "dave" (M4) starts empty: the end-to-end tests of editing (`test/e2e/contact-editing.e2e.test.ts`) give it, before each test, a fresh address book "scratch" holding `contact-v4.vcf` and `contact-v3.vcf`, and write to it.
- The account "many" (M3) holds the 10,000 generated contacts of the performance budget (specification 9.4), on Radicale only. They are not in this folder: `test/servers/many-contacts.ts` generates them and writes them into Radicale's storage, in the test files that need them.
- The account "erin" (M5) starts empty: the end-to-end tests of the calendar (`test/e2e/calendar.e2e.test.ts`) give it the events of the corpus, those of `../hostile/`, and the events and tasks of this folder.
- The account "fiona" (M6) starts empty: the end-to-end tests of the event editor (`test/e2e/event-editing.e2e.test.ts`) give it, before each test, a fresh calendar "work" holding `event-single.ics` and `event-recurring.ics`, and an empty one, "home", and write to both.
- The account "busy" (M5) holds the 1,000 generated events of the performance budget (specification 9.4), on Radicale only, from `test/servers/many-events.ts`.

Names, addresses and numbers are fictitious; telephone numbers use the reserved French range +33 6 00.
