# 10. Milestones

Each milestone is a vertical slice, usable end to end, sized for one or a few implementation sessions. Acceptance criteria are testable; requirement identifiers refer to the other chapters.

## M0 - Foundations

- Repository scaffolding per [architecture](02-architecture.md) 2.6: npm workspaces, TypeScript, Vite, Vitest, lint rules (9.2), SPDX headers.
- Continuous integration: lint, unit tests, CodeQL, dependency audit.
- Server matrix in containers (Radicale and Baïkal first) with seeded fixtures; the reference nginx configuration (8.2) running in front of Radicale, validated: `X-Script-Name` hrefs, well-known redirects, removal of `WWW-Authenticate`.
- Spikes closing the open decisions: calendar view component ([ADR 0008](../decisions/0008-calendar-view-component.md)), time-zone data ([ADR 0009](../decisions/0009-time-zone-data.md)), end-to-end tooling ([ADR 0010](../decisions/0010-end-to-end-test-tooling.md)), XML parsing in Node.js ([ADR 0007](../decisions/0007-typescript-and-tooling.md)), Lit under the strict CSP (R-SEC-4).
- **Accepted when** an empty Lit application is served by the reference nginx configuration with the strict CSP and no violation, in Firefox and Chromium, from CI.

## M1 - Sign-in and read-only calendars

- Pinned-mode sign-in with discovery (3.3) and diagnostics (7.4); first-run collection choice (7.3).
- Synchronisation (3.4) with IndexedDB cache; manual refresh.
- Views: month, multi-week, week, day, agenda; several calendars with colours; time-zone display; keyboard navigation.
- Recurrence expansion with overrides; TZID resolution (4.5).
- Link to the deployed source (R-SIGN-21).
- **Accepted when**: the seeded calendars display identically to Thunderbird's rendering of the same data (reviewed on a fixture set); no write request is ever issued (R-PROTO-21); hostile fixtures render inert; task-only calendars are listed apart and their objects are never downloaded into views.

## M2 - Event editing

- Create, edit, delete, duplicate, drag and drop, resize, move between calendars (3.5).
- Recurrence editing scopes (R-DATA-25, R-DATA-26); alarms (R-DATA-27); edited properties (R-DATA-28).
- Conflict detection and merge dialog (5.5).
- Calendar creation, renaming, recolouring, deletion with the task warning (R-PROTO-40).
- **Accepted when**: the round-trip corpus shows no loss on edited objects (R-DATA-1 to R-DATA-3); objects containing VTODO are never written (R-DATA-22); the differential test against InfCloud passes; all conflict scenarios in the test plan resolve without silent overwrite.

## M3 - Contacts, read-only

- Address books, virtualised contact list, search, name display and sorting, company contacts, contact view with actions, groups in all three models (R-DATA-12), photos.
- **Accepted when** 10,000 contacts load within budget (9.4) and Apple, Evolution and Android fixtures display every field they contain.

## M4 - Contact editing

- Full editor (R-DATA-13 to R-DATA-16), photos (R-DATA-14), group membership, moves between address books, address-book management, conflict merge for vCards.
- **Accepted when** the round-trip corpus shows no loss for 3.0 and 4.0 contacts, Apple custom labels survive editing, and groups edited in NymphMist display correctly in DAVx5 (both group methods) and Thunderbird.

## M5 - Import and export

- R-DATA-40 to R-DATA-52: single items and whole collections, previews, duplicate policy, Windows and legacy TZIDs, vCard 2.1, Web Worker for large files.
- **Accepted when** the fixture invitations from Outlook, Google and Apple import with correct times, and a calendar and an address book exported then imported into an empty collection are equivalent to the originals.

## M6 - Daily-use polish

- Preferences on the server (R-PROTO-50); interface translations seeded from InfCloud (R-UX-23); alarm notifications while open; event search; background calendars; offline reading signalled; open mode with CORS (7.2, 8.3); full accessibility audit.
- **Accepted when** a manual screen-reader pass completes the core scenarios, and preferences survive a browser whose storage is wiped.

## M7 - Subscriptions and free/busy

- Feed fetcher (8.4, R-SEC-31) and subscriptions (4.8); own availability and server free/busy (4.9).

## M8 - Attendees

- Attendee picker over the address books; scheduling through servers advertising `calendar-auto-schedule`; `.ics` export for the others (R-DATA-29).

## M9 - Embedding

- Documented element API and theming tokens (2.4); an example host page; optionally a proof of concept inside a mail client such as Roundcube.

## Later

MCP server on the headless core; JMAP transport; container image and other proxies; contact deduplication; delegated calendars.

## Open questions

1. **XML namespace URI** for NymphMist's dead properties (R-PROTO-50): it must sit under a domain the project controls, durably, since the URI is stored on users' servers.
2. **Credential persistence across reloads** (R-SEC-10): `sessionStorage` is the current choice; revisit if the threat model changes.
3. **Corporate method filtering** (8.5): gather evidence before specifying the tunnelling contingency.
4. **Feed fetcher implementation** (8.4): language and packaging, decided at M7.
5. **Licence "or later"** ([ADR 0012](../decisions/0012-licence.md)).
