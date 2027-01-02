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
- **Accepted on 2027-01-01**: evidence in [the acceptance record](../acceptance/m6.md).

## M7 - Import and export

- R-DATA-40 to R-DATA-47 and R-DATA-50 to R-DATA-52: single items and whole collections, previews, duplicate policy, scheduling on import (R-DATA-47), Windows and legacy TZIDs, vCard 2.1, Web Worker for large files.
- **Accepted when** the fixture invitations from Outlook, Google and Apple import with correct times, and a calendar and an address book exported then imported into an empty collection are equivalent to the originals.
- **Accepted on 2027-01-01**: evidence in [the acceptance record](../acceptance/m7.md).

## M8 - Daily-use polish

- Preferences on the server (R-PROTO-50); interface translations seeded from InfCloud (R-UX-23); alarm notifications while open; event search; background calendars; offline reading in an open tab, signalled; open mode with CORS (7.2, 8.3); full accessibility audit.
- **Accepted when** the core scenarios can be completed by the keyboard alone, with their outcomes said (R-UX-14, R-UX-15), and preferences survive a browser whose storage is wiped.
- The first criterion asked for "a manual screen-reader pass" until the milestone was reviewed. Nobody on the project uses a screen reader, and one who does not cannot judge what it says; the criterion is now what the project can establish: the standards, followed to the letter and checked by machine (9.3). The judgement of people who depend on it is wanted, and will come when it can. (Decided by the owner in M8.)
- After it, at the owner's request, the frame of the application was drawn again to the standard of the calendar in it: one grid, one height of control, three sizes of text, a rank for every button (R-UX-40 to R-UX-43).
- **Accepted on 2027-01-01**: evidence in [the acceptance record](../acceptance/m8.md).

## M9 - Free/busy

- Own availability and server free/busy (4.9).
- Subscriptions to published calendars, with the feed fetcher that they need, were written here too, and withdrawn at the owner's decision ([ADR 0020](../decisions/0020-feed-fetcher.md)).
- **Accepted on 2027-01-01**: evidence in [the acceptance record](../acceptance/m9.md).

## M10 - Attendees

- Attendee picker over the address books; scheduling through servers advertising `calendar-auto-schedule`; `.ics` export for the others (R-DATA-29); when those invited are busy, where the server knows (R-DATA-71).
- **Accepted on 2027-01-01**: evidence in [the acceptance record](../acceptance/m10.md).

## M11 - Embedding

- Documented element API and theming tokens (2.4); an example host page; optionally a proof of concept inside a mail client such as Roundcube.
- The proof of concept waits for someone who runs such a client. The example stands for one in what matters here: a page of another look, which writes messages, and a server that knows the user's password and passes the requests on, as a web mail does.
- **Accepted on 2027-01-01**: evidence in [the acceptance record](../acceptance/m11.md).

## M12 - Beyond the plan

What the end of the plan left worth doing, each part in a commit of its own, so that the owner can take or leave it alone.

- Birthdays of contacts in the calendar (R-DATA-72).
- Printing: a month, a week, an agenda, an event, a contact (R-UX-31).
- Dates of contacts without their year, and none that does not exist (R-DATA-17).
- Undo of the last change of an event or a contact, a drag above all (R-UX-8).
- A new event drawn on free time in the views that have a grid (5.1).
- A file dropped on the page to import it (5.3), and the application installed in a window of its own (8.1).
- Words for a server that refuses to delete a shared calendar (3.8); a search of people to invite that stays quick among 10,000 contacts.
- **Accepted on 2027-01-01**: evidence in [the acceptance record](../acceptance/m12.md).

## M13 - Duplicate contacts

- Finding the contacts that may be the same person (R-DATA-73), and remembering those who are not (R-DATA-75).
- Merging a pair, with the user's choices, its groups, and its undo (R-DATA-74, R-PROTO-44, R-UX-8).
- **Accepted when** no property of either card is lost without having been named to the user, for every pair of the fixture corpus; every failure between two writes leaves both contacts, and merging again ends with one; a merged contact is right in DAVx5 and in CardBook, its groups included; pairs are found among 10,000 contacts without the page being held up (9.4).
- **Accepted on 2027-01-01**: evidence in [the acceptance record](../acceptance/m13.md).

## M14 - Contacts and calendar together

Planned at the owner's request (1 January 2027). In this order, each part in a commit of its own:

