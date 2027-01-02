#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# A recipe for a DAV server that is there already: with a Radicale on its
# usual port, and the Caddy of the distribution as its package leaves it, runs
# the recipe with "localhost" for a domain, then checks the result from
# outside. Caddy makes its own certificates for names under localhost; on a
# domain it would ask an authority for them.
#
# It writes /srv/nymphmist and /etc/caddy/Caddyfile: for a machine that serves
# nothing else, such as a runner of CI.
#
# Usage: sh test/deploy/caddy.sh GUIDE 'Title of the section'
# For a recipe that downloads the release, $NM_RELEASE says from where
# (recipe.sh).

set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
export NM_USER=alice NM_PASSWORD=wonderland NM_DOMAIN=localhost
work=$(mktemp -d)
cd "$work"
(
	umask 077
	printf '%s:%s\n' "$NM_USER" "$NM_PASSWORD" >"$work/users"
)
"$root/.cache/servers/radicale/bin/python" -m radicale --hosts 127.0.0.1:5232 \
	--auth-type htpasswd --auth-htpasswd-filename "$work/users" --auth-htpasswd-encryption plain \
	--rights-type owner_only --storage-filesystem-folder "$work/collections" >"$work/radicale.log" 2>&1 &
radicale=$!
trap 'cd /; kill "$radicale"; rm -rf "$work"' EXIT

# The recipe takes for granted that Radicale answers.
curl -sS --noproxy '*' -o /dev/null --retry 30 --retry-delay 1 --retry-all-errors http://127.0.0.1:5232/ || {
	cat "$work/radicale.log" >&2
	exit 1
}
# It also takes for granted that Caddy may have port 443. On some machines of
# GitHub, a program of theirs ("outbound-proxy") holds that of 127.0.0.2, hence
# not every address is free: Caddy then keeps to 127.0.0.1, where the test looks.
held=$(sudo ss -Hltnp 'sport = :443')
if [ -n "$held" ]; then
	echo "port 443 is held: $held" >&2
	printf '{\n\tdefault_bind 127.0.0.1\n}\n' | cat - /etc/caddy/Caddyfile >"$work/Caddyfile"
	sudo cp "$work/Caddyfile" /etc/caddy/Caddyfile
	sudo systemctl restart caddy
fi

sh "$root/test/deploy/recipe.sh" "$1" "$2"

# Who made the certificates.
authority=/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt
for _ in 1 2 3 4 5 6 7 8 9 10; do
	sudo test -s "$authority" && break
	sleep 1
done
sudo cat "$authority" >"$work/authority.crt"
export CURL_CA_BUNDLE="$work/authority.crt" no_proxy=localhost NO_PROXY=localhost
export NM_APP=https://nymphmist.localhost NM_DAV=https://dav.localhost

sh "$root/test/deploy/smoke.sh"
sh "$root/test/deploy/smoke.sh" persisted
to=$(curl -sS -o /dev/null -w '%{http_code} %{redirect_url}' http://nymphmist.localhost/)
[ "$to" = '308 https://nymphmist.localhost/' ] || {
	echo "not ok - HTTP leads to HTTPS ($to)" >&2
	exit 1
}
echo 'ok - HTTP leads to HTTPS'
[ "${NM_WITHOUT_BROWSER:-}" = 1 ] || node "$root/test/deploy/sign-in.mjs"
