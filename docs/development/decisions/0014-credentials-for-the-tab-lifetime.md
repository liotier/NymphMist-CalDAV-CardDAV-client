# 0014 - Credentials kept for the lifetime of the tab

- Status: Accepted
- Date: 2026-12-14

## Context

R-SEC-10 kept the password in memory and in `sessionStorage`, so that a reload does not sign the user out, and stated that it was never persisted beyond the tab. That statement was wrong: browsers write `sessionStorage` to disk so that tabs can be restored after a restart. Chromium keeps it in a LevelDB store in the profile ([CCL Group analysis](https://cclgroupltd.com/post/chromium-session-storage-and-local-storage), [Chromium DOM storage README](https://sources.debian.org/src/chromium/139.0.7258.138-1/content/browser/dom_storage/README.md)); Firefox's session restore is expected to behave likewise (to verify). On the managed computer of persona P1, the password to a personal DAV server would therefore reach the browser profile, and possibly roaming profiles and backups.

Options:

- **Memory only.** A reload signs the user out; the browser's password manager makes signing in again cheap (R-SEC-11).
- **Memory and `sessionStorage`.** A reload keeps the session; the password may be written to disk.

## Decision

Memory and `sessionStorage`, decided by the owner on 2026-12-14. An adversary able to read the browser profile on the user's computer can equally read the screen and the process memory; holding the password in memory only would not stop that adversary, and would cost a sign-in at every reload.

The same reasoning is applied to the IndexedDB cache of calendar and contact data: it is kept by default, and "forget data on this browser" (R-SIGN-11) erases it.

## Consequences

- R-SEC-10 states the disk exposure instead of denying it; R-SEC-43 records the cache policy.
- The threat that matters remains script injection, against which R-SEC-1 to R-SEC-7 are the defence.
- Open question 1 of the milestones chapter is closed.
