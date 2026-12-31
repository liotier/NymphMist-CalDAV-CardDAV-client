# What awaits the owner

As of 31 December 2026. The owner went through the 34 steps of a first page, then the nine of a second; their results are in the records named [below](#where-the-answers-go), and what they found wrong is corrected. This page keeps what is left: four small steps, and one more for the curious. None of them holds back the acceptance of the milestones.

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

### 1. Fetch the latest corrections

It keeps the data, the accounts and the addresses, and takes some minutes.

```bash
./test/manual/m6/m6.sh up
```

If NymphMist is open in a browser, on the computer or on the phone, reload the page now: it is still the former one.

### 2. The address that Samsung writes twice

In "Contacts", with "Imports" alone ticked on the left, open the contact whose address stood once more among the last lines, under the name `X-SAMSUNGADR`. The phone wrote that second copy in the file; the server then changed its marks, so that NymphMist no longer recognised it. Your files stay on the test bed: do not write the address in your answer.

> Is that line gone ?

### 3. A month on paper, upright

"Month", the month that you printed last time, then Ctrl+P, in portrait. Look at the preview, and cancel.

> How many sheets, and is the title at the top of the weeks ?

### 4. A finger on the calendar

This gesture works in all that we can test here, and not in your hand. Which browser you use would tell a lot.

1. In the browser of the phone, `https://VPN_ADDRESS:8444/`, as `alice`; reload the page.
2. "Calendar", "Day", Thursday 14 January 2027. Rest a finger on 15:00 without moving, until an hour is drawn under it. It should take a third of a second; wait for two if nothing comes.
3. If it came, slide down to 16:30 without lifting the finger. The editor opens; cancel it.
4. On Friday 8 January 2027, rest a finger on "Dentist" in the same way, then move it.

> Which browser is it (its name, as under its icon), did the hour appear, and what did the slide do then ?

## Part 2 - For the curious

### 5. An event with guests, in the calendar of the phone

Leave it out with `s` whenever you like: whatever it shows is the affair of other programs. "Room 4" never reached the server; this tells which of two programs lost it.

1. In the calendar of the phone, open "Concert with Lise", Wednesday 13 January 2027 at 20:00, and write `Room 4` as its location. Save.
2. Open the event again: is "Room 4" there ? If not, the calendar application lost it, and you can stop here.
3. Synchronise in DAVx5, account `alice@example.org`.

```bash
./test/manual/clients/clients.sh check I2
```

> Which calendar application is it, and was "Room 4" there when you opened the event again ?

## What can be left out

The browser tests do the same at every change, in two versions of Firefox and in Chromium: M6 P2, P3 and P5; M7 R6; M8 E1, E3 and E4; M9 F1 and F2; M10 A4; M12 B1, U2, D1, D2, F1 and W1. M7 R5, an export read by Thunderbird, was [played by a script](m7.md#3-another-client-thunderbird). They stay in the records for whoever is curious.

## What only the owner can decide

- **Whether M6 to M13 are accepted.** Their records are complete but for the steps above, none of which holds back what the milestones promise.
- **When NymphMist is announced.** The branch is merged into `main` then, not before; so wait Dependabot, which [works on the default branch](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference), the page that documents the preferences ([`docs/ns`](../ns/index.md)), to be published from there, and the [packaging](../spec/10-milestones.md#packaging-before-the-announcement).
- **What comes next**: ["Later"](../spec/10-milestones.md#later) gives an opinion on each candidate, for the owner to contradict.

## Where the answers go

| Steps of 28 December | Of 31 December | Above | Record |
|---|---|---|---|
| 6 to 9 | | | [M12](m12.md) B2 |
| 10 to 18 | 7 to 9 | 5 | [M10](m10.md), section 4 |
| 19 to 22, 33 | | | [M13](m13.md), section 4 |
| 23, 28, 29 | 3, 6 | 4 | [M6](m6.md), 5.5 |
| 24, 27 | 2 | | [M8](m8.md), section 4 |
| 25, 26 | 3, 5 | 3 | M12 U1, P1 |
| 31, 32, 34 | 4 | 2 | [M7](m7.md), section 6 |
