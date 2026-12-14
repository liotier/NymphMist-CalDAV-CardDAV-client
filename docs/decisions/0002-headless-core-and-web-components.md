# 0002 - Headless core, Web Components, thin application shell

- Status: Accepted
- Date: 2026-12-14

## Context

NymphMist should be embeddable by other applications (goal G7), notably a mail client, and its protocol and data logic should be reusable without its interface - for instance by a future MCP server, which belongs above the data layer rather than behind a human interface.

## Decision

Three layers ([architecture](../spec/02-architecture.md)):

1. a **headless core** with no rendering dependency, running in browsers, Web Workers and Node.js;
2. **custom elements** (the Web Components standard) built on the core, with Shadow DOM encapsulation, CSS custom properties and `::part()` for theming, DOM events for output;
3. a thin **application shell** that owns routing and layout.

## Consequences

- Embedding costs little because it is the default shape of the code, not a retrofit.
- A future MCP server, JMAP transport or command-line tool can reuse the core.
- Shadow DOM constrains accessibility: ARIA ID references cannot cross shadow roots, so labels and controls must share one (R-EMB-6).
- The core needs injected platform services (XML parser, storage) to run outside browsers.
