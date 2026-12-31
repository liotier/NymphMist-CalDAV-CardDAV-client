# What awaits the owner

As of 31 December 2026. The owner went through the 34 steps of the former page; their results are in the records named [below](#where-the-answers-go), and what they found wrong is corrected. This page keeps what is left: nine small steps, to see whether the corrections hold where no test goes, and to understand why two answers to an invitation went nowhere.

**One command leads through it.** On the machine that runs the test bed, from the root of the repository:

```bash
git pull
```

```bash
./test/manual/guide.sh
```

The guide shows one small step at a time, waits for as long as you like, makes the checks on the server by itself, and writes down what you answer. Leave it at any moment, with `q`, Ctrl+C or by closing the terminal: the same command takes up the step where you were, tomorrow as well as in a minute. `b` goes back to the step before, `s` leaves a step out. Most steps end with Enter, "all is as said"; those that ask a question want a few words, and "nothing special" is an answer.

Your former answers are kept, and do not get in the way. At the end, or whenever you like, this prints the new ones, to be sent:

```bash
./test/manual/guide.sh answers
```

The steps are below, for whoever prefers to read them here; the guide reads them from this page. NymphMist is opened in Firefox at `http://localhost:8080/`, as `alice`. "The phone" is the one with DAVx5, whose accounts are still there.

## Part 1 - What was corrected

### 1. Fetch the corrections

It keeps the data, the accounts and the addresses, and takes some minutes.

```bash
./test/manual/m6/m6.sh up
```

If NymphMist is open in a browser, reload the page now: it is still the former one.

### 2. The clock and the week

Your browser presents itself as American, as most do, and NymphMist took it at its word. It now looks at the time zone of the computer too: American English in Paris gives 14:00 and weeks that begin on Monday. Whoever has chosen a clock keeps it.

In NymphMist, "Calendar", "Week", January 2027.

> Are the times and the weeks those that you expect, without touching any setting ?

### 3. The contacts, and the words of the buttons

1. "Contacts": what concerns the list - "Export", "Duplicates…", the display options - is now in the heading of the list.
2. Rest the mouse on a few buttons: "Free times…", "Groups…", "Import…".
3. In "Calendar", drag an event, and undo it: the message is now at the foot.

> Is there still a button that you cannot place, or whose tooltip does not help ?

### 4. A contact with an address, from your phone

In "Contacts", with "Imports" alone ticked on the left, open a contact whose address stood there twice. Your files stay on the test bed: do not write the address in your answer.

> Is its address there once, and is anything else odd among the last lines of the contact ?

### 5. A month on paper, with whole titles

"Month", January 2027, then Ctrl+P. Look at the preview, and cancel.

> Would you pin that sheet to a wall now ?

### 6. A finger on the calendar

1. In the browser of the phone, `https://VPN_ADDRESS:8444/`, as `alice`; reload the page.
2. "Calendar", "Day", Thursday 14 January 2027. Rest a finger on 15:00 for half a second, then slide down to 16:30. An event is drawn; cancel it.
3. On Friday 8 January 2027, hold "Dentist" for as long, and move it.
4. Swipe quickly over the hours: they must scroll.

> Which browser is it, and does each of the three do what it should ?

## Part 2 - Invitations, once more

### 7. Thunderbird: whose calendar it is

Thunderbird sees an invitation only where a guest has the address chosen in the properties *of that calendar*, which is by default the first of your addresses ([its code](https://github.com/mozilla/releases-comm-central/blob/master/calendar/base/modules/utils/calProviderUtils.sys.mjs), `isInvitation` and `getEmailIdentityOfCalendar`). The former step did not say so: the identity and the account that you added could not change anything by themselves.

1. In the calendar of Thunderbird, right click on "Other programs", on the left, then "Properties".
2. "Email": choose `alice@example.org`, which you have added. "OK".
3. Open "Otto's workshop", Thursday 14 January 2027 at 10:00, and accept, without sending anything if you have the choice; then synchronise.

Once this step is done, the account `alice@example.org` can be removed from Thunderbird.

```bash
./test/manual/clients/clients.sh check I4
```

> Which answers did Thunderbird offer this time ?

### 8. The phone: where the edit stopped

"Room 4" and the "Yes" to Otto never reached the server. Either the calendar of the phone did not keep them, or DAVx5 did not send them. Look, and change nothing.

1. In the calendar of the phone, open "Concert with Lise", Wednesday 13 January 2027 at 20:00.
2. Then "Otto's seminar", Tuesday 12 January 2027 at 10:00.

> Does the phone itself show "Room 4", and your answer to Otto ?

### 9. The phone, with another calendar application

Leave this one out with `s` if you do not care to install anything. It tells whether the fault is that of Samsung's application, or of what NymphMist wrote.

1. Install [Etar](https://f-droid.org/packages/ws.xsoh.etar/), which descends from the calendar of Android itself, and open it. It shows the same calendars.
2. Edit "Concert with Lise", Wednesday 13 January 2027: `Room 4` as its location. Save.
3. Open "Otto's seminar", Tuesday 12 January 2027, and answer "Yes".
4. Synchronise in DAVx5, account `alice@example.org`.

```bash
./test/manual/clients/clients.sh check I2
```

```bash
./test/manual/clients/clients.sh check I3
```

> Did Etar do anything otherwise than Samsung's calendar ?

## What can be left out

The browser tests do the same at every change, in two versions of Firefox and in Chromium: M6 P2, P3 and P5; M7 R6; M8 E1, E3 and E4; M9 F1 and F2; M10 A4; M12 B1, U2, D1, D2, F1 and W1. M7 R5, an export read by Thunderbird, was [played by a script](m7.md#3-another-client-thunderbird). They stay in the records for whoever is curious.

## What only the owner can decide

- **Whether M6 to M13 are accepted.** Their records are complete but for the steps above, none of which holds back what the milestones promise.
- **When NymphMist is announced.** The branch is merged into `main` then, not before; so wait Dependabot, which [works on the default branch](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference), the page that documents the preferences ([`docs/ns`](../ns/index.md)), to be published from there, and the [packaging](../spec/10-milestones.md#packaging-before-the-announcement).
- **What comes next**: ["Later"](../spec/10-milestones.md#later) gives an opinion on each candidate, for the owner to contradict.

## Where the answers go

| Steps of 28 December | Steps above | Record |
|---|---|---|
| 6 to 9 | | [M12](m12.md) B2 |
| 10 to 18 | 7 to 9 | [M10](m10.md), section 4 |
| 19 to 22, 33 | | [M13](m13.md), section 4 |
| 23, 28, 29 | 3, 6 | [M6](m6.md), 5.5 |
| 24, 27 | 2 | [M8](m8.md), section 4 |
| 25, 26 | 3, 5 | M12 U1, P1 |
| 31, 32, 34 | 4 | [M7](m7.md), section 6 |
