# Deploying NymphMist

NymphMist is a folder of static files. Deploying it means putting that folder on a web server that also exposes your DAV server, and sends a few security headers. This guide explains why the setup looks the way it does, then walks through it step by step with Caddy or nginx. A copy of it is in the archive of each release.

| Directory | Web server | Tested |
|---|---|---|
| [`caddy/`](caddy/README.md) | [Caddy](https://caddyserver.com/) 2: one file; Caddy obtains and renews the certificates | Caddy 2.6.2 (Ubuntu 24.04) in front of Radicale |
| [`nginx/`](nginx/README.md) | [nginx](https://nginx.org/): three snippets and an example site | nginx 1.24 (Ubuntu 24.04) in front of Radicale and Baïkal |
| [`compose/`](compose/README.md) | [Docker Compose](https://docs.docker.com/compose/) or [Portainer](https://www.portainer.io/): one image, with Radicale or for the one you have | The images of Caddy and Radicale that the files name, Docker Engine 28 and 29, Portainer Community Edition 2.45 |

The Caddy and nginx configurations pass the same tests (`test/integration/proxy.integration.test.ts`) at every change of the repository, and the tests use their files unchanged, so what you copy is what was tested. The image derives its Caddyfile from the Caddy one. CI plays the commands of the guides, from nothing to a sign-in, and checks the result from outside. The reasoning behind them is in the specification, [chapter 8](../docs/development/spec/08-deployment.md).

If your DAV server runs in a container, or if you have none yet, [`compose/`](compose/README.md) replaces the steps below.

## Principles

**Nothing runs on the server but the web server.** The application has no database, no application server and keeps no state ([ADR 0005](../docs/development/decisions/0005-no-server-state-same-origin-proxy.md)). Credentials stay in the browser; authentication and permissions remain the DAV server's business, so several people using the same DAV server need nothing more.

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

**HTTPS, and strict headers on every response.** Browsers give some of the features NymphMist needs only to [secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts): HTTPS, or `http://localhost` for a trial on your own machine. Every response carries a Content Security Policy with Trusted Types, which keeps any injected script from running, and `nosniff`, `no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` and HSTS (R-SEC-4, R-SEC-5). If your DAV server sends some of these headers itself, the web server replaces them under `/dav/`. The page carries the essentials of the policy itself, for a web server that sends none (R-SEC-8); but the headers alone keep other sites from showing the application in a frame of theirs, and keep what it sends to its own origin.

**An origin for NymphMist alone.** Browsers keep the cached address books and calendars for a whole origin, and any page of that origin can read them. Serve nothing else under that host name; a second NymphMist, for another DAV server, needs a host name of its own too, for "Forget data on this browser" in one would sign out of the other. For the same reason, `/dav/` leads to the DAV service and to nothing else of the DAV server: Radicale's web interface (`/.web/`) and Baïkal's administration stay at the address of native clients (R-SEC-32).

**A fixed upstream.** The web server forwards `/dav/` to one address written in its configuration, never to an address taken from the request; it is not an open proxy (R-SEC-30).

## Before you start

- A DAV server that works with your native clients, reachable from the web server. The examples assume Radicale on `127.0.0.1:5232`, with its own authentication (htpasswd, LDAP, IMAP...).
- A host name for the application (`nymphmist.example.org` below) pointing at the web server and, if native clients should keep a host of their own, a second one (`dav.example.org`).

## Step 1 - Get the application

> **Until 0.1.0 is released**, the addresses below, which are those of the latest version, lead nowhere: take the archive from the page of a [candidate](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases), or [build the application](#building-it-yourself).

On the server, in an empty folder:

```bash
curl -fLO https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/latest/download/nymphmist.tar.gz
```

```bash
curl -fL https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/latest/download/SHA256SUMS | sha256sum --check --ignore-missing
```

```bash
tar -xzf nymphmist.tar.gz && cd nymphmist-*/
```

```bash
sudo mkdir -p /srv/nymphmist && sudo cp -r site/. /srv/nymphmist/
```

Besides `site/`, the folder to serve, the archive holds the configurations for Caddy and nginx that go with this version, their guides, the licences and a list of the dependencies (`sbom.json`, in [CycloneDX](https://cyclonedx.org/) format).

The checksums come from the same place as the archive: they tell a damaged file, not a forged one. For that, GitHub signs a [statement](https://docs.github.com/en/actions/concepts/security/artifact-attestations) of where each file was made, from 0.1.0 on, which its [command-line tool](https://cli.github.com/) verifies, once signed in:

```bash
gh attestation verify nymphmist.tar.gz --repo liotier/NymphMist-CalDAV-CardDAV-client
```

### Building it yourself

You need Git and Node.js 22.13 or later, on any machine:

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

`npm run package` then makes the same archive as that of a release, in `dist/`: from the same commit, with Node.js 22 on Linux, the very same bytes. (The npm of a later Node.js words `sbom.json` otherwise, and changes nothing else.)

## Step 2 - Configure the application

Edit `/srv/nymphmist/config.json`:

```json
{
  "dav": { "mode": "pinned", "base": "/dav/" },
  "sourceUrl": "https://github.com/liotier/NymphMist-CalDAV-CardDAV-client",
  "branding": { "title": "NymphMist" },
  "defaults": { "locale": null, "timeZone": null }
}
```

- `dav.base` is where the web server exposes the DAV server: keep `/dav/` with the configurations of this directory.
- `sourceUrl` is where users find the source of the version you run, which the AGPL requires you to offer if you changed it (R-SIGN-21).
- `accessibilityUrl`, optional, is where the link "Accessibility" at the foot of the page leads: to [our statement](../ACCESSIBILITY.md) when absent. Give the address of yours if you publish one, as public bodies must in many countries, or `null` for no link.
- `maps`, optional, says where the map links of contact addresses and positions lead: OpenStreetMap when absent, none with `"maps": null`, or the URL templates of another map service, for instance one hosted inside your organisation. The browser follows these links only when the user clicks one.
- `limits`, optional, bounds the files that can be imported: `"limits": { "importMegabytes": 50, "importItems": 20000 }` are the defaults. The files are read by the browser, never sent anywhere but as events and contacts to the DAV server.
- The file holds no secret, and must not: it is public.
- A browser that installs the site as an application takes its name from another file, `manifest.json`. If you gave the site a title of its own, change `name` and `short_name` there too, and keep that file, like `config.json`, when you update.

The application checks the file at each start and, if it is invalid, says which setting is wrong instead of starting. Every setting is described in the specification, [7.6](../docs/development/spec/07-sign-in-and-discovery.md).

## Step 3 - Prepare the DAV server

- **Radicale**: nothing to change. It learns its mount point from `X-Script-Name`; the web server sends it no `X-Forwarded-*` header under `/dav/`, which would make Radicale 3.5.0 and later fail for user names beginning with "dav". Let it listen on the loopback interface only (`hosts = 127.0.0.1:5232`), so that it is reached through the web server.
- **Baïkal and other SabreDAV-based servers**: set the base URI to the public path, as described in [`nginx/README.md`](nginx/README.md#other-dav-servers); the proxy then passes the path unchanged.
- **Nextcloud**: set `overwritewebroot`; not part of the tested configurations.

Password guessing is held back where passwords are checked, by the DAV server, as it must be for native clients: Radicale delays every refusal, by [one second](https://radicale.org/v3.html#delay) on average unless you change it. The configurations of this directory set no limit on requests: a first synchronisation sends many at once, which a limit would take for an attack. If you block addresses after some refusals, with [fail2ban](https://github.com/fail2ban/fail2ban) for instance, count the `401` in the access log of the web server, which has the clients' addresses; that of Radicale has the web server's.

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

## Updating

Read the [change log](../CHANGELOG.md): "To do when updating" says what has to be done by hand, such as a change in the web server's configuration, which then comes first.

Then get the new version as in [step 1](#step-1---get-the-application), again in an empty folder, and copy it over the old one, but for your settings, in place of the last command:

```bash
sudo rsync -a --delete --exclude config.json site/ /srv/nymphmist/
```

If you build it yourself:

```bash
rsync -a --delete --exclude config.json apps/web/dist/ server.example.org:/srv/nymphmist/
```

Browsers have the new version as soon as they load the page again: they revalidate `index.html` at each load, and the files it names change their names with their content. But a tab that stays open, which is what a calendar is for, goes on with the former version until it is reloaded. It can: once somebody has signed in, it holds every part of the application, the other languages aside. One left at the sign-in form does not, and its parts are gone from the server: after the sign-in, it says that one could not be fetched, and asks to be reloaded. The version that runs stands beside "Source code", at the bottom of the page: look there first when a correction seems to have had no effect. The data cached in browsers is rebuilt from the DAV server whenever needed.

## Other setups

- **Application and DAV server on different origins**: possible; the costs are listed in the specification, [8.3](../docs/development/spec/08-deployment.md#83-alternative-cross-origin-with-cors). Three places must agree:
  - `config.json`: `"dav": { "mode": "pinned", "base": "https://dav.example.org/" }`, or, to let users name the server at sign-in, `"dav": { "mode": "open", "servers": ["https://dav.example.org"] }`;
  - the Content Security Policy of the application: `connect-src 'self' https://dav.example.org`, in place of `connect-src 'self'`;
  - the DAV host, which must send CORS headers: with nginx, the files `nymphmist-cors-http.conf` and `nymphmist-cors.conf` ([`nginx/`](nginx/README.md)).

  When one is missing, the sign-in form says which: "refuses requests from this application" is CORS, "is not set up to reach this server" is the policy.
- **Other web servers**: any server that can do what the principles above say will do. The tests in `test/integration/proxy.integration.test.ts` describe what the result must be.
