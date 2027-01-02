# 6. Security and privacy

## 6.1 Assets

- The user's DAV credentials, which usually give read and write access to all their calendars and contacts.
- Calendar and contact data: personal data about the user and about third parties (contacts, attendees).
- The integrity of that data on the server.

## 6.2 Adversaries

- **A1 Data senders.** Anyone who can place data in the user's collections or files: owners of shared calendars, senders of invitations delivered by a scheduling server, authors of imported files and of vCards exchanged with others. This is the main threat: it needs no compromise at all.
- **A2 A malicious or compromised DAV server.**
- **A3 Network attackers**, mitigated by HTTPS. A corporate TLS-inspecting proxy (P1) is a sanctioned man-in-the-middle; we cannot defend against it and do not try.
- **A4 Other web origins**: cross-site request forgery, clickjacking, framing.
- **A5 The supply chain**: npm dependencies and build tools.

## 6.3 Lessons from InfCloud

The [InfCloud study](../research/infcloud-study.md) found, among others: event titles inserted into HTML unescaped (stored XSS reachable by A1); the password held in a global variable, so that any XSS was credential theft; configuration written as executable JavaScript; XML request bodies built by string concatenation; a request to the vendor's server at every start whose response was inserted into an `onclick` attribute; a PHP helper that returned the user's password to the browser; regular expressions prone to catastrophic backtracking applied to server data. Each requirement below closes one of these doors by construction rather than by vigilance.

## 6.4 Requirements

### Rendering

- **R-SEC-1** Untrusted data is rendered only through Lit's text bindings, which escape by construction. `unsafeHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write` and inline event handler attributes are forbidden on untrusted data, and enforced by lint rules.
- **R-SEC-2** HTML found in the data (for example `X-ALT-DESC`) is never rendered as HTML.
- **R-SEC-3** Links built from data use an allowlist of schemes: `https`, `http`, `mailto`, `tel`, `geo` (displayed as a map link built by us). `javascript:`, `data:` and anything else are shown as text. External links open with `rel="noopener noreferrer"`. Map links, for a `geo:` position and for an address, are built from the URL templates of the deployment configuration (7.6, `maps`), OpenStreetMap by default, the values URL-encoded; the result must still be an http or https URL. Following such a link is a navigation the user chooses, not a request of the application (R-SEC-40). (Specified in M3.)

### Content Security Policy and headers

- **R-SEC-4** The reference deployment sends a strict policy, verified in M0a against Lit's use of constructable style sheets and its Trusted Types policy (named `lit-html`), and in M2 against the policy of the XML parser (named `nymphmist-xml`: `DOMParser.parseFromString` is a Trusted Types sink even for XML; the policy passes the text through, which is safe because a document made by `DOMParser` never runs scripts and is never inserted into the page), and in M7 with the policy that starts the Web Worker of the imports (named `nymphmist-worker`: the constructor of `Worker` takes the address of a script; the policy passes one address only, that of the application's own worker). A deployment that does not name this last policy yet reads the files on the page instead:
  `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types lit-html nymphmist-worker nymphmist-xml`
  (`frame-ancestors` lists the host origins when NymphMist is embedded in a frame).
