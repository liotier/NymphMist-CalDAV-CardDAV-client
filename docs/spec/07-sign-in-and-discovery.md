# 7. Sign-in and discovery

## 7.1 Target experience

In the reference deployment (same origin, pinned DAV base), signing in means typing a user name and a password - or letting the browser's password manager fill them - and pressing Enter. Discovery, collection listing and the first synchronisation follow without further questions. Target: calendar on screen within 3 seconds for a server with 1,000 events on a reasonable connection.

## 7.2 Modes

- **Pinned (default, recommended).** `config.json` names the DAV base, normally a path of the application's own origin (`/dav/`). The sign-in form has two fields.
- **Open.** The administrator allows users to enter a server (`config.json` lists allowed origins, or allows any). The form adds a "server or e-mail address" field:
  - an e-mail address gives a domain; a URL gives an origin and a path;
  - candidates and steps follow [protocol](03-protocol.md) 3.3;
  - every candidate on another origin requires that server to send CORS headers ([deployment](08-deployment.md) 8.3), and the application's `connect-src` policy must allow it - which is why open mode weakens R-SEC-4 and is not the default.
- **Advanced (both modes).** A disclosure lets the user type a full principal or collection URL when discovery fails.

## 7.3 First run

After the first successful discovery, the user sees the calendars and address books found, with their colours, and chooses which are shown (default: all event calendars and all address books). Task-only calendars are listed separately as "not event calendars" and cannot be selected for events. If no collection exists, the user is offered to create a first calendar and a first address book. Choices are stored as preferences (R-PROTO-50).

## 7.4 Diagnostics

A browser reports a CORS refusal, a TLS failure, a DNS failure and a refused connection identically: `fetch()` rejects with a `TypeError` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch#exceptions)). To tell CORS apart, the core retries with a `no-cors` GET ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Request/mode)): if that succeeds (opaque response), the server is reachable with a valid certificate, so the failure was CORS. TLS, DNS and connection failures remain indistinguishable from one another.

| Observation | Message to the user (gist) | Detail for the administrator |
|---|---|---|
| 401 | User name or password incorrect | - |
| 403 on discovery | Account not allowed to use this server | Server permissions |
| `TypeError`, `no-cors` probe succeeds | Server reachable but refuses requests from this application | CORS headers required (8.3) |
| `TypeError`, probe fails | Server unreachable | Network, DNS or certificate problem |
| 404 / 405 on every candidate, or 207 without principal | No calendar or contact service found at this address | Try the advanced URL field |
| 405, 403 or 501 on PROPFIND with an HTML body not produced by the DAV server | A network intermediary blocks calendar requests | Corporate proxy filtering WebDAV methods (8.5) |
| Home sets empty | No calendars or address books yet | Offer to create them |
| Response is not XML or not a multistatus | The server answered unexpectedly | Raw status and content type |

- **R-SIGN-1** Every error message says what happened, in the user's language, and what can be done; technical detail is available behind a disclosure.
- **R-SIGN-2** Wrong credentials never trigger a native browser authentication dialog (R-SEC-30 in the reference deployment; in open mode this depends on the server).

## 7.5 Session

- **R-SIGN-10** A 401 during a session opens the sign-in form over the current screen; unsaved edits survive re-authentication.
- **R-SIGN-11** Sign-out clears credentials (R-SEC-10). Clearing the local cache is offered separately ("forget data on this browser"), and is advisable on shared computers.

## 7.6 Deployment configuration

`config.json`, served next to `index.html`, validated against a JSON Schema at start; an invalid configuration stops the application with an explicit message. Indicative content:

```json
{
  "dav": { "mode": "pinned", "base": "/dav/" },
  "feedFetcher": null,
  "sourceUrl": "https://github.com/liotier/NymphMist-CalDAV-CardDAV-client",
  "branding": { "title": "NymphMist" },
  "defaults": { "locale": null, "timeZone": null }
}
```

- **R-SIGN-20** The configuration never contains credentials or any other secret. `null` defaults mean "derive from the browser".
- **R-SIGN-21** `sourceUrl` points to the source of the version actually deployed (AGPL section 13); deployments of modified versions must change it.
