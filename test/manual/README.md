# Material for manual tests

Data for the tests that a person runs by hand, with clients that CI cannot drive. `guide.sh` leads through those that await the owner, one step at a time, as [`for-the-owner.md`](../../docs/development/acceptance/for-the-owner.md) says them; it can be left and taken up again at any step. Each folder belongs to a protocol in `docs/development/acceptance/`, which says how to use it. Names, addresses and identifiers are invented, as in `test/fixtures/`; the `.vcf` files keep their CRLF line endings (`.gitattributes`).

| Folder | Protocol | Content |
|---|---|---|
| `m4/` | [M4 acceptance](../../docs/development/acceptance/m4.md), section 3 | Three address books, one per group model of R-DATA-12: Apple's group cards in vCard 3.0, categories, `KIND:group` in vCard 4.0; `m4.sh`, which starts the stack, seeds them, makes NymphMist's edits (`nymphmist.ts`) and checks the server after each step (`m4.ts`) |
| `m6/` | [M6 acceptance](../../docs/development/acceptance/m6.md), section 5 | `m6.sh`, on the stack of `m4/`: a calendar seeded as another client writes it, NymphMist's edits of events (`nymphmist.ts`), and the checks of the server after each step (`m6.ts`) |
| `clients/` | The results are in the records of [M10](../../docs/development/acceptance/m10.md), [M12](../../docs/development/acceptance/m12.md) and [M13](../../docs/development/acceptance/m13.md) | `clients.sh`, on the same stack: birthdays without a year, events with guests, two contacts to merge, as NymphMist writes them (`nymphmist.ts`), and what the server holds once another client has edited them (`clients.ts`) |
| `finger/` | [M6](../../docs/development/acceptance/m6.md), 5.5 | `finger.sh`, on the same stack, at the address of NymphMist for a phone: a witness in its page while it runs (`witness.ts`), which tells whether the browser asks for the page, and what it does with a finger on the calendar |

**Begin with fresh tabs.** Close every tab of NymphMist, on every device of the test, then open a new one: a tab that stayed open runs the program of the day it was opened, whatever the server has since, and a telephone keeps its tabs for weeks. The version stands at the bottom of the page, beside "Source code", but it only changes with a release: between two of them, closing the tabs is the only way to be sure. A gesture that had been corrected thus most likely went on failing, for a day and through several rounds of questions ([M6, 5.5](../../docs/development/acceptance/m6.md#55-results)).

After each `git pull`, run `m4.sh up` or `m6.sh up` again: the stack is otherwise still made of the former version, and the other commands refuse to run on it. `guide.sh` does so by itself. When a client cannot connect, `status` says what answers, at which addresses, and who reached Radicale.

A unit test reads each address book and checks the group it starts with (`packages/core/test/contacts/directory.test.ts`).
