# 1. Vision and scope

## 1.1 Problem

People who keep their calendars and contacts on a CalDAV/CardDAV server use native clients at home: DAVx5 on Android, Thunderbird, Evolution, KOrganizer, Apple's applications. Many of them spend their working day in an environment where the only window on the outside world is a managed web browser - no installation, no extension, no native client. They need a web client.

The options available are groupware suites that bundle their own server and web interface (Nextcloud, SOGo), or InfCloud, a capable client dormant since 2015 whose code base no longer works correctly in current browsers (see [the InfCloud study](../research/infcloud-study.md)). NymphMist fills that gap: a client, and only a client, built on current standards.

Why so few pure web DAV clients exist is itself instructive. A browser makes a DAV client depend on the server's cooperation: WebDAV methods always trigger CORS preflights, Basic authentication can raise browser dialogs, a web page can neither resolve DNS SRV records nor accept a self-signed certificate. Server projects that control both ends ship their own interface; standalone clients inherit the CORS problem. NymphMist answers this with its deployment model (same origin, [ADR 0005](../decisions/0005-no-server-state-same-origin-proxy.md)).

## 1.2 Personas

- **P1 - the corporate user (primary persona).** Works in a large organisation where IT imposes the browser: Firefox (often ESR), Edge or Chrome. Policies may wipe browser storage on exit or block notifications and service workers. Network access is assumed to be complete: HTTPS to any host, with every HTTP method. Accesses a personal or family DAV server from the office browser.
- **P2 - the self-hoster.** Runs the DAV server and deploys NymphMist next to it, for themselves or for several users of the same server (family, association, small company). Expects deployment to be a folder of static files and a few lines of reverse-proxy configuration.
- **P3 - the integrator (future).** Develops another application, typically a web mail client, and wants to embed calendar and contact components in it.

## 1.3 Goals

- **G1 Contacts.** State-of-the-art vCard editing with CardDAV synchronisation.
- **G2 Calendars.** State-of-the-art iCalendar event editing with CalDAV synchronisation.
- **G3 Seamless onboarding.** Automatic discovery; in the reference deployment the user types a user name and a password, nothing else.
- **G4 Import and export.** `.ics` and `.vcf` files, single items and whole collections: invitations saved from a mail client, files offered by web sites as an alternative to proprietary integrations, migrations between servers.
- **G5 Conflict handling.** Concurrent modifications are detected and merged; nothing is ever overwritten silently.
- **G6 Multi-user without server state.** Several users of the same DAV server, with authentication and permissions delegated entirely to that server.
- **G7 Embeddability.** Designed from the start so that a host application can embed the components (nice to have as a feature, binding as an architectural constraint).
- **G8 Security, accessibility, localisation.** Safe with hostile data; WCAG 2.2 level AA; localised, right-to-left scripts included.
- ~~**G9 Read-only subscriptions** to published iCalendar feeds.~~ Given up in December 2026: a browser cannot fetch them without a program on the server ([ADR 0020](../decisions/0020-feed-fetcher.md), 4.8).
- **G10 (later) Free/busy**, own and, where the server permits, other people's.
- **G11 (later) Attendees** picked from the address book, with invitations delivered by servers that implement scheduling.

## 1.4 Non-goals

