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

After the first successful discovery, the user sees the calendars and address books found, with their colours, and chooses which are shown (default: all event calendars and all address books). Task-only calendars are listed separately as "not event calendars" and cannot be selected for events. If no collection exists, the user is told so; creating a first address book or calendar is offered from the milestones that introduce collection management (M4, M6). Choices are stored locally, then on the server once server-side preferences exist (R-PROTO-50, M8): the read-only milestones issue no write (R-PROTO-21).

## 7.4 Diagnostics

A browser reports a CORS refusal, a TLS failure, a DNS failure and a refused connection identically: `fetch()` rejects with a `TypeError` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch#exceptions)). To tell CORS apart, the core retries with a `no-cors` GET ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Request/mode)): if that succeeds (opaque response), the server is reachable with a valid certificate, so the failure was CORS. TLS, DNS and connection failures remain indistinguishable from one another.

| Observation | Message to the user (gist) | Detail for the administrator |
|---|---|---|
| 401 | User name or password incorrect | - |
| 403 on discovery | Account not allowed to use this server | Server permissions |
| `TypeError`, `no-cors` probe succeeds | Server reachable but refuses requests from this application | CORS headers required (8.3) |
| `TypeError`, probe fails | Server unreachable | Network, DNS or certificate problem |
| 404 / 405 on every candidate, or 207 without principal | No calendar or contact service found at this address | Try the advanced URL field |
| Home sets empty | No calendars or address books yet | Offer to create them |
| Response is not XML or not a multistatus | The server answered unexpectedly | Raw status and content type |

- **R-SIGN-1** Every error message says what happened, in the user's language, and what can be done; technical detail is available behind a disclosure.
- **R-SIGN-2** Wrong credentials never trigger a native browser authentication dialog (R-SEC-30 in the reference deployment; in open mode this depends on the server).

## 7.5 Session

- **R-SIGN-10** A 401 during a session opens the sign-in form over the current screen; unsaved edits survive re-authentication.
- **R-SIGN-11** Sign-out clears credentials (R-SEC-10). Clearing the local cache is offered separately ("forget data on this browser"), and is advisable on shared computers.

## 7.6 Deployment configuration

`config.json`, served next to `index.html` and revalidated by the browser at each start, is validated by the application; an invalid configuration stops the application with an explicit message, which lists every problem with the path of its setting behind a "details" disclosure (R-SIGN-1). An unknown setting is a problem, so that a misspelt name is never silently ignored. Content:

```json
{
  "dav": { "mode": "pinned", "base": "/dav/" },
  "feedFetcher": null,
  "sourceUrl": "https://github.com/liotier/NymphMist-CalDAV-CardDAV-client",
  "branding": { "title": "NymphMist" },
  "defaults": { "locale": null, "timeZone": null }
}
```

| Setting | Required | Meaning |
|---|---|---|
| `dav.mode` | yes | `pinned`; `open` is refused until open mode exists (M8) |
| `dav.base` | yes | The DAV base: a path of the application's origin, or an absolute URL (8.3). Resolved against the location of `config.json`; a missing final slash is added. HTTPS, or plain HTTP to a loopback host only (R-SEC-23) |
| `feedFetcher` | no | `null` until the feed fetcher exists (M9, 8.4) |
| `sourceUrl` | yes | An http or https URL, resolved like `dav.base` (R-SIGN-21) |
| `branding.title` | no | The heading of the application; "NymphMist" by default |
| `defaults.locale` | no | A BCP 47 language tag, or `null` |
| `defaults.timeZone` | no | A time zone name known to the browser, or `null` |

The validator is written by hand rather than generated from a JSON Schema. A schema validator either compiles the schema at run time with `new Function`, which R-SEC-4 forbids ([Ajv security considerations](https://ajv.js.org/security.html)), or needs a build step and still ships a runtime part ([Ajv standalone code](https://github.com/ajv-validator/ajv/blob/master/docs/standalone.md)); for seven settings, hand-written checks cost less, add no dependency (R-SEC-50), and report each problem through the message catalogue (R-UX-20). (Changed in M2: the first version of this section called for a JSON Schema.)

- **R-SIGN-20** The configuration never contains credentials or any other secret; a URL carrying a user name or a password is refused. `null` defaults mean "derive from the browser".
- **R-SIGN-21** `sourceUrl` points to the source of the version actually deployed (AGPL section 13); deployments of modified versions must change it.
