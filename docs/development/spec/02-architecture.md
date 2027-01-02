# 2. Architecture

## 2.1 Layers

```
+---------------------------------------------------------------+
| app shell (apps/web)        routing, layout, settings, wiring |
+---------------------------------------------------------------+
| elements (packages/elements)  Lit custom elements  <nm-*>     |
|   on calendar views (packages/calendar-views)  <calendar-*>   |
+---------------------------------------------------------------+
| core (packages/core)        headless, no DOM rendering        |
|   session | sync | dav | model | calendar | contacts | io     |
+---------------------------------------------------------------+
        |  same-origin HTTPS (fetch)
+---------------------------------------------------------------+
| reverse proxy (deployment)   static files, /dav/ -> DAV server|
+---------------------------------------------------------------+
```

- **R-ARCH-1** The core has no dependency on rendering APIs (no `document`, no custom elements). It runs in a browser window, a Web Worker and Node.js. Platform services it needs (XML parsing, storage, `fetch`) are injected through interfaces with browser and Node implementations.
- **R-ARCH-2** The elements depend on the core's public API only. The app shell depends on both. Nothing depends on the app shell.
- **R-ARCH-10** The calendar views (`packages/calendar-views`) are a library that could be published by itself ([ADR 0008](../decisions/0008-calendar-view-component.md)): it depends on Lit alone, knows neither the core nor any protocol, receives plain entries and dispatches plain events. Lint enforces it. No borrowed code enters it, so that its licence can be decided separately.
- **R-ARCH-3** No global mutable state anywhere. All state hangs off a `Session` object (one per signed-in account); several sessions may coexist in one page (for instance in tests or in a host application).
- **R-ARCH-4** Long or large operations (parsing an import of thousands of items, recurrence expansion over long ranges, parsing the objects of a full synchronisation) can run in a Web Worker without code changes, which follows from R-ARCH-1. WebDAV XML is the exception: `DOMParser` and `XMLSerializer` are exposed to windows only ([HTML standard](https://html.spec.whatwg.org/multipage/dynamic-markup-insertion.html#the-domparser-interface)), so requests are built and multistatus responses parsed on the main thread; the iCalendar and vCard text they carry can be handed to a worker.

## 2.2 Core modules

Each is a folder of `packages/core/src`:

| Module | Responsibility |
|---|---|
| `session` | One signed-in account, to which everything else belongs (R-ARCH-3), and all that the elements ask for: signing in, refreshes shared with the other tabs (R-ARCH-8), the choice of collections, the indexes of what is shown (R-ARCH-9), saving; and the preferences of the user, on the DAV server with a local copy (R-PROTO-50). |
| `sync` | Incremental synchronisation per collection: sync-collection, ctag fallback, multiget batching ([protocol](03-protocol.md) 3.4); and what it fills, the local cache of collections and objects as received: IndexedDB in browsers, memory elsewhere (2.5). |
| `dav` | HTTP requests through an injectable `fetch`; WebDAV methods; XML request building and namespace-aware response parsing; error classification ([sign-in](07-sign-in-and-discovery.md) 7.4). Discovery, from a starting point to a principal, its home sets and its collections ([protocol](03-protocol.md) 3.3). The reads and writes of objects and collections, and the protocol of a write that contacts and events share (3.5, 3.6). |
| `model` | Lossless content-line tree of each object and its serialisation ([ADR 0013](../decisions/0013-content-line-model.md)); edits of the tree; text values ([data model](04-data-model.md)). |
| `calendar` | Read model of events; expansion of recurring events over a time range, with overrides and exclusions ([ADR 0018](../decisions/0018-own-recurrence-expansion.md)); resolution of TZIDs (IANA, Windows, legacy prefixes) against the platform's database, conversions, VTIMEZONE generation ([ADR 0009](../decisions/0009-time-zone-data.md)); the directory of a session's events ([features](05-features-and-ux.md) 5.1); the draft that an editor works on, and what its changes write. |
| `contacts` | Read model of vCards for display; the directory of a session's contacts: naming, sorting, search, groups ([features](05-features-and-ux.md) 5.2, [data model](04-data-model.md) 4.3); their edits; two contacts that may be the same person, found and made into one (4.11). |
| `io` | Import and export of `.ics` and `.vcf` files. |

An edit is a list of operations on the version that it started from (R-UX-1). After a conflict ([features](05-features-and-ux.md) 5.5), they are replayed on the version that the server has: by `calendar/edit.ts` and `contacts/edit.ts`, which `dav/writes.ts` reaches through the `save.ts` beside each. `contacts/merge.ts` is about something else, the two contacts that are one person.

- **R-ARCH-5** The core exposes observable state (collections, objects in a range, sync status, errors) through a small subscription API; elements subscribe through Lit reactive controllers. The core does not depend on Lit. Every subscriber is told of each state, in the order in which they came: one that throws keeps neither the others nor the session from going on, its error being a diagnostic (R-SEC-41), and a change that one of them makes is told once the present one has been told to all.
- **R-ARCH-9** Views of many objects read derived indexes that the session keeps in step with the cache, never the cache itself: since M3, the contact directory, one light entry per contact of the shown address books (names, organisation, first e-mail address and telephone number, categories, group members, folded search text). It is loaded from the cache at sign-in, follows each change a refresh writes, and loads a collection again when another tab announces that it changed (R-ARCH-8); loads and refreshes run one after the other, so that a load never undoes a refresh. What the session has written on the server is there at once, whether the cache has it yet or not (R-PROTO-32). A contact is read again from the cache, in full, when it is displayed, so that the photos and notes of thousands of contacts are not held in memory. Since M5, the event directory does the same for the shown calendars: for each event, its summary, location, colour, status, transparency, times, rules and overrides, from which the occurrences of the range displayed are computed on demand.
- **R-ARCH-6** The transport is abstract enough that a JMAP transport could later implement the same higher-level operations (list collections, fetch changes, put, delete). This is a design constraint, not a feature.

## 2.3 Elements

Custom elements named `nm-*`. For the calendar: `nm-calendar` (toolbar, search, views, chosen event), `nm-event-view`, `nm-event-editor`, `nm-availability` (free times as text) and `nm-reminders`. For the contacts: `nm-contacts` (search, groups, list and view), `nm-contact-list`, `nm-contact-view`, `nm-contact-editor` and `nm-duplicates`. For both: `nm-sign-in`, `nm-collection-list`, `nm-sync-status`, `nm-import-dialog`, `nm-preferences`, `nm-shortcuts` and `nm-source-link`. A test holds this list against the code. The two editors settle a conflict (5.5) themselves. The views that `nm-calendar` shows are the `calendar-weeks`, `calendar-days`, `calendar-agenda`, `calendar-results` and `calendar-picker` of the calendar library (R-ARCH-10).

`nm-calendar` takes a `Session`, and its host may add controls to it through two slots, `toolbar` and `side` (the shell puts the list of collections in the second; the refresh, which serves both parts of the workspace, is in its header). It scrolls inside the height its host gives it; where the host lets it grow with the page, as the shell does when narrow, `--nm-calendar-size` sets the height of the view. Its property `day` is the day it is on, and `nm-day-change` (detail: `day`, a `Temporal.PlainDate`) tells the host when the user moves: the shell keeps it to find the same days again after a visit to the contacts.

`nm-collection-list` lists the address books first, or the calendars where its attribute `first` says `calendar`: what the part shown is about comes at the top. It dispatches `nm-import-request` when the user wants to import a file; its host answers by calling `show()` on an `nm-import-dialog`, which it keeps in the document as long as the user is signed in, so that an import outlives the view it was started from. The dialog's property `reader` is a function that reads the file: the shell gives it one that uses a Web Worker (R-DATA-46), whose script only a bundler knows how to build and name, which the elements do not depend on. Without it the file is read on the page.

## 2.4 Embedding contract

The contract as a host reads it is the [README of the elements](../../../packages/elements/README.md), which a test holds against the code; [`packages/elements/example`](../../../packages/elements/example) is a host.

- **R-EMB-1** Each element works without the app shell, given a `Session` (a JavaScript property) and simple attributes. An attribute that names no locale, time zone or hour cycle counts as absent: no element stays empty because of one.
- **R-EMB-2** Styles are encapsulated in Shadow DOM. Theming goes through documented CSS custom properties (`--nm-*`) and selected `::part()` names. No element style leaks into the host page and no host style is required. The colours are `--nm-accent-color` and `--nm-on-accent-color` (what is chosen, the main action, and the text on it), `--nm-error-color`, `--nm-link-color` and, for the shell, `--nm-frame-color`; the others derive from these and from the system colours (R-UX-41). `--nm-radius` gives the corners. The font and `color-scheme` are the host's. Properties that start with `--_` are private.
- **R-EMB-3** Elements communicate outwards through DOM `CustomEvent`s that bubble and are composed (cross shadow boundaries), for example `nm-compose-mail` (detail: addresses, and where the element has them to propose, a subject and a body), `nm-open-url`, `nm-day-change`, `nm-event-saved`, `nm-contact-saved`. The default action (for example opening a `mailto:` URL) runs only if the host does not call `preventDefault()`. One event goes no further than its element: `nm-card-request`, by which `nm-event-view` asks for the card of somebody (R-DATA-76). `nm-calendar`, around it, answers; a host that shows an `nm-event-view` of its own listens on it.
- **R-EMB-4** Elements never read or write the page URL, `history`, the storage of the page or global key bindings. Routing belongs to the app shell or to the host.
- **R-EMB-5** The host can inject its own `fetch`, its own message catalogue and locale, and its own cache. A host that knows its user already, by its own `fetch` or by a server that passes requests on, signs in with a name and no password: the session then sends and keeps none. After a 401, the state of the session says so (`reauthentication`, R-SIGN-10); that host authenticates again its own way, and tells the session.
- **R-EMB-6** Accessibility across shadow roots: ARIA ID references (`aria-labelledby`, `aria-describedby`, `for`) cannot cross a shadow boundary, so a control and its label always live in the same shadow root.
- **R-EMB-7** Event payloads never contain credentials.
- **R-EMB-8** The elements that are large and that no first screen needs - the two editors, the import dialog, the free times, the duplicates - and the preferences, which few sessions open, come later than the others: `defineElements` leaves them out, and whatever needs one fetches it at that moment, and says so when it cannot be had. A host that wants them at hand, the network or not, calls `defineRest` once its first screen is there, as the shell does after the first refresh; `defineLater` registers a single one (9.4). What the session does with files - import and export - and the merge of two contacts come in the same way, from the core itself: `defineRest` has them too, and a host without the elements calls `fetchRest`. When they cannot be had, the operation fails as it does without the network, and nothing is written. A host that shows the calendar or the contacts, one at a time, calls `defineFrame` in place of `defineElements`: it registers what is around them, and `defineLater` has each of the two come with the elements that it is made of. So does the shell, which fetches the part that its address names together with its configuration, and the other after the first refresh.

## 2.5 Storage

| Data | Where | Why |
|---|---|---|
| Credentials | Memory and `sessionStorage`, for the lifetime of the tab ([security](06-security.md) R-SEC-10, [ADR 0014](../decisions/0014-credentials-for-the-tab-lifetime.md)) | A reload does not sign the user out; browsers may write `sessionStorage` to disk for session restore, an accepted exposure; never on any server of ours |
| Cached collections and objects | IndexedDB, per server and user, kept by default (R-SEC-43) | Fast start, offline reading; a cache only, never the source of truth |
| User preferences | On the DAV server (dead properties of the principal, R-PROTO-50), with a local copy that is the only one where the server refuses them | Follow the user across browsers; survive corporate storage wiping |
| Deployment configuration | Static `config.json` served with the application | Set by the administrator; contains no secret |

- **R-ARCH-7** Losing the local cache never loses data: everything in it can be rebuilt from the server, except unsaved edits, which the user is warned about before leaving the page. Nor does a cache that fails in the middle of a session, full or cleared by the browser: what was written on the server stays written and is said to be, preferences hold for the visit, and the refresh, which needs the cache, says what is wrong (7.4).
- **R-ARCH-8** Several tabs of one deployment share the cache. The refresh of an account is serialised across tabs with the Web Locks API, one lock per account; a tab that changes the cache, its data or its local preferences, announces it on a `BroadcastChannel`, naming the collections or the preferences that changed, so that the other tabs read those again and nothing else. An action on hundreds of contacts announces itself many times: what comes while a tab reads is read together afterwards, at most twice a second. A message that names nothing, as those of the first candidate, means that anything may have changed. Credentials live in each tab's `sessionStorage`, so a new tab may require signing in again.

The cache of an account is one IndexedDB database, named after the DAV base and the user name, holding the state of each collection (sync token and ctag), the objects as received (href, ETag, text), and the local preferences, such as the choice of collections (7.3). A change of a collection is written in one transaction, the members before the state that covers them, so that an interrupted refresh leaves a state that the next refresh completes. When the database cannot be opened (storage disabled, or a schema newer than the version of the application that reads it), the session keeps its data in memory for the lifetime of the page.

To compare versions, a refresh reads the members that the server reports, by their keys, and leaves the others where they are, since a record is read whole, its photo included. Measured in January 2027 on 5,000 events, and on 3,000 contacts of whom one in five has a photo of 30 kB: 1 to 3 ms for ten members, and for all of them 40 to 70 ms in Firefox 162, 320 to 400 ms in Chromium 159. A store of the entity tags alone, hence a new schema, would serve only where all of them are compared: after a token that the server refuses, and on servers without `sync-collection`.

A browser that is told to keep nothing for a site refuses more than the database: to read `sessionStorage` is a `SecurityError` ([HTML](https://html.spec.whatwg.org/multipage/webstorage.html#dom-sessionstorage)), to ask for a lock another ([Web Locks](https://w3c.github.io/web-locks/#obtain-a-lock-manager)), and Firefox makes no `BroadcastChannel` either. Each is done without, and the application works for the time of the visit: the password stays in memory, hence is asked for again after a reload, and the tab, which has nothing to share, refreshes without a lock.

The lock covers the whole refresh of an account rather than each collection: a tab that waits for it then finds, in its own home-set listing, that the other tab has already synchronised what changed, and fetches nothing. A lock per collection would let two tabs compute the same changes from the same listing. (Changed in M2: the first version of R-ARCH-8 serialised the synchronisation of each collection.)

## 2.6 Repository layout (target)

```
packages/core/        headless core (TypeScript, no DOM rendering)
packages/calendar-views/  calendar views, a library that depends on Lit alone (R-ARCH-10)
packages/elements/    Lit custom elements; a host that uses them (example/)
apps/web/             standalone application shell, index.html, config.json
deploy/               setup guide; reference configurations for nginx (nginx/) and Caddy (caddy/) (8.2)
test/fixtures/        iCalendar and vCard corpus (seeded data in seed/), recorded server responses
test/servers/         the server test matrix: pinned versions, test configuration, start-up, seeding
test/integration/     tests against the server matrix through the reference proxy
test/e2e/             end-to-end tests
scripts/              development scripts (SPDX and licence checks, browser and server installation), and the types of a tool that ships none
.github/              continuous integration, CodeQL, Dependabot
docs/                 the guide for users
docs/development/     specification, decisions, research, acceptance records
website/              the landing page, and the settings of the documentation site (ADR 0021)
```
