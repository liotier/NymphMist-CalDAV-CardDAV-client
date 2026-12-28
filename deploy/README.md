# Deploying NymphMist

NymphMist is a folder of static files. Deploying it means putting that folder on a web server that also exposes your DAV server, and sends a few security headers. This guide explains why the setup looks the way it does, then walks through it step by step with Caddy or nginx.

| Directory | Web server | Tested |
|---|---|---|
| [`caddy/`](caddy/README.md) | [Caddy](https://caddyserver.com/) 2: one file; Caddy obtains and renews the certificates | Caddy 2.6.2 (Ubuntu 24.04) in front of Radicale |
| [`nginx/`](nginx/README.md) | [nginx](https://nginx.org/): three snippets and an example site | nginx 1.24 (Ubuntu 24.04) in front of Radicale and Baïkal |
| [`compose/`](compose/README.md) | [Docker Compose](https://docs.docker.com/compose/): Caddy and Radicale in two containers, from nothing | Caddy 2.11.9 and Radicale 3.9.3 images, Docker Engine 28 and 29 |

The Caddy and nginx configurations pass the same tests (`test/integration/proxy.integration.test.ts`) at every change of the repository, and the tests use their files unchanged, so what you copy is what was tested. The Compose stack derives its Caddyfile from the Caddy one; CI builds it, starts it and checks it from outside. The reasoning behind them is in the specification, [chapter 8](../docs/spec/08-deployment.md).

With Docker, [`compose/`](compose/README.md) starts NymphMist and Radicale from nothing and replaces the steps below; its guide follows them in its own terms.

## Principles

**Nothing runs on the server but the web server.** The application has no database, no application server and keeps no state ([ADR 0005](../docs/decisions/0005-no-server-state-same-origin-proxy.md)). Credentials stay in the browser; authentication and permissions remain the DAV server's business, so several people using the same DAV server need nothing more.

**One origin for the application and the DAV server.** Browsers isolate origins - scheme, host and port ([RFC 6454](https://www.rfc-editor.org/rfc/rfc6454)) - and two sub-domains of one domain are different origins. The web server therefore serves the application at `https://nymphmist.example.org/` and the DAV server under `https://nymphmist.example.org/dav/`. Every request is then same-origin: no CORS configuration, no preflight request before each DAV request, and a Content Security Policy that forbids every other origin (`connect-src 'self'`).

```
                      +--------------------- web server -----------------+
dav.example.org  ---> | /          -> Radicale (127.0.0.1:5232)          |  native clients
                      |                                                  |  (DAVx5, Thunderbird)
nymphmist.example.org | /          -> static files (NymphMist)           |  browsers
                 ---> | /dav/      -> same Radicale, X-Script-Name: /dav |
                      | /.well-known/caldav|carddav -> 301 /dav/         |
                      +--------------------------------------------------+
```

**The DAV server must know where it is mounted.** DAV responses contain absolute paths, which must start with `/dav/` on the application's host. Radicale reads its mount point from the `X-Script-Name` header, per request: the web server sets it on `/dav/` and removes it elsewhere, so the same Radicale keeps serving native clients at the root of their own host, unchanged. SabreDAV-based servers (Baïkal and others) take a base URI setting instead, Nextcloud `overwritewebroot`.

**No browser password dialog.** When a DAV server refuses credentials, it answers `401` with a `WWW-Authenticate` header, which makes browsers show their own password dialog over the application. The web server removes that header from the responses under `/dav/`, so that NymphMist can say what went wrong in its own words (R-SIGN-2). Native clients, on their own host, still receive it.

**HTTPS, and strict headers on every response.** Browsers give some of the features NymphMist needs only to [secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts): HTTPS, or `http://localhost` for a trial on your own machine. Every response carries a Content Security Policy with Trusted Types, which keeps any injected script from running, and `nosniff`, `no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` and HSTS (R-SEC-4, R-SEC-5).

**A fixed upstream.** The web server forwards `/dav/` to one address written in its configuration, never to an address taken from the request; it is not an open proxy (R-SEC-30).

## Before you start

- A DAV server that works with your native clients, reachable from the web server. The examples assume Radicale on `127.0.0.1:5232`, with its own authentication (htpasswd, LDAP, IMAP...).
- A host name for the application (`nymphmist.example.org` below) pointing at the web server and, if native clients should keep a host of their own, a second one (`dav.example.org`).
- Node.js 22.13 or later on the machine that builds the application; it need not be the server.

## Step 1 - Build the application

On the build machine:

```bash
git clone https://github.com/liotier/NymphMist-CalDAV-CardDAV-client.git
```

```bash
cd NymphMist-CalDAV-CardDAV-client
```

```bash
npm ci
```

```bash
npm run build
```

The application is now in `apps/web/dist/`. Copy that folder's content to the server, for example to `/srv/nymphmist/`:

```bash
rsync -a --delete apps/web/dist/ server.example.org:/srv/nymphmist/
```

## Step 2 - Configure the application

Edit `/srv/nymphmist/config.json`:

```json
{
  "dav": { "mode": "pinned", "base": "/dav/" },
  "feedFetcher": null,
  "sourceUrl": "https://github.com/liotier/NymphMist-CalDAV-CardDAV-client",
  "branding": { "title": "NymphMist" },
  "defaults": { "locale": null, "timeZone": null }
}
```

- `dav.base` is where the web server exposes the DAV server: keep `/dav/` with the configurations of this directory.
- `sourceUrl` is where users find the source of the version you run, which the AGPL requires you to offer if you changed it (R-SIGN-21).
- `maps`, optional, says where the map links of contact addresses and positions lead: OpenStreetMap when absent, none with `"maps": null`, or the URL templates of another map service, for instance one hosted inside your organisation. The browser follows these links only when the user clicks one.
- `limits`, optional, bounds the files that can be imported: `"limits": { "importMegabytes": 50, "importItems": 20000 }` are the defaults. The files are read by the browser, never sent anywhere but as events and contacts to the DAV server.
- `feedFetcher` is where the web server exposes the [feed fetcher](#optional---subscriptions-to-published-calendars), if you run it: `"/feeds/"`.
- The file holds no secret, and must not: it is public.
- A browser that installs the site as an application takes its name from another file, `manifest.json`. If you gave the site a title of its own, change `name` and `short_name` there too, and keep that file, like `config.json`, when you update.

The application checks the file at each start and, if it is invalid, says which setting is wrong instead of starting. Every setting is described in the specification, [7.6](../docs/spec/07-sign-in-and-discovery.md).

## Step 3 - Prepare the DAV server

- **Radicale**: nothing to change. It learns its mount point from `X-Script-Name`; the web server sends it no `X-Forwarded-*` header under `/dav/`, which would make Radicale 3.5.0 and later fail for user names beginning with "dav". Let it listen on the loopback interface only (`hosts = 127.0.0.1:5232`), so that it is reached through the web server.
- **Baïkal and other SabreDAV-based servers**: set the base URI to the public path, as described in [`nginx/README.md`](nginx/README.md#other-dav-servers); the proxy then passes the path unchanged.
- **Nextcloud**: set `overwritewebroot`; not part of the tested configurations.

## Step 4 - Configure the web server

Follow one of the two:

- **Caddy**: [`caddy/README.md`](caddy/README.md). Simplest if you start from nothing: Caddy obtains and renews the certificates itself.
- **nginx**: [`nginx/README.md`](nginx/README.md). For an existing nginx, or if you manage certificates yourself.

## Step 5 - Check

From any machine, the application's entry point carries the security headers:

```bash
curl -sI https://nymphmist.example.org/
```

Expect `content-security-policy: default-src 'none'; ...`, `cache-control: no-cache` and `strict-transport-security`.

Discovery redirects to the DAV server:

```bash
curl -sI https://nymphmist.example.org/.well-known/carddav
```

Expect `301` and `location: /dav/`.

The DAV server answers under `/dav/`, without a browser dialog:

```bash
curl -si -X PROPFIND -H 'Depth: 0' https://nymphmist.example.org/dav/
```

Expect `401` and no `www-authenticate` header.

Then open `https://nymphmist.example.org/` in Firefox or Chromium and sign in with an account of the DAV server. If signing in fails, the message and its "Details" disclosure say whether the server could not be reached, refused the credentials, or answered something unexpected (7.4).

## Optional - Subscriptions to published calendars

A browser cannot fetch the calendars that others publish (public holidays, a club, a timetable), because their hosts do not allow it. The feed fetcher does it in its place: a small Node.js service that stands behind the same web server, answers only the users of the DAV server, and connects only to the public Internet ([specification 8.4](../docs/spec/08-deployment.md)). Without it, NymphMist offers no subscription; everything else works. The [Compose stack](compose/README.md) has it already.

It needs Node.js 22 on the server, and nothing else. `npm run build` (step 1) builds it too: copy `apps/feed-fetcher/package.json` and `apps/feed-fetcher/dist/` to the server, for example into `/srv/nymphmist-feeds/`, then have the system run it, as `/etc/systemd/system/nymphmist-feeds.service`:

```ini
[Unit]
Description=NymphMist feed fetcher
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/bin/node /srv/nymphmist-feeds/dist/main.js
DynamicUser=yes
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
CapabilityBoundingSet=
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now nymphmist-feeds
```

Then:

- with nginx, copy `nymphmist-http.conf` again and `nymphmist-feeds.conf` to `/etc/nginx/snippets/nymphmist/`, and uncomment the lines on the feed fetcher in your copy of `nymphmist.conf`; with Caddy, the reference Caddyfile has its block already;
- set `"feedFetcher": "/feeds/"` in `config.json`.

It listens on the loopback interface, port 8090. Its settings are environment variables (`Environment=` lines of the unit), listed in the [specification](../docs/spec/08-deployment.md): the one that you may need is `FEEDS_TRUSTED_ORIGINS`, for a calendar host of your own network, which it otherwise refuses to reach.

To check it, ask it for a calendar without credentials:

```bash
curl -si -H 'Feed-URL: https://example.org/calendar.ics' https://nymphmist.example.org/feeds/
```

Expect `401`: it answers users only.

## Updating

Build the new version, copy it over the old one and keep your `config.json`:

```bash
rsync -a --delete --exclude config.json apps/web/dist/ server.example.org:/srv/nymphmist/
```

Browsers revalidate `index.html` and `config.json` at each load, and the other files have names that change with their content, so nobody keeps running an old version for long. The data cached in browsers is rebuilt from the DAV server whenever needed.

Compare the web server's configuration with that of this directory too: a new version may need another `Content-Security-Policy`, which must come first. Since imports of files exist, its `trusted-types` also names `nymphmist-worker`; without it they work, but a large file freezes the page while it is read.

## Other setups

- **Application and DAV server on different origins**: possible; the costs are listed in the specification, [8.3](../docs/spec/08-deployment.md#83-alternative-cross-origin-with-cors). Three places must agree:
  - `config.json`: `"dav": { "mode": "pinned", "base": "https://dav.example.org/" }`, or, to let users name the server at sign-in, `"dav": { "mode": "open", "servers": ["https://dav.example.org"] }`;
  - the Content Security Policy of the application: `connect-src 'self' https://dav.example.org`, in place of `connect-src 'self'`;
  - the DAV host, which must send CORS headers: with nginx, the files `nymphmist-cors-http.conf` and `nymphmist-cors.conf` ([`nginx/`](nginx/README.md)).

  When one is missing, the sign-in form says which: "refuses requests from this application" is CORS, "is not set up to reach this server" is the policy.
- **Containers**: [`compose/`](compose/README.md) builds the application into a Caddy image and runs it beside Radicale's own image; no NymphMist image is published ([8.6](../docs/spec/08-deployment.md#86-compose-stack)).
- **Other web servers**: any server that can do what the principles above say will do. The tests in `test/integration/proxy.integration.test.ts` describe what the result must be.
