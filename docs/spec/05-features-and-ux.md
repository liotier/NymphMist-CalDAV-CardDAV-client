# 5. Features and user experience

Priorities: **Must**, **Should**, **Could**, **Won't (now)**. "IC" marks features InfCloud 0.13.1 had, kept as a reference for behaviour; they are not a parity contract. The milestone column refers to [milestones](10-milestones.md).

## 5.1 Calendars

| Feature | Priority | Milestone | Notes |
|---|---|---|---|
| Month, week, day and agenda (list) views | Must | M1 | IC |
| Multi-week view (configurable number of weeks) | Should | M1 | IC |
| Several calendars overlaid, colour per calendar, visibility toggles | Must | M1 | IC |
| Navigation, "today", mini-month date picker | Must | M1 | IC |
| Display in a chosen time zone | Should | M1 | IC |
| Week start, business hours, weekend days | Should | M1 | IC; defaults from locale |
| Event preview on hover or focus | Should | M1 | IC |
| Keyboard navigation in views | Must | M1 | IC |
| Create, edit, delete, duplicate events | Must | M2 | IC |
| Drag and drop to move, resize to change duration | Must | M2 | IC |
| Move an event to another calendar | Must | M2 | IC |
| Recurrence editor (common patterns + "custom rule" preservation) | Must | M2 | IC |
| Alarms editor | Must | M2 | IC |
| Categories with suggestions from the calendar | Should | M2 | IC |
| Privacy (CLASS), show as busy/free (TRANSP), status | Should | M2 | IC (CLASS) |
| Colour per event, conference link (RFC 7986) | Could | M2 | |
| Create, rename, recolour, delete calendars | Should | M2 | R-PROTO-40 on delete |
| Read-only calendars detected from privileges | Must | M1 | IC had it as configuration |
| Alarm notifications while a tab is open | Should | M6 | IC; Notification API, optional |
| Search events | Should | M6 | |
| Background calendars (displayed, de-emphasised) | Could | M6 | IC |
| Delegated calendars (calendar-proxy) | Could | later | IC; not supported by Radicale |
| Read-only subscriptions | Should | M7 | G9 |
| Free/busy | Could | M7 | G10 |
| Attendees from the address book; server scheduling | Could | M8 | G11 |
| Print layout | Won't (now) | | A print style sheet is a Could later |

## 5.2 Contacts

| Feature | Priority | Milestone | Notes |
|---|---|---|---|
| Several address books with colours | Must | M3 | IC |
| Contact list, virtualised for 10,000+ contacts | Must | M3 | |
| Search over all fields and categories | Must | M3 | IC |
| Configurable name display and sort order (last/first/middle) | Should | M3 | IC |
| Company contacts, optional grouping by company | Should | M3 | IC |
| Contact view with actions: `tel:`, `mailto:`, URLs, maps | Must | M3 | IC; scheme allowlist R-SEC-20 |
| Groups: display (three models, R-DATA-12) | Must | M3 | IC (Apple groups) |
| Full editor (R-DATA-15), custom labels (R-DATA-13) | Must | M4 | IC |
| Photo upload, crop, resize; photo from URL | Must / Could | M4 | IC |
| Group membership editing, "remove from group" | Must | M4 | IC |
| Create, delete, move contacts between address books | Must | M4 | IC |
| Country-aware address entry and formatting | Should | M4 | IC |
| Create, rename, recolour, delete address books | Should | M4 | |
| Duplicate detection and contact merging | Could | later | |

## 5.3 Shared

| Feature | Priority | Milestone |
|---|---|---|
| Sign-in with discovery ([chapter 7](07-sign-in-and-discovery.md)) | Must | M1 |
| Conflict merge dialog (5.5) | Must | M2 |
| Import and export (R-DATA-40 to 52) | Must | M5 |
| Preferences stored on the server (R-PROTO-50) | Should | M6 |
| Interface languages seeded from InfCloud's 15 translations | Should | M6 |
| Offline reading from the cache, clearly signalled | Should | M6 |
| Manual "refresh now" | Must | M1 |
| Link to the source code of the deployed version (AGPL section 13) | Must | M1 |
| Sharing management (server-specific APIs) | Won't (now) | |

## 5.4 Interaction principles

- Edits are explicit: an editor has Save and Cancel; leaving with unsaved changes asks for confirmation.
- Every network operation shows progress when it takes more than 300 ms and has a clear, actionable error when it fails.
- Destructive actions (delete, move out of a collection, collection deletion) require confirmation, and the confirmation names what will be lost.
- Read-only data looks read-only and offers no editing affordance.
- The interface never shows raw server errors alone; the technical detail is available behind a "details" disclosure for bug reports.

## 5.5 Conflict handling

A conflict occurs when a PUT or DELETE with `If-Match` receives 412: someone else changed or deleted the object since we loaded it.

- **R-UX-1** Every editing session keeps the **base**: the parsed object as loaded before the edit (needed for round-tripping anyway, R-DATA-1).
- **R-UX-2** On 412, the core fetches the server's current version (**theirs**) and performs a three-way merge with the base and the user's version (**mine**) at property level:
  - property identity: name plus, for properties that may repeat, a key (ATTENDEE: normalised address; TEL, EMAIL, IMPP, URL: normalised value; ADR: all components; VALARM: its UID where present, otherwise trigger and action); components are identified by UID and RECURRENCE-ID;
  - changed on one side only: take that side; changed identically on both: take it; changed differently on both: conflict.
- **R-UX-3** Without conflicts, the merged object is saved automatically (`If-Match` with the new ETag) and the user is told that someone else's changes were merged.
- **R-UX-4** With conflicts, a dialog lists only the conflicting fields, side by side, with "mine" or "theirs" per field and "keep both" for multi-valued properties; non-conflicting merged changes are summarised. Saving retries with the latest ETag; if the object changed again meanwhile, the process repeats.
- **R-UX-5** If the object was deleted on the server (404 on fetch): offer to recreate it (`If-None-Match: *`) or to discard the edit.
- **R-UX-6** Nothing is ever overwritten without either a clean merge or an explicit choice.

## 5.6 Accessibility

- **R-UX-10** WCAG 2.2 level AA. Every function is usable with the keyboard alone, with visible focus.
- **R-UX-11** Calendar grids expose a navigable structure to assistive technologies (grid semantics or an equivalent list mode); every event is reachable and announced with its time and calendar.
- **R-UX-12** Respect `prefers-reduced-motion`, `prefers-color-scheme` (light and dark themes) and `forced-colors`.
- **R-UX-13** Colour is never the only carrier of information (calendar identity is also given by name, pattern or icon on request).

## 5.7 Localisation

- **R-UX-20** All strings come from message catalogues; no string is concatenated from fragments. Plural and gender rules through `Intl.PluralRules` or a message-format library.
- **R-UX-21** Dates, times, numbers and lists are formatted with `Intl`; the first day of the week and the weekend come from the locale (`Intl.Locale` week information where available, a table otherwise), overridable.
- **R-UX-22** Right-to-left scripts are supported through logical CSS properties and `dir` handling.
- **R-UX-23** InfCloud's 15 translations (cs, da, de, en, es, fr, hu, it, ja, nl, ru, sk, tr, uk, zh_CN) seed a translation memory; strings are re-keyed, not copied blindly.

## 5.8 Responsive layout

- **R-UX-30** Designed for desktop browsers first; usable down to a 360 px wide viewport (single-pane navigation on narrow screens).
