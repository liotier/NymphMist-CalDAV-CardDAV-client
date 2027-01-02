#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# The stack without a DAV server (deploy/compose/README.md), by the commands
# of its guide, for a Radicale that runs already in a container on a network
# of its own; then checked from outside, and removed.
#
# Usage: NM_RELEASE=file:///folder sh test/deploy/alone.sh

set -eu
here=$(cd "$(dirname "$0")" && pwd)
export NM_USER=alice NM_PASSWORD=wonderland
guide=deploy/compose/README.md
image=$(sed -n 's/^ *image: \(ghcr.io\/kozea\/.*\)$/\1/p' "$here/../../deploy/compose/compose.yaml")
work=$(mktemp -d)
cd "$work"
clean() {
	docker compose down --volumes || true
	docker rm --force --volumes nymphmist-test-dav >/dev/null 2>&1 || true
	docker network rm nymphmist-test-dav >/dev/null 2>&1 || true
	rm -rf "$work"
}
trap clean EXIT

# Somebody's Radicale, set up by other means than ours: no password is hashed,
# and it has another name and another port than those we assume.
docker network create nymphmist-test-dav >/dev/null
docker run --detach --name nymphmist-test-dav --network nymphmist-test-dav --publish 127.0.0.1:8081:5233 \
	--entrypoint sh "$image" -c "echo $NM_USER:$NM_PASSWORD >/tmp/users && exec /app/bin/python /app/bin/radicale --hosts 0.0.0.0:5233 --auth-type htpasswd --auth-htpasswd-filename /tmp/users --auth-htpasswd-encryption plain" >/dev/null
# It runs already, says the guide.
curl -sS -o /dev/null --retry 30 --retry-delay 1 --retry-all-errors http://localhost:8081/

printf '%s\n' DAV_NETWORK=nymphmist-test-dav RADICALE_ADDRESS=nymphmist-test-dav:5233 >.env
sh "$here/recipe.sh" $guide 'NymphMist alone'
sh "$here/smoke.sh"
sh "$here/smoke.sh" persisted
[ "${NM_WITHOUT_BROWSER:-}" = 1 ] || node "$here/sign-in.mjs"
# A web server in front passes its own host name on.
name=$(curl -sS -o /dev/null -w '%{http_code}' -H 'Host: nymphmist.example.org' -H 'X-Forwarded-For: 192.0.2.1' -X PROPFIND -u "$NM_USER:$NM_PASSWORD" http://localhost:8080/dav/$NM_USER/)
[ "$name" = 207 ] || {
	echo "not ok - another host name ($name)" >&2
	exit 1
}
echo 'ok - any host name, behind another web server'
