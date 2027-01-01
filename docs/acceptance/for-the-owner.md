# What awaits the owner

As of 1 January 2027. The owner went through five rounds of steps; their results are in the records named [below](#where-the-answers-go), what they found wrong is corrected, and M6 to M13 are accepted. This page holds what is left: three short looks at what the fifth round has changed.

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

## Part 1 - Three short looks

### 1. Fetch the last version

It keeps the data, the accounts and the addresses, and takes some minutes.

```bash
./test/manual/m6/m6.sh up
```

A tab left open goes on with the program that it had. On the computer, reload NymphMist; on the phone, close its tab in Firefox.

### 2. The finger in Firefox, at the usual address

The witness saw your finger move an event as it should, and saw two touches slide before the hour was drawn: those scroll, as they must. What remains to be known is whether the usual address does the same.

On the phone, in **Firefox**, in a new tab:

1. Open `https://VPN_ADDRESS:8444/`, then "Calendar", "Day", Thursday 14 January 2027.
2. Rest a finger on a free hour **until the hour is drawn under it**, then slide down, and lift the finger. Cancel the editor.

> Did the event grow with the finger ?

### 3. The address of the phone's contact

In "Contacts", with "Imports" ticked, open the contact that you exported from the phone. The line `X-SAMSUNGADR` should be gone. Then "Edit", change something in its address, and save.

> Is there any line left that looks like a machine wrote it ?

### 4. Escape

1. Press `c`, for a new event, then Escape: the form is gone.
2. Press `c` again, type a title, then Escape: you are asked whether to discard it. Escape once more returns to the form.

> Does Escape do what you expect, here and wherever else you press it ?

## What can be left out

The browser tests do the same at every change, in two versions of Firefox and in Chromium: M6 P2, P3 and P5; M7 R6; M8 E1, E3 and E4; M9 F1 and F2; M10 A4; M12 B1, U2, D1, D2, F1 and W1. M7 R5, an export read by Thunderbird, was [played by a script](m7.md#3-another-client-thunderbird). They stay in the records for whoever is curious.

## What only the owner can decide

- **Whether M14 to M16 are accepted**: [contacts and calendar together](m14.md), [several contacts at once](m15.md), [keyboard shortcuts](m16.md). Their criteria are met by tests, and the steps about them were answered by "All good" for M14 and M15, and by one wish for M16, Escape, which is granted.
- **When NymphMist is announced.** The branch is merged into `main` then, not before; so wait Dependabot, which [works on the default branch](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference), the page that documents the preferences ([`docs/ns`](../ns/index.md)), to be published from there, and the [packaging](../spec/10-milestones.md#packaging-before-the-announcement).
- **What comes after**: ["Later"](../spec/10-milestones.md#later) gives an opinion on each candidate, for the owner to contradict.

## Where the answers go

| Steps of 28 December | Of 31 December | Of 1 January | The same day | Above | Record |
|---|---|---|---|---|---|
| 6 to 9 | | | | | [M12](m12.md) B2 |
| 10 to 18 | 7 to 9 | | | | [M10](m10.md), section 4 |
| 19 to 22, 33 | | | | | [M13](m13.md), section 4 |
| 23, 28, 29 | 3, 6 | 4 | 2 | 2 | [M6](m6.md), 5.5 |
| 24, 27 | 2 | | | | [M8](m8.md), section 4 |
| 25, 26 | 3, 5 | 3 | | | M12 U1, P1 |
| 31, 32, 34 | 4 | 2 | 3 | 3 | [M7](m7.md), section 6 |
| | | | 4 | | [M14](m14.md) |
| | | | 5 | | [M15](m15.md) |
| | | | 6 | 4 | [M16](m16.md), section 5 |
