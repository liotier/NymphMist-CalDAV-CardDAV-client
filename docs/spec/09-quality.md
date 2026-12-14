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
- Lint rules enforcing R-SEC-1, R-SEC-3, R-SEC-22 and the absence of global state.
- Every source file starts with an SPDX licence identifier ([ADR 0012](../decisions/0012-licence.md)). Code borrowed from other projects keeps its copyright notice and is listed in `AUTHORS`.

## 9.3 Tests

- **Unit (core, Node.js)**: parsing and serialisation round-trips over the fixture corpus (R-DATA-3); recurrence editing scopes; time-zone resolution including Windows and legacy names; three-way merge cases; discovery and synchronisation against recorded server responses; XML building with hostile values.
- **Fixture corpus** (`test/fixtures/`): real-world `.ics` and `.vcf` produced by Apple, Google, Outlook/Exchange, Thunderbird, Evolution, KOrganizer, DAVx5 and Android contacts, InfCloud; invitations (`METHOD:REQUEST`); feeds; deliberately hostile files (script in SUMMARY, `javascript:` URLs, huge lines, deep nesting, invalid UTF-8, pathological recurrence rules).
- **Integration (core against real servers)**: a compose file starts the server matrix with seeded data.

  | Server | Level |
  |---|---|
  | Radicale (current) | Must |
  | Baïkal (SabreDAV) | Must |
  | Nextcloud | Should |
  | DAViCal, Stalwart | Could |
  | iCloud, Fastmail (manual, with test accounts) | Could |

- **End-to-end**: the application in real browsers against the server matrix, through the reference nginx configuration, with the CSP enforced (R-SEC-6). Tooling per [ADR 0010](../decisions/0010-end-to-end-test-tooling.md).
- **Differential reference**: InfCloud 0.13.1 from the official archive (`InfCloud_0.13.1.zip`, SHA-256 `9fa95edd2dcc2b864a10b503ab9220895ea28d4c5541ab02117de1511d5464d4`) run against the same servers. For each fixture, an edit made by NymphMist must preserve at least what an equivalent edit by InfCloud preserves.
- **Accessibility**: automated checks (axe-core) in end-to-end tests; manual screen-reader passes (NVDA with Firefox, Orca with Firefox) before each release.
- **Security**: CodeQL and dependency audit in CI; hostile fixtures in unit and end-to-end tests.

## 9.4 Budgets (initial, revisited at M1)

- JavaScript transferred for the first screen: under 200 KB compressed, excluding time-zone data loaded on demand.
- Sign-in to calendar displayed: under 3 s for 1,000 events; under 10 s for 10,000 contacts, with the list usable while it fills.
- Scrolling and view switching without dropped frames on a mid-range laptop.

## 9.5 Definition of done for a slice

Requirements cited by identifier in tests; unit, integration and end-to-end tests green in Firefox and Chromium; no CSP violation; accessibility checks green; documentation and decision records updated; no new runtime dependency without justification.
