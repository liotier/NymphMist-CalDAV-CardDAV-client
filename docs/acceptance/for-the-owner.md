# What awaits the owner

As of 28 December 2026. The records of M6 to M13 ask for many looks; half of them are made by the browser tests at every change. This page keeps what no test can tell: what other programs do with what NymphMist writes, what real files hold, and whether one likes what one sees.

**One command leads through it.** On the machine that runs the test bed, from the root of the repository:

```bash
git pull
```

```bash
./test/manual/guide.sh
```

The guide shows one small step at a time, waits for as long as you like, makes the checks on the server by itself, and writes down what you answer. Leave it at any moment, with `q`, Ctrl+C or by closing the terminal: the same command takes up the step where you were, tomorrow as well as in a minute. `b` goes back to the step before, `s` leaves a step out. Most steps end with Enter, "all is as said"; those that ask a question want a few words, and "nothing special" is an answer.

At the end, or whenever you like, this prints what to send:

```bash
./test/manual/guide.sh answers
```

The steps are below, for whoever prefers to read them here; the guide reads them from this page. NymphMist is opened in Firefox at `http://localhost:8080/`, as `alice`. "The phone" is the one with DAVx5.

## Part 1 - Setting the scene

Five steps, once. They bring the test bed up to date, and give the phone, Thunderbird and CardBook an address book and a calendar to look at, both named "Other programs".

### 1. Bring the test bed up to date

It keeps the data, the account and the addresses, and takes some minutes.

```bash
./test/manual/m6/m6.sh up
```

If NymphMist is open in a browser, reload the page now: it is still the former one.

### 2. Let NymphMist write what the others will read

It gives the stand-up of January another title, then creates the address book and the calendar "Other programs". A `FAIL` of the first command does not matter if you have edited events since its last check. Should it say that there is no review yet, leave with `q`, run `./test/manual/m6/m6.sh seed`, then `./test/manual/m6/m6.sh edit N1 N2 N3`, and start the guide again.

```bash
./test/manual/m6/m6.sh edit N4
```

```bash
./test/manual/clients/clients.sh seed
```

### 3. The phone: an account of its own for this test

