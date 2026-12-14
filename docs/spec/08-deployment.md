# 8. Deployment

## 8.1 What is deployed

- The application: a folder of static files produced by the build (`index.html`, JavaScript modules, style sheets, images, message catalogues, time-zone data, `config.json`).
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

Illustrative nginx configuration (TLS directives omitted); the validated version lives in `deploy/nginx/` from M0b:

```nginx
# http context. Hashed build assets are immutable; index.html and config.json are
# revalidated at each load; DAV responses keep the DAV server's own caching headers
# (an empty value adds no header).
map $uri $nm_cache_control {
    ~^/assets/  "public, max-age=31536000, immutable";
    ~^/dav/     "";
    default     "no-cache";
}

server {
    listen 443 ssl;
    server_name nymphmist.example.org;

    root /srv/nymphmist;
    index index.html;

    add_header Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types lit-html" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
    add_header Cache-Control $nm_cache_control always;
    add_header Strict-Transport-Security "max-age=63072000" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer" always;
    add_header Cross-Origin-Opener-Policy "same-origin" always;

    location = /.well-known/caldav  { return 301 /dav/; }
    location = /.well-known/carddav { return 301 /dav/; }

    location /dav/ {
        proxy_pass         http://127.0.0.1:5232/;    # trailing slash strips /dav
        proxy_set_header   X-Script-Name /dav;
        proxy_set_header   Host $host;
        proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_hide_header  WWW-Authenticate;          # no browser dialog (R-SEC-30)
        client_max_body_size 20m;
    }
}
```

**Where authentication happens matters.** If Radicale authenticates (htpasswd, LDAP, IMAP...), nothing more is needed. If nginx authenticates and passes the user to Radicale (`http_x_remote_user`), the `/dav/` location must authenticate identically and must overwrite any `X-Remote-User` header sent by the client.

## 8.3 Alternative: cross-origin with CORS

When the application cannot share an origin with the DAV server, the DAV server (or its proxy) must answer CORS:

- `Access-Control-Allow-Origin: https://nymphmist.example.org` (an explicit origin; `*` is incompatible with credentials);
- `Access-Control-Allow-Credentials: true`;
- `Access-Control-Allow-Methods: GET, PUT, DELETE, PROPFIND, PROPPATCH, REPORT, MOVE, MKCOL, MKCALENDAR, OPTIONS`;
- `Access-Control-Allow-Headers: Authorization, Content-Type, Depth, If-Match, If-None-Match, Prefer, Destination, Overwrite`;
- `Access-Control-Expose-Headers: ETag, Preference-Applied, Location, DAV`;
- preflight `OPTIONS` requests answered 2xx without authentication.

Radicale can send static headers through its `[headers]` configuration section; nginx can add them on the DAV host. Costs compared with same origin: `connect-src` must name the DAV origin; most requests need a preflight; whether wrong credentials raise a browser dialog depends on the DAV server.

## 8.4 Feed fetcher (optional, M9)

Needed only for read-only subscriptions to third-party feeds (R-DATA-61). nginx alone cannot fetch arbitrary URLs safely (no protection against private addresses or DNS rebinding), so the fetcher is a small stateless service with the protections of R-SEC-31, mounted under a path of the application's origin (for example `/feeds/`). Its implementation language and packaging are decided in M9.

## 8.5 Corporate environments (persona P1)

- **Network**: full web access is assumed - HTTPS to any host, every HTTP method. Environments that filter WebDAV methods or block domains are out of scope.
- **TLS inspection**: transparent to the application.
- **Storage wiped on exit**: preferences live on the server (R-PROTO-50); the cache is rebuilt at sign-in.
- **Notifications or service workers blocked by policy**: features degrade without errors.

## 8.6 Later

Container image (static files plus a templated proxy configuration, upstream given by an environment variable), configurations for Traefik and Caddy, and packaging of the feed fetcher.
