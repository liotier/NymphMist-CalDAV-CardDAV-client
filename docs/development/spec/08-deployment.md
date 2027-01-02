# 8. Deployment

## 8.1 What is deployed

- The application: a folder of static files produced by the build (`index.html`, JavaScript modules, style sheets, images, message catalogues, time-zone data, `config.json`, `manifest.json`). The last one, a [web application manifest](https://www.w3.org/TR/appmanifest/), lets the browsers that offer it install the site as an application, with an icon and a window of its own (M12). Nothing else changes: there is no service worker, so it needs the network to start, like any tab (5.3).
- A reverse-proxy configuration that serves those files, exposes the DAV server on the same origin, and sends the security headers (R-SEC-4, R-SEC-5). Behind a web server that sends none, the page still has the policy that it carries itself (R-SEC-8).

Nothing else: no database, no application server, no state ([ADR 0005](../decisions/0005-no-server-state-same-origin-proxy.md)), and no program of ours, not even an optional one ([ADR 0020](../decisions/0020-feed-fetcher.md)).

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

The reference configuration is in [`deploy/nginx/`](../../../deploy/nginx/), tested since M0b (`test/integration/`): the test runs include these files unchanged. An equivalent Caddy configuration, in one file, is in [`deploy/caddy/`](../../../deploy/caddy/) and passes the same tests in front of Radicale (since M3); [`deploy/README.md`](../../../deploy/README.md) is the step-by-step setup guide for both.

The front page shows Caddy alone, in both its recipes, since those who host a DAV server for a household or an association gain from one file, and from certificates that need no care, more than from what nginx does under heavy load (owner's decision, 1 January 2027). CI runs the two recipes as the front page gives them: the Compose stack (8.6), and the Caddy of Ubuntu as its package leaves it, in front of a Radicale that is there already (`test/deploy/caddy.sh`). nginx remains the reference of the tests: Baïkal and the browsers are tested behind it, and it is the more demanding of the two, since it decodes `%2F` in a path. The integration tests run behind both.

| File | Context | Content |
|---|---|---|
| `nymphmist-http.conf` | http | `map` of `Cache-Control`: hashed assets immutable once they are there, other application files and missing assets revalidated, DAV responses untouched; `map` of the second policy, that of DAV responses (R-SEC-32) |
| `nymphmist-headers.conf` | server | the headers of R-SEC-4 and R-SEC-5 on every response, errors and redirects included; `server_tokens off` |
| `nymphmist-dav.conf` | server | well-known redirects (relative, `absolute_redirect off`); `/dav/` proxied to the upstream `nymphmist_dav` with `X-Script-Name`, without `WWW-Authenticate` nor the security headers of the DAV server; nothing at `/dav/.web` |
| `nymphmist.conf` | http | example site: TLS, both host names, upstream; `nginx -t` checks it |

Its essentials, abridged:

```nginx
map "$status:$uri" $nm_cache_control {
    "~^(?:200|206|304):/assets/"  "public, max-age=31536000, immutable";
    "~^[0-9]+:/dav/"              "";                 # an empty value adds no header
    default                       "no-cache";
}
map $uri $nm_dav_policy {
    ~^/dav/  "default-src 'none'; frame-ancestors 'none'; sandbox";
    default  "";
}

server {
    listen 443 ssl http2;
    server_name nymphmist.example.org;
    root /srv/nymphmist;

    add_header Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types lit-html nymphmist-worker nymphmist-xml" always;
    add_header Content-Security-Policy $nm_dav_policy always;    # beside the first (R-SEC-32)
    add_header Cache-Control $nm_cache_control always;
    # ... Permissions-Policy, Strict-Transport-Security, X-Content-Type-Options,
    # Referrer-Policy, Cross-Origin-Opener-Policy (R-SEC-5)

    absolute_redirect off;
    location = /.well-known/caldav  { return 301 /dav/; }
    location = /.well-known/carddav { return 301 /dav/; }

    location /dav/.web { return 404; }                # not Radicale's web interface (R-SEC-32)
    location /dav/ {
        proxy_pass         http://nymphmist_dav/;     # trailing slash strips /dav
        proxy_set_header   X-Script-Name /dav;        # also overwrites a client's value
        proxy_hide_header  WWW-Authenticate;          # no browser dialog (R-SEC-30)
        proxy_hide_header  Strict-Transport-Security; # nor the other headers of R-SEC-5
        proxy_set_header   X-Forwarded-For "";        # no X-Forwarded-* (see below)
        # ... Host, X-Forwarded-Host, -Proto and -Server emptied, client_max_body_size
    }
}
```

**No `X-Forwarded-*` header reaches Radicale under `/dav/`**, not even one a client sends. Radicale 3.5.0 and later take any of `X-Forwarded-For`, `-Host`, `-Proto` or `-Server` as the sign of a proxy, and then remove `X-Script-Name` from the path themselves ([changelog](https://github.com/Kozea/Radicale/blob/master/CHANGELOG.md), 3.5.0: "proper base_prefix stripping if running behind reverse proxy"). They test a string prefix, not a path segment: behind a proxy that has already removed `/dav/`, the path `/dave/` of a user named "dave" becomes `e/`, and every request of that user fails with 500 (verified with Radicale 3.9.3, M4b; the code of the main branch is unchanged). Forwarding the full path instead, and letting Radicale remove the prefix, would break Radicale before 3.5.0, which long-term distributions still ship: 3.1.8 in Debian 12 and Ubuntu 24.04, 3.0.6 in Ubuntu 22.04, while Debian 13 ships 3.5.3, which has the fault ([Debian](https://packages.debian.org/search?keywords=radicale&searchon=names&suite=all&section=all), [Repology](https://repology.org/project/radicale/versions), December 2026). Without these headers, every version receives the path without the prefix, and none removes anything. Radicale then logs the proxy's address instead of the client's; the web server's access log has the client's. The native clients' host is not affected: its mount point is empty.

nginx does not merge `add_header` across levels: a `location` declaring its own `add_header` loses the server's, so the reference files declare none in locations.

In the Caddyfile, the same rules are `header` directives at the level of the site, which Caddy applies before handling the request, so that redirects and error responses carry them; `handle_path /dav/*` strips the prefix, `header_up X-Script-Name /dav` sets the mount point and replaces a client's value, `header_up -X-Forwarded-For` (and `-Host`, `-Proto`, `-Server`) removes the headers that Caddy adds by default, and `header_down -WWW-Authenticate` removes the challenge. `header_down` also replaces the DAV server's own policy by that of R-SEC-32 and removes its other security headers (R-SEC-5); `handle /dav/.web*` refuses its web interface; and `handle_errors` corrects `Cache-Control` for an asset that is missing. The tests check these behaviours rather than assume them, with the Caddy of the test runner's distribution (2.6.2 on Ubuntu 24.04).

For a SabreDAV-based server such as Baïkal, the proxy passes the path unchanged and the server's base URI is set to the public path: with Baïkal's `base_uri: /dav/`, its DAV endpoint is `/dav/dav.php/`, which is also where the well-known paths must lead, and the only one that is passed on (R-SEC-32). The test matrix runs Baïkal this way (`test/servers/baikal/nginx-dav.conf`).

**Where authentication happens matters.** If Radicale authenticates (htpasswd, LDAP, IMAP...), nothing more is needed. If nginx authenticates and passes the user to Radicale (`http_x_remote_user`), the `/dav/` location must authenticate identically and must overwrite any `X-Remote-User` header sent by the client.

**Password guessing is held back where passwords are checked**, for the address of native clients must be protected as well, and NymphMist adds no way in that it does not have: Radicale delays its refusals ([`delay`](https://radicale.org/v3.html#delay), one second on average, by default) and answers a few requests at a time. The reference configurations set no limit of their own on the requests to `/dav/`, which would count them all: a first synchronisation sends many at once. An administrator who wants to block an address after some refusals finds them in the access log of the web server, which has the clients' addresses (status 401).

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

Two files of [`deploy/nginx/`](../../../deploy/nginx/) add these headers on the DAV host for the sites that they name, tested with both browsers since M8d: `nymphmist-cors-http.conf` (`http` context, where the sites are named) and `nymphmist-cors.conf` (`server` context). Radicale can also send static headers through its `[headers]` configuration section. Costs compared with same origin: `connect-src` must name the DAV origin; most requests need a preflight. A DAV server on a private address (an intranet server reached from an application served on a public address) is also subject to Chromium's Local Network Access permission ([Chrome for Developers](https://developer.chrome.com/blog/local-network-access)): until the user grants it, requests fail as if the server were unreachable, and the diagnostics of 7.4 cannot tell the difference. Same origin avoids the question.

## 8.4 Feed fetcher (withdrawn)

A program that would have fetched published calendars for the browser. It was written in M9, and withdrawn: the deployment stays static files behind a web server ([ADR 0020](../decisions/0020-feed-fetcher.md)).

## 8.5 Corporate environments (persona P1)

- **Network**: full web access is assumed - HTTPS to any host, every HTTP method. Environments that filter WebDAV methods or block domains are out of scope.
- **TLS inspection**: transparent to the application.
- **Storage wiped on exit**: preferences live on the server (R-PROTO-50), as properties of the user's principal; the cache is rebuilt at sign-in. A proxy or a server that refuses `PROPPATCH` on the principal leaves them on the browser, to be lost with its storage: the "Preferences" dialog says which.
- **Notifications blocked by policy**: reminders of events are shown in the page (5.1), and the "Preferences" dialog says that the browser does not let the site show notifications. The application uses no service worker.

## 8.6 The image and its stacks

`deploy/compose/` holds one image and two stacks, for Docker Compose and for Portainer. (A stack that built the image on the spot was moved forward after M3, at the owner's request; the published image and the second stack came with the packaging, 8.7.)

- **One image**, `ghcr.io/liotier/nymphmist`: the application, served by Caddy with a Caddyfile derived at build time from the reference one (8.2). Only the two host names and Radicale's address change, which become environment variables, and the build fails if the reference no longer contains what it replaces. The image says by itself whether Caddy answers (`HEALTHCHECK`), which `docker compose up --wait` waits for. No image of Radicale is ours: NymphMist bundles no DAV server (N1).
- **With Radicale** (`compose.yaml`): beside ours, the image that the Radicale project publishes, at the version of the test stack: Dependabot changes both in one pull request, and a test holds them equal. Without any setting, the application is served at `http://localhost:8080/` (a secure context) and Radicale's host for native clients at `http://localhost:8081/`, both on the loopback interface only; four variables give the public host names and ports, and Caddy obtains the certificates.
- **Alone** (`compose-alone.yaml`): for a Radicale that runs in a container already, whose network it joins, behind the web server that is there. It speaks plain HTTP, under any host name. Radicale only: Baïkal is mounted differently (3.8), and only the nginx configuration is tested with it.
- **The latest version, unless told otherwise.** `docker compose pull` then brings the corrections of what the image is made from, which a number in the file would hide from whoever never edits it. `latest` only moves to a version that was fetched and tried once published (8.7), and `NYMPHMIST_VERSION` holds the stack to one.
- **Each stack is one file.** Portainer takes one that is pasted, and mounts files by a relative path in its [Business Edition](https://docs.portainer.io/user/docker/stacks/add#relative-path-volumes) only. Radicale therefore takes its settings from its command line and keeps its accounts in its volume. ([Inline configurations](https://docs.docker.com/reference/compose-file/configs/), planned first, would have asked for a recent Compose and brought nothing more.)
- **No default account.** The operator creates the accounts with the `htpasswd` of the Radicale image, hashed with bcrypt; Radicale takes them into account at once, and publishes no port (R-SEC-30).
- **Least privilege.** The containers run as unprivileged users, with a read-only file system, no capability and `no-new-privileges`.
- **From the source**: `compose-source.yaml`, added to either, builds the image from the checkout.

Radicale is served there by [cheroot](https://cheroot.cherrypy.dev/), one of the servers that it recommends, which its image has held since 3.9.4. Until then the stack ran the one that Radicale has of its own, [meant for local testing](https://radicale.org/v3.html#type), behind Caddy, which alone faces the network. The test matrix (9.3) keeps the latter: it is what Radicale runs with unless told otherwise.

## 8.7 Releases

Planned on 2026-12-24 with the owner, made on 2027-01-01, to be published before NymphMist is announced ([milestones](10-milestones.md#packaging-before-the-announcement)). Four audiences, three artefacts:

| Audience | What is offered |
|---|---|
| Someone who tries NymphMist, or starts from nothing, with Portainer as well | The stack with Radicale (8.6) |
| A DAV server exists, and everything runs in containers | The stack of our image alone (8.6) |
| A DAV server and a web server exist | The archive: the built application and the reference configurations for Caddy and nginx (8.2); no Node.js, no container, no second proxy behind the first |
| Development | The build from the source |

- **The archive**, `nymphmist.tar.gz`, holds the folder to serve, the configurations and guides that go with it, the licence, the change log and a bill of materials in CycloneDX format (R-SEC-51), that of the application. The image adds the application to the official image of Caddy and nothing else: for Caddy and for Alpine Linux, under it, the bill is the one that Docker [publishes with that image](../../../deploy/compose/README.md#what-the-image-holds). In the folder to serve, `licences.txt` gives the notices of everything that is in the application, for whoever passes it on. The name of the file says no version, so that one address always leads to the latest; the folder inside says it, and so does the application, beside the link to its source (R-SIGN-21).
- **The same commit gives the same archive**, byte for byte: CI makes it twice, in different folders, time zones and permissions (R-SEC-51). That holds for the npm of Node.js 22: a later one words the bill of materials otherwise, and changes nothing else. The image is not held to that, for its layers carry dates; but CI verifies that it serves the very files of the archive.
- **What is published is what was tested.** At every push, CI plays the commands of each guide, from nothing to a sign-in in a browser: both stacks, the first one also pasted into Portainer Community Edition through its programming interface, and the archive behind the Caddy of the distribution; the image on amd64 and on arm64, each on a machine of its kind. On a tag, the files and images that passed are published, not built again. They are then fetched as anyone would fetch them, and the guides played once more; only then do they become the latest.
- **Where it was made.** On a tag, GitHub signs a statement of the commit and of the workflow that made the files and the image ([attestations](https://docs.github.com/en/actions/concepts/security/artifact-attestations)), which `gh attestation verify` checks. The checksums stand beside the files: they tell a damaged file, not a forged one. The statement goes to a public log that forgets nothing, hence for what is published alone; no rehearsal is possible, and nothing waits for it, so that its failure takes nothing from a version.
- **Versions** follow [Semantic Versioning](https://semver.org/) from the administrator's side: before 1.0.0, a new second number says that something may have to be done by hand, and the [change log](../../../CHANGELOG.md) says what. A version is never published twice, and a candidate (`-rc.1`) never becomes the latest.
- **Keeping the image current.** The images we build on are official ones, rebuilt under the same tag when their own base changes ([library definition files](https://github.com/docker-library/official-images#library-definition-files)): a tag alone would hide those updates. Pinned by digest, a tag that is rebuilt [gets a pull request](https://github.com/dependabot/dependabot-core/blob/main/docker/lib/dependabot/docker/update_checker.rb) from Dependabot, which CI tests; a release follows its merge, with a new third number. (The plan had the merge itself publish an image. Two images would then have borne one version, and nobody could have said which one runs.) Dependabot reads its configuration on the [default branch](https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuring-dependabot-version-updates), hence only once the work is merged there.

How a version is released: [CONTRIBUTING.md](../../../CONTRIBUTING.md#releasing).

Later: a configuration for Traefik.
