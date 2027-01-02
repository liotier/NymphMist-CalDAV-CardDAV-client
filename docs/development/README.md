# Development documents

For those who change NymphMist, translate it, or build on it. How to use it and how to run it are in the [user documentation](../README.md).

NymphMist is written from a specification, which comes first: each requirement has an identifier, such as `R-DATA-22`, which the tests cite. What was decided, and why, is in short records.

These files are also on the website, apart from the records of acceptance, the reviews and the research, which are read on GitHub ([ADR 0021](decisions/0021-website.md)).

## Taking part

- [CONTRIBUTING](../../CONTRIBUTING.md): the commands, the rules, how a release is made.
- [Translations](translations/README.md): the languages of the interface, those that await a reader, how to add one.
- [Elements](../../packages/elements/README.md): the calendar or the contacts in an application of your own, with [an example](../../packages/elements/example/README.md), a mail client in one page.
- [Calendar views](../../packages/calendar-views/README.md): the month, the week and the agenda as a library of their own.

## Specification (`spec/`)

Read in order. Requirements are numbered so that tests, commits and decisions can cite them.

1. [Vision and scope](spec/01-vision-and-scope.md) - problem, personas, goals, non-goals, principles, glossary.
2. [Architecture](spec/02-architecture.md) - headless core, Web Components, application shell, storage, embedding contract.
3. [Protocol](spec/03-protocol.md) - conformance profile, discovery, synchronisation, writes, server quirks.
4. [Data model](spec/04-data-model.md) - iCalendar and vCard handling, round-trip rules, time zones, recurrences, import and export, free/busy.
5. [Features and user experience](spec/05-features-and-ux.md) - feature inventory with priorities, conflict handling, accessibility, localisation.
6. [Security and privacy](spec/06-security.md) - threat model and requirements.
7. [Sign-in and discovery](spec/07-sign-in-and-discovery.md) - onboarding flow, diagnostics, configuration.
8. [Deployment](spec/08-deployment.md) - reference deployment, CORS alternative, corporate constraints.
9. [Quality](spec/09-quality.md) - browser policy, tooling, tests, budgets.
10. [Milestones](spec/10-milestones.md) - vertical slices with acceptance criteria, open questions.

## Acceptance (`acceptance/`)

For each milestone whose criteria need more than CI: the evidence for each criterion, the tests that give it, and the protocol of the manual checks, with their results.

- [What awaits the owner](acceptance/for-the-owner.md): out of all these records, what only a person can tell, in small steps that a script leads through.
- [M4 - Contact editing](acceptance/m4.md): conflict scenarios traced to tests; groups in DAVx5 and Thunderbird, by hand.
- [M5 - Calendars, read-only](acceptance/m5.md): recurrence against an independent reference, no write, hostile events, tasks, budgets.
- [M6 - Event editing](acceptance/m6.md): untouched lines, tasks, time zones, conflict scenarios traced to tests; events exchanged with Thunderbird and Android.
- [M7 - Import and export](acceptance/m7.md): invitations at the right times, exports that come back whole, files exchanged with Thunderbird, whom the server writes to.
- [M8 - Daily-use polish](acceptance/m8.md): preferences that survive a wiped browser, the accessibility audit, what only users of a screen reader can tell.
- [M9 - Free/busy](acceptance/m9.md): the time of people; and the subscriptions, withdrawn.
- [M10 - Attendees](acceptance/m10.md): people invited, told by the server or by the user, their answers and their time.
- [M11 - Embedding](acceptance/m11.md): the elements in the page of another application, their documentation held against the code.
- [M12 - Beyond the plan](acceptance/m12.md): birthdays, printing, undo, events drawn on free time, files dropped on the page.
- [M13 - Duplicate contacts](acceptance/m13.md): what a merge writes, and in what order; for every pair of the fixture corpus.
- [M14 - Contacts and calendar together](acceptance/m14.md): who is recognised in an invitation, the events of a contact, and what it costs.
- [M15 - Actions on several contacts](acceptance/m15.md): 500 of 10,000 moved, deleted and brought back; what is left alone, and how it is said.
- [M16 - Keyboard shortcuts](acceptance/m16.md): what each key presses, where none acts, and on which keyboards.
- [Packaging](acceptance/packaging.md): each guide played from nothing to a sign-in, and what waits for the first release.

## Reviews (`reviews/`)

