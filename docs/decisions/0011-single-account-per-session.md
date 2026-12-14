# 0011 - One account per session

- Status: Accepted
- Date: 2026-12-14

## Context

Desktop clients such as Thunderbird connect to several servers at once, with copying and moving between them. In a browser this multiplies everything that makes DAV clients hard: CORS or proxying for each server, credentials for each, discovery diagnostics for each. The providers most users would add (Google) require registering the client in their developer console ([Google CalDAV guide](https://developers.google.com/workspace/calendar/caldav/v2/guide)), which contradicts the project's vision.

## Decision

A session is bound to one account on one DAV server. All calendars and address books of that account, including those other users share with it on the same server, are available; nothing else.

## Consequences

- The core's `Session` holds one account; the architecture does not prevent several sessions on a page (R-ARCH-3), which keeps the option open without designing for it.
- Moving items between accounts is done by export and import (G4).
