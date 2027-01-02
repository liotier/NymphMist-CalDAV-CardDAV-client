# NymphMist - instructions for coding sessions

NymphMist is a standards-first CalDAV/CardDAV web client. Read `README.md`, `CONTRIBUTING.md`, then `docs/development/README.md`.

## Where the project stands

- The specification (`docs/development/spec/`), the decision records (`docs/development/decisions/`) and the research behind them (`docs/development/research/`) are written. Implementation proceeds milestone by milestone (`docs/development/spec/10-milestones.md`); M0a to M16 are done (acceptance records in `docs/development/acceptance/`; the owner accepted M6 to M16 on 1 January 2027). The packaging is made (8.7, `docs/development/acceptance/packaging.md`), and the candidate 0.1.0-rc.1 was published on 2 January 2027; a tag `v*` publishes, hence only on the owner's word, and mostly by the owner's hand, in the browser: cloud sessions are refused the push of a tag. `main` is what the guides clone and what the website is made from ([ADR 0021](docs/development/decisions/0021-website.md)): work reaches it by a pull request, which the owner merges, and releases are made from it.
- Commands are listed in `CONTRIBUTING.md`. Before committing: `npm run lint`, `npm run typecheck`, `npm test`; `npm run test:integration` when the proxy configuration, the server stack or anything that talks to a server changes; `npm run test:e2e` when the application or its headers change. The server stack needs `npm run servers:install` once.
- Work on one milestone (or one clearly bounded part of one) per session. Before writing code, read the chapters and decision records that milestone cites.

## Binding rules

- The specification is the contract. If the code must depart from it, change the specification in the same branch and say why; if the departure is a decision, add or amend a decision record. Never let code and specification diverge silently.
- Cite requirement identifiers (for example `R-DATA-22`) in tests and in commit messages when a change implements or affects them.
- Standards only: no vendor-prefixed or single-engine web API, no user-agent sniffing (R-QA-1). Firefox is the reference browser; Firefox and Chromium are both blocking in CI; Safari is not supported (ADR 0006).
- Never write or delete a resource the user did not edit; never damage VTODO, VJOURNAL or unknown components (R-PROTO-37, R-DATA-20 to R-DATA-23).
- What is deployed is static files: no program of ours on the server, not even an optional one (ADR 0020). No server-side state, no request to any third-party origin at runtime (ADR 0005, R-SEC-40).
- Never render untrusted data as HTML; no `innerHTML`, `unsafeHTML` or inline event handlers on data (R-SEC-1); scheme allowlist for links (R-SEC-3).
- No secrets in configuration, code, fixtures or logs.
- The core (`packages/core`) has no rendering dependency and no global state (R-ARCH-1, R-ARCH-3).
- The calendar views (`packages/calendar-views`) are a separable library: Lit alone, nothing of the core or the application, no borrowed code (R-ARCH-10, ADR 0008).
- Every new runtime dependency is justified, in the pull request and, if structural, in a decision record (R-SEC-50).

## Licence and borrowed code

- Source files start with `SPDX-License-Identifier: AGPL-3.0-or-later` and a copyright line (ADR 0012).
- Code may be borrowed from AGPL-compatible projects (InfCloud, Nextcloud's cdav-library and calendar-js, among others). Keep the original copyright notice in the file and record the borrowing in `AUTHORS` (project, file, commit or version).

## Reference material

- InfCloud 0.13.1, for knowledge: the official archive (URL and SHA-256 in `docs/development/research/infcloud-study.md`). The Git import `liotier/InfcloudBeyond-CalDAV-CardDAV-web-client` is a frozen research reference: read it, never modify it.

## Writing style for documentation

`README.md` is for whoever hosts NymphMist: what it does and how to run it. `docs/` is for its users. What concerns development stands in `CONTRIBUTING.md` and `docs/development/`, and nowhere else. CI runs the commands of both its recipes.

The owner's conventions: English prose; a space before "?" and "!" and none before ":"; plain "-" instead of em dashes; straight quotes; no emoji; metric units; sources as links.
