# NymphMist and Radicale with Docker Compose

Three containers, started with one command: `web`, NymphMist built from this repository and served by [Caddy](https://caddyserver.com/) with the reference configuration, `radicale`, the [image published by the Radicale project](https://github.com/Kozea/Radicale/pkgs/container/radicale), and `feeds`, the [feed fetcher](../README.md#optional---subscriptions-to-published-calendars), which fetches the published calendars that people subscribe to. It is the deployment of [`../README.md`](../README.md), with the same principles: one origin for the application and the DAV server, the security headers on every response, no browser password dialog, nothing kept on the server but the address books and calendars. Without settings, it runs as a trial on your own machine; four settings make it a public host with certificates obtained by Caddy.

```
                    +--------------- web (Caddy) ----------------+
browsers  --------> | /       -> NymphMist (static files)        |
                    | /dav/   -> radicale:5232, X-Script-Name    |      +-- radicale --+
                    |                                            | ---> | port 5232,   |
native    --------> | /       -> radicale:5232 (DAV host)        |      | not published|
clients             |                                            |      +--- feeds ----+
                    | /feeds/ -> feeds:8090, for users only      | ---> | port 8090,   | ---> published
                    +--------------------------------------------+      | not published|      calendars
                                                                        +--------------+
```

| File | Purpose |
|---|---|
| [`compose.yaml`](compose.yaml) | The three services, their volumes, their published ports and their restrictions |
| [`Dockerfile`](Dockerfile) | The `web` and `feeds` images: builds the application and the feed fetcher with Node.js 22, then puts the first in Caddy 2.11.9 with the Caddyfile below, the second in an image of Node.js alone |
| [`caddyfile.sh`](caddyfile.sh) | Derives the image's Caddyfile from [`../caddy/Caddyfile`](../caddy/Caddyfile) at each build: the two host names become settings, the addresses of Radicale and of the feed fetcher become the services `radicale` and `feeds`; it fails rather than guess if the reference changes |
| [`radicale/config`](radicale/config) | Radicale's configuration: accounts in an htpasswd file, each person reaching only their own collections |
| `radicale/users` | The accounts, which you create; never in the repository |

The stack is tested at every change of the repository: CI builds it, starts it as step 3 describes, then checks it from outside with [`test/compose/smoke.sh`](../../test/compose/smoke.sh) - the headers, discovery, `/dav/` without a browser dialog, an address book and a contact written through `/dav/` and read back on the native clients' host - and checks again that the contact is still there after the stack was taken down and started again. By hand, on your own stack, run it twice, the second time with `persisted`: the first run leaves an address book, "Compose smoke test", which the second one deletes.

## Before you start

- Docker Engine 25 or later with the Compose plugin (`docker compose version` answers); the stack is tested with Docker Engine 28 (CI) and 29 on Linux.
- This repository: the `web` image is built from it, and no image is published.
- For a public host: a machine reachable from the Internet on ports 80 and 443 (TCP, and UDP for HTTP/3), and two host names pointing at it, one for the application, one for native clients (`nymphmist.example.org` and `dav.example.org` below).

## Step 1 - Get the files

```bash
git clone https://github.com/liotier/NymphMist-CalDAV-CardDAV-client.git
```

```bash
cd NymphMist-CalDAV-CardDAV-client/deploy/compose
```

Every command below runs in this folder.

## Step 2 - Create the accounts

There is no default account. Create the file of accounts:

```bash
touch radicale/users
```

Then, for each person, have `htpasswd` (included in the Radicale image) hash a password with bcrypt, here for `alice`:

```bash
docker compose run --rm --no-deps --entrypoint htpasswd radicale -nB alice
```

Type the password twice; the command then prints a line such as `alice:$2y$05$...`. Add that line to `radicale/users` with a text editor, one line per person. Radicale reads the file again when it changes: adding or removing a person later needs no restart.

The file must be readable by Radicale's user in the container, whose user ID is 1000. If `id -u` prints 1000, keep the file to yourself with `chmod 600 radicale/users`; otherwise, make it readable with `chmod 644 radicale/users`.

## Step 3 - Try it on this machine

```bash
docker compose up --build --detach
```

The first start builds the application, which takes about a minute. Then:

- the application is at `http://localhost:8080/`: sign in with an account of step 2;
- Radicale, for native clients on this machine (Thunderbird, for instance), is at `http://localhost:8081/`;
- Radicale's own web interface, at `http://localhost:8081/.web/`, creates address books and calendars and imports `.vcf` and `.ics` files, which NymphMist cannot do yet.

Both ports listen on the loopback interface only: no other machine reaches them. `http://localhost` is a [secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts) for browsers, so the application works there without HTTPS.

`docker compose down` stops the stack; the data stay in the `radicale-data` volume until you remove it (`docker compose down --volumes`).

## Step 4 - Serve it on a public host

Create a file named `.env` next to `compose.yaml`:

```
NYMPHMIST_ADDRESS=nymphmist.example.org
DAV_ADDRESS=dav.example.org
PUBLISH_HTTP=80
PUBLISH_HTTPS=443
```

| Setting | Default | Meaning |
|---|---|---|
| `NYMPHMIST_ADDRESS` | `http://localhost` | The application's address. A bare host name makes Caddy obtain a certificate for it and redirect HTTP to HTTPS ([automatic HTTPS](https://caddyserver.com/docs/automatic-https)) |
| `DAV_ADDRESS` | `http://localhost:8081` | Radicale's address for native clients. Leave it unset if they reach Radicale another way: it then answers only on the server itself |
| `PUBLISH_HTTP`, `PUBLISH_HTTPS` | `127.0.0.1:8080`, `127.0.0.1:8443` | Where the host publishes the container's ports 80 and 443: `80` and `443` publish them on every interface |
| `PUBLISH_DAV` | `127.0.0.1:8081` | Where the host publishes the native clients' port of the trial |
| `FEEDS_ALLOW_HTTP` | `false` | `true` to let people subscribe to calendars published over plain HTTP too |
| `FEEDS_TRUSTED_ORIGINS` | none | Origins of your own network whose calendars people may subscribe to, such as `http://cloud.home.arpa`: the feed fetcher otherwise reaches the public Internet only |

Then start, or restart, the stack:

```bash
docker compose up --build --detach
```

Caddy obtains the certificates at its first start; `docker compose logs web` shows how it goes. Check the result with the commands of [step 5 of the deployment guide](../README.md#step-5---check), then open `https://nymphmist.example.org/`. Native clients use `https://dav.example.org/`.

If another web server already holds ports 80 and 443 on the machine, follow [`../caddy/`](../caddy/README.md) or [`../nginx/`](../nginx/README.md) instead, which add NymphMist to it.

## Step 5 - Configure the application (optional)

The image carries settings that suit this stack: Radicale under `/dav/`, the feed fetcher under `/feeds/`, and map links to OpenStreetMap. To change them, copy them here from the running stack:

```bash
docker compose cp web:/srv/nymphmist/config.json config.json
```

Edit it (every setting is described in [step 2 of the deployment guide](../README.md#step-2---configure-the-application)), remove the `#` before the `config.json` line of `compose.yaml`, and apply:

```bash
docker compose up --detach
```

## Updating

```bash
git pull
```

```bash
docker compose up --build --detach
```

The application is rebuilt from the new version; browsers pick it up at their next load. Radicale's version changes when `compose.yaml` names a new one, after the tests of this repository passed with it. `docker image prune` then removes the images no longer used.

## Backing up

The address books and calendars are in the `radicale-data` volume, the accounts in `radicale/users`. To copy the collections out of the running stack:

```bash
docker compose cp radicale:/var/lib/radicale/collections ./collections-backup
```

Caddy's certificates, in the `caddy-data` volume, are obtained again if lost.

## What the stack does for security

- No default account, and no account in the repository: Radicale refuses everyone until `radicale/users` names someone.
- Radicale publishes no port: Caddy, which sets `X-Script-Name` itself and removes any value a client sends, is the only way to it (R-SEC-30).
- The headers, the `/dav/` rules and the caching rules are those of the reference Caddyfile, derived at each build: a change to the reference reaches the stack at the next `docker compose up --build`.
- The feed fetcher, the only one to connect to addresses that people type, is on a network of its own, which Radicale is not on; it connects to the public Internet only, and answers the users of Radicale only ([specification 8.4](../../docs/spec/08-deployment.md)).
- The three containers run as unprivileged users, with a read-only file system, no Linux capability and `no-new-privileges`; the first two write only to their volumes and to `/tmp`, the feed fetcher nowhere.
- Without `.env`, every port listens on the loopback interface only.

## Messages in the logs

- **Radicale: "The built-in server is meant for local testing, not for production"**. Radicale 3.9 logs this when it runs its built-in HTTP server, and its 3.9.3 image contains no other ([`[server] type`](https://radicale.org/v3.html#configuration) `cheroot` or `hypercorn` need extras the image lacks); Radicale's [current Dockerfile](https://github.com/Kozea/Radicale/blob/master/Dockerfile) adds `cheroot`, which a later version of this stack can use. Here the built-in server receives only Caddy's requests, which carry at most 20 MB, while Caddy faces the network and handles TLS.
- **Radicale: "Failed to load htpasswd file '/etc/radicale/users'"**, and `web` does not start: `radicale/users` is missing (step 2).
- **Caddy, during the trial: "HTTP/2 skipped because it requires TLS"**: expected on `http://localhost`.
