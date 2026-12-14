# 0007 - TypeScript, npm workspaces, Vite, Vitest

- Status: Proposed (confirmed or amended in M0a)
- Date: 2026-12-14

## Context

The code is written mostly by coding agents working from this specification, one milestone at a time. Interfaces between core, elements and shell must stay stable across sessions. The runtime output must be standard JavaScript modules served as static files.

## Decision

- **TypeScript** in strict mode for all packages. Types are not a web standard, but they turn the contracts of the specification into checks the compiler enforces at every session; the emitted code is standard ECMAScript.
- **npm workspaces** for `packages/core`, `packages/elements`, `apps/web`; a committed lockfile.
- **Vite** to build the application (static output) and serve it in development.
- **Vitest** for unit tests of the core under Node.js.
- **ESLint** with the security and regular-expression rules of [quality](../spec/09-quality.md) 9.2.
- **XML in Node.js**: the core uses the platform `DOMParser` in browsers; under Node.js an injected namespace-aware DOM implementation (candidate: `@xmldom/xmldom`), to be confirmed in M1 with the transport. `DOMParser` is not exposed to Web Workers (R-ARCH-4), so the browser bundle never needs this implementation.

## Alternatives considered

- JavaScript with JSDoc types checked by `tsc`: no compilation step, but weaker ergonomics for agents and humans alike; kept as a fallback if TypeScript tooling becomes a burden.
- No bundler (import maps, native modules): attractive for a standards-first project, but loses tree-shaking, content-hashed file names for caching, and a single production artefact. Vite's output stays plain ES modules.

## Consequences

- Node.js is needed for development only; deployments receive static files.
- Every new runtime dependency is justified (R-SEC-50).
