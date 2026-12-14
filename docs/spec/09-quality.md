# 9. Quality

## 9.1 Browser support ([ADR 0006](../decisions/0006-browser-support-policy.md))

| Engine | Versions | Status in continuous integration |
|---|---|---|
| Firefox (Gecko) | current release and current ESR | Reference; blocking |
| Chromium (Chrome, Edge) | current stable | Blocking - persona P1 often has Edge or Chrome imposed |
| WebKit | current | Informational |
| Safari | - | Not supported |

- **R-QA-1** A platform feature may be used only if it is defined by a W3C, WHATWG or TC39 standard (or a stage 4 TC39 proposal) and shipped in both the current Firefox ESR and the current Chromium stable. No vendor prefix, no single-engine API, no user-agent sniffing: feature detection only. Temporal qualifies (Firefox 139, Chromium 144); a fallback is needed only for older ESR floors.
- **R-QA-2** Being standards-only applies to Firefox too: running the suite in two engines is how we prove we do not rely on one engine's behaviour.

## 9.2 Code

- TypeScript in strict mode ([ADR 0007](../decisions/0007-typescript-and-tooling.md)); the emitted JavaScript is standard ECMAScript modules.
- Lint rules enforcing R-SEC-1, R-SEC-22 and, in the core, the absence of rendering dependencies, of direct platform access and of module-level mutable state (`eslint.config.js`). R-SEC-3 is enforced by construction: links built from data go through the core's `safeLinkUrl`.
- Every source file starts with an SPDX licence identifier ([ADR 0012](../decisions/0012-licence.md)). Code borrowed from other projects keeps its copyright notice and is listed in `AUTHORS`.

## 9.3 Tests

- **Unit (core, Node.js)**: byte-level round-trips over the fixture corpus (R-DATA-3), including the inputs of the [ical.js experiment](../research/icaljs-round-trip.md); recurrence editing scopes; time-zone resolution including Windows and legacy names; three-way merge cases; discovery and synchronisation against recorded server responses; XML building with hostile values.
- **Fixture corpus** (`test/fixtures/`): real-world `.ics` and `.vcf` produced by Apple, Google, Outlook/Exchange, Thunderbird, Evolution, KOrganizer, DAVx5 and Android contacts, InfCloud; invitations (`METHOD:REQUEST`); feeds; deliberately hostile files (script in SUMMARY, `javascript:` URLs, huge lines, deep nesting, invalid UTF-8, pathological recurrence rules).
- **Integration (core against real servers)**: `test/servers/` starts the server matrix natively, behind the reference nginx configuration, with seeded data (`test/fixtures/seed/`), once per test run; no containers ([ADR 0010](../decisions/0010-end-to-end-test-tooling.md)). Baïkal is required in CI and skipped locally when not installed.

  | Server | Level |
  |---|---|
  | Radicale (current) | Must |
  | Baïkal (SabreDAV) | Must |
  | Nextcloud | Should |
  | DAViCal, Stalwart | Could |
  | iCloud, Fastmail (manual, with test accounts) | Could |

- **End-to-end**: the application in real browsers against the server matrix, through the reference nginx configuration, with the CSP enforced (R-SEC-6). Always against the built application, never against the development server, whose injected scripts the CSP forbids. Tooling per [ADR 0010](../decisions/0010-end-to-end-test-tooling.md).
- **Differential reference for recurrence**: for every recurring fixture, the occurrences NymphMist computes over a fixed window (start and end instants) are compared with those of an independent implementation, [recurring-ical-events](https://github.com/niccokunzmann/python-recurring-ical-events) (Python), run at test time only. A differential test against InfCloud was planned and dropped: R-DATA-1 to R-DATA-3 already demand more preservation than InfCloud offered.
- **Accessibility**: automated checks (axe-core) in end-to-end tests; manual screen-reader passes (NVDA with Firefox, Orca with Firefox) before each release.
- **Security**: CodeQL and dependency audit in CI; hostile fixtures in unit and end-to-end tests.

## 9.4 Budgets (initial, revisited at M3)

- JavaScript transferred for the first screen: under 200 KB compressed, excluding time-zone data loaded on demand.
- Sign-in to calendar displayed: under 3 s for 1,000 events; under 10 s for 10,000 contacts, with the list usable while it fills.
- Scrolling and view switching without dropped frames on a mid-range laptop.

## 9.5 Definition of done for a slice

Requirements cited by identifier in tests; unit, integration and end-to-end tests green in Firefox and Chromium; no CSP violation; accessibility checks green; documentation and decision records updated; no new runtime dependency without justification.