- **Room first** (R-EMB-8, 9.4). Of the two parts, contacts and calendar, the one that is not on the screen comes after the first refresh. Done on 1 January 2027: with the largest catalogue, 192 KB instead of 199 when the calendar is first, 171 KB when the contacts are. That is not much, and M14 to M16 have to live on it: should they not, what only writes in the core - merging, groups, collections, import - comes later too.
- Who is who: the people of an event among the contacts (R-DATA-76).
- From an event, the card of a person, in place; and "Add to contacts" for somebody who has none (5.1).
- The events of a contact, on its card (R-DATA-77, 5.2); "New event" with that person invited.
- **Accepted when** every person of the fixture invitations (Outlook, Google, Apple) who has a card is recognised, and nobody else; the telephone number of somebody invited is two clicks away from the month, and the event is there again after one more; the events of a contact are right for a series, a moved occurrence, a cancelled event and a refusal; opening a card among 10,000 contacts and 1,000 events takes no longer than before (9.4); nothing is written and nothing asked of the server by any of it; the first screen is under its budget in all seventeen languages.
- **Accepted on 2027-01-01**: evidence in [the acceptance record](../acceptance/m14.md).

## M15 - Actions on several contacts

- Choosing several contacts in the list, by mouse, finger and keyboard (5.2).
- Moving them, deleting them, putting them into groups or taking them out, exporting them (R-PROTO-45, R-DATA-50).
- Undo of the whole (R-UX-8).
- **Accepted when** 500 of 10,000 contacts are moved, deleted, and brought back, on Radicale and Baïkal, each ending where it was with every line unchanged (R-DATA-3); a contact changed elsewhere meanwhile is left alone and named; an interruption at any point, by the user, the network or the server, loses nothing and says what was done; adding 200 contacts to a group that is a card writes that one card once; what was chosen can be told without seeing colours, and by a screen reader; other clients show the same address books and groups afterwards.
- **Accepted on 2027-01-01**: evidence in [the acceptance record](../acceptance/m15.md).

## M16 - Keyboard shortcuts

- The shortcuts of R-UX-16, their list behind "?" and in the account menu, their names in the tooltips, and the preference that turns them off.
- **Accepted when** each does what its button does, in both browsers, and on French, Ukrainian and Persian keyboards as on an American one; none acts while the user types, in a dialog, or when NymphMist is a component in somebody else's page; none writes anything by itself; with the preference off, none acts; no command of the browser or of a screen reader is taken away, but for the `/` of Firefox (R-UX-16).
- **Accepted on 2027-01-01**: evidence in [the acceptance record](../acceptance/m16.md). Escape was added the same day, after the owner had tried the keys: it is "Cancel", hence acts in the fields of a form, and whatever the preference says.

## Packaging, before the announcement

Not numbered: it waits for the owner's decision to announce NymphMist, not for its turn.

- The published image, the two stacks, the release archive, versions, and the updates of the images (8.7).
- **Accepted when** each audience of 8.7 goes from nothing to a sign-in by following its guide, in CI, from the published artefacts; the stack with Radicale starts from Portainer Community Edition; a rebuilt base image leads to a pull request without anyone looking for it.
- **Made on 2027-01-01; first candidate, [0.1.0-rc.1](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/tag/v0.1.0-rc.1), on 2027-01-02**: evidence, and what is left, in [the acceptance record](../acceptance/packaging.md). Portainer was to be tried by hand; CI does it at every change.

## Later

What could follow, as weighed on 28 December 2026, at the end of M12. None of it is decided: the opinions are those of the session that wrote M12, for the owner to contradict, and each part would begin with requirements of its own. The first of them, duplicates among contacts, has since become M13. Others were added on 31 December 2026, after questions of the owner, who has since chosen three of them: they are M14, M15 and M16.

Worth doing next, in this order:

