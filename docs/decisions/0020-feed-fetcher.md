# 0020 - The feed fetcher: a Node.js service behind the DAV server's own access control

- Status: Accepted, subject to the owner's review (written and implemented on 28 December 2026 in their absence, at their request)
- Date: 2026-12-28

## Context

A subscription to a published calendar (specification 4.8) needs its content, which the browser cannot fetch: calendar hosts almost never send CORS headers, and the site's own policy allows no other origin (`connect-src 'self'`, R-SEC-40). Something on the server must fetch it, and whatever fetches the address that a user types is a target for server-side request forgery (R-SEC-31, [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)). The first open question of the milestones left its language and its packaging to M9.

## Options

| Option | For | Against |
|---|---|---|
| nginx or Caddy alone | Nothing to add | Neither checks which address a name stands for before connecting: an open proxy into the network |
| nginx with njs (`ngx.fetch`) | No other process | The same: the script chooses a URL, not an address; nginx only |
| A forward proxy made for this, such as [Smokescreen](https://github.com/stripe/smokescreen) | Proven in production | Speaks `CONNECT`, which a browser does not send to a site: a component of our own would still stand before it |
| A public CORS proxy | Nothing to run | A third party would read the calendars, and their secret addresses (R-SEC-40) |
| Go, one static binary | Small image, little memory | A second language, toolchain and test runner for 300 lines |
| **Node.js, without dependencies** | The language, the tests and the tools of the project; HTTP, TLS, DNS, gzip and address ranges in its standard library | An image of some 200 MB, about 50 MB of memory |

## Decision

1. **A small Node.js service**, `apps/feed-fetcher`, with no runtime dependency (R-SEC-50). It keeps nothing but the counts of the current minute, and has no configuration but environment variables.
2. **The address is checked where the connection is made**: the service gives Node.js its own `lookup`, which keeps public addresses only, so that the address checked is the address connected to, at each redirect. A name that resolves otherwise a second later (DNS rebinding) changes nothing.
3. **The content is checked too**: only what begins with `BEGIN:VCALENDAR` is returned, whatever type its host declares. Hosts often declare a wrong one; a page of the network, reached through a gap in the first protection, would still not be readable.
4. **The web server decides who may ask, by asking the DAV server**: a request for a calendar carries the user's credentials, and the web server first sends a `PROPFIND` with them to the DAV server ([`auth_request`](https://nginx.org/en/docs/http/ngx_http_auth_request_module.html) of nginx, [`handle_response`](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#intercepting-responses) of Caddy). There is no other list of users, and the fetcher receives no credentials.
5. **The address travels in a header**, `Feed-URL`, not in the request target: calendar services give each user a secret address, and the target is what access logs keep ([RFC 9110 section 17.9](https://www.rfc-editor.org/rfc/rfc9110#section-17.9)). The fetcher's own log names the host only.
6. **It is optional.** Without it (`"feedFetcher": null`), the application offers no subscription.

## Consequences

- The reference configurations, nginx and Caddy, gain a block; the Compose stack gains a container, on a network that Radicale is not on.
- Each calendar fetched costs the DAV server one small request.
- In open mode (7.2), where users choose their DAV server, the web server has nobody to ask, and the application sends no credentials to its own origin: the administrator restricts `/feeds/` by other means, or leaves it out.
- An administrator can vouch for origins that are not public, such as the Nextcloud of the house (`FEEDS_TRUSTED_ORIGINS`).
- A user learns nothing of the hosts of the network through the fetcher, save whether a name exists there: the answer for a host that is not public (`private`) differs from that for a name that stands for nothing (`unreachable`), because the second is a mistake that the user can correct.
