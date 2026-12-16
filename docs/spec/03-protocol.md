# 3. Protocol

This chapter follows the client guidance published by the SabreDAV authors ([CardDAV](https://sabre.io/dav/building-a-carddav-client/), [CalDAV](https://sabre.io/dav/building-a-caldav-client/)) and the RFCs below. Where the two diverge from real servers, section 3.8 records the quirk.

## 3.1 Conformance profile

Levels: **Must** (required for the milestone that introduces the feature), **Should** (implemented unless a decision record says otherwise), **Could** (later, if useful), **Preserve** (not interpreted, but never damaged), **Out**.

| Specification | Scope used | Level |
|---|---|---|
| [RFC 4918](https://www.rfc-editor.org/rfc/rfc4918) WebDAV | PROPFIND, PROPPATCH, GET, PUT, DELETE, MKCOL; MOVE | Must; MOVE Should |
| [RFC 5397](https://www.rfc-editor.org/rfc/rfc5397) current-user-principal | Discovery | Must |
| [RFC 3744](https://www.rfc-editor.org/rfc/rfc3744) ACL | `current-user-privilege-set` to detect read-only collections and items | Must |
| [RFC 4791](https://www.rfc-editor.org/rfc/rfc4791) CalDAV | home set, calendar-query, calendar-multiget, supported-calendar-component-set, MKCALENDAR; free-busy-query | Must; MKCALENDAR Should; free-busy-query Could |
| [RFC 6352](https://www.rfc-editor.org/rfc/rfc6352) CardDAV | home set, addressbook-query, addressbook-multiget, supported-address-data, max-resource-size | Must |
| [RFC 5689](https://www.rfc-editor.org/rfc/rfc5689) Extended MKCOL | Creating address books | Should |
| [RFC 6578](https://www.rfc-editor.org/rfc/rfc6578) Collection synchronisation | sync-collection REPORT | Must (with ctag fallback) |
| [RFC 6764](https://www.rfc-editor.org/rfc/rfc6764) Service discovery | `/.well-known/caldav` and `/.well-known/carddav`; DNS SRV/TXT impossible from a browser | Must (well-known only) |
| [RFC 7240](https://www.rfc-editor.org/rfc/rfc7240) Prefer, [RFC 8144](https://www.rfc-editor.org/rfc/rfc8144) Prefer in WebDAV | `return=minimal` on PROPFIND | Could |
| [RFC 6638](https://www.rfc-editor.org/rfc/rfc6638) CalDAV scheduling | Detect `calendar-auto-schedule` and warn before writes that make the server notify attendees (R-PROTO-38); `SCHEDULE-AGENT` on import (R-DATA-47); `Schedule-Tag`, `If-Schedule-Tag-Match`; outbox free/busy | Detection, warning and import Must (from the milestones that write events); the rest Could (G11) |
| [RFC 7809](https://www.rfc-editor.org/rfc/rfc7809) Time zones by reference | Accept objects without VTIMEZONE | Must (reading); we always write VTIMEZONE |
| [RFC 4331](https://www.rfc-editor.org/rfc/rfc4331) Quota | Display quota if available | Could |
| [RFC 5995](https://www.rfc-editor.org/rfc/rfc5995) POST to add members | Alternative to PUT for creation | Out (PUT with client-chosen name suffices) |
| [RFC 8607](https://www.rfc-editor.org/rfc/rfc8607) Managed attachments | Attachments | Out; ATTACH properties Preserve |
| calendarserver.org extensions | `getctag`; `calendar-proxy-*` delegation; Apple `calendar-color`, `calendar-order`; `subscribed` collections with `source` | getctag Must (fallback); colour and order Should; delegation Could; subscribed Could (G9) |
| InfCloud namespaces `http://inf-it.com/ns/ab/`, `http://inf-it.com/ns/dav/` | Address-book colour, collection header grouping | Read Should, write Could (compatibility with data written by InfCloud) |

## 3.2 General rules

- **R-PROTO-1** All requests go through the core `transport`, with an injectable `fetch`, explicit timeouts and cancellation (`AbortController`).
- **R-PROTO-2** XML request bodies are built with a serializer or with systematic escaping. No untrusted value (href, sync token, user text) is ever concatenated into XML unescaped.
- **R-PROTO-3** XML responses are parsed namespace-aware: elements are matched by namespace URI and local name, never by prefix or by stripping the prefix. In browsers the platform `DOMParser` is used; in Node.js an injected implementation (see [ADR 0007](../decisions/0007-typescript-and-tooling.md)). The core reads the few DOM members it needs through structural interfaces, and the injected parser must throw on text that is not well-formed (`DOMParser` returns a `parsererror` document instead, which the browser adapter turns into an exception).
- **R-PROTO-4** Each `propstat` is handled with its own status: a property returned with 404 means "not supported", not "resource missing".
- **R-PROTO-5** Hrefs are resolved against the request URL (servers return absolute paths, sometimes full URLs) and compared after normalising percent-encoding (each path segment decoded and re-encoded one way) and ignoring a trailing slash ([RFC 4918 section 5.2](https://www.rfc-editor.org/rfc/rfc4918#section-5.2)). Requests use the href as resolved, not its normalised form, since a server may tell `%40` from `@` ([RFC 3986 section 2.2](https://www.rfc-editor.org/rfc/rfc3986#section-2.2)). Never assume an href ends in `.ics`/`.vcf` or contains the UID.
- **R-PROTO-6** Authentication: HTTP Basic over HTTPS, sent pre-emptively on every request to the configured DAV base. Plain HTTP is refused except on loopback hosts (`localhost`, `*.localhost`, `127.0.0.0/8`, `[::1]`), which browsers also treat as potentially trustworthy ([Secure Contexts](https://w3c.github.io/webappsec-secure-contexts/#is-origin-trustworthy)): development and the test stack. Requests to any other origin than the DAV base's are refused before they are sent (R-SEC-12).
- **R-PROTO-7** No custom request header is sent (InfCloud's `X-client` forced CORS deployments to allow it). The product identifies itself through `PRODID` in the data it writes ([data model](04-data-model.md) R-DATA-6).

## 3.3 Discovery

Input: a DAV base pinned by the deployment (reference case), or a URL or e-mail address typed by the user ([sign-in](07-sign-in-and-discovery.md)).

1. **Candidates.** Pinned base: the base itself. Otherwise: `https://host/.well-known/caldav`, `https://host/.well-known/carddav`, the URL as typed, `https://host/`. Redirects are followed; a redirect to another origin is only usable if that origin allows CORS.
2. **Principal.** `PROPFIND` Depth 0 asking for `current-user-principal`, with credentials. 401 means wrong credentials and 403 an account the server refuses (stop). 207 with a principal href moves on. 404, 405, any other answer that is not a usable multistatus, a 207 without principal, or a network failure tries the next candidate. When every candidate fails, the error is "no service found" if a server answered 404, 405 or a 207 without principal; failing that, the last unusable answer (an unexpected status or body, such as the application's own page served by a misconfigured proxy, or a server error), so that 7.4 can report it as such; and the network failure if no server answered. (Changed in M2: until then any answer meant "no service found".)
3. **Principal properties.** `PROPFIND` Depth 0 on the principal: `calendar-home-set`, `addressbook-home-set`, `displayname`, `calendar-user-address-set` (the user's own addresses, needed for attendees), `principal-URL`. Some servers answer a home set without `href`: treat as absent and fall back to the principal itself, as for a home set the server does not return; the listing of step 4 then finds whatever collections the principal holds. A principal or home set on another origin is refused (R-SEC-12).
4. **Collections.** `PROPFIND` Depth 1 on each home set: `resourcetype`, `displayname`, `calendar-description`, `addressbook-description`, `calendar-color`, `calendar-order`, InfCloud's `addressbook-color`, `supported-calendar-component-set`, `supported-address-data`, `current-user-privilege-set`, `sync-token`, `getctag`, `supported-report-set`, `max-resource-size`, `calendar-timezone`, `source` (subscriptions). Only calendars and address books are kept: scheduling inboxes and outboxes, subscriptions (until G9) and plain folders are left out. A collection is read-only when `current-user-privilege-set` is returned without `all`, `write`, `write-content` or `bind`; when the property is absent, nothing is assumed.
5. **Classification.** Calendars whose `supported-calendar-component-set` lacks VEVENT are listed as "not event calendars" (typically task lists) and are never offered as event targets. An absent `supported-calendar-component-set` means all components are allowed.
6. **Delegation** (Could): `calendar-proxy-read-for` and `calendar-proxy-write-for` on the principal, through `expand-property` where supported.

- **R-PROTO-10** Discovery results (principal, home sets, collection list with properties) are cached; a re-discovery runs at sign-in and on demand, not at every refresh.

## 3.4 Synchronisation

Per account, at each refresh: one `PROPFIND` Depth 1 on each home set returns the `sync-token` and `getctag` of every collection; only collections whose value changed since their last synchronisation, or that were never synchronised, are synchronised (R-PROTO-22). In the steady state a refresh costs one request per home set, whatever the number of collections.

Per collection:

1. **sync-collection available** (`supported-report-set` contains it and a `sync-token` exists): `REPORT sync-collection`, sync-level 1, property `getetag`, with the stored token (empty for the first run). `getcontenttype` is not requested: servers get it wrong and the content is recognised by itself (3.8). Responses with status 200 list changed members; 404 lists removed members. A truncated response (507 on the request-URI, per RFC 6578) is followed by another request with the new token.
2. **Token rejected** (403 or 409 with `DAV:valid-sync-token` precondition, or any other 4xx on a non-empty token): forget the token and perform a full synchronisation, which also removes from the store the members the server no longer lists. Servers forget tokens; this is normal, not an error to show. A server that refuses the report even without a token (4xx other than 401, or 501) is treated as offering no sync-collection (step 3).
3. **No sync-collection**: compare `getctag`; if unchanged, nothing to do. Otherwise list `getetag` of all members (`PROPFIND` Depth 1, or `calendar-query`/`addressbook-query` returning only `getetag`), and diff against the store.
4. **Fetching content**: `calendar-multiget` / `addressbook-multiget` in batches (initially 100 hrefs, halved after each timeout), the latter asking for vCard 4.0 where the address book advertises it (R-DATA-10), only for members whose ETag differs from the stored one, storing for each object its href, ETag and original text. One request runs ahead: the next batch is asked for before the answer to the current one is parsed and stored, so that the server's work overlaps the client's; answers are stored in order, and the request ahead is aborted when the synchronisation stops. (Added in M3: with 10,000 contacts, the client spent as long between two multigets as the server spent answering one, 9.4.) A member reported 404 between listing and fetch is removed. If the server leaves a requested member out of its answer, the collection keeps its previous token and ctag, so that the next synchronisation asks for it again. The new token or ctag is stored only after the members it covers.
5. **Scope**: whole collections are synchronised, whatever the component types they hold: recurrence expansion and search need every event, and the task resources of a mixed collection must be known in order to protect them (R-DATA-21, R-PROTO-40). A time-range `calendar-query` is used only as a fallback for very large calendars on servers without sync-collection.

- **R-PROTO-20** Refresh triggers: sign-in; a configurable interval (default 2 minutes) while the page is visible; regaining visibility or focus; network coming back online; explicit "refresh". Visibility and focus often change together: neither triggers a refresh within 15 seconds of the previous trigger. The network coming back always does. A refresh requested while one runs joins it. In M2 the interval is set by the code that embeds the elements (the application keeps the default); it becomes a user preference with the other preferences (R-PROTO-50).
- **R-PROTO-21** Synchronisation never issues a write. Read-only milestones (M1, M2, M3, M5) are verifiable by asserting that no PUT, DELETE, MOVE, PROPPATCH, MKCOL or MKCALENDAR request was made.
- **R-PROTO-22** A refresh starts with the home-set `PROPFIND` described above and synchronises only the collections it shows as changed or new: a collection is unchanged when its sync token equals the stored one or, when either side has no token, its ctag equals the stored one; with neither, it is synchronised at every refresh. The first refresh after sign-in reuses the listing that discovery has just made. Collections that disappeared from a home set are removed from the store.

## 3.5 Writes

- **R-PROTO-30 Create**: `PUT` to `collection/` + new name, with `If-None-Match: *`. The name is a fresh UUID plus `.ics` or `.vcf`, independent of the object's UID. A 412 means the name exists: generate a new one.
- **R-PROTO-31 Update**: `PUT` with `If-Match: <stored ETag>`. A 412 starts the conflict flow ([features](05-features-and-ux.md) 5.5).
- **R-PROTO-32 After a write**: every successful `PUT` is followed by a `GET` of the object, on every server, at the cost of one request per write; the fetched text and its `ETag` are stored, never the text sent. The `ETag` of the `PUT` response is not relied upon. A strong one should mean that the server stored exactly the bytes sent, since a server that stores anything else must not return one ([RFC 4791 section 5.3.4](https://www.rfc-editor.org/rfc/rfc4791#section-5.3.4), [RFC 6352 section 6.3.2.3](https://www.rfc-editor.org/rfc/rfc6352#section-6.3.2.3)), but Radicale 3.9.3 rewrites the object and returns a strong `ETag` all the same (3.8), and trusting the header elsewhere would need a list of the servers that honour it. If the `GET` fails, the object is marked stale and fetched again at the next synchronisation; no edit starts from it until then. (Decided on 2026-12-15, after the M1 finding.) Every `GET` of a vCard sends `Accept: text/vcard; version=4.0` where the address book advertises 4.0 (R-DATA-10).
- **R-PROTO-33 Delete**: `DELETE` with `If-Match`.
- **R-PROTO-34 Move between collections** of the same account: `MOVE` with `Destination`, `Overwrite: F` and `If-Match`. The `Destination` is an absolute path, which [RFC 4918 section 8.3](https://www.rfc-editor.org/rfc/rfc4918#section-8.3) allows and resolves against the request URL: Radicale compares the host and port of an absolute URL with its own address, which behind a proxy differ (3.8). The object keeps its resource name in the target, or takes a fresh one when that name is taken there. A 412 is told apart by reading the source again: changed or deleted meanwhile, nothing is moved and the newer version is shown, as for a deletion (R-UX-7); unchanged, the name was taken. If the server refuses MOVE (405, 501, 502, or 400 from a server older than RFC 4918 that takes no path as `Destination`), fall back to `PUT` in the target (same text, same UID, `If-None-Match: *`) then `DELETE` from the source under its entity tag, and report a partial failure if the second step fails: both collections then hold the object. The source is never deleted before the copy has succeeded; a server that refuses the copy (for instance because the target already holds the UID, [RFC 6352 section 6.3.2.1](https://www.rfc-editor.org/rfc/rfc6352#section-6.3.2.1)) leaves both collections unchanged. The confirmation names what the move loses: membership in the group cards of the source address book, which match members by UID within it (R-DATA-12); the group cards themselves are not written (R-PROTO-37).
- **R-PROTO-35** Respect `max-resource-size` before sending ([RFC 4791 section 5.2.5](https://www.rfc-editor.org/rfc/rfc4791#section-5.2.5), [RFC 6352 section 6.2.3](https://www.rfc-editor.org/rfc/rfc6352#section-6.2.3)). No standard property limits the size of images; photos are reduced to a fixed size (R-DATA-14).
- **R-PROTO-36 Content types**: `text/calendar; charset=utf-8`, `text/vcard; charset=utf-8`.
- **R-PROTO-37** Never write a resource the user did not edit (no "normalising" rewrites, no bulk upgrades of vCard versions).
- **R-PROTO-38 Implicit scheduling.** A server that advertises `calendar-auto-schedule` in the `DAV` header of an `OPTIONS` response ([RFC 6638 section 2](https://www.rfc-editor.org/rfc/rfc6638#section-2)) sends invitations, updates and cancellations itself when an event with attendees is written or deleted. Before such a write, the interface says who will be notified. When the user is an attendee, deleting the event makes the server send a refusal unless `Schedule-Reply: F` is sent ([RFC 6638 section 8.1](https://www.rfc-editor.org/rfc/rfc6638#section-8.1)); the interface offers both. This applies from the first milestone that writes events, independently of the attendee features of G11.

## 3.6 Collection management

- Create a calendar (`MKCALENDAR` with displayname, colour, component set VEVENT) and an address book (extended `MKCOL`), rename and recolour (`PROPPATCH`), delete (`DELETE`).
- **R-PROTO-40** Deleting a calendar that contains VTODO or VJOURNAL objects, or whose component set includes them, requires an explicit confirmation naming the number of tasks and journal entries that will be lost.

## 3.7 Preferences on the server

- **R-PROTO-50** User preferences are stored as a dead property in the XML namespace `https://liotier.github.io/NymphMist-CalDAV-CardDAV-client/ns/` (an identifier, never fetched by servers; a page at that address documents the properties, from M8), on the principal; if the server refuses PROPPATCH there, in a dedicated hidden collection; if both fail, locally.

## 3.8 Known server and client quirks

Each quirk is implemented as a named, tested piece of code, so that it can be removed when the server is fixed. Initial catalogue, from the InfCloud study and the SabreDAV guides:

| Quirk | Seen with | Handling |
|---|---|---|
| Home set returned without `href` | SabreDAV (InfCloud comment) | Fall back to the principal URL |
| Unsupported properties returned as 404 propstat next to 200 | Most servers | Per-propstat handling (R-PROTO-4) |
| Absolute URLs or paths in hrefs | Various (InfCloud 0.12.1) | Resolve against request URL (R-PROTO-5) |
| No ETag in PUT response | Servers that modify stored objects | Covered by the `GET` after every `PUT` (R-PROTO-32) |
| Wrong `getcontenttype` | Various (InfCloud `checkContentType` option) | Tolerate; sniff content |
| Forgotten sync tokens | SabreDAV and others | Full resync (3.4 step 2) |
| Sub-path deployments | Radicale behind a proxy; SabreDAV (Baïkal) | Radicale: `X-Script-Name` set by the proxy; SabreDAV: its base URI configured to the public path ([deployment](08-deployment.md)) |
| Mount point removed from the path as a string prefix when any `X-Forwarded-*` header is present: `/dave/` becomes `e/` (HTTP 500) behind a proxy that already removed `/dav/` | Radicale 3.5.0 and later (verified with 3.9.3 in M4b) | The reference proxy configurations send no `X-Forwarded-*` header under `/dav/` ([deployment](08-deployment.md) 8.2); tested with an account named "dave" |
| `supported-calendar-component-set` not enforced on PUT | Radicale 3.9.3 (verified in M0b) | Never offer a calendar without VEVENT as an event target (3.3 step 5) |
| Stored object rewritten, strong ETag returned on PUT anyway | Radicale 3.9.3 (verified in M1) | The stored text differs from the text sent: `GET` after every `PUT`, on every server (R-PROTO-32) |
| vCards converted to the version asked for, 3.0 when none is | Baïkal 0.13.0, SabreDAV (verified in M4b) | Ask for 4.0 where advertised ([ADR 0016](../decisions/0016-vcard-version-negotiation.md), R-DATA-10) |
| `supported-address-data` lists 3.0 only, though 4.0 is stored and returned as received | Radicale 3.9.3 (verified in M4b) | New contacts in 3.0 there (R-DATA-10) |
| MOVE of collections treated as delete | Radicale `permit_delete_collection` | We do not move collections |
| An absolute `Destination` refused with 502 when its host and port differ from the server's own address, which behind a proxy that forwards `Host` without its port and no `X-Forwarded-Host` (8.2) they do | Radicale 3.9.3 (verified in M4c: 502 behind nginx, 201 behind Caddy, which forwards the port) | `Destination` sent as an absolute path (R-PROTO-34), which Radicale does not compare |
| `If-Match` ignored on MOVE: a version changed meanwhile is moved | Radicale 3.9.3 (verified in M4c) | Nothing is lost: the version moved is the server's, and the read back of the target shows it (R-PROTO-32) |
| A vCard 4.0 `data:` URI stored escaped as text: `PHOTO:data:image/jpeg\;base64\,...` | Radicale 3.9.3 (verified in M4c) | Backslash escapes removed from every URI value read (R-DATA-14): the photo reads back the same, and an untouched photo is not counted as changed (R-PROTO-37); a reader that keeps them finds no valid `data:` URI |
| No RFC 6638 scheduling | Radicale (e-mail hook only) | Attendees informational; export `.ics` |
| Windows time-zone names in TZID | Outlook, Exchange | Map through CLDR ([data model](04-data-model.md) 4.5) |
| Legacy TZID prefixes (`/mozilla.org/20050126_1/Europe/Paris`) | Old Lightning/Sunbird | Strip prefix, match IANA name |
| Non-RFC TEL, EMAIL, URL values | Evolution | Tolerant parsing, preserve on write |
| `X-EVOLUTION-*`, `X-ASSISTANT`, `X-MANAGER` | Evolution | Read, preserve, optionally edit |
| Duplicate IMPP values | Android editors | Deduplicate in display only |
| Apple groups with non-RFC `N` | Apple | Tolerant parsing |
| Image type `X-EVOLUTION-UNKNOWN` | Evolution | Sniff image type |
| Invalid XML 1.0 characters in user data | Any | Strip control characters on input (R-DATA-8) |
