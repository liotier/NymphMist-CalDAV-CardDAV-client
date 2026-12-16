# Material for manual tests

Data for the tests that a person runs by hand, with clients that CI cannot drive. Each folder belongs to a protocol in `docs/acceptance/`, which says how to use it. Names, addresses and identifiers are invented, as in `test/fixtures/`; the `.vcf` files keep their CRLF line endings (`.gitattributes`).

| Folder | Protocol | Content |
|---|---|---|
| `m4/` | [M4 acceptance](../../docs/acceptance/m4.md), section 3 | Three address books, one per group model of R-DATA-12: Apple's group cards in vCard 3.0, categories, `KIND:group` in vCard 4.0 |

A unit test reads each address book and checks the group it starts with (`packages/core/test/contacts/directory.test.ts`).