A second account keeps apart what this test looks at, and bears an e-mail address as its name, which DAVx5 [takes for yours](https://manual.davx5.com/accounts_collections.html) in invitations.

1. Open DAVx5, and add an account with the round "+".
2. Choose the login with a URL and a user name. Base URL `http://VPN_ADDRESS:8081/`, with its `http://`; user name `alice`; her password.
3. Account name: `alice@example.org`. Contact groups: "Groups are separate vCards".
4. In the tab CardDAV, tick "Other programs", and nothing else. In the tab CalDAV, the same.
5. Synchronise, with the button of the two arrows.

You should find Isaac Newton in the contacts of the phone, and "Lunch with Lise" in its calendar, on Monday 11 January 2027.

### 4. Thunderbird: the calendar

1. In the calendar, on the left, "Add Calendar…", then "On the Network".
2. User name `alice`; location `http://localhost:8081/` through the tunnel, or `http://LAN_ADDRESS:8081/`. Then "Find Calendars", and her password if it is asked for.
3. Tick "Other programs", and "Subscribe".

You should find "Lunch with Lise" on Monday 11 January 2027.

### 5. CardBook: the address book

1. In CardBook, menu "Address Book", "New Address Book", then "Remote".
2. Type "CardDAV"; URL `http://localhost:8081/` through the tunnel, or `https://LAN_ADDRESS:8443/`, whose certificate you have accepted already; user name `alice`; her password. Then "Validate".
3. Keep "Other programs" alone, go to the end, and synchronise.

You should find seven names there, Marie Curie twice; or six and a group, "Physics".

## Part 2 - Birthdays without a year

NymphMist lets the year of a birthday be empty. The two versions of the format write this differently, and what other programs make of either is not known. Four contacts, two for the phone and two for CardBook; the first of each pair is written in version 3.0, the second in 4.0.

### 6. The phone: what it shows

In the contacts of the phone, open Isaac Newton (4 January), then Emmy Noether (23 March).

> What does the phone show as the birthday of Isaac Newton ?

> And of Emmy Noether ?

### 7. The phone: what an edit does to it

1. Add the number `06 00 00 00 01` to Isaac Newton, and save. Leave the birthday alone.
2. The same for Emmy Noether.
3. Synchronise in DAVx5, account `alice@example.org`.

```bash
./test/manual/clients/clients.sh check B1
```

### 8. CardBook: what it shows

In CardBook, open Blaise Pascal (19 June), then Sofia Kovalevskaya (15 January).

> What does CardBook show as the birthday of Blaise Pascal ?

> And of Sofia Kovalevskaya ?

### 9. CardBook: what an edit does to it

1. Add the number `06 00 00 00 01` to Blaise Pascal, and save. Leave the birthday alone.
2. The same for Sofia Kovalevskaya.
3. Synchronise the address book.

```bash
./test/manual/clients/clients.sh check B2
```

## Part 3 - Invitations

Alice has invited Lise, who has accepted, and Otto, who has not answered; Otto has invited Alice. Your server tells nobody, so what each program shows of this, and what it offers to do, is its own affair, and not known. All addresses end in `example.org`, which [belongs to nobody](https://www.rfc-editor.org/rfc/rfc2606#section-3): should a program send something there, it reaches no one, and your mail provider may tell you so.

### 10. Thunderbird: an event with guests

In Thunderbird, open "Lunch with Lise", Monday 11 January 2027 at 12:30.

> Does it show the three people, and that Lise has accepted ?

> What does it offer to do about them ?

### 11. Thunderbird: what an edit does to the guests

1. Edit "Lunch with Lise": type `Room 3` as its location, and save.
2. If it asks whether to write to the guests, refuse.

```bash
./test/manual/clients/clients.sh check I1
```

> Did Thunderbird ask or say something about the guests ?

### 12. The phone: an event with guests

In the calendar of the phone, open "Concert with Lise", Wednesday 13 January 2027 at 20:00.

> Does it show the three people, and that Lise has accepted ?

> What does it offer to do about them ?

### 13. The phone: what an edit does to the guests

1. Edit "Concert with Lise": type `Room 4` as its location, and save. If the phone asks whether to write to the guests, refuse.
2. Synchronise in DAVx5, account `alice@example.org`.

```bash
./test/manual/clients/clients.sh check I2
```

> Did the phone ask or say something about the guests ?

### 14. The phone: answering an invitation

1. In the calendar of the phone, open "Otto's seminar", Tuesday 12 January 2027 at 10:00.
2. If it offers an answer, choose "Yes", or whatever says so; then synchronise in DAVx5.

If it offers none, the check fails: that is the answer we are after.

```bash
./test/manual/clients/clients.sh check I3
```

> Which answers did the phone offer ?

### 15. Thunderbird: answering an invitation

1. In Thunderbird, open "Otto's workshop", Thursday 14 January 2027 at 10:00.
2. If it offers to accept, accept, without sending anything if you have the choice; then synchronise.

If it offers nothing, the check fails, and that is the answer too.

```bash
./test/manual/clients/clients.sh check I4
```

> Which answers did Thunderbird offer ?

### 16. The invitation as a file

1. In NymphMist, reload the page, tick the calendar "Other programs" on the left if it is not, and open "Lunch with Lise", Monday 11 January 2027.
2. "Save the invitation", then open the saved file with Thunderbird.
3. Do not add it to a calendar: it is there already.

> What does Thunderbird show, and what does it offer ?

### 17. An invitation to yourself

NymphMist leaves it to you to tell your guests, by attaching a file to a message. Here you are the guest. Your address stays on the test bed: do not write it in your answers.

1. In NymphMist, "New event": "Invitation by mail", Friday 15 January 2027, 14:00 to 15:00, in the calendar "Other programs". Under "Invite", an e-mail address of yours, then Enter. Save.
2. Open the event, "Save the invitation", then "Write to them".
3. Attach the file to the message that opens, and send it.

> Did something in this bother you, or was something unclear ?

### 18. The invitation, received

Open the message where you read your mail, on the computer; then on the phone.

> Which programs did you open it with, and did each see an invitation with buttons, or only a file ?

## Part 4 - Two contacts for one person

NymphMist finds the contacts that may be the same person, and merges those that you say are. In "Other programs", there are two Marie Curie.

### 19. Finding them

1. In NymphMist, "Contacts", with the address book "Other programs" ticked on the left.
2. "Duplicates…", above the list. If the first pair is not Marie Curie, "Next pair".

> Is it clear why they are proposed, and what the buttons will do ?

### 20. Merging them

1. "Merge…". Choose the title that you like better, look at the contact as it will be, then "Merge".

```bash
./test/manual/clients/clients.sh check M1
```

> Did you know at each moment what would be kept, and what would be deleted ?

### 21. The phone: the merged contact

Synchronise in DAVx5, account `alice@example.org`, then look for Marie Curie in the contacts of the phone.

> Is she there once, with two numbers and an e-mail address, and is she in the group "Physics", if the phone shows groups ?

### 22. CardBook: the merged contact

Synchronise the address book in CardBook, and look for Marie Curie.

> Is she there once, with two numbers and an e-mail address, and is she in "Physics" ?

## Part 5 - What you see

No more checks: your eyes, and your opinion.

### 23. The frame

In NymphMist, go through "Calendar", "Contacts" and an open event, with an eye on the top, the left and the buttons, which have been redone since you found them jarring.

> What is still out of line, too big, too small, or in the wrong place ?

### 24. A reminder

"New event": in ten minutes, every week, with a reminder five minutes before. Save, leave the page open, and go on: it will ring. Answer this one when it has.

> Was anything missing from the form, or in the way, and does the reminder bother you as much as it should ?

### 25. A drag, and back

In "Calendar", "Week" of Monday 4 January 2027: drag "Dentist" from Friday 8 at 16:00 to Thursday 7 at 10:00. Then "Undo", beside the message.

> Would you have found "Undo" without being told ?

### 26. A month on paper

"Month", January 2027, then Ctrl+P. Look at the preview, and cancel.

> Would you pin that sheet to a wall ?

### 27. In French

In the menu of the account, "Preferences…", "Language": Français. Go through the same screens again, then put English back if you prefer it.

> What would a French speaker not say ?

### 28. The stand-up on the phone

Synchronise the first account in DAVx5, that of "M6 events", then look at January 2027 in the calendar of the phone. There should be a "Daily stand-up" on every working day from Monday 4 to Friday 29 January; at 11:00 instead of 09:30 on Wednesdays 6 and 13; none on Thursdays 7 and 14.

### 29. NymphMist on the phone

1. In the browser of the phone, `https://VPN_ADDRESS:8444/`, whose certificate it must be told to accept; sign in as `alice`.
2. "Calendar", "Day", Thursday 14 January 2027: swipe over the hours.
3. Rest a finger on 15:00 for half a second, then slide down to 16:30. An event is drawn; cancel it.
4. On Friday 8 January 2027, hold "Dentist" for as long, and move it.

> Does the page scroll when you want it to scroll, and draw or move when you want that ?

## Part 6 - Your own files

They hold real names: they stay on the test bed, which `./test/manual/m6/m6.sh down` erases, and never go to the repository. When a file fails, tell which product wrote it, the reason that the preview gives, and the line that it names, with invented names.

### 30. A place for them

In NymphMist, create an address book "Imports", with the "+" beside "Address books", then a calendar "Imports", with the "+" beside "Calendars".

### 31. An invitation from your mail

Save one or two invitations that you have received as files, from Outlook or Google if you can. Drop each on the page of NymphMist, or choose it with "Import…".

> Is the time in the preview that of the message ?

### 32. The contacts of your phone

On the phone, export contacts to a `.vcf` file, all of them if you dare; bring it to the computer, and import it into "Imports".

> Are the names, accents and photographs right, and is anything left out without a reason that you understand ?

### 33. Your own duplicates

No invented address book can tell this. In "Contacts", with "Imports" alone ticked on the left, "Duplicates…". Go through the pairs with "Next pair"; merge or set aside as many as you like.

> How many pairs, how many of them are really one person, and which duplicates that you know of are missing ?

### 34. A calendar of Thunderbird

1. In Thunderbird, export one of your calendars, with "Export" in the menu Events and Tasks, and import the file into "Imports".
2. Import it once more. It should say that everything is there already.

> How many events, do those that repeat look right, and what was left out ?

## What can be left out

The browser tests do the same at every change, in two versions of Firefox and in Chromium: M6 P2, P3 and P5; M7 R6; M8 E1, E3 and E4; M9 F1 and F2; M10 A4; M12 B1, U2, D1, D2, F1 and W1. M7 R5, an export read by Thunderbird, was [played by a script](m7.md#3-another-client-thunderbird). They stay in the records for whoever is curious.

## What only the owner can decide

- **When NymphMist is announced.** The branch is merged into `main` then, not before; so wait Dependabot, which [works on the default branch](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference), the page that documents the preferences ([`docs/ns`](../ns/index.md)), to be published from there, and the [packaging](../spec/10-milestones.md#packaging-before-the-announcement).
- **What comes next**: ["Later"](../spec/10-milestones.md#later) gives an opinion on each candidate, for the owner to contradict.

## Where the answers go

| Steps | Record |
|---|---|
| 6 to 9 | [M12](m12.md) B2 |
| 10 to 18 | [M10](m10.md) A1 to A3, A5 |
| 19 to 22, 33 | [M13](m13.md), section 4 |
| 23, 28, 29 | [M6](m6.md), 5.5, N4 and P4; M12 D3 |
| 24, 27 | M6 P1; [M8](m8.md) E2, E5 |
| 25, 26 | M12 U1, P1 |
| 31, 32, 34 | [M7](m7.md) R1 to R4 |
