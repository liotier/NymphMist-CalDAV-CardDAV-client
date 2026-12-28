# 5. Features and user experience

Priorities: **Must**, **Should**, **Could**, **Won't (now)**. "IC" marks features InfCloud 0.13.1 had, kept as a reference for behaviour; they are not a parity contract. The milestone column refers to [milestones](10-milestones.md).

## 5.1 Calendars

| Feature | Priority | Milestone | Notes |
|---|---|---|---|
| Month, week, day and agenda (list) views | Must | M5 | IC |
| Multi-week view (configurable number of weeks) | Should | M5 | IC |
| Several calendars overlaid, colour per calendar, visibility toggles | Must | M5 | IC |
| Navigation, "today", mini-month date picker | Must | M5 | IC |
| Display in a chosen time zone | Should | M5 | IC |
| Week start, business hours, weekend days | Should | M5 | IC; defaults from locale |
| Event preview on hover or focus | Should | M5 | IC |
| Keyboard navigation in views | Must | M5 | IC |
| Create, edit, delete, duplicate events | Must | M6 | IC |
| Drag and drop to move, resize to change duration | Must | M6 | IC |
| Move an event to another calendar | Must | M6 | IC |
| Recurrence editor (common patterns + "custom rule" preservation) | Must | M6 | IC |
| Alarms editor | Must | M6 | IC |
| Categories with suggestions from the calendar | Should | M6 | IC |
| Privacy (CLASS), show as busy/free (TRANSP), status | Should | M6 | IC (CLASS) |
| Colour per event, conference link (RFC 7986) | Could | M6 | |
| Create, rename, recolour, delete calendars | Should | M6 | R-PROTO-43, R-PROTO-40 on delete |
| Read-only calendars detected from privileges | Must | M5 | IC had it as configuration |
| Alarm notifications while a tab is open | Should | M8 | IC; Notification API, optional |
| Search events | Should | M8a | |
| Background calendars (displayed, de-emphasised) | Could | M8 | IC |
| Birthdays of contacts among the events (R-DATA-72) | Could | M12 | |
| Delegated calendars (calendar-proxy) | Could | later | IC; not supported by Radicale |
| Read-only subscriptions | Should | M9 | G9 |
| Free/busy | Could | M9 | G10 |
| Attendees from the address book; server scheduling | Could | M10 | G11 |
| Printing (R-UX-31) | Could | M12 | IC |

Calendar details (M5):

