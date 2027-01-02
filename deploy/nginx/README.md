# Reference nginx configuration

NymphMist and Radicale on one origin: nginx serves the application and exposes Radicale under `/dav/`, with the security headers of the specification ([8.2](../../docs/development/spec/08-deployment.md), R-SEC-4, R-SEC-5, R-SEC-30). The principles and the steps common to every web server are in [`../README.md`](../README.md); [`../caddy/`](../caddy/README.md) does the same with Caddy.

These files are included unchanged by the integration and end-to-end tests (`test/servers/stack.ts`), with the nginx of Ubuntu 24.04 (1.24), and `nymphmist.conf` is checked with `nginx -t`.

| File | Include in | Purpose |
|---|---|---|
| `nymphmist-http.conf` | `http` | `Cache-Control` per path: hashed assets immutable, other application files revalidated, DAV responses left to Radicale; the stricter policy of what Radicale sends |
| `nymphmist-headers.conf` | `server` | Content Security Policy with Trusted Types, Permissions-Policy, HSTS, `nosniff`, `no-referrer`, COOP, on every response |
| `nymphmist-dav.conf` | `server` | `/.well-known/caldav` and `/.well-known/carddav` redirected to `/dav/`; `/dav/` proxied to the upstream `nymphmist_dav`, with `X-Script-Name` and without `WWW-Authenticate`; Radicale's web interface left out |
| `nymphmist-cors-http.conf` | `http` | Only when the application and the DAV server have different origins: the sites that may use the DAV server |
| `nymphmist-cors.conf` | `server` of the DAV host | Likewise: the CORS headers for these sites ([8.3](../../docs/development/spec/08-deployment.md#83-alternative-cross-origin-with-cors)) |
| `nymphmist.conf` | `http` (`conf.d/`) | Example site: the application's host, Radicale's own host for native clients, TLS, redirection from HTTP |

## Installation

1. Get and configure the application as described in [`../README.md`](../README.md) (steps 1 and 2), into `/srv/nymphmist/`.
2. Copy `nymphmist-http.conf`, `nymphmist-headers.conf` and `nymphmist-dav.conf` to `/etc/nginx/snippets/nymphmist/`.
3. Copy `nymphmist.conf` to `/etc/nginx/conf.d/`, then replace the host names, the certificate paths, the application folder and Radicale's address. The certificates come from your usual source, for example [Certbot](https://certbot.eff.org/).
4. Check the configuration, then reload nginx:

   ```bash
   sudo nginx -t
   ```

   ```bash
   sudo systemctl reload nginx
   ```

5. Check the result with the commands of [step 5](../README.md#step-5---check).

Radicale needs nothing specific: it learns its mount point from `X-Script-Name`, per request, so the same instance keeps serving native clients at the root of its own host. Its authentication stays as it is (htpasswd, LDAP, IMAP...).

## Rules that keep it safe

- Keep `proxy_hide_header WWW-Authenticate`: without it, wrong credentials make the browser show its own password dialog (R-SIGN-2).
- Keep the `X-Forwarded-*` headers empty under `/dav/`: with any of them, Radicale 3.5.0 and later remove `/dav` from the path a second time, and the accounts whose names begin with "dav" (david, davina...) fail with HTTP 500 ([specification 8.2](../../docs/development/spec/08-deployment.md)). nginx's access log records the clients' addresses.
- Keep `location /dav/.web` and the other `proxy_hide_header` lines: Radicale's web interface would run with the rights of the application, and a DAV server that sends security headers of its own could weaken those of this site (R-SEC-5, R-SEC-32).
- Declare no `add_header` inside a `location`: nginx would then drop every header of `nymphmist-headers.conf` for that location.
- Keep the upstream fixed: the proxy must never forward to an address taken from the request (R-SEC-30).
- Do not log the `Authorization` header. The default log formats record the user name only.
- If nginx authenticates instead of Radicale (`http_x_remote_user`), the `/dav/` location must authenticate in the same way and must overwrite any `X-Remote-User` header sent by the client.

## Other DAV servers

A SabreDAV-based server (Baïkal, among others) has no `X-Script-Name`: set its base URI to the public path and pass the path unchanged. With Baïkal's `base_uri: /dav/`, the DAV endpoint is `/dav/dav.php/`, where the well-known paths must lead. Pass on that endpoint alone, and not Baïkal's administration, `/dav/admin/`: keep that one at the address of native clients (R-SEC-32). The test matrix runs Baïkal this way: [`test/servers/baikal/nginx-dav.conf`](../../test/servers/baikal/nginx-dav.conf).
