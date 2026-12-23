# 0017 - UID of new vCards: a bare UUID, declared as text in 4.0

- Status: Accepted
- Date: 2026-12-23

## Context

R-DATA-5 gives new objects a UUID, without saying how a vCard writes it. In vCard 3.0 a UID is text ([RFC 2426 section 3.6.7](https://www.rfc-editor.org/rfc/rfc2426#section-3.6.7)). In vCard 4.0 it is a URI unless `VALUE=text` says otherwise, and "free-form text MAY also be used" ([RFC 6350 section 6.7.6](https://www.rfc-editor.org/rfc/rfc6350#section-6.7.6)). NymphMist wrote `UID:<uuid>` in 3.0 and `UID:urn:uuid:<uuid>`, the form of the RFC's examples, in 4.0.

The M4 manual acceptance ([record](../acceptance/m4.md), 3.5) showed that two of the three clients tried cannot edit a 4.0 card of that form on Radicale. A PUT must not change the UID of the resource it replaces ([RFC 6352 section 6.3.2.1](https://www.rfc-editor.org/rfc/rfc6352#section-6.3.2.1), `no-uid-conflict`), and Radicale 3.9.3 compares the two character by character. CardBook 121.6 removes the `urn:uuid:` prefix from every UID it reads, unless an option of the address book says otherwise; DAVx5 4.5.22 receives the same 409, presumably for the same reason. CardBook shows an error; DAVx5 discards the user's edit without a word.

Options:

- **`UID:urn:uuid:<uuid>`.** Valid, the default type, and character for character what `MEMBER` holds in a group card. Edits by those clients are refused, or lost.
- **`UID;VALUE=text:<uuid>`.** Valid. A client that writes the UID back without prefix, with or without the parameter, writes the same value. `MEMBER`, which must be a URI ([section 6.6.5](https://www.rfc-editor.org/rfc/rfc6350#section-6.6.5)), then differs from the UID by the prefix: a client that compares the two literally does not find the member.
- **`UID:<uuid>` in 4.0.** Not valid, a UUID alone being no URI, and no better than the previous one.

## Decision

New vCards, contacts and group cards alike, carry the bare UUID: `UID:<uuid>` in 3.0, `UID;VALUE=text:<uuid>` in 4.0. Group members are still named `urn:uuid:<uuid>` (R-DATA-12). Decided by the owner on 2026-12-23.

Reasons: an edit lost on the telephone is worse than a member not shown, and likelier. The difference between UID and member already exists in every Apple group (a bare UID, `X-ADDRESSBOOKSERVER-MEMBER:urn:uuid:...`), so that a client that reads those handles it.

## Consequences

- The UID of an existing card is never changed (R-DATA-5): cards that other clients, or NymphMist before this decision, wrote with `urn:uuid:` keep it, and stay out of reach of the clients above on a server that checks the UID.
- The UID NymphMist reads is compared without its prefix and without case, as before (R-DATA-12).
- The integration tests check, on every server of the matrix, that a contact and a group card created in 4.0 accept an edit that writes the UID back bare; and, on Radicale, that a UID that lost its prefix is refused, so that a change of that behaviour is noticed.
