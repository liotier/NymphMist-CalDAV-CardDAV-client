# 0006 - Browser support policy

- Status: Accepted, amended on 2027-01-02
- Date: 2026-12-14

## Context

The project's reference browser is Firefox and it uses web standards only. Its primary persona (P1) works in organisations that impose the browser: Firefox ESR in some, Edge or Chrome in many.

## Decision

- Firefox, current release and current ESR: reference; blocking in continuous integration.
- Chromium, current stable: blocking, because persona P1 frequently has no other choice.
- WebKit: informational runs only.
- Safari: not supported. An adaptation is accepted only if it is trivial and the functionality important.
- A platform feature may be used only if it is standardised and shipped in both blocking engines (R-QA-1). No vendor prefixes, no user-agent sniffing.

## Consequences

- Testing in two engines is the practical proof of standards compliance.
- Temporal is usable (Firefox 139, Chromium 144); Safari's lack of it is irrelevant under this policy. (Safari has it since: see the amendment.)
- Some recent platform features will wait until both engines ship them.

## Amendment of 2 January 2027: Safari has Temporal, and a browser that is too old is told so

Two facts came to light while the page for the testers of 0.1.0-rc.1 was written:

- **Safari has Temporal since 27.3**, of [14 December 2026](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes). It was the one obstacle that this record named. Whether others remain is not known: nobody has tried NymphMist in Safari.
- **In a browser that is too old, NymphMist signed in, then showed an empty page**, without a word. This was seen in Firefox 138, 140 and 152 and in Chromium 143; Chromium 144 works. Firefox 115, which Mozilla [still maintains](https://product-details.mozilla.org/1.0/firefox_versions.json) for old systems, did not even reach the sign-in form. Firefox has Temporal since 139, but `getWeekInfo` and `getTimeZones` of `Intl.Locale`, which the calendar needs as well, [since 153](https://github.com/mdn/browser-compat-data/blob/main/javascript/builtins/Intl/Locale.json) only. Firefox 140 was the extended support release before the current one: an organisation that is late with its updates, which is where persona P1 works, may still impose it.

Hence:

- Such a browser is told so in place of the sign-in form (R-QA-3).
- No replacement is shipped for the missing functions: that of Temporal alone would be a structural dependency, for browsers that this policy does not support ([ADR 0009](0009-time-zone-data.md) already refused a fallback).
- Safari stays unsupported. The owner will ask people who use Apple's devices to try NymphMist, once the candidate has served for some days; what they find decides whether this policy changes.
