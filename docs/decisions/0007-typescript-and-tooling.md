# 0007 - TypeScript, npm workspaces, Vite, Vitest

- Status: Accepted with amendments (M0a and M1, 2026-12-14)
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

## Amendment in M1: XML in Node.js

- **`@xmldom/xmldom` 0.9.12** (MIT, no dependency) parses XML under Node.js, as a development dependency pinned to an exact version. It serves the unit and integration tests only; the browser uses `DOMParser`, so the application bundle never contains it.
- The core does not name either parser. It declares the few DOM members it reads (`nodeType`, `namespaceURI`, `localName`, `textContent`, `childNodes.item`) as structural interfaces, which a browser `Document` and an xmldom `Document` both satisfy, and receives a function `(text) => document` that throws on text that is not well-formed. The Node adapter (`packages/core/test/support/node-xml.ts`) turns xmldom's error callbacks into exceptions; the browser adapter, which must detect the `parsererror` document `DOMParser` returns, comes with the application in M2.
- xmldom had a series of advisories in 2026, mostly on its serialiser and on unbounded recursion over deep trees ([GHSA-f6ww-3ggp-fr8h](https://osv.dev/GHSA-f6ww-3ggp-fr8h), [GHSA-wh4c-j3r5-mjhp](https://osv.dev/GHSA-wh4c-j3r5-mjhp), [CVE-2026-41673](https://scout.docker.com/v/CVE-2026-41673)). NymphMist does not use its serialiser (requests are built by the core, R-PROTO-2), refuses document type declarations before parsing (R-SEC-23), and parses only responses of the local test servers with it. The version is raised when `npm audit` reports an advisory.
- Alternatives: jsdom (a full browser DOM, far heavier, for one parser) and a parser of our own (a second XML implementation to keep correct, when the point of injection is to use a conformant one).

## Amendment in M2: IndexedDB in Node.js

- **`fake-indexeddb` 6.2.9** (Apache-2.0, no dependency) implements IndexedDB in memory under Node.js, as a development dependency pinned to an exact version, for the unit tests of the cache (2.5). The core receives an `IDBFactory` (R-ARCH-1), so that tests pass a fresh one each time; the browser passes its own `indexedDB`, and the application bundle never contains this implementation. The end-to-end tests exercise the browsers' own IndexedDB.
- Alternatives: testing the cache only in browsers (slow, and a failure would be found far from its cause), and an in-memory stand-in written for the purpose (it would test our idea of IndexedDB, not IndexedDB: transaction auto-commit, structured cloning and key paths are where an implementation goes wrong).

## Alternatives considered

- JavaScript with JSDoc types checked by `tsc`: no compilation step, but weaker ergonomics for agents and humans alike; kept as a fallback if TypeScript tooling becomes a burden.
- No bundler (import maps, native modules): attractive for a standards-first project, but loses tree-shaking, content-hashed file names for caching, and a single production artefact. Vite's output stays plain ES modules.

## Consequences

- Node.js is needed for development only; deployments receive static files.
- Every new runtime dependency is justified (R-SEC-50).
