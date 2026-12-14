# 0007 - TypeScript, npm workspaces, Vite, Vitest

- Status: Accepted with amendments (M0a, 2026-12-14)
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

## Amendments in M0a

- **TypeScript 6.0**, not 7: typescript-eslint 8.76 supports TypeScript below 6.1, so the native compiler of TypeScript 7 cannot serve the lint toolchain yet. To revisit when typescript-eslint supports it.
- Versions at the time: Vite 8, Vitest 5, ESLint 10 with typescript-eslint's strict type-checked rules, `eslint-plugin-regexp` (R-SEC-22) and Mozilla's `eslint-plugin-no-unsanitized` (R-SEC-1).
- **Module resolution `NodeNext`**, with explicit `.js` extensions in imports, so that the core's emitted code runs unchanged under Node.js. Workspace packages export their TypeScript sources; a build step is added only when a package is published.
- **Type environment per package**: the core compiles against the ES2024 and Web Worker libraries only, so that `document`, `window` or `DOMParser` in the core are compile errors (R-ARCH-1, R-ARCH-4); lint rules also forbid the global `fetch` and `indexedDB` there (R-PROTO-1) and module-level `let` or `var` (R-ARCH-3). Elements and the application shell compile against the DOM library.
- **No decorators** ([ADR 0003](0003-lit.md)).
- **XML in Node.js** is settled in M1, with the transport.

## Alternatives considered

- JavaScript with JSDoc types checked by `tsc`: no compilation step, but weaker ergonomics for agents and humans alike; kept as a fallback if TypeScript tooling becomes a burden.
- No bundler (import maps, native modules): attractive for a standards-first project, but loses tree-shaking, content-hashed file names for caching, and a single production artefact. Vite's output stays plain ES modules.

## Consequences

- Node.js is needed for development only; deployments receive static files.
- Every new runtime dependency is justified (R-SEC-50).
