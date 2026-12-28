# What awaits the owner

As of 28 December 2026. The records of M6 to M12 ask the owner to look at some forty things, in six files. Nearly half of them repeat by hand what the browser tests do at every change, in Firefox and in Chromium. This page keeps what no test can tell: what the programs of others do with what NymphMist writes, what real files hold, and whether one likes what one sees.

There are three sittings, best taken in this order: the second looks on the phone at what the first has made. Each number can be answered on its own, in a few words ("5: no year in CardBook"); the answers are then carried to the records, named in the last column.

## Before

On the machine that runs the test bed, from the root of the repository. The data, the addresses and the account stay as they are:

```bash
git pull
```

```bash
./test/manual/m6/m6.sh up
```

If NymphMist is open in a browser, reload it: the page there is still the former one. Then, before anything else, NymphMist gives the stand-up another title, after the phone and Thunderbird have each changed some of its days; number 9 looks at what became of it. The command also checks that nothing else has changed since your last `check`: if you have edited events since, that line fails, and does not matter.

```bash
./test/manual/m6/m6.sh edit N4
```

## 1. At the computer

Firefox, at `http://localhost:8080/`, as `alice`.

| # | Do this | What to say | Record |
|---|---|---|---|
| 1 | Go through "Calendar", "Contacts" and an open event, with an eye on the top, the left and the buttons, which have been redone since you found them jarring | What is still out of line, too big, too small, or in the wrong place ? | [M6](m6.md) 5.5 |
| 2 | "New event": in ten minutes, every week, with a reminder five minutes before. Save, and wait for it to ring | Is anything missing from the form, or in the way ? Is the repetition, in words, what you meant ? Does the reminder bother you as much as it should, and no more ? | M6 P1, [M8](m8.md) E2 |
| 3 | A new event on Monday 11 January 2027, 14:00 to 15:00, "Invitation". Under "Invite", type `Lise Meitner <lise@example.org>`, then Enter; give `Alice <alice@example.org>` as your own address. Save, open the event, "Save the invitation", and open that file with Thunderbird. Nothing arrives anywhere: [`example.org` belongs to nobody](https://www.rfc-editor.org/rfc/rfc2606#section-3) | Is it clear that telling Lise is up to you ? What does Thunderbird make of the file ? (Do not add it to a calendar of alice's: it is there already) | [M10](m10.md) A1 to A3 |
| 4 | "Week" of Monday 4 January 2027: drag "Dentist" from Friday 8 at 16:00 to Thursday 7 at 10:00, then "Undo", beside the message | Would you have found it without being told ? | [M12](m12.md) U1 |
| 5 | In "Contacts", "New contact": "Isaac" "Newton" and, under "Dates", his birthday, 4 January, the year left empty. (Without a "New contact", the account has no address book: make one, by the "+" beside "Address books".) In "Calendar", tick "Birthdays". If CardBook still has the address book of `alice`, synchronise it, and open Isaac Newton there | He should be on Monday 4 January 2027. What does CardBook show for the year ? | M12 B1, B2 |
| 6 | "Month", January 2027, then Ctrl+P, and look at the preview | Would you pin that sheet to a wall ? | M12 P1 |
| 7 | Beside "Subscriptions", "+", with the address `https://etalab.github.io/jours-feries-france-data/ics/jours_feries_metropole.ics`, and no name. Then, in Thunderbird, "Add Calendar…", "On the Network", with the user name and the location [of the first time](m6.md#52-installation), and "Find Calendars" | "Lundi de Pâques" should be on Monday 29 March 2027. Does Thunderbird offer the subscription, and what does it do with it ? | [M9](m9.md) S1, S4 |
| 8 | In the menu of the account, "Preferences…", "Language": Français. Go through the same screens again | What a French speaker would not say. German too, for what you see at once | M8 E5 |

## 2. With the phone

| # | Do this | What to say | Record |
|---|---|---|---|
| 9 | Synchronise, and look at January 2027 | A "Daily stand-up" on every working day from Monday 4 to Friday 29 January; at 11:00 instead of 09:30 on Wednesdays 6 and 13; none on Thursdays 7 and 14. Is it so ? | M6 N4 |
| 10 | Open "Invitation", on Monday 11 January 2027 | Are Alice and Lise there ? What does the application offer to do about them ? | M10 A5 |
| 11 | In the contacts, open Isaac Newton | What does it show for the year ? | M12 B2 |
| 12 | In DAVx5, look at the list of calendars of the account | Is "Jours fériés Métropole" there, and as what ? | M9 S4 |
| 13 | In the browser of the phone, `https://VPN_ADDRESS:8444/`, whose certificate it must be told to accept. "Day", Thursday 14 January 2027: swipe over the hours; then rest a finger on 15:00 for half a second, and slide down to 16:30. On Friday 8 January 2027, hold "Dentist" for as long, and move it | Does the page scroll when you want it to scroll, and draw or move when you want that ? | M6 P4, M12 D3 |

## 3. With your own files

They hold real names: they stay on the test bed, which `./test/manual/m6/m6.sh down` erases, and never go to the repository. At the computer again; create a calendar and an address book "Imports" first, by the "+" beside "Calendars" and "Address books". A file can be dropped anywhere on the page, or chosen with "Import…".

| # | Do this | What to say | Record |
|---|---|---|---|
| 14 | Import one or two invitations found in your mail, from Outlook or Google if you can | Is the time in the preview that of the message ? | [M7](m7.md) R1 |
| 15 | On the phone, export some contacts to a `.vcf` file; bring it to the computer, and import it | Names, accents, photographs. Is anything left out without a reason that you understand ? | M7 R2 |
| 16 | In Thunderbird, export one of your calendars (menu Events and Tasks, Export), and import it. Then import it once more | The number of events, some that repeat, what is left out. The second time, "Already there, and say the same" | M7 R3, R4 |

When a file fails, the product that wrote it, the reason that the preview gives and the line that it names are enough: that line and those around it, with invented names, make a test.

## What can be left out

The browser tests do the same at every change, in two versions of Firefox and in Chromium: M6 P2, P3 and P5; M7 R6; M8 E1, E3 and E4; M9 S2, S3, F1 and F2; M10 A4; M12 U2, D1, D2, F1 and W1. M7 R5, an export read by Thunderbird, was [played by a script](m7.md#3-another-client-thunderbird). They stay in the records for whoever is curious.

## What only the owner can decide

- **Merging the branch into `main`**, which holds the first specification alone. Dependabot [works on the default branch](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference), and the page that documents the preferences ([`docs/ns`](../ns/index.md)) is to be published from there.
- **[ADR 0020](../decisions/0020-feed-fetcher.md)**, the feed fetcher: the first component that connects to addresses which users type, hence the first that an attacker would try. It is optional.
- **What comes next**: ["Later"](../spec/10-milestones.md#later) gives an opinion on each candidate, for the owner to contradict. First among them, duplicates among contacts, since merging two contacts deletes one.
