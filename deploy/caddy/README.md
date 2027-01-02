# Reference Caddy configuration

NymphMist and Radicale on one origin, with [Caddy](https://caddyserver.com/): Caddy serves the application and exposes Radicale under `/dav/`, with the security headers of the specification ([8.2](../../docs/development/spec/08-deployment.md), R-SEC-4, R-SEC-5, R-SEC-30). It does what [`../nginx/`](../nginx/README.md) does, in one file, and obtains and renews the TLS certificates itself. The principles and the steps common to every web server are in [`../README.md`](../README.md).

The [`Caddyfile`](Caddyfile) is tested unchanged, but for its host names, folder and upstream address: `caddy validate` accepts it as published, and the integration tests (`test/integration/proxy.integration.test.ts`) run through it in front of Radicale, as they run through nginx. The tests use the Caddy of Ubuntu 24.04, 2.6.2; the file uses only directives that later versions keep.

| Part of the file | Purpose |
|---|---|
| `(nymphmist-headers)` | Content Security Policy with Trusted Types, Permissions-Policy, HSTS, `nosniff`, `no-referrer`, COOP, on every response, redirects and errors included |
| `nymphmist.example.org` | The application: `Cache-Control` per path (hashed assets immutable, other files revalidated, DAV responses untouched), well-known redirects, `/dav/` proxied to Radicale with `X-Script-Name` and without `WWW-Authenticate` nor Radicale's web interface, the static files |
| `dav.example.org` | Radicale's own host for native clients, at the root. Not needed by NymphMist |

## Installation

### In five commands

For a Radicale on the same machine, on port 5232, its default, and a Caddy that serves nothing else yet. Write your own domain in place of `YOUR.DOMAIN`, to which `nymphmist.` and `dav.` are added:

```bash
curl -fL https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/latest/download/nymphmist.tar.gz | tar -xz
cd nymphmist-*/
sudo mkdir -p /srv/nymphmist && sudo cp -r site/. /srv/nymphmist/
sed 's/example\.org/YOUR.DOMAIN/' caddy/Caddyfile | sudo tee -a /etc/caddy/Caddyfile > /dev/null
caddy reload --config /etc/caddy/Caddyfile
```

Until 0.1.0 is released, that address leads nowhere: take the archive from the page of a [candidate](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases), or build the application, as the [Quickstart](../../README.md#quickstart) does.

### Step by step

1. Install Caddy. Distributions may ship old versions (Ubuntu 24.04 and Debian 12 ship 2.6.2); the Caddy project publishes current ones for most systems ([installation](https://caddyserver.com/docs/install)), which carry its latest security fixes.
2. Get and configure the application as described in [`../README.md`](../README.md) (steps 1 and 2), into `/srv/nymphmist/`.
3. Copy the content of [`Caddyfile`](Caddyfile) into `/etc/caddy/Caddyfile`, or next to your other sites in it. Replace `nymphmist.example.org` and `dav.example.org` with your host names, `/srv/nymphmist` with the application's folder, and `127.0.0.1:5232`, twice, with Radicale's address. The `dav.example.org` site, the last block of the file, gives Radicale an address for telephones and desktop programs: leave it out if they already have one.
4. Make sure both host names point at the server and that ports 80 and 443 are open: Caddy needs them to obtain the certificates ([automatic HTTPS](https://caddyserver.com/docs/automatic-https)).
5. Check the file, then have Caddy read it:

   ```bash
   caddy validate --config /etc/caddy/Caddyfile
   ```

   ```bash
   caddy reload --config /etc/caddy/Caddyfile
   ```

   Where Caddy cannot do what the file says, for instance because another web server holds port 443, this command gives the reason, and Caddy goes on as before. `systemctl reload caddy` does the same work, but with Caddy 2.6.2 it then waits for ever without a word.

6. Check the result with the commands of [step 5](../README.md#step-5---check).

Radicale needs nothing specific: it learns its mount point from `X-Script-Name`, per request, so the same instance keeps serving native clients at the root of their host. Its authentication stays as it is (htpasswd, LDAP, IMAP...).

## Rules that keep it safe

- Keep `header_down -WWW-Authenticate` under `/dav/`: without it, wrong credentials make the browser show its own password dialog (R-SIGN-2).
- Keep `header_up X-Script-Name /dav` under `/dav/` and `header_up -X-Script-Name` on the native host: Radicale must never take its mount point from the client.
- Keep the four `header_up -X-Forwarded-...` lines under `/dav/`: with any of these headers, which Caddy adds by default, Radicale 3.5.0 and later remove `/dav` from the path a second time, and the accounts whose names begin with "dav" (david, davina...) fail with HTTP 500 ([specification 8.2](../../docs/development/spec/08-deployment.md)). To record the clients' addresses, turn Caddy's access log on.
- Keep `handle /dav/.web*` and the other `header_down` lines under `/dav/`: Radicale's web interface would run with the rights of the application, and a DAV server that sends security headers of its own could weaken those of this site (R-SEC-5, R-SEC-32).
- Keep `import nymphmist-headers` at the level of the site, not inside a `handle` block: there it applies to every response of the site, redirects and errors included, because Caddy sets these headers before handling the request; inside a block it would apply to that block's responses only.
- Keep the upstream fixed: the proxy must never forward to an address taken from the request (R-SEC-30).
- Access logs are off unless a `log` directive turns them on. When on, Caddy writes the `Authorization` header as `REDACTED` since version 2.5; do not set the global option [`log_credentials`](https://caddyserver.com/docs/caddyfile/options#log-credentials), which would write the credentials in clear.
- If Caddy authenticates instead of Radicale (`basic_auth`, called `basicauth` before Caddy 2.8, or `forward_auth`), `/dav/` must authenticate in the same way, and the user name must reach Radicale in a header that Caddy sets, overwriting any value sent by the client.