- **N1 No server.** What is deployed is a folder of static files: no program of ours runs on a server, not even an optional one ([ADR 0020](../decisions/0020-feed-fetcher.md)). NymphMist bundles no DAV server and no server-specific integration package. It administers nothing on the server beyond what a CalDAV/CardDAV client normally does (creating, renaming and deleting the user's own collections).
- **N2 No suite.** No mail, notes, files, chat or office documents. Integration with such tools is welcome; becoming one of them is not.
- **N3 No tasks or journals.** VTODO and VJOURNAL get no user interface, unless users ask for it (owner, 1 January 2027). Preserving them is, however, a hard requirement (R-DATA-20 to R-DATA-23 in [the data model](04-data-model.md)).
- **N4 No MCP in the client.** An agent has no reason to go through a human interface. A future MCP server belongs above the headless core (see 1.5).
- **N5 One account per session.** No simultaneous connection to several servers or accounts ([ADR 0011](../decisions/0011-single-account-per-session.md)). Several calendars and address books of one account, including those shared with the user on that server, are of course in scope.
- **N6 No proprietary or OAuth-registered providers.** Services that require registering the client with the provider (Google's CalDAV API requires a Google Cloud project) or that use proprietary APIs (Exchange, Microsoft Graph) are out of scope.
- **N7 No invitation processing inside a mail client** for now. Importing the `.ics` attachment (G4) covers the need.
- **N8 No server-side work on the user's behalf.** No reminders while no tab is open, no server-side push: both would require credentials stored on a server.
- **N9 No native applications, no Safari support.** Safari is neither tested nor supported; an adaptation is accepted only if it is trivial and the functionality important ([ADR 0006](../decisions/0006-browser-support-policy.md)).
- **N10 No JMAP** for now. The core's transport stays abstract so that it can be added later.
- **N11 No management of shares.** Who shares a calendar or an address book with whom is settled on the server, by its own tools: no standard describes it, and NymphMist is for any DAV server. What others share with the user is shown like the rest, with the rights that the server grants.

## 1.5 Parked for the future

- **MCP server** built on the headless core, as a user-facing agent interface to the same DAV data.
- **JMAP transport** ([RFC 9610](https://www.rfc-editor.org/rfc/rfc9610) for contacts; JMAP Calendars is in the RFC Editor queue), relevant for embedding in JMAP-based mail clients.
- **Invitation processing in a host mail client** (iMIP, [RFC 6047](https://www.rfc-editor.org/rfc/rfc6047)) through the embedding contract.
- **A published container image and other reverse proxies** (Traefik) for deployment; the Caddy configuration and a Compose stack built from the source exist since M3 (8.2, 8.6).

## 1.6 Principles

These principles arbitrate every decision; a decision record that departs from one must say so explicitly.

1. **Separation of concerns.** Client only. The DAV server is the source of truth and the authority on identity and permissions.
2. **Standards first, dialects documented.** Implement the IETF and web-platform standards; where real servers or clients speak a dialect, handle it in a named, tested quirk ([the protocol specification](03-protocol.md) section 3.8).
3. **Never lose data.** Untouched data is never rewritten; unknown properties survive edits; foreign component types are preserved.
4. **No state on the server.** Anything that would require storing user data or credentials on a NymphMist-controlled server is out of scope.
5. **Hostile input.** Everything received is untrusted until rendered safely.
6. **No third parties at runtime.** No CDN, web font service, analytics or update check: the application talks to its own origin only.
7. **Clean before compatible.** Develop against standards; add workarounds only when a real, supported environment requires them.

## 1.7 Glossary

- **Principal** - the server-side resource representing a user ([RFC 5397](https://www.rfc-editor.org/rfc/rfc5397) `current-user-principal`).
- **Home set** - the collection(s) under which a principal's calendars (`calendar-home-set`) or address books (`addressbook-home-set`) live.
- **Collection** - a calendar or an address book. **Object resource** - one `.ics` or `.vcf` resource inside a collection.
- **ETag** - the version identifier of a resource, used for conditional writes.
- **Sync token** - an opaque marker for incremental synchronisation ([RFC 6578](https://www.rfc-editor.org/rfc/rfc6578)). **ctag** - an older, non-standard collection version marker (calendarserver.org).
- **Origin** - scheme, host and port of a URL ([RFC 6454](https://www.rfc-editor.org/rfc/rfc6454)). Same origin means all three are identical; two sub-domains of one domain are different origins.
- **Content line** - one logical line of an iCalendar or vCard object (a property, or a `BEGIN`/`END` delimiter), possibly folded over several physical lines ([RFC 5545 section 3.1](https://www.rfc-editor.org/rfc/rfc5545#section-3.1)).
- **jCal / jCard** - the JSON forms of iCalendar ([RFC 7265](https://www.rfc-editor.org/rfc/rfc7265)) and vCard ([RFC 7095](https://www.rfc-editor.org/rfc/rfc7095)), isomorphic to the text formats.
- **iTIP / iMIP** - the scheduling protocol for invitations and replies ([RFC 5546](https://www.rfc-editor.org/rfc/rfc5546)), and its transport over e-mail ([RFC 6047](https://www.rfc-editor.org/rfc/rfc6047)).
- **Headless core** - the part of NymphMist that has no user interface: protocol, synchronisation, storage, data model.
