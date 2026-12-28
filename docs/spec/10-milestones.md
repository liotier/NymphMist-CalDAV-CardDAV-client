# 10. Milestones

Each milestone is a vertical slice sized for one implementation session, two at most, so that the owner can review the result and redirect the work between slices. Acceptance criteria are testable; requirement identifiers refer to the other chapters.

**Order.** The headless core comes first, because it can be tested against a real server before any interface exists. Contacts come before calendars (decided by the owner on 2026-12-14): they exercise the whole stack - sign-in, synchronisation, cache, writes, conflicts, round-trips - with far less interface risk than the calendar views, whose component is still undecided ([ADR 0008](../decisions/0008-calendar-view-component.md)).

## M0a - Foundations

- Repository scaffolding per [architecture](02-architecture.md) 2.6: npm workspaces, TypeScript, Vite, Vitest, lint rules (9.2), SPDX header check.
- Continuous integration: lint, type check, unit tests, build, dependency audit, CodeQL, end-to-end tests in Firefox and Chromium.
- An empty Lit application, built by Vite and served with the headers of R-SEC-4 by a minimal test server.
- Decisions closed: [ADR 0007](../decisions/0007-typescript-and-tooling.md) confirmed or amended; [ADR 0010](../decisions/0010-end-to-end-test-tooling.md) taken; Lit under the strict CSP and Trusted Types verified ([ADR 0003](../decisions/0003-lit.md)).
- **Accepted when** the built empty application renders in Firefox and Chromium under the R-SEC-4 policy with no CSP or Trusted Types violation (R-SEC-6), from CI.

## M0b - Reference server and proxy

- Radicale and Baïkal with seeded fixtures, installed natively in CI as in local runs (Radicale from PyPI, Baïkal on PHP; [ADR 0010](../decisions/0010-end-to-end-test-tooling.md)) - the containers first planned were dropped.
- The reference nginx configuration (8.2) in `deploy/nginx/`, in front of Radicale; end-to-end tests run through it.
- **Accepted when** tests show that hrefs carry the `/dav/` prefix (`X-Script-Name`), the well-known paths redirect, 401 responses reach the browser without `WWW-Authenticate`, the empty application is served through nginx with all the headers of R-SEC-4 and R-SEC-5, and the Radicale capabilities marked "to verify" in the [Radicale notes](../research/radicale.md) are settled.

## M1 - Headless core

- Lossless content-line model and its round-trip corpus ([ADR 0013](../decisions/0013-content-line-model.md), R-DATA-1 to R-DATA-4, R-DATA-8).
- Transport (R-PROTO-1 to R-PROTO-7): XML request building and namespace-aware parsing, injected `fetch`, timeouts and cancellation, error classification (7.4); XML implementation for Node.js confirmed ([ADR 0007](../decisions/0007-typescript-and-tooling.md)).
- Discovery (3.3) and synchronisation (3.4, R-PROTO-22) for CalDAV and CardDAV, with an in-memory store.
- **Accepted when** untouched corpus objects serialise byte for byte (R-DATA-3); discovery and synchronisation pass under Node.js against Radicale and Baïkal through the reference proxy, including forgotten sync tokens, and against recorded responses for the ctag fallback; hostile values never break an XML request (R-PROTO-2); no write request is issued (R-PROTO-21).

## M2 - Sign-in and application shell

- Pinned-mode sign-in (7.2) with diagnostics (7.4); session handling (7.5, R-SEC-10 to R-SEC-13).
- First-run collection choice (7.3), stored locally.
- IndexedDB cache (2.5, R-ARCH-7), coordination between tabs (R-ARCH-8), refresh triggers (R-PROTO-20) and manual refresh.
- Message catalogue mechanism with the English catalogue (R-UX-20).
- Link to the deployed source (R-SIGN-21).
- **Accepted when** a user signs in to the reference deployment by typing a user name and a password and sees the collections found; each row of the diagnostics table (7.4) is reproduced by an end-to-end test; no native authentication dialog appears (R-SIGN-2); no write request is issued (R-PROTO-21).

