# Developing NymphMist

What is deployed is static files alone; development needs the environment in which they live, with its services and their state.

## Where to begin

1. [`docs/README.md`](docs/README.md), the map of the documentation. The [specification](docs/spec/) is the contract: requirements are numbered, and tests and commits cite them. The [decision records](docs/decisions/) say why things are as they are.
2. [`docs/spec/10-milestones.md`](docs/spec/10-milestones.md): the work, slice by slice, and what may come later.
3. [`CLAUDE.md`](CLAUDE.md): the rules that bind whoever writes code here, person or machine.

The code is in `packages/core` (protocol, synchronisation and data, without any rendering), [`packages/calendar-views`](packages/calendar-views/README.md) (the views of the calendar, a library of its own), [`packages/elements`](packages/elements/README.md) (the custom elements) and `apps/web` (the application).

## Where the project stands

Milestones M0a (tooling, continuous integration, the strict Content Security Policy), M0b (the reference nginx configuration, tested in front of Radicale and Baïkal), M1 (the headless core: lossless iCalendar and vCard model, WebDAV transport, discovery and synchronisation), M2 (sign-in with diagnostics, the IndexedDB cache shared by tabs, refresh, the choice of collections), M3 (contacts, read-only), M4 (contact editing: photos, groups, address books, conflicts), M5 (calendars, read-only: month, several weeks, week, day and agenda), M6 (event editing), M7 (import and export), M8 (search, reminders, preferences on the server, languages, accessibility), M9 (free and busy times), M10 (people invited to events), M11 (the elements documented for other applications, with an example), M12 (birthdays, printing, undo, events drawn on free time, files dropped on the page) and M13 (contacts that may be the same person, found and merged), M14 (contacts and calendar that lead to each other), M15 (actions on several contacts at once) and M16 (keyboard shortcuts) are done ([acceptance records](docs/README.md)). The translations await a reading by people who speak the languages ([`docs/translations/`](docs/translations/README.md)).

## Commands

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
| `npm run build` | Build the static application into `apps/web/dist` |
| `npm run demo` | Serve the demonstration page of the calendar views, a library of its own ([`packages/calendar-views`](packages/calendar-views/README.md)) |
| `npm run example` | Build and serve a mail client in one page that uses the elements ([`examples/mail`](examples/mail/README.md)); `NM_DAV`, `NM_USER` and `NM_PASSWORD` say whose account |
| `npm run licences` | Check that runtime dependencies carry licences compatible with the AGPL |
| `npm run dev --workspace apps/web` | Development server (without the security headers, whose policy its injected scripts would break) |

## Licence

[AGPL-3.0-or-later](LICENSE) ([ADR 0012](docs/decisions/0012-licence.md)). Code borrowed from others keeps its notice, and is recorded in `AUTHORS`.
