# NymphMist

A standards-first CalDAV and CardDAV web client: your calendars and address books, in any modern browser, on the DAV server you already run. The DAV server holds all the data - NymphMist has none: NymphMist is just a pass-through.

NymphMist is a client and nothing else. It brings no server, no mail, no notes, no office suite. Point it at a standards-compliant DAV server (Radicale, Baïkal, Nextcloud, DAViCal...) and it gives you a calendar and a contacts application running entirely in the browser - for the many people whose only window on the outside world, at work or elsewhere, is a managed web browser.

## Principles

- **Client only, best of breed.** NymphMist talks to your DAV server; it does not replace it and does not grow into a groupware suite.
- **Standards first.** IETF standards for data and protocols (iCalendar, vCard, WebDAV, CalDAV, CardDAV); W3C, WHATWG and TC39 standards for the platform. Firefox is the reference browser and no engine-specific feature is used. Real-world dialects are handled where they must be, and documented.
- **Never lose data.** What NymphMist does not edit, it does not touch. Properties it does not understand survive every edit. Tasks and journal entries stored next to events are never damaged.
- **No state on the server.** Credentials stay in the browser; authentication and permissions belong to the DAV server. Several users of the same DAV server need nothing more than that server.
- **Safe with hostile input.** Every byte coming from a server, a shared calendar, an invitation or an imported file is treated as untrusted.
- **Embeddable.** A headless core (protocol, synchronisation, data model) and standard Web Components, so that other applications - a mail client, for instance - can embed calendar and contact views ([how](packages/elements/README.md)).

## Deployment in a nutshell

Static files on any web server, ideally on the same origin as the DAV server: a reverse proxy serves the application and exposes the DAV server under a path of the same host.

Same origin removes the need for any CORS configuration and lets a strict Content Security Policy forbid every other origin. The setup guide, with tested configurations for Caddy and nginx, is [`deploy/README.md`](deploy/README.md); the reasoning is in [`docs/spec/08-deployment.md`](docs/spec/08-deployment.md). The deployment is configured in `config.json`, next to `index.html`; its settings are listed in [`docs/spec/07-sign-in-and-discovery.md`](docs/spec/07-sign-in-and-discovery.md) (7.6), and the application refuses to start, explaining why, when the file is invalid.

## Status

Early implementation. The specification, the architecture decisions and the research behind them are in [`docs/`](docs/README.md); work proceeds milestone by milestone ([`docs/spec/10-milestones.md`](docs/spec/10-milestones.md)).

Milestones M0a (tooling, continuous integration, the strict Content Security Policy), M0b (the reference nginx configuration, tested in front of Radicale and Baïkal), M1 (the headless core: lossless iCalendar and vCard model, WebDAV transport, discovery and synchronisation), M2 (sign-in with diagnostics, the IndexedDB cache shared by tabs, refresh, the choice of collections), M3 (contacts, read-only), M4 (contact editing: photos, groups, address books, conflicts) and M5 (calendars, read-only: month, several weeks, week, day and agenda) are done. M6 (event editing), M7 (import and export), M8 (search, reminders, preferences on the server, languages, accessibility), M9 (subscriptions to published calendars, free and busy times), M10 (people invited to events), M11 (the elements documented for other applications, with an example) and M12 (birthdays, printing, undo, events drawn on free time, files dropped on the page) are written, and await the owner's tests ([acceptance records](docs/README.md)); the translations await a reading by people who speak the languages ([`docs/translations/`](docs/translations/README.md)).

## Planned features

- Contacts: vCard 3.0 and 4.0 editing with CardDAV synchronisation, groups, photos; Apple and Evolution dialects preserved.
- Calendars: event editing with CalDAV synchronisation, recurrences and their exceptions, time zones, alarms, drag and drop.
- Automatic discovery: sign in with a user name and a password.
- Import and export of `.ics` and `.vcf` files, single items or whole collections.
- Conflict detection, with a merge dialog when someone else changed an item first.
- Read-only subscriptions to calendars published elsewhere, fetched by an optional component of the site.
- The busy times of those who share them, what else takes place at the time of an event, and one's own free times as text for a message.
- People invited from the address book, by a group or by an address: told by a server that schedules, otherwise by you, with a message and an invitation to attach to it.

Tasks are deliberately out of scope - but never damaged.

## Heritage

NymphMist is a new code base. Its specification draws on a study of [InfCloud](https://inf-it.com/open-source/clients/infcloud/) 0.13.1 (Inf-IT, AGPL-3.0, dormant since 2015), whose protocol handling, feature set and knowledge of server quirks informed this work, and on the clients and libraries surveyed in [`docs/research/`](docs/research/).

## Development

Contrary to production deployment, which is just static files, development requires the environment in which NymphMist lives, which includes services and their state.

Node.js 22.13 or later. The integration and end-to-end tests also need nginx and Python 3 (with `venv`); Baïkal, optional locally and required in CI, needs PHP 8.2 or later with `pdo_sqlite` and `dom`, and `unzip`; Caddy, optional locally and required in CI, tests the Caddy configuration. No containers. From the repository root:

| Command | Effect |
|---|---|
| `npm ci` | Install the exact dependency tree of the lockfile |
| `npm run lint` | ESLint, including the security rules, and the SPDX header check |
| `npm run typecheck` | TypeScript in strict mode, per package |
| `npm test` | Unit tests (Vitest, Node.js) |
| `npm run browsers` | Download the stock browsers of the test matrix (Firefox, Firefox ESR, Chrome for Testing) into `.cache/browsers`; `npm run browsers -- firefox@esr` for one |
| `npm run servers:install` | Install the DAV servers of the test matrix into `.cache/servers`: Radicale from hash-pinned wheels, Baïkal from its pinned release; with them, the reference implementation for recurrences; `npm run servers:install -- radicale` for one |
| `npm run test:integration` | Build the application, start Radicale (and Baïkal if installed) behind nginx with the reference configuration, seed them, and test the proxy and the servers; `NM_REQUIRE_BAIKAL=1` makes Baïkal mandatory, `NM_REQUIRE_CADDY=1` Caddy (`NM_CADDY` names its executable) and `NM_REQUIRE_REFERENCE=1` the reference for recurrences, `NM_KEEP_STACK=1` keeps the run's configuration and logs; `NM_RECORD=1` re-records the Radicale responses of `test/fixtures/recorded/` |
| `npm run test:e2e` | Build the application, serve it through the same stack and test it in every installed browser; `NM_BROWSERS=firefox` narrows the set. `NM_WALK=300 npm run test:e2e -- walk` uses the application at random instead, 300 steps for each of six walks |
| `npm run build` | Build the static application into `apps/web/dist`, and the optional feed fetcher into `apps/feed-fetcher/dist` |
| `npm run demo` | Serve the demonstration page of the calendar views, a library of its own ([`packages/calendar-views`](packages/calendar-views/README.md)) |
| `npm run example` | Build and serve a mail client in one page that uses the elements ([`examples/mail`](examples/mail/README.md)); `NM_DAV`, `NM_USER` and `NM_PASSWORD` say whose account |
| `npm run licences` | Check that runtime dependencies carry licences compatible with the AGPL |
| `npm run dev --workspace apps/web` | Development server (without the security headers, whose policy its injected scripts would break) |

## Licence

[GNU Affero General Public License](LICENSE), version 3 or (at your option) any later version ([ADR 0012](docs/decisions/0012-licence.md)). If you run a modified NymphMist for other people, the AGPL requires that you offer them its source code; the application displays a link to it.
