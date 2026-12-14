# 0010 - End-to-end test tooling

- Status: Accepted (M0a), amended (M0b)
- Date: 2026-12-14

## Context

Firefox is the reference browser and Chromium is blocking too ([ADR 0006](0006-browser-support-policy.md)). Tests must observe network requests (R-PROTO-21: no write in read-only milestones) and CSP violations (R-SEC-6), and run against the server matrix through the reference proxy.

## Candidates

- **Playwright**: mature, fast, drives Chromium, Firefox and WebKit; its Firefox is a patched build rather than the stock browser.
- **WebDriver BiDi** (a W3C standard) on stock Firefox and Chromium, through WebdriverIO or Puppeteer (Puppeteer supports Firefox through BiDi): tests the browsers users actually run, including Firefox ESR.

A combination is possible: BiDi for the blocking engines, Playwright for informational WebKit runs.

## Decision

- **puppeteer-core driving stock browsers over WebDriver BiDi**, for every blocking engine: Firefox release, Firefox ESR and Chrome for Testing (stable), the same protocol for all three.
- **@puppeteer/browsers** installs those browsers into `.cache/browsers` (`npm run browsers`), locally and in CI, one browser per CI job.
- **Vitest** runs the end-to-end tests, as it runs the unit tests: one runner, one assertion library.
- CSP and Trusted Types violations are collected in the page by a preload script listening to `securitypolicyviolation`, which depends on no protocol feature. Each suite includes controls that provoke a violation on purpose, so that "no violation" cannot pass vacuously.
- Network requests are observed through BiDi network events when synchronisation arrives (M1 onwards).
- WebKit informational runs are not set up: no stock WebKit browser speaks BiDi on Linux, so they would need Playwright's WebKit build. They will be added if a WebKit-specific question arises.

## Consequences

- The tests exercise the binaries persona P1 runs, including the ESR, through a W3C protocol.
- In M0a, the suite ran green on Firefox 162, Firefox ESR 153.9 and Chrome for Testing 159.
- Chromium's sandbox needs unprivileged user namespaces; CI enables them on Ubuntu rather than disabling the sandbox. The harness disables the sandbox only when running as root, as in some containers.

## Amendment (M0b): the server matrix runs natively

The specification planned a compose file and containers in CI, with native servers for local runs (9.3, M0b). M0b installs the servers natively in both:

- **Radicale** in a Python virtual environment, from wheels pinned by SHA-256 (`test/servers/radicale/requirements.txt`, `pip --require-hashes`).
- **Baïkal** from its release archive, checked against a pinned SHA-256 (`test/servers/baikal/release.json`), run by PHP's built-in server and configured without its web installer (`test/servers/baikal/init.php`): configuration file, fresh SQLite database from Baïkal's own schema, accounts.
- **nginx** from the distribution, with the files of `deploy/nginx/` included unchanged in a configuration generated for each run (ports, temporary paths).
- One stack per Vitest run, started by a global setup shared by the integration and end-to-end projects, seeded through the proxy, with passwords drawn at random for the run.

Reasons:

- One path: CI and developers run the same scripts, so a failure seen in one reproduces in the other.
- Fewer things to trust and pin: what runs is the servers' own release artefacts, pinned by hash, rather than container images that add a base system and a packager.
- Speed and availability: the stack starts in about a second, and needs no container engine, which some development environments lack (the one used to build M0b had none running).

Costs:

- The host must provide Python 3, nginx, and for Baïkal PHP 8.2 or later with `pdo_sqlite` and `dom`. Baïkal is mandatory in CI (`NM_REQUIRE_BAIKAL=1`) and skipped with a warning locally when absent.
- Baïkal runs on PHP's built-in server rather than PHP-FPM, and nginx is whatever version the distribution ships (1.24 on Ubuntu 24.04).
- Servers that are impractical to install natively, Nextcloud first (a Should in 9.3), may bring containers back; this choice will be revisited then.