## M3 - Contacts, read-only

- Address books, virtualised contact list, search, name display and sorting, company contacts, contact view with actions, groups in all three models (R-DATA-12), photos.
- **Accepted when** 10,000 contacts load within budget (9.4); Apple, Evolution and Android fixtures display every field they contain; hostile fixtures render inert; no write request is issued (R-PROTO-21).

## M4 - Contact editing

- Full editor (R-DATA-13 to R-DATA-16), photos (R-DATA-14), group membership, moves between address books, address-book management.
- Writes (3.5) with the maintained properties (R-DATA-9); conflict handling for vCards (5.5).
- **Accepted when** the corpus shows every untouched line unchanged after edits of 3.0 and 4.0 contacts (R-DATA-3); Apple custom labels survive editing; groups edited in NymphMist display correctly in DAVx5 where they are categories, and in CardBook in the three models (Apple's group cards, vCard 4.0 group cards, categories); DAVx5 can edit a contact that NymphMist created; Thunderbird keeps the groups of the contacts it edits; all conflict scenarios in the test plan resolve without silent overwrite (R-UX-6). Record and manual protocol: [acceptance/m4.md](../acceptance/m4.md).
- **Restated in M4d, accepted by the owner on 2026-12-16.** The criterion first asked that groups display correctly in Thunderbird. Its own CardDAV address books show none, from any client: mailing lists are not synchronised with the server ([bug 1668791](https://bugzilla.mozilla.org/show_bug.cgi?id=1668791), open) and categories are not shown ([bug 1764184](https://bugzilla.mozilla.org/show_bug.cgi?id=1764184), in progress). What can be checked is that Thunderbird does not undo them: an edit made there keeps the contact's categories and the UID that group cards name. The CardBook add-on, which displays groups, is tested as information.
- **Restated on 2026-12-24, on the owner's suggestion.** The criterion asked that groups display correctly in DAVx5 with both of its group methods. Group cards did not show as groups in any of three Android contacts apps, those of the seed, which NymphMist did not write, no more than its own: the cause is not what NymphMist writes, which CardBook displays and the checks on the server confirm. (It was found on 2026-12-27: the DAVx5 account used categories.) How a telephone shows group cards is therefore no longer a condition. That a contact of NymphMist can be edited there is one, since the tests showed such an edit lost without a word ([ADR 0017](../decisions/0017-uid-of-new-vcards.md)).

## M5 - Calendars, read-only

- Calendar view spike closing [ADR 0008](../decisions/0008-calendar-view-component.md).
- Views: month, multi-week, week, day, agenda; several calendars with colours; time-zone display; keyboard navigation.
- Recurrence expansion with overrides; TZID resolution (4.5, [ADR 0009](../decisions/0009-time-zone-data.md)).
- **Accepted when** the occurrences of the recurring fixtures match the independent reference (9.3); no write request is issued (R-PROTO-21); hostile fixtures render inert; task resources are never displayed and task-only calendars are listed apart (R-DATA-21).
- **Accepted on 2026-12-24**: evidence in [the acceptance record](../acceptance/m5.md).

## M6 - Event editing

- Create, edit, delete, duplicate, drag and drop, resize, move between calendars (3.5).
- Recurrence editing scopes (R-DATA-25, R-DATA-26); alarms (R-DATA-27); edited properties (R-DATA-28); maintained properties (R-DATA-9); generated VTIMEZONEs (R-DATA-31).
- Implicit scheduling warnings (R-PROTO-38); conflict handling extended to events (5.5).
- Calendar creation, renaming, recolouring, deletion with the task warning (R-PROTO-43, R-PROTO-40).
- **Accepted when** the corpus shows every untouched line unchanged after edits (R-DATA-3); resources containing VTODO are never written (R-DATA-22); generated VTIMEZONEs match the reference definitions for the sample of zones ([ADR 0009](../decisions/0009-time-zone-data.md)); all conflict scenarios in the test plan resolve without silent overwrite (R-UX-6).

## M7 - Import and export

- R-DATA-40 to R-DATA-52: single items and whole collections, previews, duplicate policy, scheduling on import (R-DATA-47), Windows and legacy TZIDs, vCard 2.1, Web Worker for large files.
- **Accepted when** the fixture invitations from Outlook, Google and Apple import with correct times, and a calendar and an address book exported then imported into an empty collection are equivalent to the originals.

## M8 - Daily-use polish

- Preferences on the server (R-PROTO-50); interface translations seeded from InfCloud (R-UX-23); alarm notifications while open; event search; background calendars; offline reading in an open tab, signalled; open mode with CORS (7.2, 8.3); full accessibility audit.
- **Accepted when** the core scenarios can be completed by the keyboard alone, with their outcomes said (R-UX-14, R-UX-15), and preferences survive a browser whose storage is wiped.
- The first criterion asked for "a manual screen-reader pass" until the milestone was reviewed. Nobody on the project uses a screen reader, and one who does not cannot judge what it says; the criterion is now what the project can establish: the standards, followed to the letter and checked by machine (9.3). The judgement of people who depend on it is wanted, and will come when it can. (Decided by the owner in M8.)
- After it, at the owner's request, the frame of the application was drawn again to the standard of the calendar in it: one grid, one height of control, three sizes of text, a rank for every button (R-UX-40 to R-UX-43).

## M9 - Subscriptions and free/busy

- Feed fetcher (8.4, R-SEC-31) and subscriptions (4.8); own availability and server free/busy (4.9).

## M10 - Attendees

- Attendee picker over the address books; scheduling through servers advertising `calendar-auto-schedule`; `.ics` export for the others (R-DATA-29); when those invited are busy, where the server knows (R-DATA-71).

## M11 - Embedding

- Documented element API and theming tokens (2.4); an example host page; optionally a proof of concept inside a mail client such as Roundcube.
- The proof of concept waits for someone who runs such a client. The example stands for one in what matters here: a page of another look, which writes messages, and a server that knows the user's password and passes the requests on, as a web mail does.

## M12 - Beyond the plan

What the end of the plan left worth doing, each part in a commit of its own, so that the owner can take or leave it alone.

- Birthdays of contacts in the calendar (R-DATA-72).
- Printing: a month, a week, an agenda, an event, a contact (R-UX-31).
- Dates of contacts without their year, and none that does not exist (R-DATA-17).
- Undo of the last change of an event or a contact, a drag above all (R-UX-8).
- A new event drawn on free time in the views that have a grid (5.1).
- A file dropped on the page to import it (5.3), and the application installed in a window of its own (8.1).
- Words for a server that refuses to delete a shared calendar (3.8); a search of people to invite that stays quick among 10,000 contacts.

## Packaging, before the announcement

Not numbered: it waits for the owner's decision to announce NymphMist, not for its turn.

- The published image, the two stacks, the release archive, versions, and the updates of the images (8.7).
- **Accepted when** each audience of 8.7 goes from nothing to a sign-in by following its guide, in CI, from the published artefacts; the stack with Radicale starts from Portainer Community Edition, by hand; a rebuilt base image leads to a pull request without anyone looking for it.

## Later

MCP server on the headless core; JMAP transport; other proxies (Traefik); contact deduplication; delegated calendars.

## Open questions

1. ~~**Feed fetcher implementation** (8.4): language and packaging.~~ Decided in M9: a Node.js service without dependencies, a container of the Compose stack ([ADR 0020](../decisions/0020-feed-fetcher.md)).

Closed: credential persistence across reloads ([ADR 0014](../decisions/0014-credentials-for-the-tab-lifetime.md)).