- **R-SEC-5** Also sent: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, a `Permissions-Policy` denying the features NymphMist does not use (camera, microphone, geolocation, payment, USB), `Cross-Origin-Opener-Policy: same-origin`. Those are the proxy's, and the only ones: it removes the same headers from what the DAV server sends, for of two that differ a browser keeps the first ([HSTS](https://www.rfc-editor.org/rfc/rfc6797#section-8.1)), the last or neither. (Seen in January 2027: behind nginx, a DAV server could withdraw the HSTS of the application's host.)
- **R-SEC-6** End-to-end tests fail on any CSP violation report.
- **R-SEC-7** Trusted Types are enforced (R-SEC-4) as defence in depth: they ship in Chromium 83 and Firefox 148, hence in the current Firefox ESR, 153 ([MDN browser-compat-data](https://github.com/mdn/browser-compat-data)). They must not be the only defence.
- **R-SEC-8** The built page carries a policy of its own, in a `<meta>` element before anything that loads, so that a web server that sends no header does not take away the second line of defence of a session without a word. It is that of R-SEC-4 but for two directives: `frame-ancestors`, which [has no effect there](https://www.w3.org/TR/csp3/#meta-element), and `connect-src`, open to every address, since the same file serves every deployment and cannot know that of the DAV server (8.3). The headers of R-SEC-4 and R-SEC-5 remain necessary: they alone close `connect-src`, forbid other sites to frame the application, and impose HTTPS. Where both are there, browsers enforce both, which can only be stricter.

### Credentials and session

- **R-SEC-10** The password is held in memory and in `sessionStorage` for the lifetime of the tab, so that a reload does not sign the user out ([ADR 0014](../decisions/0014-credentials-for-the-tab-lifetime.md)). Browsers may write `sessionStorage` to disk to restore tabs after a restart; this exposure is accepted, because an adversary who can read the browser profile can equally read the screen and the process memory. The password is never written to `localStorage`, IndexedDB, cookies, logs or any server of ours. Sign-out clears it. (Any script running in the page could read it from memory as well as from `sessionStorage`; R-SEC-1 to R-SEC-7 are the defence, not the choice of storage.)
- **R-SEC-11** The sign-in form uses `autocomplete="username"` and `autocomplete="current-password"` so that the browser's password manager can fill it. The form lives in Shadow DOM, where Firefox's support has known gaps ([bug 1629226](https://bugzilla.mozilla.org/show_bug.cgi?id=1629226)); in M2, Firefox 162 and ESR 153 were seen, through the password manager's debug log, to detect the user name and password fields of a form in one shadow root and in nested shadow roots alike. Filling and saving are checked by hand.
- **R-SEC-12** Credentials are sent only to the configured DAV origin (the application's own origin in the reference deployment), over HTTPS. In open mode (7.2) that is the origin of the server that the user named, one that the administrator allows. Credentials that a tab kept for one server (R-SEC-10) are forgotten, not sent, when the configuration has since become that of another. An answer that comes from another origin, after a redirect, is never used; the password goes there only if the user, told of the new address, asks for it.
- **R-SEC-13** On a 401 during a session, the user is asked to sign in again without losing unsaved edits.

### Input handling

- **R-SEC-20** Size limits per object, per response and per import (that of imports is configurable, 7.6); timeouts on every request. Transport defaults: 30 seconds per request, body included, and 50 MB per response; a body is read as a stream and abandoned as soon as it exceeds the limit.
- **R-SEC-21** No automatic fetching of URLs found in data (photos by URI, attachments, images): they are shown as links, or fetched only on explicit request and only from the same origin.
- **R-SEC-22** No regular expression with super-linear backtracking on untrusted input, enforced by a lint rule (for instance `eslint-plugin-regexp`'s `no-super-linear-backtracking`).
- **R-SEC-23** XML is parsed with the platform parser, which resolves no external entities; requests are built per R-PROTO-2. A response whose prolog carries a document type declaration is refused before it reaches the parser: WebDAV responses never carry one, and refusing it rules out entity expansion whatever the parser's own defences.
- **R-SEC-24** What an event, a contact or a file costs is bounded, whatever its text asks for, and one of them never stops the others.
  - *The work.* Each day, time, date, exception, override, alarm and change of the clocks is counted where it is examined (`packages/core/src/calendar/work.ts`), so that no loop is without a bound, nor are two lists that multiply each other. All that one event asks for in a range of days draws on one count, some tens of milliseconds (`MAX_WORK`), and the events of one view on a common one, ten times as large, beyond the little that each may cost whatever the others did. A rule that matches nothing, or recurs every second, or five hundred of them, never block a view.
  - *The number.* An event has at most 5,000 occurrences in a range (`MAX_OCCURRENCES`), and a view shows at most 150 of them in a day (`MAX_A_DAY`): a browser takes seconds to draw the others, and they would bury the rest of the day.
  - *The times.* A duration longer than the years that iCalendar can write, 1 to 9999, is none: no date that it would lead to is computed. A VTIMEZONE that lists more than 2,000 changes of the clocks is not read.
  - *What is said.* What was found before a bound was reached is shown, with a warning (5.1). An event of which nothing could be computed is counted with those that cannot be read, and so is one that fails in a way that nobody foresaw: the others are shown, found, and ring. An edit removes nothing for want of work to see whether it should.
  - *Contacts and files.* A contact asks for nothing to be computed: its cost is that of its length. Hence nothing looks through an object, or a file, once for each of its lines, and nothing keeps a text of it once for each of them: what takes one second for a megabyte takes ten for ten, not a hundred, nor the memory of the page. A contact that cannot be read, or listed, for any reason is listed as unreadable beside the others, and an item of a file to import among those left out (R-DATA-43). An array whose length the data decides is never spread into the arguments of a call, which overflows the stack (9.2).

### Reverse proxy

- **R-SEC-30** The DAV proxy forwards only to configured upstreams: it is never an open proxy. It removes `WWW-Authenticate` from 401 responses to the application, so that the browser shows no native dialog. It never logs `Authorization` headers.
- **R-SEC-31**, on a feed fetcher, was withdrawn with it ([ADR 0020](../decisions/0020-feed-fetcher.md)). Its number is not used again.
- **R-SEC-32** The application has its origin for itself, because a browser keeps the cache, the credentials of a tab and the channel between tabs for the whole origin: no other site is served there, nor a second NymphMist. Under `/dav/`, the proxy exposes the DAV service and nothing else of the DAV server: neither Radicale's web interface (`/.web`) nor Baïkal's administration, which stay at the address of native clients. What the DAV server does send there is data, never a page: the proxy adds to it a second policy, `default-src 'none'; frame-ancestors 'none'; sandbox`, so that whatever a browser might be made to open as a page runs no script and has no part in the origin. (Specified in January 2027: under the policy of R-SEC-4 alone, a page of the DAV server ran its scripts with the rights of the application.)

### Privacy

- **R-SEC-40** No request to any origin other than the application's own (no CDN, web fonts, analytics, error reporting or update check).
- **R-SEC-41** No telemetry. Diagnostic information is shown to the user, who decides whether to copy it into a bug report.
- **R-SEC-42** Nothing about the user is stored server-side by NymphMist (principle 4), which keeps the deployment out of the scope of most data-protection obligations beyond those of the DAV server itself.
- **R-SEC-43** The IndexedDB cache of calendar and contact data is kept by default, for the reason given in R-SEC-10 ([ADR 0014](../decisions/0014-credentials-for-the-tab-lifetime.md)); "forget data on this browser" (R-SIGN-11) erases it.

### Supply chain

- **R-SEC-50** Few runtime dependencies, each justified in a decision record or in the dependency list of the milestone that introduces it. Lockfile committed; no dependency runs a program of its own while it is installed (`ignore-scripts`), and each is the one that the npm registry signed (`npm audit signatures`); automated update pull requests; CodeQL in continuous integration; licences checked for AGPL compatibility. A known flaw of what is published stops continuous integration (`npm audit`); one of a tool is told by [Dependabot's alerts](https://docs.github.com/en/code-security/dependabot/dependabot-alerts/about-dependabot-alerts), which are on for this repository, with a pull request that corrects it. What a tag or a version names can be replaced by whoever takes the account of its author: the actions of the workflows are therefore locked to a commit (`.github/workflows/actions.lock`), and images, those that the tests start included, are pinned by digest.
- **R-SEC-51** Release builds are reproducible from the tagged source and published with a software bill of materials, which lists the runtime dependencies: what the browser runs. `package-lock.json` names the tools that build it, and the image that ours is made from has a bill of its own (8.7). From 0.1.0 on, a signed statement says which commit and which workflow made what is published (8.7).

### Embedding

- **R-SEC-60** Events emitted to a host page never contain credentials (R-EMB-7). If `postMessage` is ever used for framed embedding, every message is checked against an explicit allowlist of origins.
