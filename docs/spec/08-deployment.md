# 8. Deployment

## 8.1 What is deployed

- The application: a folder of static files produced by the build (`index.html`, JavaScript modules, style sheets, images, message catalogues, time-zone data, `config.json`, `manifest.json`). The last one, a [web application manifest](https://www.w3.org/TR/appmanifest/), lets the browsers that offer it install the site as an application, with an icon and a window of its own (M12). Nothing else changes: there is no service worker, so it needs the network to start, like any tab (5.3).
- A reverse-proxy configuration that serves those files, exposes the DAV server on the same origin, and sends the security headers (R-SEC-4, R-SEC-5).
- Optionally, the feed fetcher (8.4).

Nothing else: no database, no application server, no state ([ADR 0005](../decisions/0005-no-server-state-same-origin-proxy.md)).

## 8.2 Reference deployment

One nginx host terminates TLS for two sub-domains and proxies both to the same DAV server:

```
                      +--------------------- nginx ----------------------+
dav.example.org  ---> | /          -> Radicale (127.0.0.1:5232)          |  native clients
                      |                                                  |  (DAVx5, Thunderbird)
nymphmist.example.org | /          -> static files (NymphMist)           |  browsers
                 ---> | /dav/      -> same Radicale, X-Script-Name: /dav |
                      | /.well-known/caldav|carddav -> 301 /dav/         |
                      +--------------------------------------------------+
```

Native clients keep using `dav.example.org` unchanged. Browsers use `nymphmist.example.org`, where the DAV server appears under `/dav/`, so every request is same-origin: no CORS, a `connect-src 'self'` policy, no preflight round trips.

Two sub-domains of one domain are different origins (scheme, host and port must all match, [RFC 6454](https://www.rfc-editor.org/rfc/rfc6454)); hence the DAV server is exposed a second time under the application's host rather than called across sub-domains.

DAV responses contain absolute paths, so the DAV server must know it is mounted under `/dav/` on this host. Radicale learns it from the `X-Script-Name` header, per request, which lets one Radicale instance serve `/` on one host and `/dav/` on the other. SabreDAV-based servers use a base URI setting, Nextcloud `overwritewebroot`. The proxy must not rewrite XML bodies.

The reference configuration is in [`deploy/nginx/`](../../deploy/nginx/), tested since M0b (`test/integration/`): the test runs include these files unchanged. An equivalent Caddy configuration, in one file, is in [`deploy/caddy/`](../../deploy/caddy/) and passes the same tests in front of Radicale (since M3); [`deploy/README.md`](../../deploy/README.md) is the step-by-step setup guide for both.

| File | Context | Content |
|---|---|---|
| `nymphmist-http.conf` | http | `map` of `Cache-Control`: hashed assets immutable, other application files revalidated, DAV responses untouched |
| `nymphmist-headers.conf` | server | the headers of R-SEC-4 and R-SEC-5 on every response, errors and redirects included; `server_tokens off` |
| `nymphmist-dav.conf` | server | well-known redirects (relative, `absolute_redirect off`); `/dav/` proxied to the upstream `nymphmist_dav` with `X-Script-Name`, `WWW-Authenticate` hidden |
| `nymphmist.conf` | http | example site: TLS, both host names, upstream; `nginx -t` checks it |

Its essentials, abridged:

```nginx
map $uri $nm_cache_control {
    ~^/assets/  "public, max-age=31536000, immutable";
    ~^/dav/     "";                                   # an empty value adds no header
    default     "no-cache";
}

server {
    listen 443 ssl http2;
    server_name nymphmist.example.org;
    root /srv/nymphmist;

    add_header Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types lit-html nymphmist-worker nymphmist-xml" always;
    add_header Cache-Control $nm_cache_control always;
    # ... Permissions-Policy, Strict-Transport-Security, X-Content-Type-Options,
    # Referrer-Policy, Cross-Origin-Opener-Policy (R-SEC-5)

    absolute_redirect off;
    location = /.well-known/caldav  { return 301 /dav/; }
    location = /.well-known/carddav { return 301 /dav/; }

    location /dav/ {
        proxy_pass         http://nymphmist_dav/;     # trailing slash strips /dav
        proxy_set_header   X-Script-Name /dav;        # also overwrites a client's value
        proxy_hide_header  WWW-Authenticate;          # no browser dialog (R-SEC-30)
        proxy_set_header   X-Forwarded-For "";        # no X-Forwarded-* (see below)
        # ... Host, X-Forwarded-Host, -Proto and -Server emptied, client_max_body_size
    }
}
```

**No `X-Forwarded-*` header reaches Radicale under `/dav/`**, not even one a client sends. Radicale 3.5.0 and later take any of `X-Forwarded-For`, `-Host`, `-Proto` or `-Server` as the sign of a proxy, and then remove `X-Script-Name` from the path themselves ([changelog](https://github.com/Kozea/Radicale/blob/master/CHANGELOG.md), 3.5.0: "proper base_prefix stripping if running behind reverse proxy"). They test a string prefix, not a path segment: behind a proxy that has already removed `/dav/`, the path `/dave/` of a user named "dave" becomes `e/`, and every request of that user fails with 500 (verified with Radicale 3.9.3, M4b; the code of the main branch is unchanged). Forwarding the full path instead, and letting Radicale remove the prefix, would break Radicale before 3.5.0, which long-term distributions still ship: 3.1.8 in Debian 12 and Ubuntu 24.04, 3.0.6 in Ubuntu 22.04, while Debian 13 ships 3.5.3, which has the fault ([Debian](https://packages.debian.org/search?keywords=radicale&searchon=names&suite=all&section=all), [Repology](https://repology.org/project/radicale/versions), December 2026). Without these headers, every version receives the path without the prefix, and none removes anything. Radicale then logs the proxy's address instead of the client's; the web server's access log has the client's. The native clients' host is not affected: its mount point is empty.

nginx does not merge `add_header` across levels: a `location` declaring its own `add_header` loses the server's, so the reference files declare none in locations.

In the Caddyfile, the same rules are `header` directives at the level of the site, which Caddy applies before handling the request, so that redirects and error responses carry them; `handle_path /dav/*` strips the prefix, `header_up X-Script-Name /dav` sets the mount point and replaces a client's value, `header_up -X-Forwarded-For` (and `-Host`, `-Proto`, `-Server`) removes the headers that Caddy adds by default, and `header_down -WWW-Authenticate` removes the challenge. The tests check these behaviours rather than assume them, with the Caddy of the test runner's distribution (2.6.2 on Ubuntu 24.04).

For a SabreDAV-based server such as Baïkal, the proxy passes the path unchanged and the server's base URI is set to the public path: with Baïkal's `base_uri: /dav/`, its DAV endpoint is `/dav/dav.php/`, which is also where the well-known paths must lead. The test matrix runs Baïkal this way (`test/servers/baikal/nginx-dav.conf`).

**Where authentication happens matters.** If Radicale authenticates (htpasswd, LDAP, IMAP...), nothing more is needed. If nginx authenticates and passes the user to Radicale (`http_x_remote_user`), the `/dav/` location must authenticate identically and must overwrite any `X-Remote-User` header sent by the client.

## 8.3 Alternative: cross-origin with CORS

When the application cannot share an origin with the DAV server, the DAV server (or its proxy) must answer CORS:

- `Access-Control-Allow-Origin: https://nymphmist.example.org` on every response, refusals included. Name the origin rather than `*`: a server that trusts the network it is called from would answer any site;
- `Access-Control-Allow-Methods: GET, PUT, DELETE, PROPFIND, PROPPATCH, REPORT, MOVE, MKCOL, MKCALENDAR, OPTIONS`;
- `Access-Control-Allow-Headers: Authorization, Content-Type, Depth, If-Match, If-None-Match, Prefer, Destination, Overwrite, Schedule-Reply`;
- `Access-Control-Expose-Headers: ETag, Preference-Applied, Location, DAV`;
- preflight `OPTIONS` requests answered 2xx without authentication (Radicale does, verified in M0b);
- optionally `Access-Control-Max-Age: 7200`, so that the browser asks once every two hours rather than every few seconds.

`Access-Control-Allow-Credentials` is not needed: the application sets the `Authorization` header itself and asks for no cookie of another origin (`credentials: "same-origin"`), so its requests are not "with credentials" in the sense of the [CORS check](https://fetch.spec.whatwg.org/#cors-check). (Corrected in M8d, where browsers were tested without it; `Schedule-Reply`, which declining an invitation uses, was missing from the list.)

The application's own policy (R-SEC-4) must name the DAV origin: `connect-src 'self' https://dav.example.org`, or `connect-src 'self' https:` when open mode allows any server (7.2). The second lets a script that got past the other defences send data to any host, which the first does not.

Two files of [`deploy/nginx/`](../../deploy/nginx/) add these headers on the DAV host for the sites that they name, tested with both browsers since M8d: `nymphmist-cors-http.conf` (`http` context, where the sites are named) and `nymphmist-cors.conf` (`server` context). Radicale can also send static headers through its `[headers]` configuration section. Costs compared with same origin: `connect-src` must name the DAV origin; most requests need a preflight. A DAV server on a private address (an intranet server reached from an application served on a public address) is also subject to Chromium's Local Network Access permission ([Chrome for Developers](https://developer.chrome.com/blog/local-network-access)): until the user grants it, requests fail as if the server were unreachable, and the diagnostics of 7.4 cannot tell the difference. Same origin avoids the question.

## 8.4 Feed fetcher (optional, M9)

Needed only for read-only subscriptions to third-party feeds (R-DATA-61). nginx alone cannot fetch arbitrary URLs safely (no protection against private addresses or DNS rebinding), so the fetcher is a small stateless service with the protections of R-SEC-31, mounted under a path of the application's origin (`/feeds/` in the reference configurations). It is `apps/feed-fetcher`, for Node.js 22, without dependencies ([ADR 0020](../decisions/0020-feed-fetcher.md)).

**Protocol.** `GET /feeds/` with the feed's address in the header `Feed-URL`, and the user's credentials for the DAV server. The answer is the calendar (200, `text/calendar`, with the `charset` that its host declares, if any), or 304 when `If-None-Match` or `If-Modified-Since`, passed on to the feed's host, say that the browser has it already; `ETag` and `Last-Modified` are the host's. Otherwise a JSON object names the reason:

| `error` | Status | Meaning |
|---|---|---|
| `address` | 400 | Not an http or https address, or one with credentials in it |
| `scheme`, `port` | 403 | Plain HTTP, or a port that is not the usual one, for an origin that the administrator does not vouch for |
| `private` | 403 | The host is not on the public Internet |
| `unreachable`, `redirects`, `timeout` | 502, 504 | No name, no connection, no valid certificate; more than 5 redirects; not all received within 30 seconds |
| `status` | 502 | The host answered otherwise than with the calendar; `status` holds its status |
| `too-large`, `not-a-calendar` | 502 | More than 10 MB once decompressed; a content that does not begin with `BEGIN:VCALENDAR` |
| `busy` | 503 | Ten calendars are being fetched, or the host was asked 60 times in the current minute |

**Access.** The web server lets through only the users of the DAV server: it sends their credentials to it with a `PROPFIND` of its root, and refuses with 401 whom it refuses. The fetcher receives no credentials. In open mode (7.2) the web server has no DAV server to ask: restrict `/feeds/` by other means, or leave it out.

**Settings**, by environment variables:

| Variable | Default | Meaning |
|---|---|---|
| `FEEDS_HOST`, `FEEDS_PORT` | `127.0.0.1`, `8090` | Where it listens: never on a public address |
| `FEEDS_ALLOW_HTTP` | `false` | `true` to fetch over plain HTTP too |
| `FEEDS_TRUSTED_ORIGINS` | none | Origins fetched whatever their scheme, port and address, such as `http://cloud.home.arpa` |
| `FEEDS_MAX_MEGABYTES` | `10` | The largest calendar |
| `FEEDS_PER_MINUTE` | `60` | How many times a minute one host is asked, for all users |

It connects directly, not through an HTTP proxy.

## 8.5 Corporate environments (persona P1)

- **Network**: full web access is assumed - HTTPS to any host, every HTTP method. Environments that filter WebDAV methods or block domains are out of scope.
- **TLS inspection**: transparent to the application.
- **Storage wiped on exit**: preferences live on the server (R-PROTO-50), as properties of the user's principal; the cache is rebuilt at sign-in. A proxy or a server that refuses `PROPPATCH` on the principal leaves them on the browser, to be lost with its storage: the "Preferences" dialog says which.
- **Notifications blocked by policy**: reminders of events are shown in the page (5.1), and the "Preferences" dialog says that the browser does not let the site show notifications. The application uses no service worker.

## 8.6 Compose stack

`deploy/compose/` runs the reference deployment with Docker Compose, for those who start from nothing (moved forward after M3, at the owner's request):

- **Two containers.** `web` is built from the repository: the application, served by Caddy with a Caddyfile derived at build time from the reference one (8.2) - only the two host names, which become environment variables, and Radicale's address change, and the build fails if the reference no longer contains what it replaces. `radicale` is the image the Radicale project publishes, at the version of the test stack. No NymphMist image is published yet (8.7): an image built from the source in hand is one less artefact to trust and to keep current.
- **A trial without settings.** By default the application is served at `http://localhost:8080/` (a secure context) and Radicale's host for native clients at `http://localhost:8081/`, both on the loopback interface only; four variables give the public host names and ports, and Caddy obtains the certificates.
- **No default account.** The operator creates the htpasswd file (bcrypt) with the `htpasswd` of the Radicale image; Radicale publishes no port (R-SEC-30).
- **Least privilege.** Both containers run as unprivileged users, with a read-only file system, no capability and `no-new-privileges`.
- **Tested.** CI builds the stack, starts it as its guide says, and checks it from outside (`test/compose/smoke.sh`): the headers of R-SEC-4 and R-SEC-5, discovery, `/dav/` without `WWW-Authenticate`, a contact written through `/dav/` and read back on the native host, then again after a restart.

Radicale 3.9 logs that its built-in server is meant for testing; its 3.9.3 image contains no other. Behind Caddy, which alone faces the network, this is accepted until an image ships the `cheroot` server.

## 8.7 Later

**Packaging**, planned on 2026-12-24 with the owner, to be done before NymphMist is announced ([milestones](10-milestones.md#packaging-before-the-announcement)). Until then, the only deployment is built from the source. Four audiences, three artefacts:

| Audience | What is offered |
|---|---|
| Someone who tries NymphMist, or starts from nothing, with Portainer as well | A stack of two images: ours, and the one the Radicale project publishes |
| A DAV server exists, and everything runs in containers | A stack of our image alone, with the address of the DAV server as a setting |
| A DAV server and a web server exist | A release archive of the built application, with its checksum, and the reference configurations for Caddy and nginx (8.2): no Node.js, no container, no second proxy behind the first |
| Development | The present build from the source |

- **One image**, the present `web`, published in GitHub's registry for amd64 and arm64. No image of Radicale is ours: NymphMist bundles no DAV server (N1).
- **Stacks in one file.** The present one mounts `./radicale` by a relative path, which Portainer supports in its [Business Edition](https://docs.portainer.io/user/docker/stacks/add#relative-path-volumes) only. Radicale's configuration goes [inline](https://docs.docker.com/reference/compose-file/configs/) in the stack (Docker Compose 2.23.1 or later), and the accounts into a volume.
- **The stack without a DAV server** supports Radicale first: Baïkal is mounted differently (3.8), and only the nginx configuration is tested with it.
- **Keeping the image current.** Dependabot suffices, on conditions. The images we build on are official ones, rebuilt under the same tag when their own base changes ([library definition files](https://github.com/docker-library/official-images#library-definition-files)): a tag alone would hide those updates. Pinned by digest, a tag that is rebuilt [gets a pull request](https://github.com/dependabot/dependabot-core/blob/main/docker/lib/dependabot/docker/update_checker.rb); its merge publishes a new image. Dependabot must follow the `docker` and `docker-compose` ecosystems, and it reads its configuration on the [default branch](https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuring-dependabot-version-updates).
- **Versions.** The first release brings version numbers and a change log.

Also later: a configuration for Traefik. (Changed in M3: the Caddy configuration and the Compose stack were moved forward, at the owner's request.)
