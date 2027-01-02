# 0005 - No server-side state; stateless same-origin reverse proxy

- Status: Accepted
- Date: 2026-12-14

## Context

A browser client of a DAV server faces CORS (WebDAV methods are always preflighted), browser authentication dialogs, and no access to DNS SRV records. Two architectures answer this:

- a **backend** that talks DAV on the user's behalf (for example [WebCalDav](https://github.com/andowero/WebCalDav), with its own database): no CORS, SRV discovery possible, server-side reminders - but credentials and data stored on a server, a runtime to operate and secure;
- a **pure browser client**, which needs the DAV server on its own origin or CORS on the DAV server.

## Decision

NymphMist is a pure browser client and stores nothing on any server. The reference deployment puts the DAV server on the application's origin through a stateless reverse proxy ([deployment](../spec/08-deployment.md) 8.2). Cross-origin access with CORS is supported as an alternative (8.3). No component of ours runs on a server, not even an optional and stateless one: that was tried in M9, and withdrawn ([ADR 0020](0020-feed-fetcher.md)).

## Consequences

- Several users of one DAV server need no account management in NymphMist: the DAV server authenticates and authorises.
- No database, no backups, no personal data held by NymphMist.
- Features that require acting while the user is away (reminders by e-mail, push) are out of scope (N8).
- The proxy must never become an open proxy (R-SEC-30).
- Corporate storage wiping is handled by keeping preferences on the DAV server (R-PROTO-50).