- **An MCP server on the headless core.** The core was kept free of any browser for this (1.5, R-ARCH-1), and Node.js 26 has the `Temporal` that the core needs ([release notes](https://nodejs.org/en/blog/release/v26.0.0)). What is left to decide is trust, not code. Much of a calendar is written by others, and any invitation can carry instructions for the agent that reads it ([indirect prompt injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)): an agent that may also write can thus be made to write by a stranger. Hence reading alone at first, in a process of the user's own, with the credentials of the user; writing later, each change confirmed outside the conversation. Medium cost.
- **Answers that come as a file.** On a server that does not schedule, such as Radicale, those invited answer by e-mail, often with a `REPLY` ([RFC 5546 section 3.2.3](https://www.rfc-editor.org/rfc/rfc5546#section-3.2.3)), which the import refuses today with its reason. The organiser notes the answer by hand instead (R-DATA-29). Read, the file would say "Lise Meitner accepts" and need one click; an answer from somebody who was not invited, or to a time that has changed since (`SEQUENCE`), would have to be refused. Small cost, small benefit: the hand does it already.
- **Sign-in left to the web server.** A household or an association with a single sign-on in front of its services still needs a password for the DAV server. Radicale can take the name of the user from the web server ([`http_x_remote_user`](https://radicale.org/v3.html)); the application would then ask for nothing. Little code and much thought: what an expired session looks like to `fetch`, what protects a write from a forged request once a cookie is enough for it, what signing out means. A decision record first, and somebody who needs it.

When somebody asks for it:

- **Calendars that are files of the site.** ADR 0020 refuses that something on the server fetch whatever address a user types. Files `.ics` in the folder of the application, named in `config.json`, are another matter: static files, on our own origin, shown as calendars that nobody may write. The public holidays of a country are such a file, which changes once a year. A feed becomes one when the administrator has `cron` run `curl` every hour, at an address that they chose: no program of ours, nothing for a user to aim at, no change of the policy of the site. Against it: only this client would show these calendars, which `vdirsyncer` gives to all, and only the administrator could add one. Medium cost.
- **A printed address list.** Printing the contacts gives what the screen shows of them (R-UX-31). Names, telephone numbers and addresses of a whole address book on paper still have their public: associations, emergency folders, whoever has no telephone. Small.
- **A contact as a QR code**, to pass it from an office screen to a telephone that shares no network with it. A card without its photo fits: a code holds up to [2,953 bytes](https://en.wikipedia.org/wiki/QR_code). Small, but the drawing of codes is either a dependency or some 300 lines of ours.
- **The first time that suits everybody.** M10 shows when those invited are busy; to propose a time from the same answers is arithmetic. Only for servers that schedule.
- **Delegated calendars** (`calendar-proxy`, 3.3): one more step of discovery, for few servers; Radicale has none of it ([study](../research/radicale.md)), so the owner could not test it.
- **Traefik.** It is a proxy, and its maintainers [declined](https://github.com/traefik/traefik/issues/4240) to have it serve files: the image of 8.7 behind it is the answer, with an example for Compose. It waits for the first release.

Not worth it, as things stand:

- **A tab that says it runs a former version.** Weighed on 1 January 2027, after a gesture that failed on a phone and passed once its tabs were closed ([M6, 5.5](../acceptance/m6.md#55-results)). A tab that stays open, which is what a calendar is for, runs the program of the day it was opened. The owner doubts that a notice is worth much, and two things already speak for that: the version now stands beside "Source code", and a tab whose code is gone from the server says to reload the page. Testers are [told](../../../test/manual/README.md) to begin with fresh tabs.
- **Managing shares.** The owner's decision of 1 January 2027: no standard describes it (the [draft for WebDAV](https://datatracker.ietf.org/doc/draft-pot-webdav-resource-sharing/) expired), so that each server would need an adapter of its own, and NymphMist is to remain at home with any DAV server. Who shares what with whom is the affair of the server and of its own tools, as [Radicale](https://radicale.org/v3.html) has since version 3.7.0. What is shared with the user appears here like the rest, with the rights that the server grants (N5, N11).
- **Tasks** (N3), until users ask for them.
- **Joplin inside NymphMist.** [Joplin's web application](https://joplinapp.org/help/apps/web/) keeps its notes on a WebDAV server, which suits whoever has one for calendars. In a frame it would be a tab within a tab: nothing would pass between the two. It needs the page around it to be isolated as well ([its specification](https://joplinapp.org/help/dev/spec/web_app)), refuses to be open twice, and would have to be served from our origin, where the password of the DAV session is within its reach, or from another one, which the policy of the site excludes (R-SEC-40). Notes are not our trade either (N2). A link in an event does the useful part.
- **JMAP** (N10). It is a standard for contacts ([RFC 9610](https://www.rfc-editor.org/rfc/rfc9610)), and nearly one for calendars ([draft](https://datatracker.ietf.org/doc/draft-ietf-jmap-calendars/), in the queue of the RFC Editor). But [Stalwart](https://stalw.art/blog/jmap-collaboration/), the server that has both, speaks CalDAV and CardDAV as well: JMAP would open no door that is closed today.
- **Push.** [WebDAV-Push](https://github.com/bitfireAT/webdav-push) is a draft with several servers, Radicale not among them, and DAVx5 behind it. In a browser, a push message goes through the service of the browser's vendor ([Push API](https://www.w3.org/TR/push-api/)), a third party (ADR 0005, N8), to save one small request every few minutes.
- **Writing while offline.** The changes would wait on a machine that persona P1 does not own and whose storage may be wiped (1.2), then meet newer versions with nobody there to settle a conflict. A telephone does this better.
- **Events written as a sentence** ("dentist Friday at 2"). Eighteen languages, as many grammars, and wrong guesses in a calendar that others read; a drag over free time is as quick.

## Open questions

None at present.

Closed: the feed fetcher, which will not be ([ADR 0020](../decisions/0020-feed-fetcher.md)); credential persistence across reloads ([ADR 0014](../decisions/0014-credentials-for-the-tab-lifetime.md)).
