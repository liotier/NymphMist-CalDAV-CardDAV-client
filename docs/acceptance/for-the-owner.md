# What awaits the owner

As of 1 January 2027. The owner went through six rounds of steps; their results are in the records named [below](#where-the-answers-go), what they found wrong is corrected, and M6 to M13 are accepted. One thing is left: the finger that draws and moves events works in every browser but one, the Firefox of the owner's phone, and there at one address of two.

**One command leads through it.** On the machine that runs the test bed, from the root of the repository:

```bash
git pull
```

```bash
./test/manual/guide.sh
```

The guide first brings the test bed up to date if need be, which takes some minutes and keeps its data, its accounts and its addresses. Then it shows one small step at a time, waits for as long as you like, makes the checks on the server by itself, and writes down what you answer. Leave it at any moment, with `q`, Ctrl+C or by closing the terminal: the same command takes up the step where you were, tomorrow as well as in a minute. `b` goes back to the step before, `s` leaves a step out. Most steps end with Enter, "all is as said"; those that ask a question want a few words, and "nothing special" is an answer.

Your former answers are kept, and do not get in the way. At the end, or whenever you like, this prints the new ones, to be sent:

```bash
./test/manual/guide.sh answers
```

The steps are below, for whoever prefers to read them here; the guide reads them from this page. NymphMist is opened in Firefox at `http://localhost:8080/`, as `alice`. "The phone" is the one with DAVx5, whose accounts are still there.

## Part 1 - The finger in Firefox

### 1. Close NymphMist on the phone

In Firefox, on the phone, close every tab of NymphMist, whatever its address.

### 2. The witness, at the usual address this time

The same page works at the address of the witness and not at the usual one. The witness now stands at the usual one. Have the phone at hand, and read this first, since the next key starts it:

1. Wait here for the line "Waiting for a browser".
2. On the phone, in **Firefox**, in a new tab, open `https://VPN_ADDRESS:8444/`. The line "A browser asks for the page" should appear here. **If it does not, that is the answer**: the phone shows an old copy. Nothing more is needed, and this ends by itself after five minutes.
3. "Calendar", "Day", Thursday 14 January 2027.
4. Three times: rest a finger on a free hour until the hour is drawn, or for two seconds if nothing is drawn; then slide, and lift the finger. Cancel the editor if it opens.

A finger that slides at once only scrolls. It is told so here, and not counted.

```bash
./test/manual/finger/finger.sh watch 3
```

> Did the browser ask for the page, and did the event grow with the finger ?

### 3. The same address, without the witness

The witness has gone. On the phone, close the tab, open `https://VPN_ADDRESS:8444/` in a new one, and do the same once: "Calendar", "Day", Thursday 14 January 2027, a finger that rests until the hour is drawn, then slides.

> And now: does the event grow with the finger, or does the page scroll ?

## What can be left out

The browser tests do the same at every change, in two versions of Firefox and in Chromium: M6 P2, P3 and P5; M7 R6; M8 E1, E3 and E4; M9 F1 and F2; M10 A4; M12 B1, U2, D1, D2, F1 and W1. M7 R5, an export read by Thunderbird, was [played by a script](m7.md#3-another-client-thunderbird). They stay in the records for whoever is curious.

## What only the owner can decide

- **Whether M14 to M16 are accepted**: [contacts and calendar together](m14.md), [several contacts at once](m15.md), [keyboard shortcuts](m16.md). Their criteria are met by tests, and the steps about them were answered by "All good" for M14 and M15, and by one wish for M16, Escape, which is granted and "works".
- **When NymphMist is announced.** The branch is merged into `main` then, not before; so wait Dependabot, which [works on the default branch](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference), the page that documents the preferences ([`docs/ns`](../ns/index.md)), to be published from there, and the [packaging](../spec/10-milestones.md#packaging-before-the-announcement).
- **What comes after**: ["Later"](../spec/10-milestones.md#later) gives an opinion on each candidate, for the owner to contradict.

## Where the answers go

| Steps of 28 December | Of 31 December | Of 1 January | The same day | That evening | Above | Record |
|---|---|---|---|---|---|---|
| 6 to 9 | | | | | | [M12](m12.md) B2 |
| 10 to 18 | 7 to 9 | | | | | [M10](m10.md), section 4 |
| 19 to 22, 33 | | | | | | [M13](m13.md), section 4 |
| 23, 28, 29 | 3, 6 | 4 | 2 | 2 | 2, 3 | [M6](m6.md), 5.5 |
| 24, 27 | 2 | | | | | [M8](m8.md), section 4 |
| 25, 26 | 3, 5 | 3 | | | | M12 U1, P1 |
| 31, 32, 34 | 4 | 2 | 3 | 3 | | [M7](m7.md), section 6 |
| | | | 4 | | | [M14](m14.md) |
| | | | 5 | | | [M15](m15.md) |
| | | | 6 | 4 | | [M16](m16.md), section 5 |
