# NymphMist

A standards-first CalDAV and CardDAV web client: your calendars and address books, in any modern browser, on the DAV server you already run.

NymphMist is a client and nothing else. It brings no server, no mail, no notes, no office suite. Point it at a standards-compliant DAV server (Radicale, Baïkal, Nextcloud, DAViCal...) and it gives you a calendar and a contacts application running entirely in the browser - for the many people whose only window on the outside world, at work, is a managed web browser.

## Status

Specification phase: there is no application code yet. The specification, the architecture decisions and the research behind them are in [`docs/`](docs/README.md). Implementation starts with milestone M0a in [`docs/spec/10-milestones.md`](docs/spec/10-milestones.md).

## Principles

- **Client only, best of breed.** NymphMist talks to your DAV server; it does not replace it and does not grow into a groupware suite.
- **Standards first.** IETF standards for data and protocols (iCalendar, vCard, WebDAV, CalDAV, CardDAV); W3C, WHATWG and TC39 standards for the platform. Firefox is the reference browser and no engine-specific feature is used. Real-world dialects are handled where they must be, and documented.
- **Never lose data.** What NymphMist does not edit, it does not touch. Properties it does not understand survive every edit. Tasks and journal entries stored next to events are never damaged.
- **No state on the server.** Credentials stay in the browser; authentication and permissions belong to the DAV server. Several users of the same DAV server need nothing more than that server.
- **Safe with hostile input.** Every byte coming from a server, a shared calendar, an invitation or an imported file is treated as untrusted.
- **Embeddable.** A headless core (protocol, synchronisation, data model) and standard Web Components, so that other applications - a mail client, for instance - can embed calendar and contact views.

## Planned features

- Contacts: vCard 3.0 and 4.0 editing with CardDAV synchronisation, groups, photos; Apple and Evolution dialects preserved.
- Calendars: event editing with CalDAV synchronisation, recurrences and their exceptions, time zones, alarms, drag and drop.
- Automatic discovery: sign in with a user name and a password.
- Import and export of `.ics` and `.vcf` files, single items or whole collections.
- Conflict detection, with a merge dialog when someone else changed an item first.
- Later: read-only calendar subscriptions, free/busy, attendees picked from the address book.

Tasks are deliberately out of scope - but never damaged.

## Deployment in one paragraph

Static files on any web server, ideally on the same origin as the DAV server: a reverse proxy serves the application and exposes the DAV server under a path of the same host. Same origin removes the need for any CORS configuration and lets a strict Content Security Policy forbid every other origin. See [`docs/spec/08-deployment.md`](docs/spec/08-deployment.md).

## Heritage

NymphMist is a new code base. Its specification draws on a study of [InfCloud](https://inf-it.com/open-source/clients/infcloud/) 0.13.1 (Inf-IT, AGPL-3.0, dormant since 2015), whose protocol handling, feature set and knowledge of server quirks informed this work, and on the clients and libraries surveyed in [`docs/research/`](docs/research/).

## Licence

[GNU Affero General Public License](LICENSE), version 3 or (at your option) any later version ([ADR 0012](docs/decisions/0012-licence.md)). If you run a modified NymphMist for other people, the AGPL requires that you offer them its source code; the application displays a link to it.
