# What awaits the owner

As of 1 January 2027. **No step is left.** The owner went through seven rounds of them; the results are in the records named [below](#where-the-answers-go), what they found wrong is corrected, and M6 to M16 are accepted. What only the owner can decide is [further down](#what-only-the-owner-can-decide).

**When there are steps again, one command leads through them.** On the machine that runs the test bed, from the root of the repository:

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

The steps stand on this page, for whoever prefers to read them here; the guide reads them from it. NymphMist is opened in Firefox at `http://localhost:8080/`, as `alice`. "The phone" is the one with DAVx5, whose accounts are still there.

## What can be left out

The browser tests do the same at every change, in two versions of Firefox and in Chromium: M6 P2, P3 and P5; M7 R6; M8 E1, E3 and E4; M9 F1 and F2; M10 A4; M12 B1, U2, D1, D2, F1 and W1. M7 R5, an export read by Thunderbird, was [played by a script](m7.md#3-another-client-thunderbird). They stay in the records for whoever is curious.

## What only the owner can decide

- **When NymphMist is announced.** The branch is merged into `main` then, not before; so wait Dependabot, which [works on the default branch](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference), the page that documents the preferences ([`docs/development/ns`](../ns/index.md)), to be published from there, and the updates of the images by pull requests.
- **What comes after**: ["Later"](../spec/10-milestones.md#later) gives an opinion on each candidate, for the owner to contradict.
- **When 0.1.0 is published.** The [candidate](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/tag/v0.1.0-rc.1) is out, and went from the tag to a sign-in without a hitch ([packaging](packaging.md)). What it awaits is somebody who tries it.

## Where the answers go

| Steps of 28 December | Of 31 December | Of 1 January | The same day | That evening | The last ones | Record |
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
