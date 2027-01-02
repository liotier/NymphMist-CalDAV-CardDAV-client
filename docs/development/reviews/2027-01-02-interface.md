# Review of the interface, 2 January 2027

At the owner's request, another Claude than the one that writes the code used the published candidate 0.1.0-rc.1 as a newcomer would, on a desk, on a telephone and with an account that holds nothing, and measured what it saw. It made 18 remarks. This record says what became of each; the remarks were checked in the running application before anything was changed.

## Corrected

| # | Remark | Correction | Requirement |
|---|---|---|---|
| UX-02 | The view chosen on a computer opens on the telephone: a week, cut at the fourth day | A view is kept for each width, on either side of 640 px | 5.1, R-UX-30, R-PROTO-50 |
| UX-03 | A new event goes to the first calendar of the alphabet after each reload, hence private events into a shared calendar | The calendar of the last new event is kept with the preferences, and proposed while it is shown | 5.1, R-PROTO-50 |
| UX-04 | An account that holds nothing opens on empty contacts; its calendar has no "New event" and does not say why; on a telephone, the advice is below the screen | It opens on the calendar, which says that there is none yet, with the button that makes the first one; likewise for the address books | 7.3 |
| UX-05 | The event editor shows everything at once | The time zones are folded. The rest was there already: status, privacy, colour, categories and web address have been behind "More fields" since M6, and "Save" keeps the foot of the form | 5.1 |
| UX-06 | The fields write dates as the browser does, the views as the region does | The date is repeated in words under the fields, with its day of the week | 5.1 |
| UX-07 | The button that deletes is blue, like the one that one should press | It is red, whole, in every dialog that deletes or discards | R-UX-42 |
| UX-08 | The empty ring of an address book without a colour looks like a button to choose | No colour, no mark | 5.2 |
| UX-10 | The editor leaves 495 px to the month in a window of 1280 px | The small month and the list of collections give way until the end of the edit | 5.1 |
| UX-12 | The invitation to choose what is shown stays for ever with whoever is content | Withdrawn | 7.3 |
| UX-17 | A refused sign-in is plain text; "Forget data on this browser" does not look like a button | The frame that every other failure has; the edge that every other button has | R-UX-42 |

UX-01 (an empty page where the browser refuses storage) and UX-11 (failures that do not say their cause) are also in the audit of the code of the same day, and are dealt with there.

## Left as it is

- **UX-14**, "1 event found" above two rows. A series is one event, listed by its next occurrence and by its last, and each row says that it repeats (5.1). Counting rows would be wrong in the other direction.
- **UX-15**, "Search all calendars" when nothing is found. A calendar that is not shown is not on the browser: it costs no request (7.3). Such a search would fetch every hidden calendar first, which ticking its box does too. The message already says that the calendars shown were searched.
- **UX-16**, the message after a save takes its room from the days. It covers nothing, by decision (R-UX-8): laid over the last week, it would hide events of that week until it is dismissed.
- **UX-13**, settings in three places. The display options stand beside what they change; the preferences hold what belongs to neither.
- **Figures of use.** No telemetry and no comparison of variants among users (R-SEC-40 to R-SEC-42, [ADR 0020](../decisions/0020-feed-fetcher.md)), on which the review agrees: some 200 people in each group would be needed to see a success rate go from 80 % to 90 %.

## Open

- **UX-09**, the telephone. The list of calendars begins under the first screen, with nothing to announce it, and the commands take 244 px of the height. Proposal: the button of the small month opens the calendars with it, and the search stands behind its icon.
- **UX-18**, the first box of the list of calendars is the 24th stop of the Tab key. Landmarks and headings lead there sooner for those who have them; for the others, the five views could be one stop, moved by the arrow keys.
- **Tasks given to people.** The review proposes six, from "create a calendar and a first event" to "delete an event, then bring it back", for five persons at a time. They need persons, not code.
- **A research build**, apart from the released one, that records the names of actions and their times in memory, for volunteers who read the file before they send it. It is the owner's to decide. Against it: a second build to keep and to explain, in a product that says "no telemetry", before there are volunteers; a person who watches five others learns more.
- **Measures in the browser tests**: the number of fields before "Save", the stops of the Tab key, the height of the commands on a telephone. Worth having once UX-09 is settled, to keep what it gains.
