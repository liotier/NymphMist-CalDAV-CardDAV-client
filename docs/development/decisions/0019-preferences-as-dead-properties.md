# 0019 - Preferences: one dead property of the principal for each setting

- Status: Accepted
- Date: 2026-12-24

## Context

R-PROTO-50 kept the user's preferences on the DAV server, as "a dead property" of the principal; where the server refuses it, in "a dedicated hidden collection"; else on the browser. Written before any code, it left three questions open.

**One property or several ?** Two browsers of the same user change different settings, possibly at the same time, possibly in different versions of the application. A single property that holds everything, a JSON document for instance, must be read, merged and written back: WebDAV has no condition on the value of a property, so that the later of two writers erases what the other changed in between; and a version that rewrites the document must carry over the settings it does not know. `PROPPATCH` ([RFC 4918 section 9.2](https://www.rfc-editor.org/rfc/rfc4918#section-9.2)) sets and removes properties by name: with one property for each setting, neither problem exists.

**What value ?** Radicale keeps the text of a dead property and drops the elements inside it. The value is therefore text.

**Is the hidden collection of any use ?** A collection that is neither a calendar nor an address book would be ignored by the other clients. Radicale 3.9.3 with its default rights refuses to create one in the home of an account (403), and so does Baïkal; the integration tests check both. What servers accept there are calendars and address books, which every other client of the user would list.

## Decision

- Each setting is a dead property of its own on the principal, in the namespace of the project, with a text value. The names and values are documented at the address of the namespace ([docs/development/ns](../ns/index.md)). A setting at its default has no property.
- The preferences are read with the principal at sign-in, in the request that is sent anyway, and written one by one as they change.
- There is no hidden collection. A server that refuses the properties leaves the preferences on the browser, and the interface says so.
- The browser remembers the texts on which it and the server last agreed. At sign-in, a setting that differs from them on the browser was changed there and could not be written: it wins, and is written after the first refresh. Any other setting has the server's value.
- The first settings of an account are read back once written. A server that accepted them without keeping them counts as one that refuses.

## Consequences

- Two browsers that change different settings never undo each other; for the same setting, the last to change it wins.
- A browser that stays signed in takes what another one changed at its next sign-in, a reload included, not before: a view that changes on its own while one reads it would be worse than a delay.
- A later version may add settings freely. It must not change the meaning of a value; a setting whose values change gets a new name.
- Each change of a setting is one small request, the choice of a view included. Changes made while one is being written go together in the next.
- The namespace page is a page of the website ([ADR 0021](0021-website.md)), which the owner enables; nothing depends on it.
