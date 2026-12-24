# Prior art

Surveyed on 2026-12-14. Licences are those stated by the projects at that date; verify before borrowing code.

## Guides

- SabreDAV client guides: [CardDAV](https://sabre.io/dav/building-a-carddav-client/), [CalDAV](https://sabre.io/dav/building-a-caldav-client/). Key points adopted: discovery chain; per-propstat status handling; ctag and sync-token strategies with full-resync fallback; multiget; `If-Match` on every write; GET after PUT when no ETag comes back; UID and URL are independent identifiers; never change a UID; keep the original object and send it back modified; vCard 3.0 required, 4.0 when advertised, 2.1 refused; do not hand-parse.
- CalConnect developer guide library lists: [CalDAV](https://devguide.calconnect.org/caldav/libraries/), [CardDAV](https://devguide.calconnect.org/carddav/libraries/). For JavaScript they list tsdav, ical.js and vcard-json only.

## Libraries

| Library | Licence | Role for NymphMist |
|---|---|---|
| [ical.js](https://github.com/kewisch/ical.js) | MPL-2.0 | Adopted at first ([ADR 0004](../decisions/0004-icaljs-and-jcal-jcard.md)), then not used: it does not write back what it read ([ADR 0013](../decisions/0013-content-line-model.md)), and expands some recurrence rules wrongly ([ADR 0018](../decisions/0018-own-recurrence-expansion.md)). ES module; Thunderbird moved to its ES module build ([bug 1824264](https://bugzilla.mozilla.org/show_bug.cgi?id=1824264)). |
| [Lit](https://lit.dev/) | BSD-3-Clause | Adopted ([ADR 0003](../decisions/0003-lit.md)). |
| [cdav-library](https://github.com/nextcloud/cdav-library) (Nextcloud) | AGPL-3.0-or-later | Source to borrow from for the DAV layer. Only runtime dependency `@nextcloud/axios`; README does not claim use outside Nextcloud. |
| [calendar-js](https://github.com/nextcloud-libraries/calendar-js) (Nextcloud) | AGPL-3.0-or-later | Source to borrow from for editing on top of ical.js; README: "developed solely for the purpose of using it in the Nextcloud calendar app". |
| [tsdav](https://github.com/natelindev/tsdav) | MIT | Evaluated for the DAV layer; browser-capable, sync helpers. Not adopted: our DAV layer is small and must embed our quirk handling; remains a reference. |
| vcard-json | - | Redundant with ical.js. |
| [FullCalendar](https://fullcalendar.io/license) | MIT (standard), commercial or AGPL (premium) | Candidate view component ([ADR 0008](../decisions/0008-calendar-view-component.md)). |
| [EventCalendar](https://github.com/vkurko/calendar) | MIT (to verify) | Candidate view component. |
| [Schedule-X](https://github.com/schedule-x/schedule-x) | MIT core, paid premium | Candidate view component. |
| [jQuery](https://blog.jquery.com/?p=5047) | MIT | Not used. jQuery 4.0.0 was released in January 2026; [You Might Not Need jQuery](https://youmightnotneedjquery.com/) documents the platform equivalents we use instead. |

## Clients

| Client | What we take |
|---|---|
| InfCloud (Inf-IT) | See the [study](infcloud-study.md). |
| Thunderbird | ical.js as parser; account setup that starts from discovery. |
| [Nextcloud Calendar](https://github.com/nextcloud/calendar) and Contacts | Architecture that validates ours (FullCalendar 6 + cdav-library + calendar-js/ical.js); Vue 3 applications tied to the Nextcloud server through many `@nextcloud/*` packages (authentication, initial state, routing, files, sharing, capabilities, push), so not extractable. |
| SOGo | Groupware talking to its own backend; little to borrow for a pure DAV client. |
| Evolution, KOrganizer | Native clients on libical and KCalendarCore; their bug trackers document server quirks. |
| DAVx5 | The reference for onboarding ("login with URL and user name", "login with e-mail address") and for the two contact-group methods. |
| DigiCal | Android calendar on top of the system provider; interface reference only. |
| [WebCalDav](https://github.com/andowero/WebCalDav) | MIT; Python backend with SQLite talking CalDAV on the user's behalf; no contacts. The architectural alternative we rejected ([ADR 0005](../decisions/0005-no-server-state-same-origin-proxy.md)). |
| [AgenDAV](https://github.com/agendav/agendav) | PHP CalDAV client, calendars only, no recent activity. |

## Standards to watch

- [JMAP for Contacts, RFC 9610](https://www.rfc-editor.org/rfc/rfc9610) (December 2024); [JMAP for Calendars](https://datatracker.ietf.org/doc/draft-ietf-jmap-calendars/), in the RFC Editor queue at the time of the survey.
- [Temporal](https://spidermonkey.dev/blog/2025/04/11/shipping-temporal.html): shipped in Firefox 139 and Chromium 144; not in Safari ([caniuse](https://caniuse.com/temporal)).
