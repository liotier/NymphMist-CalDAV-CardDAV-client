# NymphMist in containers

One image, NymphMist served by [Caddy](https://caddyserver.com/) with the reference configuration, and two stacks around it. Each is one file that needs no other, for Docker Compose or for [Portainer](#with-portainer):

| You have | File | What runs |
|---|---|---|
| Nothing yet, or you want to try | [`compose.yaml`](compose.yaml) | NymphMist, and Radicale from the [image published by the Radicale project](https://github.com/Kozea/Radicale/pkgs/container/radicale): [below](#nymphmist-with-radicale) |
| A Radicale in a container, and a web server in front of your containers | [`compose-alone.yaml`](compose-alone.yaml) | NymphMist only: [further down](#nymphmist-alone) |

A Radicale without a container, and a web server beside it, need no container for NymphMist either: see the [deployment guide](../README.md).

```
                    +----------- web (Caddy and NymphMist) -----------+
browsers  --------> | /       -> NymphMist (static files)             |
                    | /dav/   -> radicale:5232, X-Script-Name         |      +-- radicale --+
                    |                                                 | ---> | port 5232,   |
native    --------> | /       -> radicale:5232 (DAV host)             |      | not published|
clients             +-------------------------------------------------+      +--------------+
```

The principles are those of the [deployment guide](../README.md#principles): one origin for the application and the DAV server, the security headers on every response, no browser password dialog, nothing kept on the server but the address books and calendars.

> **Until 0.1.0 is released**, the addresses of this page, which are those of the latest version, lead nowhere. Take the file of the stack from the page of a [candidate](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases) instead, and write its number in a file named `.env` beside it, such as `NYMPHMIST_VERSION=0.1.0-rc.1`; or build the image [from the source](#from-the-source).

You need Docker Engine 25 or later, with the Compose plugin (`docker compose version` answers).

## NymphMist with Radicale

### Start it

In a folder of its own:

```bash
curl -fLO https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/latest/download/compose.yaml
```

```bash
docker compose up --detach --wait
```

### Create the accounts

Nobody has one at first. For each person, here `alice`, this asks for a password, twice:

```bash
docker compose exec radicale htpasswd -B /var/lib/radicale/users alice
```

The same command changes a password, and with `-D` in place of `-B` it removes an account; the collections of that person stay. Radicale takes each change into account at once. The passwords are stored hashed with bcrypt.

Then:

- the application is at `http://localhost:8080/`;
- Radicale, for native clients on this machine (Thunderbird, for instance), is at `http://localhost:8081/`;
- Radicale's own web interface is at `http://localhost:8081/.web/`, and only there; NymphMist creates address books and calendars, and imports `.vcf` and `.ics` files, by itself.

These ports listen on the loopback interface only: no other machine reaches them. `http://localhost` is a [secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts) for browsers, so the application works there without HTTPS.

`docker compose down` stops the stack; the data stay in the `radicale-data` volume until you remove it (`docker compose down --volumes`).

### Serve it on a public host

You need a machine reachable from the Internet on ports 80 and 443 (TCP, and UDP for HTTP/3), and two host names that lead to it: one for the application, one for native clients. Create a file named `.env` next to `compose.yaml`:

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
| `NYMPHMIST_VERSION` | `latest` | The [version](../../CHANGELOG.md) to run: `latest` is the last one released, `0.1.0` stays what it is |

Then start, or restart, the stack:

```bash
docker compose up --detach --wait
```

Caddy obtains the certificates at its first start; `docker compose logs web` shows how it goes. Check the result with the commands of [step 5 of the deployment guide](../README.md#step-5---check), then open `https://nymphmist.example.org/`. Native clients use `https://dav.example.org/`.

If another web server already holds ports 80 and 443 on the machine, leave the four settings out and have it pass two host names on, as for [NymphMist alone](#behind-your-web-server): one to `127.0.0.1:8080`, the other to `127.0.0.1:8081`. Two settings are then needed, for the trial answers to the name `localhost` only: `NYMPHMIST_ADDRESS=http://` and `DAV_ADDRESS=http://:8081`.

## NymphMist alone

For a Radicale that runs in a container already. NymphMist joins its network, hence needs to know two things:

- **the network**: `docker network ls` lists them; a stack named `radicale` usually has one named `radicale_default`;
- **the address of Radicale there**: the name of its service or of its container, and the port it listens on, 5232 unless you changed it. It need not be published.

Put them in a file named `.env`, in a folder of its own:

```
DAV_NETWORK=radicale_default
RADICALE_ADDRESS=radicale:5232
```

and start NymphMist there:

```bash
curl -fL -o compose.yaml https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/latest/download/compose-alone.yaml
```

```bash
docker compose up --detach --wait
```

Open `http://localhost:8080/` and sign in with an account of Radicale. Radicale needs no change: NymphMist tells it at each request that it is seen under `/dav/`, and its other clients go on as before. Its web interface is not served under `/dav/`, where it would run with the rights of the application: keep the address that it has.

| Setting | Default | Meaning |
|---|---|---|
| `DAV_NETWORK` | none | The Docker network that Radicale is on |
| `RADICALE_ADDRESS` | `radicale:5232` | Its name there, and its port |
| `PUBLISH_HTTP` | `127.0.0.1:8080` | Where the host publishes NymphMist, in plain HTTP |
| `NYMPHMIST_VERSION` | `latest` | The [version](../../CHANGELOG.md) to run |

A Radicale on the machine itself or on another one works too: remove the `networks` block at the end of the file, and give the address in `RADICALE_ADDRESS`, such as `192.0.2.10:5232`. It must be that of Radicale itself: a web server in front of it may remove the header that tells it where it is mounted. Other DAV servers do not take that header; for Baïkal, use the [nginx configuration](../nginx/README.md#other-dav-servers).

### Behind your web server

Anywhere but on `http://localhost`, browsers want HTTPS, which the web server in front of your containers gives: have it pass a host name on to `127.0.0.1:8080`, or to port 80 of the container when it shares a network with it. There is nothing more to configure there: the security headers, the caching rules and `/dav/` come from the image, and the headers that such a server adds (`X-Forwarded-For` and the like) do no harm. Three things to verify:

- it lets the methods of WebDAV through (`PROPFIND`, `REPORT`, `MKCOL`, `MKCALENDAR`, `PROPPATCH`, `MOVE`);
- it accepts requests of 20 MB, which an import of photographs may need (with nginx, `client_max_body_size 20m;`);
- it asks for no password of its own in front of `/dav/`.

## With Portainer

Both files are made to be pasted. In "Stacks", "Add stack", "Web editor": paste the file, add the settings of the tables above under "Environment variables" if you need any, and deploy.

For the first account, open the console of the `radicale` container ("Containers", then ">_", command `/bin/sh`) and type `htpasswd -B /var/lib/radicale/users alice`.

To update, "Pull and redeploy" in the stack.

## Settings of the application

The image carries the default settings, which suit both stacks: Radicale under `/dav/`, and map links to OpenStreetMap. To change them, save [the default file](../../apps/web/public/config.json) as `config.json` on the server, edit it (every setting is described in [step 2 of the deployment guide](../README.md#step-2---configure-the-application)), then remove the `#` before the `config.json` line of the stack and give the full path of your file there. `docker compose up --detach` applies it.

## Updating

```bash
docker compose pull
```

```bash
docker compose up --detach --wait
```

The image holds the application and the configuration of its web server, which therefore always fit each other. Read the [change log](../../CHANGELOG.md) all the same; what an administrator has to do is said first. Browsers pick the new version up when the page is loaded: a tab that stays open goes on with the former one, and one left at the sign-in form asks to be reloaded.

Radicale's version is written in `compose.yaml`, which names the one that the tests of this repository passed with: fetch that file again to follow it. `docker image prune` removes the images no longer used.

## Backing up

The address books, the calendars and the accounts are in the `radicale-data` volume. To copy them out of the running stack:

```bash
docker compose cp radicale:/var/lib/radicale ./radicale-backup
```

Caddy's certificates, in the `caddy-data` volume, are obtained again if lost.

## From the source

With this repository in hand, [`compose-source.yaml`](compose-source.yaml), added to either stack, builds the image instead of fetching it. In `deploy/compose/`:

```bash
docker compose -f compose.yaml -f compose-source.yaml up --build --detach --wait
```

The [`Dockerfile`](Dockerfile) builds the application in the official image of Node.js, then puts it in that of Caddy. [`caddyfile.sh`](caddyfile.sh) derives its configuration from [`../caddy/Caddyfile`](../caddy/Caddyfile): the two host names and Radicale's address become settings, and it fails rather than guess if the reference changes.

## What the image holds

[Caddy](https://hub.docker.com/_/caddy), from its official image, which is based on Alpine Linux, and the files of NymphMist. Two lists say what that amounts to, for whoever follows the flaws of each component:

- for Caddy and Alpine Linux, the one that Docker publishes with that image, in [SPDX](https://spdx.dev/) format. The last `FROM` line of the [`Dockerfile`](Dockerfile) names the image; for Caddy 2.11.9, for instance:

  ```bash
  docker buildx imagetools inspect caddy:2.11.9-alpine --format '{{ json .SBOM }}'
  ```

- for NymphMist, `sbom.json` in the [archive of the same version](../README.md#step-1---get-the-application).

From 0.1.0 on, a signed [statement](https://docs.github.com/en/actions/concepts/security/artifact-attestations) says which commit and which workflow made the image. GitHub's [command-line tool](https://cli.github.com/) verifies it, once signed in:

```bash
gh attestation verify oci://ghcr.io/liotier/nymphmist:latest --repo liotier/NymphMist-CalDAV-CardDAV-client
```

## How it is tested

At every change, CI builds the image for amd64 and arm64, starts both stacks by the commands of this page, and checks them from outside ([`test/deploy/`](../../test/deploy/)): the headers, discovery, `/dav/` without a browser dialog, an address book and a contact written through `/dav/` and read back by the address of native clients, a sign-in in a browser; then again after the stack was taken down and started again. It also pastes the first one into Portainer Community Edition, through its programming interface. The image that is published is the one that passed.

[`test/deploy/smoke.sh`](../../test/deploy/smoke.sh) does the same by hand on your own stack; run it twice, the second time with `persisted`: the first run leaves an address book, "Compose smoke test", which the second one deletes.

## What the stacks do for security

- No default account: Radicale refuses everyone until you create one.
- Radicale publishes no port: Caddy, which sets `X-Script-Name` itself and removes any value a client sends, is the only way to it (R-SEC-30).
- The headers, the `/dav/` rules and the caching rules are those of the reference Caddyfile, derived at each build.
- The containers run as unprivileged users, with a read-only file system, no Linux capability and `no-new-privileges`; they write only to their volumes and to `/tmp`.
- Without settings, every port listens on the loopback interface only.

## Messages in the logs

- **Radicale, at its first start: "Storage location ... does not exist, creating now"**: expected, its volume is empty.
- **Caddy, during the trial: "HTTP/2 skipped because it requires TLS"**: expected on `http://localhost`.
