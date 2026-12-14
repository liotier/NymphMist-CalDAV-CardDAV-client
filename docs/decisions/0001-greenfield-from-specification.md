# 0001 - New code base written from a specification; InfCloud as reference only

- Status: Accepted
- Date: 2026-12-14

## Context

InfCloud 0.13.1 (2015) was studied as a possible base ([study](../research/infcloud-study.md)). Its protocol handling is sound, but its structure is not: about 38,000 lines in 13 scripts sharing some 240 global variables, no modules, no tests, configuration written as code, hand-written regular-expression parsers, a forked 2011 calendar widget, jQuery throughout, and several security flaws. Two files exceed 300 KB, which makes them hard to refactor safely, for people and for coding agents alike.

Migrating incrementally (the strangler-fig pattern) is worth its cost when an existing system serves users during the migration. NymphMist has no users to protect. The usual objection to rewrites - old code holds knowledge that a rewrite loses - holds only when that code is the only place the knowledge lives; here the protocols are specified by RFCs, and the rest (server quirks, dialects, features) can be extracted into the specification and the test corpus.

## Decision

Write NymphMist as a new code base from this specification. Use InfCloud as a source of knowledge (features, quirks, translations), as a differential test reference, and as code that may be borrowed under the AGPL with attribution - never as scaffolding.

## Consequences

- The specification and the fixture corpus must capture what InfCloud knew; the research documents record it.
- No time is spent fixing or packaging InfCloud.
- InfCloud's interoperability record becomes a test target: NymphMist must preserve at least what InfCloud preserved (9.3).