- **Views.** By month, by several weeks (2 to 8, 4 by default), by week, by day, and an agenda that lists the 28 days from the chosen one. The first visit opens on the month, or on the agenda when narrower than 640 px (R-UX-30); the next ones on the view last chosen. Two tabs may show different views: the choice made in one does not change the other. A day opened from its number in a month or a week is shown alone, without changing the usual view, and has the focus.
- **Moving about.** "Earlier" and "Later" move by one screen (a month, the weeks shown, a week, a day, 28 days), "Today" comes back to the present day. The small month beside the view marks the days shown and leads to any date; narrow, it is behind a button. In the views, the arrow keys, Page Up, Page Down, Home and End move the chosen day, and the days shown follow when it leaves them; going to the contacts and back finds the same days again.
- **Region and language.** Dates are written in the language of the interface with the habits of the user's region: someone in France who reads the interface in English gets "Thursday 24 December", on a 24-hour clock, in weeks that start on Monday. The region is that of `defaults.locale` (7.6), else of the browser's first language. A browser set to American English in Europe therefore shows American weeks and hours until the user says otherwise.
- **Display options**, behind a button at the end of the toolbar and kept on the server with the other preferences (R-PROTO-50): the time zone (R-DATA-32), the first day of the week, the days of the weekend, the clock (12 or 24 hours), the business hours, which the time grid leaves unshaded, and the number of weeks. Each but the last two follows the region or the browser until it is chosen, and can go back to following it. When times are shown in another zone than the browser's, the calendar says so.
- **An event** shows its title, time, place and calendar on hover or focus, and opens in a dialog that holds the properties of R-DATA-28 and the attendees (R-DATA-29): dates, the zone it was entered in when it is another, its repetition in words, status, place, conference links, participants and their answers, reminders, description, categories, attachments and privacy. Links follow the allowlist of R-SEC-3 and dispatch `nm-open-url` or `nm-compose-mail` first (R-EMB-3); attachments and images are named, never loaded (R-SEC-21). A recurrence rule beyond the common patterns is called a custom rule (R-DATA-26), not described approximately: its dates are in the calendar.
- **What may be wrong is said.** An event whose time zone is unknown, whose rule cannot be read or whose occurrences are too many to compute (R-SEC-24) says so in its preview and in its dialog; events that cannot be read at all are counted above the view, by calendar.
- **Search** (M8a). The field above the small month looks through the events of the calendars shown, whatever their dates, and nothing is asked of the server: all of them are there already. Every word typed must be in the event - its title, place, description, categories, organiser and participants with their addresses, links, names of attachments - in any order, ignoring case and accents, as for contacts (5.2). What is found takes the place of the view: "Upcoming", the soonest first, then "Past", the latest first; what is going on now is not past. An event that repeats is there at most twice, by its next occurrence and by its last, and says that it repeats; when only occurrences changed on their own have the words, each of them is there instead. An event found opens as in the views, with "Show in the calendar" to go to its day; when a full day of a month only counts it, that day is shown alone. The events found can be exported (R-DATA-50). Escape in the field, "Back to the calendar", or choosing a day brings back the days that were shown. A hundred of each list are shown at first, and more on demand.
- **Reminders** (M8c). While the application is open, an alarm that rings is shown above the calendar or the contacts, with the event's title, time, place and how soon it starts, "Show" to go to the event and "Dismiss". It is there until the user answers or the event is over, an hour at least. Those that rang while nobody was there are shown at the next visit, for a day.
  - Alarms ring for the events of the calendars shown, but not for those in the background, for DISPLAY and AUDIO alarms (no sound is played; an EMAIL is for the server to send), and neither for a cancelled event nor for one that the user declined. A repeated alarm (REPEAT) is shown once, since it stays.
  - An alarm that another program says the user has seen does not ring: ACKNOWLEDGED ([RFC 9074 section 6.1](https://www.rfc-editor.org/rfc/rfc9074#section-6.1)), or the `X-MOZ-LASTACK` that Thunderbird writes. A dismissal here holds for this browser, in all its tabs, and is not written in the event, which the user did not edit (R-PROTO-37): another program goes on ringing.
  - The user chooses where reminders are shown (R-PROTO-50): in the page, the default; also as notifications of the system ([Notifications API](https://notifications.spec.whatwg.org/)), seen while the page is not; or nowhere. The permission belongs to the browser, which is asked for it when the user presses a button, never at start-up. Where it is refused, by the user or by a policy (8.5), the page alone shows them, and the preferences say so. An alarm that rang more than a minute before the page was opened is not given to the system.
  - Nothing rings once the application is closed: that would need a service worker and a push service, which is what a telephone or a desktop program is for.
- **Background calendars** (M8c), such as school holidays or the calendar of a colleague: among the display options, the user marks the calendars that are there for reference. Their events are paler, without bold type and with a thin edge, come after the others where a day has no room for all, and have no reminders. Everything else works as for any calendar.
- **The workspace** has two parts, the calendar and the contacts, each with its own address (`#calendar`, `#contacts`), so that bookmarks and the back button work; the shell alone reads and writes it (R-EMB-4). Without an address, an account opens on its calendar if it has one, else on its contacts. Leaving a contact or an event with unsaved changes asks first (5.4).

Event editor details (M6b):

- **Where.** "New event" stands before the navigation of the calendar when the account may write a calendar; Edit, Duplicate, "Move to…" and Delete head the dialog of an event. The editor is a form beside the view, or in its place where the calendar is narrower than 72 rem; the view behind it is then out of reach. A question - which occurrences, whether to delete, where to move - replaces the event in its dialog, with a way back to it. When all is done the focus goes to the event in the view.
- **Which occurrences.** An event that repeats asks, before the form opens, whether to edit only this occurrence, this one and those that follow, or all (R-DATA-25); a scope that the event does not allow is not offered. The form then says which was chosen.
- **What the form edits** is the list of R-DATA-28: title, time, repetition, place, link to an online meeting, reminders and description, and behind "More fields", unfolded when one of them says something, the categories, the web address, whether the event makes the user busy, its status, privacy and colour. The colours are twelve of the CSS colour names, the only values that [RFC 7986 section 5.9](https://www.rfc-editor.org/rfc/rfc7986#section-5.9) allows; another one already there is kept and named. The categories used in the calendar are suggested, the most used first. An address typed without its scheme gets `https://`.
- **Time.** A new event lasts one hour, on the chosen day, from the next full hour today and from the start of the business hours on another day, in the zone of the display. Changing the start moves the end with it, so that the event keeps its length. The end may be in another zone than the start. When the times read differently in the zone of the display, the form says what they are there. The last day of a whole-day event is included, as people say it, whereas DTEND is the day after.
- **Repetition.** By day, week, month or year, every so many of them; for a week, on chosen weekdays, that of the start always among them; for a month or a year, on the same date, on the same weekday counted from the beginning ("the third Thursday") or on the last one, or on the last day of the month, as far as the start is one; without end, until a date, or a number of times. The result is written in words under the fields. When the start moves, the repetition follows it. Any other rule is a "custom rule": kept unless another repetition is chosen (R-DATA-26). When a new repetition loses occurrences that were changed on their own, the user, told how many, agrees first.
- **Reminders** are an amount of minutes, hours, days or weeks before or after the start or the end; a new one is 15 minutes before the start. One set at a given date and time is shown, and can only be removed. "1 day" and "24 hours" are kept apart, since they differ when the clocks change.
- **Duplicating** opens the form on a copy: of one occurrence, without repetition, or of the whole series, with its rule and excluded dates as written while the repetition is left alone (R-DATA-26). Occurrences changed on their own stay with the original, and the copy invites nobody. An event that cannot be written - in a read-only calendar, or stored with a task - can still be copied to a calendar that can.
- **Deleting** names the event and its calendar, and asks which occurrences; "Keep it" has the focus. An event changed meanwhile is not deleted, and its newer version is shown (R-UX-7). **Moving** takes all the occurrences, which the question says, and has the same outcomes as for contacts (5.2).
- **People** (R-PROTO-38). For an event with other participants, the form and the deletion say whether the server tells them, or that nobody does. A user who is invited edits their answer and what is theirs alone (reminders, busy or free); the other fields belong to the organiser. When they delete the event, a choice, ticked at first, tells the organiser that they decline; without it the request carries `Schedule-Reply: F` ([RFC 6638 section 8.1](https://www.rfc-editor.org/rfc/rfc6638#section-8.1)).
- **Inviting** (M10, R-DATA-29). One field takes a name or a group of the contacts, whose addresses it proposes as one types, or an e-mail address; the arrows go through what it proposes, and Enter takes the only one, or the address typed. Each person is a line with their name and address, whether they are needed, their answer, and a button to remove them. What is typed and not added yet is added when the event is saved, or refused at the field when it names nobody. Where the server does not say the user's address, it is asked for in the same place, once, when the first person is chosen; the preferences show it. Below, the form says who invites, and whether the server tells those people or the user has to (R-PROTO-38).
- **What cannot be** - an end before the start, a repetition that ends before it, an incomplete date - is said at the field, which gets the focus; nothing is written.
- **Conflicts** (5.5) are compared field by field, the time and its zones being one field, the repetition another. An occurrence deleted meanwhile, or that a new repetition no longer gives, can be kept as an event of its own. When the end of the former series could not be confirmed after a change of "this and the following", the form stays, says so, and saves the rest again without creating the new series twice (R-PROTO-39).

Moving and resizing in the views (M6c):

- **By pointer.** In the views that have a grid (by month, weeks, week and day), an event is dragged to another day, and in the time grid to another time, by steps of 15 minutes; dragging one end of it changes its length. Dropped among the whole days, a timed event becomes one of whole days; a whole-day event dropped among the hours takes the zone of the display. With a finger, the event is held for half a second first, so that a swipe still scrolls. Where the event would go is drawn and written while it moves, and Escape gives up. Near an edge, the time grid scrolls once the pointer has stayed there for a moment: an event that only crosses the edge, from the whole days to an hour, finds the hours where they were.
- **By keyboard** (R-UX-10). On an event, Alt and the arrow keys move it, with Shift its end; Enter confirms, Escape gives up. Each step is announced (R-UX-11), and the preview of an event that has the focus says which keys these are. The agenda has no grid, hence no moving: there, and for whoever prefers fields to gestures, the editor does the same ([WCAG 2.5.7](https://www.w3.org/TR/WCAG22/#dragging-movements)).
- **What it writes** is an edit of the time alone, on the wall clock and in the zones of the event, whatever the zone of the display (R-DATA-31, R-DATA-32). A series follows its occurrence: "every Tuesday at 10:00" dragged to Wednesday at 11:00 becomes "every Wednesday at 11:00", and "the third Thursday of the month" dragged to the Friday after becomes "the third Friday", even where the first occurrence is not as many days away.
- **What it asks.** An event that repeats asks which occurrences change (R-DATA-25), with the new time and, beside each choice, how many occurrences changed on their own it would delete for want of a place in the new repetition. Only this occurrence is changed, without a question, when the series cannot follow: its rule is a custom one that names the days or hours (R-DATA-26), or the occurrence had already been moved on its own. An event with other participants asks too, saying whom the server tells (R-PROTO-38). Any other event is written at once.
- **Until it is written** the event is drawn at its new place; refused or given up, it goes back. One move is written at a time.
- **Conflicts.** What someone else changed meanwhile is merged when it is not the time (R-UX-3). When it is, or when the event was deleted, nothing is written: the newer version is shown, for the user to make the gesture again, as for a deletion (R-UX-7). R-UX-4 and R-UX-5 save work typed in a form; a gesture is quicker made again than a dialog is answered, and nothing is overwritten either way (R-UX-6).
- **What does not move**: events of read-only calendars and those stored with a task (R-DATA-22), which say so; and events to which the user is only invited, whose time belongs to the organiser (R-DATA-29).

Managing calendars (M6c, 3.6):

- **"New calendar…"**, a "+" beside the heading of the list, is there when the account has a calendar home, and **"Edit"**, a pencil at the end of the line, for each event calendar the account may write. The dialogs, the outcome told under the list and the failures are those of address books (5.2). A new calendar is shown at once and takes events; a name that another calendar has is refused at the field (R-PROTO-43). The calendars listed apart because they hold no events (3.3 step 5) are not changed here: what they hold cannot be seen here.
- **Deleting** is offered in the edit dialog. Its confirmation names the calendar and the number of its events; then, apart, the tasks and the journal entries that would go with them, with a box to tick, without which the calendar is not deleted (R-PROTO-40). It says when the server tells other participants (R-PROTO-38), that every device and program using the calendar loses it, and that nothing undoes it; "Keep it" has the focus. When what the calendar holds changed meanwhile, nothing is deleted and the confirmation asks again.

Subscriptions and the time of people (M9):

- **Subscriptions** (4.8) are a group of the list, under the calendars, where the site has a feed fetcher. "Subscribe to a calendar…" asks for the address, which begins with `https:` or with `webcal:`, and for a name and a colour: left alone, they are those that the publisher gives. The calendar is fetched before anything is kept; when the address gives none, the dialog stays and says why, in words that tell what the user, the publisher or the administrator can do. An address already subscribed to is refused. A subscription is then shown, hidden and coloured like a calendar. Its own dialog changes its name and colour, shows its address, which cannot be changed, and unsubscribes after a question. Its events have no command that would change them; they can be copied to a calendar of the user.
- **A calendar that is no longer up to date** says it in the list, under its name: why, and since when. What was read stays on the screen (R-DATA-63).
- **Someone else's busy times** (R-DATA-71) are drawn like events, titled "Busy", with the edge of a tentative event when their owner says so. The list marks such a calendar "(busy times only)", and the dialog of one of its times says that the calendar shares no more. There is nothing to edit, copy or export.
- **At the same time** (R-DATA-70). Under the times of an event, the form names what takes place meanwhile in the calendars shown: at most three events, with their times, then how many others; for busy times, whose. It is a remark, which stops nothing. An event that leaves the user free gets none, nor does one longer than 31 days; one that repeats gets that of its first occurrence. Published calendars are left out: a bank holiday is not an appointment.
- **Free times** (R-DATA-70). "Free times…", beside the import and the export, writes what the user's own calendars, among those shown, leave free, as text for a message: a line for each day, and the time zone. The user chooses the first day, the number of days, the hours (at first, the business hours), whether weekends count, and how long a free time must last to be worth telling; of the present day, only what is to come is told, from the next quarter of an hour. The text can be changed before it is copied. It names no event, and is sent to nobody.

## 5.2 Contacts

| Feature | Priority | Milestone | Notes |
|---|---|---|---|
| Several address books with colours | Must | M3 | IC |
| Contact list, virtualised for 10,000+ contacts | Must | M3 | |
| Search over all fields and categories | Must | M3 | IC |
| Configurable name display and sort order (last/first/middle) | Should | M3 | IC |
| Company contacts, optional grouping by company | Should | M3 | IC |
| Contact view with actions: `tel:`, `mailto:`, URLs, maps | Must | M3 | IC; scheme allowlist R-SEC-3 |
| Groups: display (three models, R-DATA-12) | Must | M3 | IC (Apple groups) |
| Full editor (R-DATA-15), custom labels (R-DATA-13) | Must | M4 | IC |
| Photo upload, crop, resize; photo from URL | Must / Could | M4 | IC |
| Group membership editing, "remove from group" | Must | M4 | IC |
| Create, delete, move contacts between address books | Must | M4 | IC |
| Country-aware address entry and formatting | Should | M4 | IC |
| Create, rename, recolour, delete address books | Should | M4 | R-PROTO-41, R-PROTO-42 |
| Duplicate detection and contact merging | Could | later | |

Contact list details (M3):

- **Name display and sort order.** Names are shown as written (FN), as "given family" or as "family, given", built from N; contacts are sorted by family name, given name or displayed name. Defaults: the name as written, sorted by family name. A company card (vCard 4.0 `KIND:org`, Apple's `X-ABShowAs:COMPANY`) is named and sorted by its organisation; a contact without any name by its nickname, organisation, e-mail address or telephone number, and sorted last when it has none. Grouping by company lists contacts under the name of their organisation, those without one last. These choices are local preferences until preferences live on the server (R-PROTO-50).
- **Search** matches every term of the query against all the text of a contact (names, phonetic names, nicknames, organisation, titles, every field and label, categories), ignoring case and accents. A query made only of telephone characters is searched as one number, by its digits; an international number written with its country code apart ("+33 1 00 00 00 06") is also found by its national form ("01 00 00 00 06"). Without a numbering plan, "+33100000006" is found by its digits only.
- **The list** is virtualised: only the rows in view, and a few beyond, are in the document. It is an ARIA listbox whose active option is the selected contact; each option carries its position and the size of the list, which assistive technologies cannot count when most options are not rendered. The arrow keys, Page Up, Page Down, Home and End move the selection; Enter or a click opens the contact. With the keyboard, or where the contact takes the place of the list, the focus goes to its name, from where it is read. A dot in the colour of its address book marks each contact when several address books are listed; the name of the address book is said last.
- **The contact view** shows every displayed field (R-DATA-15), grouped: telephone, e-mail, addresses, web, messaging, related people, dates, location, notes, then the other fields under their property name, the categories, and the groups that contain the contact. Telephone numbers, e-mail addresses and web addresses are links within the allowlist of R-SEC-3; an address and a position also link to a map (7.6, `maps`). An e-mail address becomes a link only when it has the shape of one (one `@`, no white space, quotes, markup or `?`); a URI value is unescaped until no backslash escape is left, which undoes Google's `https\://` even after a server escaped the backslash again (Radicale stores it as `https\\://`), the scheme allowlist still applying. A click on a link first dispatches `nm-open-url` or `nm-compose-mail` (R-EMB-3). A photo stored elsewhere is not loaded (R-SEC-21): its address is offered as a link. The view is read again only when the contact's entity tag changes.
- **Layout.** Wide, the list and the contact side by side; narrower than about 40 rem, one at a time, with a button back to the list, and the choice of collections after the contacts (R-UX-30).
- **Filling the list.** While a refresh synchronises, its changes are published at most every 300 ms, from 300 ms after it started, so that a first synchronisation of thousands of contacts fills the list visibly without sorting it again for every batch of 100 (9.4); a short refresh publishes once, at its end.

Contact editor details (M4b):

- **What the form edits.** Names (given, middle and family names, the name as shown, and behind "More name fields" prefix, suffix, nicknames and phonetic names), work (organisation, department, job title, role), then lists of telephone numbers, e-mail addresses, postal addresses, web and messaging addresses, related people and dates, then notes and categories. The photo is edited apart (below, M4c). Items the form does not show (keys, positions, unknown properties) are kept as they are, and so is every item the user leaves alone (R-DATA-1, R-DATA-3).
- **Labels.** Each item of a list offers the usual labels of its kind (for a telephone number: mobile, home, work, main, home fax, work fax, pager, other), no label, or a custom label, written as R-DATA-13 says. Types that no choice offers stay as written, shown as such, until the user picks another label. Apple's "mobile" is recognised as "cell", and "voice" beside another type is ignored when recognising a choice.
- **Related people and dates.** A related person is written as `RELATED` with `VALUE=text` in vCard 4.0 and as Apple's `X-ABRELATEDNAMES` in 3.0; a date added is `ANNIVERSARY` in 4.0 while the contact has none, otherwise Apple's `X-ABDATE` labelled "anniversary". A full date is edited in a date field and written in the format of the contact's version (`19960415` in 4.0, `1996-04-15` in 3.0); a date without a year, or with a time, is edited as written.
- **The name as shown** (FN) follows the structured name while the user has not typed it and it was empty or made from that name; left empty, it is filled when saving (R-DATA-16). Filling it is not a change by itself: a contact stored without FN is not written, nor counted as changed, unless the user changes something else (R-PROTO-37).
- **New contacts** go to the address book of the chosen contact if the account may write it, else to the first shown that it may; a choice is offered when several may be written. The form starts with a telephone number and an e-mail address; empty fields are not written. The vCard version follows R-DATA-10: when the user chooses another address book, related people and full dates already typed take the form of its version, and an anniversary becomes Apple's labelled `X-ABDATE` in 3.0 (M4c).
- **Saving** tells the outcome: saved; saved with changes made elsewhere merged (R-UX-3); or saved but not read back, the next refresh reading it (R-PROTO-32). The conflict dialog (R-UX-4) offers "mine", "theirs" and, for items of lists, "keep both", and saves only once a choice is made for every field. A contact deleted elsewhere meanwhile is offered for re-creation (R-UX-5). A failure keeps the form and its changes, with the reason; after a 401, the user signs in again in the dialog of R-SIGN-10, which leaves the form in place, and saves again.
- **Leaving** with unsaved changes asks first, whether by choosing another contact, Cancel, signing out or closing the page; on the page, the browser asks in its own words.
- **Read-only address books** (`current-user-privilege-set` without write) offer no Edit, Delete, Move or New contact.
- **Deleting and moving** need no reading of the vCard: a contact the editor refuses (a vCard 2.1, for instance) can still be deleted or moved, from the version in the cache (M4c).

Group membership (M4c, R-DATA-12):

- **"Groups…"** is offered beside Edit for a contact of an address book the account may write. Its dialog lists every group of the list, the contact's own ticked, and a field for a new group; a new group named like an existing one, ignoring case and accents, is that group. Saving joins and leaves one group after the other, as R-DATA-12 says, and tells the outcome; a failure leaves the changes made before it made, with the reason.
- **"Remove from {group}"** is offered beside them while the list is filtered by a group the contact belongs to, without confirmation: nothing is lost that "Groups…" cannot restore.
- Groups are changed from the contact pane, not from the editor, so that a change of group writes only the resources it concerns: a group card is written without the contact, and the contact is not written unless it carries the group as a category (R-PROTO-37).

Photos (M4c, R-DATA-14):

- **The editor** shows the photo as the contact view does, with "Choose a photo…" (or "Replace the photo…") and "Remove the photo". A photo stored elsewhere is shown as its address, not loaded (R-SEC-21), and can be replaced or removed.
- **Framing.** A picture chosen, of any type the browser decodes, opens a dialog whose square shows what will be saved. The picture is moved by dragging it or with the arrow keys (with Shift, by smaller steps), and zoomed up to four times with a slider or the + and - keys. "Use this photo" puts it in the form; it is written when the contact is saved. A file that is not a picture is refused with a message, and the form is left as it was.
- **Encoding.** The square is drawn on a canvas, halved step by step while it is more than twice the size wanted so that a large picture does not alias, and written as R-DATA-14 says. A picture larger than the largest zoom needs (2,048 pixels on its shorter side) is reduced once when chosen, so that framing redraws it quickly.
- **No photo from a URL** (the "Could" of 5.1): fetching another origin is refused by the content security policy (R-SEC-40), and storing an address that NymphMist then never shows would save what the user cannot see.
- **In a conflict** (R-UX-4), both photos are shown, small, beside the choices.

Moves between address books (M4c, R-PROTO-34):

- **"Move to…"** is offered beside Edit and Delete when another address book of the account may be written, shown or not. Its confirmation names the source, offers the targets, and names the groups the contact leaves: those that only group cards of its own address book give it, since categories travel with the contact (R-DATA-12). The group cards keep their member entries, which match the contact again if it comes back.
- **The outcome** is told: moved, with the selection following the contact when its new address book is shown; nothing moved because someone changed the contact meanwhile, the newer version being shown (as R-UX-7 for deletions); nothing to move because it was deleted meanwhile; refused by the target, perhaps because it already holds the contact (409), nothing having changed; or, on a server without MOVE, copied but not removed from the source, both address books then holding it, with the reason.

Address books (M4c, 3.6):

- **"New address book…"** is beside the heading of the list when the account has an address-book home, even when it has none yet; **"Edit"** is at the end of the line of each address book the account may write. The dialog asks for a name, required, and a colour, or none. A new address book is shown at once, also when the user has chosen what to show (7.3).
- **Deleting** is offered in the edit dialog. Its confirmation names the address book and the number of contacts it holds, says that every device and program using it loses it, and that nothing undoes it; "Keep it" has the focus. When the number changed meanwhile, nothing is deleted and the confirmation is asked again with the new number (R-PROTO-42).
- **The outcome** is told under the list: created, saved or deleted, and, on a server that stores no colour for address books, that it has none (R-PROTO-41). A failure is shown in the dialog, which stays open; nothing was changed.

## 5.3 Shared

| Feature | Priority | Milestone |
|---|---|---|
| Sign-in with discovery ([chapter 7](07-sign-in-and-discovery.md)) | Must | M2 |
| Conflict merge dialog (5.5) | Must | M4 |
| Import and export (R-DATA-40 to 52) | Must | M7 |
| Preferences stored on the server (R-PROTO-50) | Should | M8 |
| Interface languages seeded from InfCloud's 15 translations | Should | M8 |
| Offline reading from the cache in an open tab, clearly signalled (a reload while offline would need a service worker, which persona P1's policies may block: not planned) | Should | M8 |
| Manual "refresh now" | Must | M2 |
| Link to the source code of the deployed version (AGPL section 13) | Must | M2 |
| Sharing management (server-specific APIs) | Won't (now) | |

Offline (M8c): while the browser says that it is offline, the application says so in a line under its header, whose "Refresh" is at the same place in both parts, with what can still be done - read, not save - and the time of the last refresh, from which what is on screen dates. When a refresh fails although the browser is online, the diagnosis (7.4) carries the same time. When some collections alone could not be refreshed (R-PROTO-23), the line names them and says that the rest is up to date. Everything shown is read from the cache (2.5): opening an event or a contact, searching and moving about ask nothing of the network. A browser may say "offline" of a computer that is not: a refresh that succeeds since then is believed instead.

Importing a file (M7, R-DATA-40 to R-DATA-47):

- **Where.** "Import…" stands under the list of calendars and address books when the account may write one of them. One dialog takes both kinds of files: what a file holds is told by its content, neither by its name nor by what the user came from. The dialog belongs to the application, not to the list: an import goes on while the user passes from the calendar to the contacts.
- **Choosing the file.** It is read in a Web Worker (R-DATA-46). One that is over the limits of the deployment (7.6), or that holds nothing to import, is refused with the reason, and another can be chosen. When the encoding is a guess (R-DATA-42), some of the text as read is shown, and the user says whether it reads well; if not, the advice is to save the file again as UTF-8.
- **The preview** says how many events or contacts the file holds and where they would go: the collection that bears the name the file gives, else the last one imported into, else the first that is shown and may be written. It then counts, against that collection, those that are new, those already there that say the same, and those already there that differ. A table lists the items, with the time of events in the time zone of the calendar, their warnings (5.1), and what would become of each; a long file is listed by the hundred. What is left out is listed apart, with the line of the file and the reason (R-DATA-43).
- **What differs** (R-DATA-44) is left as it is on the server, unless the user chooses to replace it or to import copies; the table follows the choice. The preview says how many are older in the file, and how many are never replaced because they also hold a task or cannot be read.
- **Other people** (R-DATA-47). When the import would make the server write to someone, or may do so, the preview says how many meetings of the user's own and how many invitations already answered are concerned. The server is told not to write, for these events now and later, unless the user ticks the box that lets it.
- **The button says what it does**: "Import 12 events"; it is disabled, and says "Nothing to import", when there is nothing. It is the only confirmation: the preview has named what is replaced.
- **While it writes**, a bar shows the progress and "Stop" ends it after the current item. Escape does not, so that a key pressed by mistake does not cut an import in two, and closing the page asks first.
- **The report** says how many were imported and replaced, lists those refused with the reason and the answer of the server, and, when the import ended early, says why and how many were not tried: importing the same file again takes what is missing.

Exporting to a file (M7, R-DATA-50 to R-DATA-52):

- **"Export…"** stands beside "Import…", and offers every calendar and address book that is shown, read-only ones included.
- **"Export"** among the actions of an event saves it with all its occurrences, and among those of a contact saves that contact. **"Export these contacts"**, above the list, saves those that the list shows: all, those of a group, with the group card that defines it, or the result of a search.
- The browser saves the file as a download, where the user has told it to. Its name is that of the calendar, the group, the event or the contact, without the characters that some system refuses. What cannot be read is left out, and counted.

## 5.4 Interaction principles

- Edits are explicit: an editor has Save and Cancel; leaving with unsaved changes asks for confirmation.
- Every network operation shows progress when it takes more than 300 ms and has a clear, actionable error when it fails.
- Destructive actions (delete, move out of a collection, collection deletion) require confirmation, and the confirmation names what will be lost.
- Read-only data looks read-only and offers no editing affordance.
- The interface never shows raw server errors alone; the technical detail is available behind a "details" disclosure for bug reports.

## 5.5 Conflict handling

A conflict occurs when a PUT or DELETE with `If-Match` receives 412: someone else changed or deleted the object since we loaded it.

- **R-UX-1** Every editing session keeps the **base** - the object as loaded before the edit - and records the user's edit as a list of field operations on it: set a value, add, change or remove an item of a multi-valued field. R-DATA-1 requires this record anyway.
- **R-UX-2** On 412, the core fetches the server's current version (**theirs**) and replays the user's operations on it (**mine**). Properties the user did not touch need no comparison: theirs already carries their current value.
  - An operation conflicts when theirs changed the same field, or the same item, since the base, to a different value; the same change on both sides is no conflict.
  - Items of multi-valued fields (TEL, EMAIL, IMPP, URL, ADR, ATTENDEE, VALARM...) are matched between base and theirs by content, then by position among items of the same kind; an item the user changed but that theirs removed is a conflict. Components are identified by UID and RECURRENCE-ID.
- **R-UX-3** Without conflicts, the merged object is saved automatically (`If-Match` with the new ETag) and the user is told that someone else's changes were merged.
- **R-UX-4** With conflicts, a dialog lists only the conflicting fields, side by side, with "mine" or "theirs" per field and "keep both" for multi-valued properties; non-conflicting merged changes are summarised. Saving retries with the latest ETag; if the object changed again meanwhile, the process repeats. A choice was made against a value that the user saw: where that value is still there, "mine" and "both" stand; where another has taken its place, nothing is written, the dialog says so and asks again, without a preselection. "Theirs" gives up the user's change of the field, whatever the other version becomes.
- **R-UX-5** If the object was deleted on the server (404 on fetch): offer to recreate it (`If-None-Match: *`) or to discard the edit. If the event is there but the occurrence being edited is not any more, offer to keep the edit as an event of its own or to discard it.
- **R-UX-6** Nothing is ever overwritten without either a clean merge or an explicit choice.
- **R-UX-7** A deletion refused with 412 is not retried: the user sees the current version and confirms the deletion again, which is then sent with its ETag. A deletion whose object is already gone counts as done.

## 5.6 Accessibility

- **R-UX-10** [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA. Every function is usable with the keyboard alone, with visible focus. Three of its criteria bear on every screen: a button or a field is at least 24 px high ([2.5.8](https://www.w3.org/TR/WCAG22/#target-size-minimum)); what stays in place while the rest scrolls, such as the buttons of an editor, never covers what has the focus ([2.4.11](https://www.w3.org/TR/WCAG22/#focus-not-obscured-minimum)); the title of the page names the section, "Contacts - NymphMist" ([2.4.2](https://www.w3.org/TR/WCAG22/#page-titled)).
- **R-UX-11** Calendar grids expose a navigable structure to assistive technologies (grid semantics or an equivalent list mode); every event is reachable and announced with its time and calendar.
- **R-UX-12** Respect `prefers-reduced-motion`, `prefers-color-scheme` (light and dark themes) and `forced-colors`.
- **R-UX-13** Colour is never the only carrier of information (calendar identity is also given by name, pattern or icon on request).
- **R-UX-14** What happens is said, also to those who do not see it ([4.1.3](https://www.w3.org/TR/WCAG22/#status-messages)): the outcome of an action, a failure, the progress of what lasts, the number of things found, a reminder. The words go into a live region that is in the page before them, stays there, and is read whole (`aria-live`, `aria-atomic`): at once for a failure and a reminder, in its turn for the rest. The regions have no role: with Firefox, Orca 46 does not read what changes in an `alert` that is there already, and reads the last paragraph alone of a `status`. The page behind a modal dialog does not exist for a screen reader: what follows from the answer to a dialog is said once the page is back. A required field that is still empty is not announced as wrong. (Decided in M8, after listening.)
- **R-UX-15** The focus is never lost. A dialog gives it back to what opened it. When that is gone, or when the action leads elsewhere, it goes where the user will want to continue: to the event or the contact just written, to the list after a deletion, to the field to fill in after a refusal. A button whose action is under way keeps it, being marked `aria-disabled` and not `disabled`. What signs out, deletes or gives up never receives it by default. (Decided in M8.)

## 5.7 Localisation

- **R-UX-20** All strings come from message catalogues; no string is concatenated from fragments. Plural and gender rules through `Intl.PluralRules` or a message-format library. The catalogue mechanism is chosen before the first user-visible string is written (M2): Unicode MessageFormat 2, formatted by the `messageformat` library ([ADR 0015](../decisions/0015-messageformat-2-catalogues.md)); English is the source catalogue and the fallback of every translation.
- **R-UX-21** Dates, times, numbers and lists are formatted with `Intl`; the first day of the week and the weekend come from the locale (`Intl.Locale.prototype.getWeekInfo()`, shipped in Firefox 153 and Chromium 130), overridable.
- **R-UX-22** Right-to-left scripts are supported through logical CSS properties and `dir` handling.
- **R-UX-23** The interface speaks English, French, German, Italian, Spanish and Portuguese (the last three by the owner's decision of 28 December 2026). The language is the user's preference, which the server keeps (R-PROTO-50); without one, that of the site (`defaults.locale`, 7.6), then the first of the browser's languages that is offered, then English. It changes at once, without a reload, and the document says which it is (`lang`). A language is offered only when its catalogue is complete, which the compiler checks: half a translation serves nobody. Whether someone who speaks it has read it is said in the [list of translations](../translations/README.md), and does not hold it back: whoever could say what is wrong with it must be able to see it. Dates keep the habits of the user's region whatever the language (R-UX-21).
  - A catalogue is for a language, not for a country: English is neither British nor American by design, Spanish uses the words that both sides of the Atlantic understand, and Portuguese is in Brazilian usage, which is what the tag `pt` alone means to [CLDR](https://www.unicode.org/cldr/charts/latest/supplemental/likely_subtags.html). A user of another variety is offered what there is.
  - InfCloud's translations were to seed ours. Compared string by string, 110 of our 828 messages at the time of the comparison had the same English text as one of InfCloud's, single words for the most part: too little to offer twelve more languages, and some of it wrong for our use. The catalogues are therefore our own, and InfCloud's strings are kept as a glossary for whoever begins one of the others ([translations](../translations/README.md)). (Decided in M8.)
- **R-UX-24** The English catalogue follows the owner's typography: a no-break space (U+00A0) before "?" and "!", none before ":". A test of the catalogue enforces it. Translations follow the conventions of their language, which tests enforce as well: in French, a narrow no-break space before "?", "!", ";" and a no-break space before ":"; in the others, no space before a mark; in Spanish, "¿" and "¡" open what they close.

## 5.8 Responsive layout

- **R-UX-30** Designed for desktop browsers first; usable down to a 320 px wide viewport (single-pane navigation on narrow screens), in every language of the interface and with the spacing of text that [1.4.12](https://www.w3.org/TR/WCAG22/#text-spacing) allows for. This is the width that [1.4.10](https://www.w3.org/TR/WCAG22/#reflow) asks for, being that of a window of 1280 px magnified four times; the text said 360 px until M8, which contradicted R-UX-10. The grids of the calendar, whose meaning is in their two dimensions, may scroll.

- **R-UX-31 Printing.** Paper is one more width, on which nothing can be clicked. The browser's own command prints the calendar as it is shown, by its title and its view: a month or several weeks fill a sheet, with every event of each day, however many the screen shows, and go on to a second sheet rather than leave one out; a week or a day has its 24 hours on one sheet; the agenda goes on from sheet to sheet. An event that is open is printed alone, and so is the contact shown. Buttons, menus, the list of calendars and the frame are left out, and so are the marks of the present day and of the day chosen. Paper is white, whatever the theme of the screen. The list of contacts prints only what the screen shows of it.

## 5.9 Appearance

Written after M8, on the owner's remark that the frame looked disordered around the calendar: buttons out of line, too many sizes of text, no rank among things.

- **R-UX-40** Three sizes of text: 1.25 rem for the title of what is shown, 0.875 rem for all the rest, 0.75 rem for what is secondary. Rank is said by weight, colour and place, not by further sizes. The entries of the calendar keep the size of their library, whose density is its own.
- **R-UX-41** Two surfaces: a tinted frame (header, lists, commands) and, on it, cards of the background of the page, which hold what the user came for. One grid: the header, the side and the content share their columns, and what repeats from line to line - the pencils of a list, the ends of the fields - is aligned. Every colour derives from the system's, light or dark, and from a few properties that a host may set (R-EMB-2). With forced colours, edges do the work of tints.
- **R-UX-42** Buttons and fields have one height, 2 rem, so that those of a row line up. Buttons have four ranks: filled, for the one action that a screen is for; outlined, for the others; without an edge, for what is repeated or only leads elsewhere; reduced to an icon, for the commonest. What deletes is coloured besides being named (R-UX-13). What is rarely needed - the display options, the account - is in a menu, which closes when the focus leaves it, so that it never covers what has it (R-UX-10).
- **R-UX-43** An icon alone always has its name, for assistive technologies and as a tooltip. The icons are the project's own: a dozen of paths in the colour of the text, without a font, an image to fetch or a dependency (R-SEC-50).
