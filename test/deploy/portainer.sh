#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# Pastes the stack with Radicale into Portainer Community Edition, as its web
# editor does (the same request of its programming interface), makes the first
# account where its console would, and checks the result from outside. It
# starts a Portainer of its own, with a password made for the occasion, and
# removes everything.
#
# Usage: sh test/deploy/portainer.sh [STACK.yaml]

set -eu
here=$(cd "$(dirname "$0")" && pwd)
stack=${1:-$here/../../deploy/compose/compose.yaml}
portainer=nymphmist-test-portainer
api=http://127.0.0.1:9000/api
export NM_USER=alice NM_PASSWORD=wonderland
work=$(mktemp -d)
umask 077

clean() {
	docker rm --force --volumes $portainer >/dev/null 2>&1 || true
	docker compose --project-name pasted down --volumes >/dev/null 2>&1 || true
	rm -rf "$work"
}
trap clean EXIT
fail() {
	echo "not ok - $*" >&2
	docker logs $portainer 2>&1 | tail -20 >&2
	exit 1
}

# call METHOD PATH [curl options]: what Portainer answers.
call() {
	method=$1
	path=$2
	shift 2
	curl -sS --fail-with-body -X "$method" -H "Authorization: Bearer ${token:-}" "$@" "$api$path"
}

docker run --detach --name $portainer --publish 127.0.0.1:9000:9000 \
	--volume /var/run/docker.sock:/var/run/docker.sock portainer/portainer-ce:lts --http-enabled >/dev/null
curl -sS -o /dev/null --retry 60 --retry-delay 1 --retry-all-errors "$api/system/status"
jq -n --arg secret "$(openssl rand -hex 16)" '{Username: "admin", Password: $secret}' >"$work/administrator.json"
# Whoever starts it reads in its log what the first administrator has to show.
setup=$(docker logs $portainer 2>&1 | sed -n 's/^setup_token=//p')
call POST /users/admin/init -H "X-Setup-Token: $setup" --json "@$work/administrator.json" >/dev/null || fail 'an administrator'
token=$(call POST /auth --json "@$work/administrator.json" | jq -r .jwt)
environment=$(call POST /endpoints -F Name=local -F EndpointCreationType=1 | jq -r .Id)
echo "ok - Portainer $(call GET /system/status | jq -r .Version) runs, and manages this Docker"

jq -n --rawfile stack "$stack" '{name: "pasted", stackFileContent: $stack, env: []}' >"$work/stack.json"
call POST "/stacks/create/standalone/string?endpointId=$environment" --json "@$work/stack.json" >"$work/answer" || fail "the stack is deployed: $(cat "$work/answer")"
stack=$(jq -r .Id "$work/answer")
# It answers first, and starts the containers then.
for _ in $(seq 60); do
	[ "$(docker inspect --format '{{.State.Running}}' pasted-web-1 2>/dev/null)" = true ] && break
	sleep 1
done
[ "$(docker inspect --format '{{.State.Running}}' pasted-web-1 2>/dev/null)" = true ] || fail "the stack runs: $(call GET "/stacks/$stack")"
echo 'ok - the stack runs as it was pasted'
printf '%s\n' "$NM_PASSWORD" | docker exec --interactive pasted-radicale-1 htpasswd -iB /var/lib/radicale/users "$NM_USER"
sh "$here/smoke.sh"
sh "$here/smoke.sh" persisted
