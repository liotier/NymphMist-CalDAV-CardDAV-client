# Try NymphMist 0.1.0-rc.1

[NymphMist](https://liotier.github.io/NymphMist-CalDAV-CardDAV-client/) shows and edits, in a browser, the calendars and contacts of a CalDAV and CardDAV server. This is the first candidate for version 0.1.0. Scripts install it by most of its guides at every change, and succeed. What they cannot tell is whether a person manages. If a guide loses you, the guide is at fault, and that is the most useful thing you can report.

## Before you begin

- **Browser**: a current Firefox, or one made from Chromium, such as Chrome or Edge. Safari, the iPhone and the iPad are not tested. They need [Safari 27.3](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes), of December 2026, or later: without the [functions for dates](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal) that it brought, the calendar stays empty.
- **Data**: NymphMist writes to the server that you connect it to. Use an account made for the trial. If you connect your own, back up the server first.
- **Skills**: every installation takes a command line. There is no demonstration site.

## Choose an installation

| You have | Install | Guide |
|---|---|---|
| No DAV server, or you only want to look | NymphMist and [Radicale](https://radicale.org/), a small DAV server, with Docker | [NymphMist with Radicale](../deploy/compose/README.md#nymphmist-with-radicale) |
| Radicale in a container | NymphMist alone, with Docker | [NymphMist alone](../deploy/compose/README.md#nymphmist-alone) |
| Radicale without a container | The archive, behind Caddy or nginx | [Caddy](../deploy/caddy/README.md), [nginx](../deploy/nginx/README.md) |
| Baïkal | The archive, behind nginx, with more to set by hand | [Other DAV servers](../deploy/nginx/README.md#other-dav-servers) |
| Nextcloud, DAViCal or another | Not tested by us: for those who like to find out | [Principles](../deploy/README.md#principles) |

If you hesitate, take the first: it touches nothing that you have, and one command removes it. If you run nginx, your trial is worth the most: that installation is the one that no script plays.

## Install the candidate

The download addresses in the guides are those of the latest release, and lead nowhere before 0.1.0. Use the commands below in their place; for everything else, the guides hold. The files are also on [the page of the candidate](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/tag/v0.1.0-rc.1).

Whichever you choose, you have the right version when the foot of the page says `Source code (0.1.0-rc.1)`.

### NymphMist and Radicale, with Docker

You need Docker Engine 25 or later, with the Compose plugin. In an empty folder:

```bash
curl -fLO https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/download/v0.1.0-rc.1/compose.yaml
echo 'NYMPHMIST_VERSION=0.1.0-rc.1' > .env
docker compose up --detach --wait
docker compose exec radicale htpasswd -B /var/lib/radicale/users alice
```

The last command asks for a password, twice. Open `http://localhost:8080/` and sign in as `alice`. Only the computer itself reaches this address; for a telephone, [serve it on a public host](../deploy/compose/README.md#serve-it-on-a-public-host).

To remove it, data included: `docker compose down --volumes`.

We test this on Linux only: not on Windows, nor on macOS.

### NymphMist alone, with Docker

In an empty folder:

```bash
curl -fL -o compose.yaml https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/download/v0.1.0-rc.1/compose-alone.yaml
```

Beside it, write a file named `.env`. The [guide](../deploy/compose/README.md#nymphmist-alone) says how to find the last two values:

```
NYMPHMIST_VERSION=0.1.0-rc.1
DAV_NETWORK=radicale_default
RADICALE_ADDRESS=radicale:5232
```

Then start it, and sign in at `http://localhost:8080/` with an account of your Radicale:

```bash
docker compose up --detach --wait
```

If the stack with Radicale runs on the same machine, remove it first: both have the same name and the same port.

### The archive, behind your web server

```bash
curl -fL https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/download/v0.1.0-rc.1/nymphmist.tar.gz | tar -xz
cd nymphmist-*/
sudo mkdir -p /srv/nymphmist && sudo cp -r site/. /srv/nymphmist/
```

Then set up the web server, from the same folder:

- with Caddy, go on from the fourth of the [five commands](../deploy/caddy/README.md#in-five-commands);
- with nginx, go on from step 2 of its [installation](../deploy/nginx/README.md#installation).

## What to try

An hour of ordinary use teaches us more than a list ticked to the end. Take what interests you:

1. **The installation.** Follow the guide without asking anyone. Write down the first place where you hesitated, even if you got through.
2. **The first minutes.** A new account is empty: create a calendar and an address book, add an event, move it, make it repeat, then change one occurrence. Open the [user guide](README.md) only when you are stuck, and tell us where that was.
3. **Your own files.** Import an `.ics` or `.vcf` file that another program exported. Is anything missing, or wrong ?
4. **Another program on the same account**, such as Thunderbird, or DAVx5 on Android. Change a contact there while you are editing it in NymphMist, and see what happens when you save. With the first installation, Thunderbird on the same computer finds Radicale at `http://localhost:8081/`.
5. **What you know and we do not.** Fifteen of the eighteen languages [have never been read by someone who speaks them](development/translations/README.md). Nobody who relies on a screen reader, a magnifier or voice control [has tried NymphMist](../ACCESSIBILITY.md#what-we-do-not-know).

When something fails, [the usual causes](troubleshooting.md) may save you time.

## What to report

[Open an issue on GitHub](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/issues/new/choose), one for each subject. It takes an account, and everybody can read it: leave out passwords, your host names, and the names, addresses and appointments of real people. If you have no account there, write to whoever sent you this page.

Say:

- the version, which stands at the foot of the page, and the installation that you chose;
- your system, your browser and its version, and your DAV server;
- what you did, what you saw, and what you expected;
- for an installation, the command that failed and what it answered, or the sentence of the guide that misled you.

Success is a report too: if nothing held you up, say so, with your system and your server. It tells us what we can promise.

Two cases apart:

- **Something stands in your way**, with a keyboard, a screen reader or otherwise: there is [a form for that](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/issues/new?template=accessibility.yml).
- **A matter of security**: say only that you have one, and wait to be told where to send the details.
