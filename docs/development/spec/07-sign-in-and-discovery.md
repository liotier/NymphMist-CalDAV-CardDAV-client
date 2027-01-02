# 7. Sign-in and discovery

## 7.1 Target experience

In the reference deployment (same origin, pinned DAV base), signing in means typing a user name and a password - or letting the browser's password manager fill them - and pressing Enter. Discovery, collection listing and the first synchronisation follow without further questions. Target: calendar on screen within 3 seconds for a server with 1,000 events on a reasonable connection.

## 7.2 Modes

- **Pinned (default, recommended).** `config.json` names the DAV base, normally a path of the application's own origin (`/dav/`). The sign-in form has two fields.
- **Open** (M8d). The administrator allows users to enter a server (`config.json` lists allowed origins, or allows any). The form adds a "server or e-mail address" field:
  - an e-mail address gives a domain; a URL gives an origin and a path; without a scheme, HTTPS is meant. The form names the servers allowed, fills in the only one, and takes an e-mail address as user name too while there is none;
  - candidates and steps follow [protocol](03-protocol.md) 3.3. An e-mail address helps only where its domain itself answers: a browser cannot read the DNS records of [RFC 6764](https://www.rfc-editor.org/rfc/rfc6764) that would name another host;
  - every candidate on another origin requires that server to send CORS headers ([deployment](08-deployment.md) 8.3), and the application's `connect-src` policy must allow it - which is why open mode weakens R-SEC-4 and is not the default;
  - when the server redirects to another one, the form names it and says that the password was not sent there; "Continue" tries it, if the administrator allows it (R-SEC-12). Few sites get that far: after such a redirect a browser gives its origin as `null` ([Fetch, redirect-tainted origin](https://fetch.spec.whatwg.org/#concept-request-tainted-origin)), which only a server open to every site accepts. The others look like a server without CORS, and their address has to be typed;
  - once signed in, the account is known by the address of its principal, however the server was named: a reload starts from it, and the local cache (2.5) belongs to it.
- **Advanced (pinned mode).** A disclosure lets the user type a full principal or collection URL when discovery fails. In open mode the field for the server takes such an address.

## 7.3 First run

After the first successful discovery, the user sees the calendars and address books found, with their colours, and chooses which are shown (default: all event calendars and all address books). Task-only calendars are listed separately as "not event calendars" and cannot be selected for events. If no collection exists, the user is told so, the application opens on the calendar, and where the events, or the contacts, would be, a button creates the first calendar, or the first address book, if the server allows it (3.6). An account with address books alone opens on the contacts. The choice is one of the preferences kept on the server (R-PROTO-50): someone who chose once finds the same collections on every browser.

The choice is a check box beside each address book and event calendar, in the list of collections, which stays available after the first run. Until the user changes one, every selectable collection is shown; the first change records the whole set. (An invitation to choose stood above the list until then: whoever was content with the whole set read it at every visit. Ticked boxes under a heading say as much. Withdrawn on 2 January 2027.) Its local copy is in the account's cache (2.5), which the tabs of the same account share, and which "forget data on this browser" erases. Only shown collections are synchronised: a hidden collection costs no request beyond the home-set listing, and its cached data, if any, stays until it is shown again or leaves the server.

## 7.4 Diagnostics

A browser reports a CORS refusal, a TLS failure, a DNS failure and a refused connection identically: `fetch()` rejects with a `TypeError` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch#exceptions)). To tell CORS apart, the core retries with a `no-cors` GET ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Request/mode)): if that succeeds (opaque response), the server is reachable with a valid certificate, so the failure was CORS. TLS, DNS and connection failures remain indistinguishable from one another.

| Observation | Message to the user (gist) | Detail for the administrator |
|---|---|---|
| 401 | User name or password incorrect | - |
| 403 on discovery | Account not allowed to use this server | Server permissions |
| `TypeError`, `no-cors` probe succeeds | Server reachable but refuses requests from this application | CORS headers required (8.3) |
| `TypeError`, probe fails | Server unreachable | Network, DNS or certificate problem |
| `TypeError`, and the browser reports a violation of `connect-src` | The application is not set up to reach this server | The policy must name the DAV origin (8.3) |
| An answer from another origin, after a redirect | Pinned mode: the server sends the application elsewhere; open mode: 7.2 | The DAV base must be the address that answers |
| 404 / 405 on every candidate, or 207 without principal | No calendar or contact service found at this address | Try the advanced URL field |
| Home sets empty | No calendars or address books yet | Offer to create them |
| Response is not XML or not a multistatus | The server answered unexpectedly | Raw status and content type |

Not every failure comes from the server:

| Observation | Message to the user (gist) | What can be done |
|---|---|---|
| The local database does not open, read or write (R-ARCH-7) | This browser could not use the data that it keeps for this application | Reload; if this persists, make room on the device |
| A part that comes later cannot be fetched (R-EMB-8) | This part of the application could not be fetched | Reload, then try again: it was fetched with the network down, or the site has been updated since. Firefox ESR 153 asks for it a second time only after a reload |
| The session has ended, in another tab for instance | You are signed out | Sign in again |
| Anything else | Something unexpected went wrong | Try again; if this persists, tell the administrator: the details name the error |

- **R-SIGN-1** Every error message says what happened, in the user's language, and what can be done; technical detail is available behind a disclosure. This goes for whatever the user asked for, an export or an event moved with the mouse as much as the sign-in, and for the start of the application: what fails then is said, never an empty page shown. What no part of the application expected, the shell says in the last resort, in a corner of the page, whose work it does not interrupt: the first such failure until the user closes the message, since the next ones mostly follow from it.
- **R-SIGN-2** Wrong credentials never trigger a native browser authentication dialog (R-SEC-30 in the reference deployment). A browser shows none for a request of a page to another origin ([Fetch, HTTP-network-or-cache fetch](https://fetch.spec.whatwg.org/#concept-http-network-or-cache-fetch), status 401), whatever that server sends.

## 7.5 Session

- **R-SIGN-10** A 401 during a session opens the sign-in form over the current screen; unsaved edits survive re-authentication. The form is a modal dialog with the user name fixed: the session stays signed in while the password is checked, and a refused password is said so in the dialog. The stored credentials are cleared at the first 401, as at sign-in. The user may close the dialog to read the screen; a "sign in again" button then reopens it, and refreshing stops until the password is accepted. The dialog also offers to sign out.
- **R-SIGN-11** Sign-out clears credentials (R-SEC-10). Clearing the local cache is offered separately ("forget data on this browser", on the sign-in screen), and is advisable on shared computers. It deletes the databases of every account of the application's origin, and signs out the other tabs of the application, since a tab still signed in would fill the cache again at its next refresh.

## 7.6 Deployment configuration

`config.json`, served next to `index.html` and revalidated by the browser at each start, is waited for as long as any answer (R-SEC-20) and validated by the application; an invalid configuration stops the application with an explicit message, which lists every problem with the path of its setting behind a "details" disclosure (R-SIGN-1). An unknown setting is a problem, so that a misspelt name is never silently ignored. Content:

```json
{
  "dav": { "mode": "pinned", "base": "/dav/" },
  "sourceUrl": "https://github.com/liotier/NymphMist-CalDAV-CardDAV-client",
  "branding": { "title": "NymphMist" },
  "defaults": { "locale": null, "timeZone": null },
  "maps": {
    "address": "https://www.openstreetmap.org/search?query={query}",
    "coordinates": "https://www.openstreetmap.org/?mlat={latitude}&mlon={longitude}#map=17/{latitude}/{longitude}"
  },
  "limits": { "importMegabytes": 50, "importItems": 20000 }
}
```

| Setting | Required | Meaning |
|---|---|---|
| `dav.mode` | yes | `pinned` or `open` (7.2) |
| `dav.servers` | in open mode | The servers that users may name: `"any"`, or a list of origins, such as `["https://dav.example.org"]`, without a path. HTTPS, or plain HTTP to a loopback host only. The page's policy must allow them too (8.3) |
| `dav.base` | in pinned mode | The DAV base: a path of the application's origin, or an absolute URL (8.3). Resolved against the location of `config.json`; a missing final slash is added. HTTPS, or plain HTTP to a loopback host only (R-SEC-23) |
| `sourceUrl` | yes | An http or https URL, resolved like `dav.base` (R-SIGN-21) |
| `accessibilityUrl` | no | Where the accessibility link of the page leads (R-UX-17): an http or https URL, resolved like `dav.base`. Absent: [our statement](../../../ACCESSIBILITY.md). `null`: no link |
| `branding.title` | no | The heading of the application; "NymphMist" by default |
| `defaults.locale` | no | A BCP 47 language tag, or `null`: its region says how dates are written, when weeks start and which clock is used (5.1), in place of the browser's; its language is that of the interface for users who chose none, if it is offered (R-UX-23). `en-FR` gives English words with the habits of France |
| `defaults.timeZone` | no | A time zone name known to the browser, or `null`: the zone of the calendar until the user chooses one (R-DATA-32), in place of the browser's |
| `maps` | no | Where the map links of a contact lead (R-SEC-3). Absent: OpenStreetMap, as above. `null`: no map links |
| `maps.address` | no | An absolute http or https URL containing `{query}`, replaced by the address on one line; absent or `null`: no map link for addresses |
| `maps.coordinates` | no | An absolute http or https URL containing `{latitude}` and `{longitude}`, in decimal degrees; absent or `null`: no map link for positions |
| `limits.importMegabytes` | no | The size of the largest file that can be imported (R-DATA-46), in millions of bytes, a whole number from 1; absent or `null`: 50 |
| `limits.importItems` | no | The largest number of events or contacts in such a file, each occurrence of an event changed on its own being one more, a whole number from 1; absent or `null`: 20,000 |

The page itself must be served over HTTPS, or from a loopback host: elsewhere the browser does not count it as a [secure context](https://www.w3.org/TR/secure-contexts/), and withholds what the application needs of it ([Web Locks](https://www.w3.org/TR/web-locks/), `crypto.randomUUID()`), and a password typed into it could be read on the way (R-SEC-23). The check of the configuration says so, naming the address, before anything else can fail in a less intelligible manner.

The validator is written by hand rather than generated from a JSON Schema. A schema validator either compiles the schema at run time with `new Function`, which R-SEC-4 forbids ([Ajv security considerations](https://ajv.js.org/security.html)), or needs a build step and still ships a runtime part ([Ajv standalone code](https://github.com/ajv-validator/ajv/blob/master/docs/standalone.md)); for a dozen settings, hand-written checks cost less, add no dependency (R-SEC-50), and report each problem through the message catalogue (R-UX-20). (Changed in M2: the first version of this section called for a JSON Schema.)

- **R-SIGN-20** The configuration never contains credentials or any other secret; a URL carrying a user name or a password is refused. `null` defaults mean "derive from the browser".
- **R-SIGN-21** `sourceUrl` points to the source of the version actually deployed (AGPL section 13); deployments of modified versions must change it. The version stands beside the link, so that whoever reports a fault, or wonders whether an update has reached their tab, can tell which one runs.
