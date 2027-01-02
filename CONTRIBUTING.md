# Developing NymphMist

What is deployed is static files alone; development needs the environment in which they live, with its services and their state.

## Where to begin

1. [`docs/development/`](docs/development/README.md), whose front page is the map of these documents; `docs/` itself is for users. The [specification](docs/development/spec/) is the contract: requirements are numbered, and tests and commits cite them. The [decision records](docs/development/decisions/) say why things are as they are.
2. [`docs/development/spec/10-milestones.md`](docs/development/spec/10-milestones.md): the work, slice by slice, and what may come later.
3. [`CLAUDE.md`](CLAUDE.md): the rules that bind whoever writes code here, person or machine.

The code is in `packages/core` (protocol, synchronisation and data, without any rendering), [`packages/calendar-views`](packages/calendar-views/README.md) (the views of the calendar, a library of its own), [`packages/elements`](packages/elements/README.md) (the custom elements) and `apps/web` (the application).

## Where the project stands

Milestones M0a (tooling, continuous integration, the strict Content Security Policy), M0b (the reference nginx configuration, tested in front of Radicale and Baïkal), M1 (the headless core: lossless iCalendar and vCard model, WebDAV transport, discovery and synchronisation), M2 (sign-in with diagnostics, the IndexedDB cache shared by tabs, refresh, the choice of collections), M3 (contacts, read-only), M4 (contact editing: photos, groups, address books, conflicts), M5 (calendars, read-only: month, several weeks, week, day and agenda), M6 (event editing), M7 (import and export), M8 (search, reminders, preferences on the server, languages, accessibility), M9 (free and busy times), M10 (people invited to events), M11 (the elements documented for other applications, with an example), M12 (birthdays, printing, undo, events drawn on free time, files dropped on the page) and M13 (contacts that may be the same person, found and merged), M14 (contacts and calendar that lead to each other), M15 (actions on several contacts at once) and M16 (keyboard shortcuts) are done ([acceptance records](docs/development/README.md)). The [packaging](docs/development/acceptance/packaging.md) is ready, and a first candidate, [0.1.0-rc.1](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/tag/v0.1.0-rc.1), was published on 2 January 2027. The translations await a reading by people who speak the languages ([`docs/development/translations/`](docs/development/translations/README.md)).

## Commands

Node.js 22.13 or later: CI and the archive of a release use 22, the oldest supported; the image is built with a later one, and CI verifies that both make the same application (`test/deploy/same-site.sh`). The integration and end-to-end tests also need nginx and Python 3 (with `venv`); Baïkal, optional locally and required in CI, needs PHP 8.2 or later with `pdo_sqlite` and `dom`, and `unzip`; Caddy, optional locally and required in CI, tests the Caddy configuration. No containers, but for the tests of what is deployed ([`test/deploy/`](test/deploy/)), which play the commands of the guides: each says in its first lines how to run it. From the repository root:

