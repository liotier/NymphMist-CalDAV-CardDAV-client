# 0013 - Lossless content-line model; ical.js for values and recurrence

- Status: Accepted; what it gives to ical.js is superseded by [0018](0018-own-recurrence-expansion.md)
- Date: 2026-12-14
- Supersedes: [0004](0004-icaljs-and-jcal-jcard.md)

## Context

[ADR 0004](0004-icaljs-and-jcal-jcard.md) held objects as jCal and jCard produced by ical.js and edited the tree in place, on the premise that a tree mutated in place preserves what we do not understand. A round-trip experiment with ical.js 2.2.1 ([research note](../research/icaljs-round-trip.md)) refutes the premise: serialising an untouched object loses parameter values, merges multi-valued parameters into a single value and removes value-type parameters. Every edit re-serialises the whole object, so the first edit to an object carrying such a parameter would damage it - the failure that principle 3 ("never lose data") forbids.

## Decision

- The core holds each object as a lossless tree of its own: components, and for each property its group, name, parameters and value as they appear on the wire, together with the original physical lines.
- A small tokenizer builds the tree: content lines and folding ([RFC 5545 section 3.1](https://www.rfc-editor.org/rfc/rfc5545#section-3.1), [RFC 6350 section 3.2](https://www.rfc-editor.org/rfc/rfc6350#section-3.2)), parameter quoting and [RFC 6868](https://www.rfc-editor.org/rfc/rfc6868) encoding. It runs in linear time and uses no regular expression prone to backtracking (R-SEC-22).
- Serialisation writes untouched properties exactly as received, and only edited or added properties anew.
- Values are decoded on demand: text unescaping and structured values (`N`, `ADR`) by our code; dates, times, durations and recurrence rules through ical.js's value classes.
- [ical.js](https://github.com/kewisch/ical.js) (MPL-2.0) remains a dependency for what is hard and costly to rewrite: recurrence rules and their expansion with overrides and exclusions, time and duration arithmetic, and time zones known only from a VTIMEZONE in the object. It reads; it never produces the text sent to a server.
- vCard 2.1 import (R-DATA-11) converts into the same tree.
- The parameter defects found are reported upstream.

## Reasons

- Principle 3 then rests on code we control and can test exhaustively, rather than on the completeness of a third-party serialiser.
- Content lines are a small, closed grammar. The SabreDAV advice not to hand-parse ([CalDAV client guide](https://sabre.io/dav/building-a-caldav-client/)) concerns the interpretation of values, which stays with ical.js where it is hard.
- Untouched lines stay byte-identical, so an edit produces the smallest possible change on the server, which other clients and server-side diffs can reason about.

## Consequences

- R-DATA-3 becomes stricter: untouched content lines are written back byte for byte (line endings normalised to CRLF).
- Two readers of one text (our tree and ical.js) must agree wherever both are used; the corpus tests compare them on the values ical.js interprets.
- jCal and jCard are no longer the internal representation. They may still be produced for a host application or a future JMAP transport.
- Nextcloud's calendar-js, a layer over ical.js's tree, is less directly reusable; its editing logic (recurrence scopes in particular) remains a source of knowledge.