- [28 December 2026](reviews/2026-12-28.md): the whole code read against the specification, between M8 and M9, then what M9 to M12 changed in it; what was found, corrected, and left.
- [2 January 2027](reviews/2027-01-02-interface.md): the interface of the candidate 0.1.0-rc.1, as a newcomer meets it; what was made of each remark.

## Decisions (`decisions/`)

Architecture Decision Records: one decision per file, with context, the decision, its consequences and its status (Accepted, Proposed, Open or Superseded). A decision changes only through a new or amended record.

| # | Decision | Status |
|---|---|---|
| [0001](decisions/0001-greenfield-from-specification.md) | New code base written from a specification; InfCloud as reference only | Accepted |
| [0002](decisions/0002-headless-core-and-web-components.md) | Headless core, Web Components, thin application shell | Accepted |
| [0003](decisions/0003-lit.md) | Lit for the user interface components | Accepted |
| [0004](decisions/0004-icaljs-and-jcal-jcard.md) | ical.js, with jCal and jCard as internal representation | Superseded by 0013 |
| [0005](decisions/0005-no-server-state-same-origin-proxy.md) | No server-side state; stateless same-origin reverse proxy | Accepted |
| [0006](decisions/0006-browser-support-policy.md) | Browser support policy | Accepted |
| [0007](decisions/0007-typescript-and-tooling.md) | TypeScript, npm workspaces, Vite, Vitest | Accepted |
| [0008](decisions/0008-calendar-view-component.md) | Calendar view component: own Lit views, in a separable library | Accepted |
| [0009](decisions/0009-time-zone-data.md) | Time-zone model and data source: platform database, VTIMEZONE generated at runtime | Accepted |
| [0010](decisions/0010-end-to-end-test-tooling.md) | End-to-end tests: puppeteer-core over WebDriver BiDi on stock browsers; server matrix installed natively | Accepted, amended in M0b |
| [0011](decisions/0011-single-account-per-session.md) | One account per session | Accepted |
| [0012](decisions/0012-licence.md) | AGPL-3.0-or-later, attribution of borrowed code | Accepted |
| [0013](decisions/0013-content-line-model.md) | Lossless content-line model; ical.js for values and recurrence | Accepted, ical.js superseded by 0018 |
| [0014](decisions/0014-credentials-for-the-tab-lifetime.md) | Credentials kept for the lifetime of the tab | Accepted |
| [0015](decisions/0015-messageformat-2-catalogues.md) | Message catalogues in Unicode MessageFormat 2 | Accepted, amended in M8 |
| [0016](decisions/0016-vcard-version-negotiation.md) | vCard version asked of the server: 4.0 where advertised | Accepted |
| [0017](decisions/0017-uid-of-new-vcards.md) | UID of new vCards: a bare UUID, declared as text in 4.0 | Accepted |
| [0018](decisions/0018-own-recurrence-expansion.md) | Recurrence expanded by our own code, checked against an independent reference | Accepted |
| [0019](decisions/0019-preferences-as-dead-properties.md) | Preferences: one dead property of the principal for each setting | Accepted |
| [0020](decisions/0020-feed-fetcher.md) | No feed fetcher: the site stays a set of static files, and does without subscriptions | Accepted |
| [0021](decisions/0021-website.md) | Website: one page by hand, the documentation by Sphinx, both on GitHub Pages | Accepted |

## Namespace (`ns/`)

- [Properties](ns/index.md) - the preferences that NymphMist keeps on the server: the page at the address of their XML namespace.

## Research (`research/`)

What we learned before writing the specification, kept so that nobody has to learn it again.

- [InfCloud study](research/infcloud-study.md) - what InfCloud 0.13.1 got right, what it got wrong, and the knowledge worth keeping.
- [Prior art](research/prior-art.md) - clients, libraries and guides surveyed, with licences and what we take from each.
- [Radicale notes](research/radicale.md) - the reference server's capabilities, by version.
- [Baïkal notes](research/baikal.md) - the second server of the test matrix: installation without its installer, mount point, behaviour verified in M0b.
- [ical.js round-trip experiment](research/icaljs-round-trip.md) - what ical.js changes in untouched objects, and why the core keeps its own content-line model.
- [Recurrence engines compared](research/recurrence-engines.md) - ical.js, rrule, rrule-temporal and our own on 3,000 rules, and why the core expands recurrence itself.
