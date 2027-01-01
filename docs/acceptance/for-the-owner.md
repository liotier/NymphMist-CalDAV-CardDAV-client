# What awaits the owner

As of 1 January 2027. The owner went through the 34 steps of a first page, the nine of a second, and most of a third; their results are in the records named [below](#where-the-answers-go), and what they found wrong is corrected. This page keeps what is left: four small steps. None of them holds back the acceptance of the milestones.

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

### 1. Fetch the corrections of 1 January 2027

It keeps the data, the accounts and the addresses, and takes some minutes.

```bash
./test/manual/m6/m6.sh up
```

If NymphMist is open in a browser, on the computer or on the phone, reload the page now: it is still the former one.

### 2. Samsung's second copy of an address, for good

In "Contacts", with "Imports" alone ticked on the left, open the contact that you exported last time. The line `X-SAMSUNGADR` should be gone. Nothing was changed in your data: it is only no longer shown while it repeats the address.

> Is that line gone ?

### 3. January 2027 on a single sheet

"Month", January 2027, then Ctrl+P, in portrait, with the margins on "Default" (under "More settings"). Look at the preview, and cancel.

> How many sheets, and is the text large enough to be read ?

### 4. The name of the phone's browser, and a finger

The guide did not show you this step last time: it took the answer to the former one for an answer to this one. The gesture works in all that we can test here, and not in your hand, so that the name of the browser is what matters most.

1. In the browser of the phone, `https://VPN_ADDRESS:8444/`, as `alice`; reload the page.
2. "Calendar", "Day", Thursday 14 January 2027. Rest a finger on 15:00 without moving, until an hour is drawn under it. It should take a third of a second; wait for two if nothing comes.
3. If it came, slide down to 16:30 without lifting the finger. The editor opens; cancel it.
4. On Friday 8 January 2027, rest a finger on "Dentist" in the same way, then move it.

> Which browser is it (its name, as under its icon), did the hour appear, and what did the slide do then ?

## What can be left out

The browser tests do the same at every change, in two versions of Firefox and in Chromium: M6 P2, P3 and P5; M7 R6; M8 E1, E3 and E4; M9 F1 and F2; M10 A4; M12 B1, U2, D1, D2, F1 and W1. M7 R5, an export read by Thunderbird, was [played by a script](m7.md#3-another-client-thunderbird). They stay in the records for whoever is curious.

## What only the owner can decide

- **Whether M6 to M13 are accepted.** Their records are complete but for the steps above, none of which holds back what the milestones promise.
- **When NymphMist is announced.** The branch is merged into `main` then, not before; so wait Dependabot, which [works on the default branch](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference), the page that documents the preferences ([`docs/ns`](../ns/index.md)), to be published from there, and the [packaging](../spec/10-milestones.md#packaging-before-the-announcement).
- **When M14 to M16 begin**: [contacts and calendar together](../spec/10-milestones.md#m14---contacts-and-calendar-together), then actions on several contacts, then keyboard shortcuts. They are planned, and nothing of them is written.
- **What comes after**: ["Later"](../spec/10-milestones.md#later) gives an opinion on each candidate, for the owner to contradict.

## Where the answers go

| Steps of 28 December | Of 31 December | Above | Record |
|---|---|---|---|
| 6 to 9 | | | [M12](m12.md) B2 |
| 10 to 18 | 7 to 9 | | [M10](m10.md), section 4 |
| 19 to 22, 33 | | | [M13](m13.md), section 4 |
| 23, 28, 29 | 3, 6 | 4 | [M6](m6.md), 5.5 |
| 24, 27 | 2 | | [M8](m8.md), section 4 |
| 25, 26 | 3, 5 | 3 | M12 U1, P1 |
| 31, 32, 34 | 4 | 2 | [M7](m7.md), section 6 |
