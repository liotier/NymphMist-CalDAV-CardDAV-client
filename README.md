# NymphMist

A standards-first CalDAV and CardDAV web client: your calendars and address books, in any modern browser, on the DAV server you already run. The DAV server holds all the data - NymphMist has none: NymphMist is just a pass-through.

NymphMist is a client and nothing else. It brings no server, no mail, no notes, no office suite. Point it at a standards-compliant DAV server (Radicale, Baïkal, Nextcloud, DAViCal...) and it gives you a calendar and a contacts application running entirely in the browser - for the many people whose only window on the outside world, at work or elsewhere, is a managed web browser.

![A month in NymphMist: the events of several calendars, each in its colour](website/pictures/month.webp)

## Quickstart

Static files on any web server, ideally on the same origin as the DAV server: a reverse proxy serves the application and exposes the DAV server under a path of the same host. No database, no daemon, no account of its own.

### Try it, with Docker

NymphMist behind [Caddy](https://caddyserver.com/), and [Radicale](https://radicale.org/), on your own machine and for it alone:

```bash
git clone https://github.com/liotier/NymphMist-CalDAV-CardDAV-client.git
cd NymphMist-CalDAV-CardDAV-client/deploy/compose
docker compose -f compose.yaml -f compose-source.yaml up --build --detach --wait
docker compose exec -T radicale htpasswd -bB /var/lib/radicale/users alice wonderland
```

Open `http://localhost:8080/` and sign in as `alice`, with the password `wonderland`. `docker compose down --volumes` leaves nothing behind.

### Add it to the DAV server you have

With Caddy as the web server, one file is the whole configuration, and Caddy obtains the certificates itself. This recipe expects Radicale on the same machine, on port 5232, its default, and two names that lead to that machine: `nymphmist.YOUR.DOMAIN` and `dav.YOUR.DOMAIN`. Write your own domain in place of `YOUR.DOMAIN`:

```bash
git clone https://github.com/liotier/NymphMist-CalDAV-CardDAV-client.git
cd NymphMist-CalDAV-CardDAV-client
npm ci && npm run build
sudo mkdir -p /srv/nymphmist && sudo cp -r apps/web/dist/. /srv/nymphmist/
sed 's/example\.org/YOUR.DOMAIN/' deploy/caddy/Caddyfile | sudo tee -a /etc/caddy/Caddyfile > /dev/null
caddy reload --config /etc/caddy/Caddyfile
```

Caddy then serves two sites:

- `https://nymphmist.YOUR.DOMAIN/` is NymphMist. People sign in with the accounts that they have in Radicale.
- `https://dav.YOUR.DOMAIN/` is Radicale itself, for telephones and desktop programs. NymphMist does not need it. If yours are already connected to Radicale, they go on as before, at the address that they have, and this site is superfluous: delete it from `/etc/caddy/Caddyfile`, where it is the last block, from `dav.YOUR.DOMAIN {` to the end, and reload Caddy.

The build needs Node.js 22.13 or later, until releases are published, and can be done on another machine.

If nginx already serves ports 80 and 443 on that machine, do without Caddy and use the [nginx configuration](deploy/nginx/README.md). For a server other than Radicale, see [what differs](deploy/nginx/README.md#other-dav-servers). [Updating](deploy/README.md#updating) is building and copying again.

### From there

| | |
|---|---|
| [Deployment guide](deploy/README.md) | Step by step, with the reasons, the checks and the updates |
| [Caddy](deploy/caddy/README.md), [nginx](deploy/nginx/README.md), [Docker Compose](deploy/compose/README.md) | The configurations, tested at every change, and how to put each on a public host |
| [Baïkal and other servers](deploy/nginx/README.md#other-dav-servers) | What differs from Radicale |
| [Settings](deploy/README.md#step-2---configure-the-application) | `config.json`: title, language, map links, limits |
| [Application and DAV server on different hosts](deploy/README.md#other-setups) | Possible, with CORS; what it costs |

## Features

- **Calendar**: month, several weeks, week, day and agenda; events drawn and moved by mouse, finger or keyboard; recurrences and their exceptions, time zones, reminders, birthdays; search; printing.
- **Contacts**: vCard 3.0 and 4.0, photos, groups, several address books; what Apple, Android and Evolution add is shown and preserved; several contacts moved, grouped or deleted at once; duplicates found, and merged one pair at a time once you have seen the result.
- **People**: invited from the address book, by a group or by an address, and told by a server that schedules, otherwise by you, with a message and an invitation to attach to it; the busy times of those who share them, and one's own free times as text for a message. The card of whoever is in an event is two clicks away, and so are the events that you share with a contact.
- **Files**: import and export of `.ics` and `.vcf`, single items or whole collections.
- **Signing in** with a user name and a password: calendars and address books are discovered.
- **Nothing overwritten by surprise**: your telephone, another program or another person may change an event or a contact while you are editing it. NymphMist notices when you save: changes to different fields are combined, and where the same field was changed twice, you see both values and choose.
- **Undo**: the last change to an event or a contact can be taken back.
- **Everywhere**: wide or narrow screens, eighteen languages, the keyboard alone if you like, with one key for each common action; [what was done for accessibility](ACCESSIBILITY.md), and what is not known of it; what was loaded stays readable without the network.

Tasks are deliberately out of scope - but never damaged.

## Principles

- **Client only, best of breed.** NymphMist talks to your DAV server; it does not replace it and does not grow into a groupware suite.
- **Standards first.** IETF standards for data and protocols (iCalendar, vCard, WebDAV, CalDAV, CardDAV); W3C, WHATWG and TC39 standards for the platform. Firefox is the reference browser and no engine-specific feature is used. Real-world dialects are handled where they must be, and documented.
- **Never lose data.** What NymphMist does not edit, it does not touch. Properties it does not understand survive every edit. Tasks and journal entries stored next to events are never damaged.
- **No state on the server.** Credentials stay in the browser; authentication and permissions belong to the DAV server. Several users of the same DAV server need nothing more than that server.
- **Safe with hostile input.** Every byte coming from a server, a shared calendar, an invitation or an imported file is treated as untrusted.
- **Embeddable.** A headless core (protocol, synchronisation, data model) and standard Web Components, so that other applications - a mail client, for instance - can embed calendar and contact views ([how](packages/elements/README.md)).

## Status

A first candidate, [0.1.0-rc.1](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/tag/v0.1.0-rc.1), is there to be tried, as an archive and as an image: [how to try it](docs/trial.md), and what to report. The interface may still change until 0.1.0. It works, and every change is tested in Firefox and Chromium, in front of Radicale and Baïkal; Safari is not supported.

## Looking further

How to use it: the [user guide](docs/README.md), which is also [on the web](https://liotier.github.io/NymphMist-CalDAV-CardDAV-client/documentation/). How it is made, and why: the [development documents](docs/development/README.md), which hold the specification, the decisions and the evidence. To embed the calendar or the contacts in an application of your own: the [elements](packages/elements/README.md). To change NymphMist: [CONTRIBUTING.md](CONTRIBUTING.md). To report a vulnerability: [SECURITY.md](SECURITY.md).

## Heritage

NymphMist is a new code base. Its specification draws on a study of [InfCloud](https://inf-it.com/open-source/clients/infcloud/) 0.13.1 (Inf-IT, AGPL-3.0, dormant since 2015), whose protocol handling, feature set and knowledge of server quirks informed this work, and on the clients and libraries surveyed in [`docs/development/research/`](docs/development/research/).

## Licence

[GNU Affero General Public License](LICENSE), version 3 or (at your option) any later version ([ADR 0012](docs/development/decisions/0012-licence.md)). If you run a modified NymphMist for other people, the AGPL requires that you offer them its source code; the application displays a link to it.
