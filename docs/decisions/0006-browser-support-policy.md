# 0006 - Browser support policy

- Status: Accepted
- Date: 2026-12-14

## Context

The project's reference browser is Firefox and it uses web standards only. Its primary persona (P1) works in organisations that impose the browser: Firefox ESR in some, Edge or Chrome in many.

## Decision

- Firefox, current release and current ESR: reference; blocking in continuous integration.
- Chromium, current stable: blocking, because persona P1 frequently has no other choice.
- WebKit: informational runs only.
- Safari: not supported. An adaptation is accepted only if it is trivial and the functionality important.
- A platform feature may be used only if it is standardised and shipped in both blocking engines (R-QA-1). No vendor prefixes, no user-agent sniffing.

## Consequences

- Testing in two engines is the practical proof of standards compliance.
- Temporal is usable (Firefox 139, Chromium 144); Safari's lack of it is irrelevant under this policy.
- Some recent platform features will wait until both engines ship them.
