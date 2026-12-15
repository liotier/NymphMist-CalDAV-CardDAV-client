# 0016 - vCard version asked of the server

- Status: Accepted
- Date: 2026-12-15

## Context

R-DATA-10 asked to write an existing contact "in its own version" and to create contacts in 4.0 where the address book's `supported-address-data` advertises it. It assumed that a server returns a contact in the version it was stored in. The M4a integration tests showed that this does not hold on Baïkal 0.13.0 (SabreDAV): a contact stored in vCard 4.0 is returned in 3.0 when the client asks for no version, so that a contact created in 4.0 is read back, and stored in the cache, in 3.0. Radicale 3.9.3 returns every contact as stored, and advertises 3.0 only.

CardDAV lets the client ask for a media type and version: the `content-type` and `version` attributes of `address-data` in a report ([RFC 6352 section 10.4](https://www.rfc-editor.org/rfc/rfc6352#section-10.4)), and `Accept` on `GET`, which SabreDAV reads the same way. A server that converts returns every contact in the version asked for: a contact stored in that version as stored, the others converted. No request returns each contact in its stored version from such a server.

Options:

- **Ask for nothing.** SabreDAV returns 3.0. Contacts written by 4.0 clients (DAVx5 where the server offers 4.0, Thunderbird) reach NymphMist converted, and an edit stores the conversion: the contact changes version on the server, and the 4.0 client then reads a conversion back.
- **Ask for 4.0 where advertised.** Contacts written by 4.0 clients reach NymphMist as stored; those written by 3.0 clients (Apple Contacts, Evolution, InfCloud) reach it converted, and an edit stores them in 4.0.
- **Ask per contact.** Impossible: the stored version cannot be learnt from a server that converts.

## Decision

Ask for vCard 4.0 wherever the address book advertises it, in `addressbook-multiget` and on every `GET`; ask for nothing elsewhere. Decided in M4b by the implementer, after the Baïkal finding; open to review by the owner.

Reasons: a contact NymphMist creates in 4.0 (R-DATA-10) must be read back as created, or the read after the write (R-PROTO-32) would store a conversion of NymphMist's own text; 4.0 is the current standard, and it is the version of the clients that write 4.0 when the server offers it; on a server that does not convert, asking changes nothing.

## Consequences

- R-DATA-10 reads: an existing contact is written in the version it was read in. On a server that converts, that version is the one asked for, and a contact stored in the other version changes version when the user edits it; NymphMist never writes a contact the user did not edit (R-PROTO-37).
- The version asked for is part of what the cache holds. A server that starts or stops advertising 4.0 keeps the same entity tags, so the cache would keep texts in the former version until they change; NymphMist has no deployed cache yet, and the case is left open until one exists.
- The integration tests check, on every server of the matrix, that a contact is read in the version the address book advertises and that a server that converts converts (3.8).
