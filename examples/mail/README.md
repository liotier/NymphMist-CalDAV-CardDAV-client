# A mail client in one page

An example of a host for the [elements](../../packages/elements/README.md) of NymphMist: a page of its own look, with a message to write, which takes its addresses and its calendar from them.

What it shows:

- **No password in the page.** `server.mjs` stands for the server of the mail client: it knows the user, and passes the requests for `/dav/` on with their password. The page signs in with a name alone.
- **The host writes the messages.** A click on an address, in a contact or in an event, dispatches `nm-compose-mail`; the page cancels it, and fills the message instead of following the link.
- **The parts that one wants.** The list of contacts and the contact stand in the page beside a search field that belongs to it; the calendar is whole.
- **The look of the host.** Its font, its colours and its square corners reach the elements; its rules for buttons do not.

It sends nothing. To try it on the account of a server:

```bash
NM_DAV=http://localhost:8080 NM_USER=alice NM_PASSWORD=... npm run example
```

then open `http://localhost:8090/`. It listens on this machine alone: whoever reaches it acts as its user.