| Command | Effect |
|---|---|
| `npm ci` | Install the exact dependency tree of the lockfile |
| `npm run lint` | ESLint, including the security rules; then the SPDX headers, the comments that an addition has cut off from what they describe, the requirements that no test names or that do not exist, and the workflows: their actions locked, their jobs limited in time and required by the rule of `main` |
| `npm run typecheck` | TypeScript in strict mode, per package |
| `npm test` | Unit tests (Vitest, Node.js) |
| `npm run test:coverage` | The same, then what they execute, folder by folder; `coverage/index.html` shows the lines. The core has a floor ([9.3](docs/development/spec/09-quality.md#93-tests)) |
| `npm run browsers` | Download the stock browsers of the test matrix (Firefox, Firefox ESR, Chrome for Testing) into `.cache/browsers`; `npm run browsers -- firefox@esr` for one |
| `npm run servers:install` | Install the DAV servers of the test matrix into `.cache/servers`: Radicale from hash-pinned wheels, Baïkal from its pinned release; with them, the reference implementation for recurrences; `npm run servers:install -- radicale` for one |
| `npm run test:integration` | Build the application, start Radicale (and Baïkal if installed) behind nginx with the reference configuration, seed them, and test the proxy and the servers; `NM_REQUIRE_BAIKAL=1` makes Baïkal mandatory, `NM_REQUIRE_CADDY=1` Caddy (`NM_CADDY` names its executable) and `NM_REQUIRE_REFERENCE=1` the reference for recurrences, `NM_KEEP_STACK=1` keeps the run's configuration and logs; `NM_RECORD=1` re-records the Radicale responses of `test/fixtures/recorded/` |
| `npm run test:e2e` | Build the application, serve it through the same stack and test it in every installed browser; `NM_BROWSERS=firefox` narrows the set. `NM_WALK=300 npm run test:e2e -- walk` uses the application at random instead, 300 steps for each of six walks |
| `npm run build` | Build the static application into `apps/web/dist` |
| `npm run package` | Make the files of a release in `dist/`, from the application built before: the archive, the stacks, their checksums |
| `npm run demo` | Serve the demonstration page of the calendar views, a library of its own ([`packages/calendar-views`](packages/calendar-views/README.md)) |
| `npm run example` | Build and serve a mail client in one page that uses the elements ([`packages/elements/example`](packages/elements/example/README.md)); `NM_DAV`, `NM_USER` and `NM_PASSWORD` say whose account |
| `npm run website:test` | Build the landing page and the documentation into `website/dist` ([ADR 0021](docs/development/decisions/0021-website.md)), and test them; needs Python 3.13 or later (`NM_PYTHON` names it) |
| `npm run website:pictures` | Take the pictures of the website and of the guide again, after a change of the interface that they show |
| `npm run licences` | Check that runtime dependencies carry licences compatible with the AGPL |
| `npm run dev --workspace apps/web` | Development server (without the security headers, whose policy its injected scripts would break) |

## Trying it, and reporting a fault

Close every tab of NymphMist first, then open a new one. A tab that stays open runs the program it was loaded with, through any number of updates: a fault corrected last week is still there. If it happens again, say:

- the version, which stands at the bottom of the page, beside "Source code", and the commit if you built it yourself;
- the browser and its version, the system, and the DAV server;
- what you did, what you saw, and what you expected.

Names, addresses and appointments of real people do not belong in a report that everyone can read: try with invented ones. A fault that someone could exploit does not belong there at all: [report it in private](SECURITY.md).

## Keeping up to date

Dependabot proposes the updates every week (`.github/dependabot.yml`), and the corrections of known flaws at once. Two things are left:

- **The actions of the workflows** are locked to a commit in `.github/workflows/actions.lock`, which Dependabot keeps up to date ([how it works](https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles)). After any other change of a `uses:` line, run [`gh actions-lock`](https://github.com/github/gh-actions-lock), which asks GitHub for the commits; or push the change, and the workflow "Lock of the actions" prints the correction, for `git apply`. `npm run lint` tells when it was forgotten: GitHub does not start a workflow whose actions are not all there, and only the list of its runs says so.
- **Baïkal** is tested from its release archive, which Dependabot does not watch: compare `test/servers/baikal/release.json` with [its releases](https://github.com/sabre-io/Baikal/releases) before one of ours.

## Releasing

Publishing is for the owner to decide. `package.json` holds the version in the making, with `-dev`. To release it, here as `0.1.0`:

1. In `CHANGELOG.md`, replace "not released yet" with the date, and say under "To do when updating" what an administrator has to do by hand. The notes of the release are taken from there.
2. `npm version 0.1.0 --no-git-tag-version`, then commit, and merge into `main`: the guides clone it, and the published files link to it. Read [`ACCESSIBILITY.md`](ACCESSIBILITY.md) again: it names the version that it describes. For a candidate, `0.1.0-rc.1`: its notes are those of `0.1.0`, and [`docs/trial.md`](docs/trial.md), which leads testers to it, names its version in the title and in the commands.
3. Once CI has passed for that commit, give it the tag `v0.1.0`: with `git tag v0.1.0` and `git push origin v0.1.0`, or in the browser, by publishing a [new release](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/new) whose tag is `v0.1.0`, whose target is `main`, and which is "a pre-release". Leave its text empty: the workflow writes it, and adds the files. Merge nothing into `main` between the checks and the release: it takes `main` as it is then.
4. The workflow ["Packages"](.github/workflows/packages.yml) does the rest: it publishes the files and images that passed, fetches them as anyone would, plays the guides with them, then makes them the latest, unless the version is a candidate. Beside that, it has GitHub sign where they were made ([8.7](docs/development/spec/08-deployment.md#87-releases)), in public and for good. If it fails after publishing, the version stays a candidate; correct, and release another: a version never changes.
5. `npm version 0.2.0-dev --no-git-tag-version`, with a new title in the change log. After a candidate, `0.1.0-dev`, and the change log stays.

A pull request of Dependabot for one of the images deserves a release of its own once merged, with a new third number: that is how its corrections reach those who run ours.

## Licence

[AGPL-3.0-or-later](LICENSE) ([ADR 0012](docs/development/decisions/0012-licence.md)). Code borrowed from others keeps its notice, and is recorded in `AUTHORS`.
