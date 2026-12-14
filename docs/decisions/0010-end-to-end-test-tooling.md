# 0010 - End-to-end test tooling

- Status: Open (spike in M0)
- Date: 2026-12-14

## Context

Firefox is the reference browser and Chromium is blocking too ([ADR 0006](0006-browser-support-policy.md)). Tests must observe network requests (R-PROTO-21: no write in read-only milestones) and CSP violations (R-SEC-6), and run against the server matrix through the reference proxy.

## Candidates

- **Playwright**: mature, fast, drives Chromium, Firefox and WebKit; its Firefox is a patched build rather than the stock browser.
- **WebDriver BiDi** (a W3C standard) on stock Firefox and Chromium, through WebdriverIO or Puppeteer (Puppeteer supports Firefox through BiDi): tests the browsers users actually run, including Firefox ESR.

A combination is possible: BiDi for the blocking engines, Playwright for informational WebKit runs.

## Decision

To be taken at the end of the M0 spike, recorded here. The preference, all else being equal, goes to stock browsers through the standard protocol.
