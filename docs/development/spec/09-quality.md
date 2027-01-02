# 9. Quality

## 9.1 Browser support ([ADR 0006](../decisions/0006-browser-support-policy.md))

| Engine | Versions | Status in continuous integration |
|---|---|---|
| Firefox (Gecko) | current release and current ESR | Reference; blocking |
| Chromium (Chrome, Edge) | current stable | Blocking - persona P1 often has Edge or Chrome imposed |
| WebKit | current | Informational |
| Safari | - | Not supported, and not tested |

- **R-QA-1** A platform feature may be used only if it is defined by a W3C, WHATWG or TC39 standard (or a stage 4 TC39 proposal) and shipped in both the current Firefox ESR and the current Chromium stable. No vendor prefix, no single-engine API, no user-agent sniffing: feature detection only. Temporal qualifies (Firefox 139, Chromium 144); a fallback is needed only for older ESR floors.
- **R-QA-2** Being standards-only applies to Firefox too: running the suite in two engines is how we prove we do not rely on one engine's behaviour.
- **R-QA-3** A browser that lacks a function without which the calendar cannot be shown is told so in place of the sign-in form: that it is too old, which versions are not, and, behind a disclosure, what it lacks (R-SIGN-1). The functions are looked for, not the name of the browser (R-QA-1). They are `Temporal`, and what `Intl.Locale` knows of weeks and time zones (`getWeekInfo`, `getTimeZones`); all are in Firefox 153, Chromium 144 and Safari 27.3 ([MDN browser-compat-data](https://github.com/mdn/browser-compat-data)). A new one joins the list of `apps/web/src/platform.ts`, and may raise these versions. The message needs nothing of the kind itself, not even a configuration that can be read: Firefox 115 shows it.

## 9.2 Code

- TypeScript in strict mode ([ADR 0007](../decisions/0007-typescript-and-tooling.md)); the emitted JavaScript is standard ECMAScript modules.
- Lint rules enforcing R-SEC-1, R-SEC-22 and, in the core, the absence of rendering dependencies, of direct platform access, of module-level mutable state and of arrays spread into the arguments of a call (`eslint.config.js`): each item goes on the stack, which overflows from about a hundred thousand on, and the length of an array is often for whoever wrote the data to say (R-SEC-24). `addAll` adds items one by one. R-SEC-3 is enforced by construction: links built from data go through the core's `safeLinkUrl`.
- Every source file starts with an SPDX licence identifier ([ADR 0012](../decisions/0012-licence.md)). Code borrowed from other projects keeps its copyright notice and is listed in `AUTHORS`.
- A documentation comment stands just above what it describes. `npm run lint` finds those that an addition has cut off from it (`scripts/check-comments.mjs`).

## 9.3 Tests

- **Unit (core, Node.js)**: byte-level round-trips over the fixture corpus (R-DATA-3), including the inputs of the [ical.js experiment](../research/icaljs-round-trip.md); recurrence editing scopes; time-zone resolution including Windows and legacy names; three-way merge cases; discovery and synchronisation against recorded server responses; XML building with hostile values.
- **What the unit tests execute** is measured at every push (`npm run test:coverage`) and shown, folder by folder, on the page of the run. It is a way to find what no test reaches, not a mark to raise. The core, where nothing needs a browser, keeps what it has: 95 % of its statements and 90 % of its branches, or the run fails (`vitest.config.ts`). The views, the elements and the application have no such floor: their components run in browsers, in end-to-end tests that measure nothing, and the unit tests execute what was taken out of them, 15 to 41 % of their statements in January 2027. (Vitest offers two measures. The one that the engine makes, `v8`, is not used: in Vitest 5.1.2, it takes for executed the whole of an element that two test files merely load, and gave 90 % where the truth was 15.)
- **Conflict scenarios** (5.5), each tested by a unit test of the merge; the server side of the flow (a 412 on a stale ETag, the fetch of theirs, the write under the new ETag, a deletion elsewhere) is tested against the server matrix, with a second client writing between load and save. The scenarios: another field changed elsewhere (merged, R-UX-3); the same field changed to the same value (no conflict); the same field changed to different values (conflict, "mine" or "theirs", R-UX-4); different items added on both sides (both kept); the same item added on both sides (added once); the same item changed on both sides (conflict, with "keep both"); an item changed on one side and removed on the other, either way (conflict); the same item removed on both sides (no conflict); the object changed again while the user chooses (the process repeats, R-UX-4); the object deleted elsewhere (recreate or discard, R-UX-5); a deletion of an object changed elsewhere (R-UX-7). No scenario overwrites without a clean merge or an explicit choice (R-UX-6).
- **An emulated phone** (`test/android/`, in a workflow of its own, when the calendar changes): the gestures of a finger in Firefox for Android, whose scroller is not that of Firefox on a computer. The finger comes from the glass of the phone, by its kernel, so that it goes through all that a real one goes through; some slides are made while nobody listens to the finger but the application, so that the test does not repair what it watches. The emulator runs on the runners of GitHub alone: `test/e2e/touch.e2e.test.ts` is what comes nearest on a developer's machine.
- **Fixture corpus** (`test/fixtures/`): `.ics` and `.vcf` in the dialects of Apple, Google, Outlook/Exchange, Thunderbird, Evolution, KOrganizer, DAVx5 and Android contacts, InfCloud; invitations (`METHOD:REQUEST`); deliberately hostile files (script in SUMMARY, `javascript:` URLs, huge lines, deep nesting, invalid UTF-8, pathological recurrence rules). Since M1 the corpus holds synthetic objects modelled on each dialect ([fixtures README](../../../test/fixtures/README.md)); anonymised real exports are to be added beside them, as they alone prove compatibility. Huge lines and deep nesting are generated by the tests rather than stored.
- **Recorded responses** (`test/fixtures/recorded/`): exchanges captured verbatim from a server of the matrix through the reference proxy, replayed by unit tests for behaviour the stack does not offer - since M1, Radicale without `sync-collection`, for the ctag fallback. Edits are made in test code, next to the assertions ([README](../../../test/fixtures/recorded/README.md)).
- **Integration (core against real servers)**: `test/servers/` starts the server matrix natively, behind the reference nginx configuration, with seeded data (`test/fixtures/seed/`), once per test run; no containers ([ADR 0010](../decisions/0010-end-to-end-test-tooling.md)). Baïkal is required in CI and skipped locally when not installed. Radicale is also served through the reference Caddyfile, and the proxy tests run through both web servers; Caddy is required in CI and skipped locally when not installed.

  | Server | Level |
  |---|---|
  | Radicale (current) | Must |
  | Baïkal (SabreDAV) | Must |
  | Nextcloud | Should |
  | DAViCal, Stalwart | Could |
  | iCloud, Fastmail (manual, with test accounts) | Could |

- **What is deployed** (`test/deploy/`, 8.6, 8.7): artefacts rather than test servers, so containers are no exception to ADR 0010. `recipe.sh` takes the commands out of a guide and runs them as they stand: what is tested is what people are told to type. The result is checked from outside (`smoke.sh`, which also runs against a deployment made by hand, where its second step removes what the first one wrote), and by a sign-in in a browser (`sign-in.mjs`).
- **End-to-end**: the application in real browsers against the server matrix, through the reference nginx configuration, with the CSP enforced (R-SEC-6). Always against the built application, never against the development server, whose injected scripts the CSP forbids. Tooling per [ADR 0010](../decisions/0010-end-to-end-test-tooling.md).
- **A finger** (`test/e2e/touch.e2e.test.ts`): the touches of WebDriver go to the page alone, whereas those of a phone go first to the part of the browser that scrolls. The gestures of the calendar passed their tests and failed on the owner's phone (31 December 2026). They are now also made in Firefox through its own window utilities, reached by its [Marionette](https://firefox-source-docs.mozilla.org/testing/marionette/Protocol.html) protocol (`test/e2e/marionette.ts`), with a finger that trembles while it rests.
- **A walk at random** (`test/e2e/walk.e2e.test.ts`), on demand and never in CI: a program clicks, types and presses keys as a user could, and verifies after each step what must always hold - an entry opens its own event, the focus is somewhere (R-UX-15), nothing is wider than the screen (R-UX-30), no error occurs. Written tests follow one function at a time; the flaws that this one finds lie between two of them. What it finds depends on chance and on timing, hence its absence from CI: a finding becomes a test once it is understood.
- **Differential reference for recurrence**: for every recurring fixture, the occurrences NymphMist computes over a fixed window (start and end instants) are compared with those of an independent implementation, [recurring-ical-events](https://github.com/niccokunzmann/python-recurring-ical-events) (Python), run at test time only: `test/reference/occurrences.py` writes them to `test/fixtures/recurrence/expected.json`, with those of 600 rules drawn at random from a fixed seed; unit tests compare with that file, and the integration job of CI checks that the reference still gives it. Expectations are written by hand, citing the RFC, where the reference departs from it or does not support a rule (RSCALE, SKIP). A differential test against InfCloud was planned and dropped: R-DATA-1 to R-DATA-3 already demand more preservation than InfCloud offered.
- **Accessibility**: end-to-end tests (`test/e2e/accessibility.e2e.test.ts`) go through every screen and every dialog of the application:
  - axe-core finds nothing against WCAG 2.2 AA, in light and dark colours. It reads the document, neither uses it nor hears it; hence what follows.
  - Every stop of the Tab key has a name, a visible focus, and is covered by nothing, wide and narrow.
  - Nothing sticks out at 320 px, in each language, with the text spaced out (R-UX-30).
  - What stands on a row lines up, wide and narrow (R-UX-42). This one is for the eye; it is measured with the same call as the first, which the tests of every feature make of their own screens too.
  - The focus is where it is expected after each action (R-UX-15).
  - What happens is said (R-UX-14). A listener put in the page keeps the changes of the live regions that a screen reader would read: neither those of a region that came with its words, nor those behind a modal dialog. Neither does it hear a region that changes its place as it speaks, nor what is said among more than fifty other changes. These rules were taken down by listening to Orca ([M8 acceptance](../acceptance/m8.md#2-accessibility)); they are a model of one screen reader.
  - What these tests cannot establish is whether the application is good to use with an assistive technology. No release waits for it, since nobody on the project can judge it, and none may claim it: the documentation says that WCAG 2.2 AA is the aim (R-UX-10) and what is checked, not that the application conforms. What people who use one report is treated as a defect like any other. (Decided in M8.)
- **The website** (`test/website/`, [ADR 0021](../decisions/0021-website.md)): once built, its pages ask nothing of any other site, hold in 320 px, and no link within it leads nowhere; axe-core finds nothing on the landing page.
- **Security**: CodeQL and dependency audit in CI; hostile fixtures in unit and end-to-end tests.
- **Every requirement is named by a test** that establishes it, but for those below. `npm run lint` verifies both, and that nothing cites a requirement that this specification does not define (`scripts/check-requirements.mjs`).

  | Requirement | What holds it |
  |---|---|
  | R-ARCH-1 | Lint; and the unit tests of the core run in Node.js |
  | R-ARCH-2 | The `package.json` of the core, which exports one entry, and that of the application, which exports none |
  | R-ARCH-6 | Nothing: a constraint on the design |
  | R-QA-1 | Lint, for the name of the browser and for what one engine prefixes; review, for the rest |
  | R-QA-2 | The browsers of the end-to-end tests (9.1) |
  | R-SEC-42 | What is deployed: static files ([ADR 0020](../decisions/0020-feed-fetcher.md)) |
  | R-SEC-50 | Continuous integration, and `scripts/check-workflows.mjs` |
  | R-UX-41 | The eye |

## 9.4 Budgets (revisited at M3)

- JavaScript transferred for the first screen: about 200 KB compressed, excluding time-zone data loaded on demand. This is a target, not a limit: no feature of worth is given up for a few dozen kilobytes (owner's decision, 1 January 2027). The test tells the size at each run, says when it is over the target, and fails from 300 KB, where something has been drawn in by mistake, or the question deserves to be asked again. The two editors, the import dialog and the other dialogs that few sessions open are not part of it: their code is fetched once the first refresh has ended, so that they open at once and without the network, or when they are asked for before that. Nor is, of the calendar and the contacts, the one that is not on the screen: it comes in the same way.
- Sign-in to calendar displayed: under 3 s for 1,000 events; under 10 s for 10,000 contacts, with the list usable while it fills.
- Scrolling and view switching without dropped frames on a mid-range laptop.

**Measured at M3.** The contact budget is an end-to-end test (`test/e2e/contacts.e2e.test.ts`), run in CI in every browser of the matrix, which prints its measurements. The account holds 10,000 generated contacts (`test/servers/many-contacts.ts`): vCard 3.0 and 4.0, one to three telephone numbers, organisations, addresses, birthdays, categories, a 7 KB photo on one card in twenty and a group of 200 members, 8.4 MB in all, on Radicale 3.9 behind the reference nginx configuration, on the developer's machine (one run; runs differ by up to a second):

| | Chromium 159 | Firefox ESR 153 | Firefox 162 |
|---|---|---|---|
| First contacts listed after sign-in | 3.6 s | 2.4 s | 2.4 s |
| 10,000 contacts listed, fresh profile | 6.5 s | 5.9 s | 5.9 s |
| 10,000 contacts listed after a reload, from the cache | 1.9 s | 1.6 s | 1.9 s |

- In CI, on GitHub-hosted runners (run of commit `da943bb`), 10,000 contacts were listed after 8.6 s in Chromium, 6.6 s in Firefox ESR and 7.0 s in Firefox, the first ones after 2.9 to 4.9 s, and after a reload in 1.6 to 2.8 s. Runners differ by a factor of two: over ten runs of December 2026, Firefox took 4.9 to 9.2 s for the same work, and Firefox ESR 10.6 s once (`4afd653`), beyond the budget, with an application that had taken 7.6 s in the run before. The incremental sort below was the first remedy; should the test fail again, the next thing to look at is the time that the server takes, on that runner.
- The server dominates: listing the home set takes 0.8 to 1.1 s and the `sync-collection` report 1.5 to 2.2 s before the first multiget, and each multiget of 100 contacts some 25 ms. Before the request ahead of 3.4 step 4, the client's 35 ms between two multigets came on top, and Firefox took 8.6 to 10.6 s; the budget is kept, now met with a margin.
- Radicale caches an item when it is written ([`upload.py`](https://github.com/Kozea/Radicale/blob/master/radicale/storage/multifilesystem/upload.py)); contacts written into its storage by the test bypass that, so the test lists them once before measuring (about 30 s), a cost no real deployment pays.
- At each publication of the synchronisation's progress (5.2, about every 300 ms), only the contacts that came or changed since the last one are sorted, then merged with the others. Over a synchronisation of 10,000 contacts in 26 publications, that takes 0.1 s under Node.js, where sorting the whole list each time took 0.5 s; in Firefox, 4.6 to 5.3 s in all instead of 4.9 to 5.7 s, a gain no larger than the difference between two runs.
- The first screen loads 47 KB of compressed JavaScript.

**Measured at M5.** The calendar budget is an end-to-end test (`test/e2e/calendar.e2e.test.ts`), likewise run in CI in every browser. The account holds 1,000 generated events (`test/servers/many-events.ts`) spread over the year around the day of the run, a quarter of them recurring, each with the definition of its time zone, on the same server; two runs on the developer's machine:

| | Chromium 159 | Firefox ESR 153 | Firefox 162 |
|---|---|---|---|
| First events of the month after sign-in | 0.5 to 0.7 s | 0.6 s | 0.6 to 0.7 s |
| The month complete, fresh profile | 0.7 to 1.1 s | 0.9 s | 0.9 s |
| The month complete after a reload, from the cache | 0.3 to 0.4 s | 0.3 to 0.4 s | 0.4 s |
| Another view, from the click to the frame that shows it | 15 to 166 ms | 11 to 93 ms | 8 to 64 ms |

- A view changes in one to ten frames of 60 Hz, the agenda of some 200 occurrences being the slowest in most runs: "without dropped frames" is not met to the letter when changing views. Nothing moves on the screen meanwhile, and about [0.1 s](https://www.nngroup.com/articles/response-times-3-important-limits/) is the limit under which a reaction feels instantaneous (Chrome's own metric calls an interaction good [below 200 ms](https://web.dev/articles/inp)); an effort is left for when someone sees a delay.
- The application loads 102 KB of compressed JavaScript, half the budget, which a test now checks.

**Measured at M8.** The first screen loads 181 KB of compressed JavaScript, of which 14 KB are the catalogue of a language other than English (R-UX-23). The worker that reads files to import, 22 KB, is loaded when the first file is chosen, and no longer counts. The margin is 10 %: the next large feature must load on demand the parts that few sessions open, the editors and the import dialog first.

**Measured at M9.** The first screen loads 178 KB, of which 15 KB of catalogue: the two editors, the import dialog and the free times, 25 KB together, now come after it (R-EMB-8). Firefox ESR 153 remembers a file that it could not fetch: there, the user must reload the page, as the message says, before the element can be had; the current Firefox and Chromium ask for it again.

**Measured with all languages.** The first screen loads 192 KB when it is the calendar and 171 KB when it is the contacts, with the largest catalogue, the Ukrainian one, 21 KB: its letters take two bytes each. The Telugu one, whose letters take three, is 20 KB. With the others, 14 to 18 KB, it loads less. The test counts the larger of the two. The dialog of the preferences, and the part that is not on the screen, come later, which was needed to stay within the budget: with both parts it was 199 KB (M14).

**Measured at M16.** The actions on several contacts and the shortcuts brought the calendar back to 200 KB, 143 bytes over the budget in CI. What the session does with files, and the merge of two contacts, were still in the first script, though no first screen uses them: they now come later too (R-EMB-8), and the first screen loads 190 KB with the largest catalogue, of which 38 KB are the calendar; 171 KB when it is the contacts.

## 9.5 Definition of done for a slice

Requirements cited by identifier in tests; unit, integration and end-to-end tests green in Firefox and Chromium; no CSP violation; accessibility checks green; documentation and decision records updated; no new runtime dependency without justification.
