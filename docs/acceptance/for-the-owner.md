# What awaits the owner

As of 1 January 2027. The owner went through four rounds of steps; their results are in the records named [below](#where-the-answers-go), what they found wrong is corrected, and M6 to M13 are accepted. This page holds what is left: one gesture of the phone, which fails in the owner's hand and nowhere else, and a first look at what came since, M14 to M16.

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

## Part 1 - The finger on the phone

### 1. Fetch the version of 1 January 2027

It keeps the data, the accounts and the addresses, and takes some minutes.

```bash
./test/manual/m6/m6.sh up
```

If NymphMist is open in a browser of the computer, reload the page now: it is still the former one.

### 2. What Firefox does with a finger

The slide works in Firefox for Android on a telephone that a program emulates, and not on yours. Here is the same NymphMist at another address, with a witness in its page: this terminal will show what the browser does with your finger, to the thousandth of a second. There is nothing to read on the phone, nor to copy.

Press Enter below: the witness then waits for three touches, twenty minutes at most, and ends by itself. Meanwhile, on the phone:

1. In **Firefox**, open `https://VPN_ADDRESS:8445/` (8445, and not 8444 as before). Accept the certificate, and sign in as `alice`.
2. "Calendar", "Day", then go to Thursday 14 January 2027.
3. **Three times**: rest a finger on a free hour until an hour is drawn under it, then slide down by about the width of the thumb, and lift the finger. Cancel the editor if it opens.

```bash
./test/manual/finger/finger.sh watch 3
```

> Of the three, how many scrolled the calendar instead of making the event longer ?

### 3. The line of the phone's contacts, gone

In "Contacts", with "Imports" alone ticked on the left, open the contact that you exported from the phone. The raw line that began with `X-ANDROID-CUSTOM` should be gone, and what it held be said in words, under "Related people".

> Is the line gone, and is the relation said in a way that you understand ?

## Part 2 - Contacts and calendar together

### 4. From an event to somebody in it, and back

This starts the calendar and the address book "Other programs" anew, with the two people whom their events invite. Nothing else is touched.

```bash
./test/manual/clients/clients.sh seed
```

On the computer, `http://localhost:8080/`, as `alice`: "Refresh", then tick both "Other programs" on the left, if they are not.

1. "Calendar", "Month", January 2027: open "Lunch with Lise", on Monday 11.
2. Among those invited, press "Lise Meitner": her card takes the place of the event, in the same window.
3. "Back to the event", at the top, returns to the lunch.
4. Once more on her card, "Open in Contacts": the contact, with a list of the events that you share. Press "Concert with Lise" there.

> Did each of them lead where you expected, and is something missing from the card that you would have looked for ?

## Part 3 - Several contacts at once

### 5. Three contacts moved, and brought back

1. "Contacts", with the address books "Other programs" and "Imports" ticked. Press "Select several contacts", the button with the ticks over the list.
2. Tick Isaac Newton, Blaise Pascal and Otto Hahn. They are named on the right, with what can be done with them.
3. "Move to…", the address book "Imports", "Move".
4. Under the contacts, a message says what was done: press "Undo" there.

The three are back in "Other programs". Ctrl+click and Shift+click choose several too, as in a file manager, without the button.

> Was it clear at each moment what was chosen, and what would be done ?

## Part 4 - The keyboard

### 6. One key for a button

Anywhere but in a field, press `?`: the list of the shortcuts. Close it with Escape, then try, without the mouse:

1. `w`, `m`, `j`, `k`, `t`: week, month, later, earlier, today;
2. `g`: the contacts, and the calendar again;
3. `/`, then "Lise": the search; Escape leaves it;
4. `c`: a new event. Type a title, then Ctrl+Enter, which saves it. Then Ctrl+Z, which takes it back.

They can be turned off in the preferences. The tooltip of each button names its key.

> Is a key missing, or one where your habits would not look for it ?

## What can be left out

The browser tests do the same at every change, in two versions of Firefox and in Chromium: M6 P2, P3 and P5; M7 R6; M8 E1, E3 and E4; M9 F1 and F2; M10 A4; M12 B1, U2, D1, D2, F1 and W1. M7 R5, an export read by Thunderbird, was [played by a script](m7.md#3-another-client-thunderbird). They stay in the records for whoever is curious.

## What only the owner can decide

- **Whether M14 to M16 are accepted**: [contacts and calendar together](m14.md), [several contacts at once](m15.md), [keyboard shortcuts](m16.md). Their criteria are met by tests; parts 2 to 4 above are for the rest.
- **When NymphMist is announced.** The branch is merged into `main` then, not before; so wait Dependabot, which [works on the default branch](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference), the page that documents the preferences ([`docs/ns`](../ns/index.md)), to be published from there, and the [packaging](../spec/10-milestones.md#packaging-before-the-announcement).
- **What comes after**: ["Later"](../spec/10-milestones.md#later) gives an opinion on each candidate, for the owner to contradict.

## Where the answers go

| Steps of 28 December | Of 31 December | Of 1 January | Above | Record |
|---|---|---|---|---|
| 6 to 9 | | | | [M12](m12.md) B2 |
| 10 to 18 | 7 to 9 | | | [M10](m10.md), section 4 |
| 19 to 22, 33 | | | | [M13](m13.md), section 4 |
| 23, 28, 29 | 3, 6 | 4 | 2 | [M6](m6.md), 5.5 |
| 24, 27 | 2 | | | [M8](m8.md), section 4 |
| 25, 26 | 3, 5 | 3 | | M12 U1, P1 |
| 31, 32, 34 | 4 | 2 | 3 | [M7](m7.md), section 6 |
| | | | 4 | [M14](m14.md) |
| | | | 5 | [M15](m15.md) |
| | | | 6 | [M16](m16.md) |
