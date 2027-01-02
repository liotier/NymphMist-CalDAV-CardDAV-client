# 0020 - No feed fetcher: NymphMist stays static files, and subscribes to no published calendar

- Status: Accepted. It replaces the opposite decision, written and implemented on 28 December 2026 in the owner's absence, which the owner refused the same day: "the functionality [...] does not justify breaking our very powerful 'just static files' concept"
- Date: 2026-12-28

## Context

A subscription to a published calendar (the goal G9 of the specification) needs its content, which the browser cannot fetch: calendar hosts almost never send CORS headers, and the site's own policy allows no other origin (`connect-src 'self'`, R-SEC-40). Something on the server would have to fetch it, and whatever fetches the address that a user types is a target for server-side request forgery ([OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)).

## Options

| Option | For | Against |
|---|---|---|
| nginx or Caddy alone | Nothing to add | Neither checks which address a name stands for before connecting: an open proxy into the network |
| nginx with njs (`ngx.fetch`) | No other process | The same: the script chooses a URL, not an address; nginx only |
| A forward proxy made for this, such as [Smokescreen](https://github.com/stripe/smokescreen) | Proven in production | Speaks `CONNECT`, which a browser does not send to a site: a component of our own would still stand before it |
| A public CORS proxy | Nothing to run | A third party would read the calendars, and their secret addresses (R-SEC-40) |
| Go, one static binary | Small image, little memory | A second language, toolchain and test runner for 300 lines |
| Node.js, without dependencies: what was written, then withdrawn | The language, the tests and the tools of the project; HTTP, TLS, DNS, gzip and address ranges in its standard library | An image of some 200 MB, about 50 MB of memory; above all, a program of ours to install, watch and update on every server that wants it |
| **No fetcher** | A web server and a folder of files, as before: nothing to run, nothing to attack | A published calendar is not read here unless something else puts it on the DAV server |

## Decision

**What NymphMist deploys is a folder of static files, and nothing else.** No program of ours runs on a server, not even an optional one. The feed fetcher is withdrawn, and the subscriptions with it, since a browser cannot do without it.

The reasons weigh more than the feature:

- Whoever has a web server can deploy the application, in minutes, and has nothing to keep running. That is what sets it apart from the clients that need a runtime, a database or a queue.
- An optional component is not free for those who leave it out: two shapes of deployment to document, test and secure, two answers to every report.
- It would have been the first part of NymphMist to connect to addresses which users type, hence the first that an attacker would try.

A published calendar has better places than one client:

- **On the DAV server**, where every client sees it, the telephone included. [vdirsyncer](https://vdirsyncer.pimutils.org/en/stable/config.html#storage-http), run by `cron` on whatever machine one likes, reads an `.ics` file from the web and writes it into an ordinary CalDAV calendar. NymphMist then shows it like any other.
- **By an import**, for what hardly changes: the public holidays of the year (R-DATA-40).

## Consequences

- The goal G9 is given up, and the requirements R-DATA-60 to R-DATA-64 and R-SEC-31 with it. Their numbers are not used again.
- Collections of the type `subscribed`, which Apple's clients make on some servers, are left out of the list, as before M9.
- The time of people (4.9), also of M9, asks the DAV server alone, and stays.
- The work is in the history of the repository, from commit `697183d` to `f356846`, with what it taught: the address checked in the lookup that makes the connection, the content checked and not its declared type, the DAV server asked who may ask. Should a web server one day fetch safely by configuration alone, that is where to start again.
