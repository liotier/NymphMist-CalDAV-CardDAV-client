#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# The M4 manual acceptance (docs/development/acceptance/m4.md, section 3), on the
# machine that runs the stack; it needs Docker and nothing else.
#
#   m4.sh up [ADDRESS...]  build and start the stack, with the account alice;
#                          DAVx5 and Thunderbird reach Radicale at
#                          http://ADDRESS:8081/ for each address given, and
#                          CardBook, which refuses plain HTTP, at
#                          https://ADDRESS:8443/, with a certificate signed
#                          by nobody; NymphMist itself is then at
#                          https://ADDRESS:8444/, for a browser on a phone;
#                          run again, after "git pull" above all, it keeps
#                          the data, the account and, when none is given,
#                          the addresses
#   m4.sh status           say what runs, at which addresses it answers, and
#                          who last asked Radicale for something
#   m4.sh seed             create the three address books as they start
#   m4.sh edit STEP...     make NymphMist's edits of G1, G2, G3, G4 or G5,
#                          and check each
#   m4.sh check STEP...    check the server after each STEP: round0, G1, G2,
#                          G3, G4, G5, D1, D2, D3, T2, C2
#   m4.sh calendars        create the calendars of the M5 review around the
#                          present week, and print what to look for
#                          (docs/development/acceptance/m5.md, section 6)
#   m4.sh show             the groups as the server holds them now
#   m4.sh dump             save the stored cards in a new folder here
#   m4.sh down             stop the stack and delete everything it made
#   m4.sh tool SCRIPT...   run a script of the folder above this one, for
#                          the review of another milestone (../m6/m6.sh)
#   m4.sh ready            fail, and say why, when the stack is not that of
#                          this version of NymphMist
#
# The password of alice comes from M4_PASSWORD, or is asked for; it is
# written nowhere but hashed, in the volume of Radicale.
# M4_APP_PORT, M4_DAV_PORT, M4_HTTPS_PORT and M4_APP_HTTPS_PORT replace 8080,
# 8081, 8443 and 8444 where those are taken; set them for every command.

set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
root=$(cd "$here/../../.." && pwd)
compose_dir=$root/deploy/compose
# The script that the messages name: ../m6/m6.sh calls this one.
program=${M4_PROGRAM:-m4.sh}
state=${XDG_STATE_HOME:-$HOME/.local/state}/nymphmist-m4
override=$state/compose.override.yaml
# Where the accounts were until January 2027.
former_users=$compose_dir/radicale/users
user=alice
user_name=$(id -un)
app_port=${M4_APP_PORT:-8080}
dav_port=${M4_DAV_PORT:-8081}
https_port=${M4_HTTPS_PORT:-8443}
app_https_port=${M4_APP_HTTPS_PORT:-8444}

# The stack's settings, whatever deploy/compose/.env says of another one.
# The HTTPS port, unused here, is any free one.
export NYMPHMIST_ADDRESS=http://localhost DAV_ADDRESS=http://:8081
export PUBLISH_HTTP=127.0.0.1:$app_port PUBLISH_HTTPS=127.0.0.1: PUBLISH_DAV=127.0.0.1:$dav_port

die() {
	echo "$program: $*" >&2
	exit 2
}

# Docker answers this user; otherwise says what to do about it.
docker_ready() {
	local problem
	command -v docker >/dev/null || die 'Docker is missing (deploy/compose/README.md, "Before you start").'
	docker compose version >/dev/null 2>&1 || die 'the Compose plugin of Docker is missing (deploy/compose/README.md, "Before you start").'
	problem=$(docker version --format '{{.Server.Version}}' 2>&1 >/dev/null) && return
	case $problem in
	*'permission denied'*)
		# "id" with a name reads the user database; this shell keeps the groups it started with.
		if [[ " $(id -nG "$user_name") " == *' docker '* ]]; then
			die "$user_name is in the docker group, but this shell started before: run \"newgrp docker\", then this command again, or log out and back in."
		fi
		die "$user_name may not use Docker: run this script with \"sudo --preserve-env=M4_PASSWORD\", or join the docker group, which amounts to root."
		;;
	*) die "the Docker daemon does not answer; on Debian, \"sudo systemctl enable --now docker\" starts it. Docker says: $problem" ;;
	esac
}

# A project name of its own: neither the data nor the containers of another
# NymphMist stack on this machine are touched.
compose() {
	docker compose --progress quiet --project-name nymphmist-m4 --profile tools -f "$compose_dir/compose.yaml" -f "$compose_dir/compose-source.yaml" -f "$override" "$@"
}

# What the stack is made from, as of the last commit: Git's names for the
# content of those folders and files. Empty where Git cannot tell.
sources() {
	git -C "$root" rev-parse HEAD:apps HEAD:packages HEAD:deploy HEAD:package-lock.json HEAD:test/manual/m4/m4.sh 2>/dev/null || true
}

# The stack is there, and made by this version of NymphMist: after "git
# pull", the servers and the image that runs the scripts are still the old ones.
stale() {
	local now
	now=$(sources)
	[ -n "$now" ] && [ "$now" != "$(cat "$state/sources" 2>/dev/null || true)" ]
}

set_up() {
	[ -f "$override" ] || die "the stack is not set up: run \"$program up\" first."
}

ready() {
	set_up
	if stale; then
		die "the stack still runs another version of NymphMist: run \"$program up\" first, which brings it up to date and keeps its data, its account and its addresses."
	fi
}

# The addresses of the stack that is there.
addresses() {
	[ ! -f "$override" ] || sed -n "s/^ *- '\(.*\):[0-9]*:8443'\$/\1/p" "$override"
}

# What to do when no address was given. Those of an earlier "up" are only
# named: where the stack listens is for a person to decide.
alone() {
	local former
	former=$(sed 's/IP://g; s/,/ /g' "$state/tls/names" 2>/dev/null || true)
	echo "Only this machine reaches the stack: a phone or another computer cannot, but through a tunnel."
	echo "For them, give its addresses here: $program up ${former:-ADDRESS...}"
}

password() {
	if [ -z "${M4_PASSWORD:-}" ]; then
		read -rsp "Password of $user: " M4_PASSWORD </dev/tty
		echo >&2
		[ -n "$M4_PASSWORD" ] || die 'the password is empty.'
	fi
	export M4_PASSWORD
}

# Who wrote what, for the checks that depend on it. Radicale logs on its
# standard error, which "docker logs" keeps apart.
write_log() {
	docker logs "$(compose ps -q radicale)" 2>&1 | grep -E '(PUT|DELETE|MOVE) re' >"$state/writes.log" || true
}

# Runs a script of the folder above this one, named from there; options of
# "docker compose run" may precede.
tool() {
	local options=()
	while [[ $1 == -* ]]; do
		options+=("$1" "$2")
		shift 2
	done
	password
	compose run --rm -T --no-deps --user "$(id -u):$(id -g)" ${options[@]+"${options[@]}"} tools \
		node --disable-warning=ExperimentalWarning "test/manual/$1" "${@:2}"
}

write_override() {
	cat <<-YAML
		# Written by test/manual/m4/m4.sh up.
		services:
		  web:
		    ports:
		      - '127.0.0.1:$dav_port:8081'
	YAML
	local address
	for address in "$@"; do echo "      - '$address:$dav_port:8081'"; done
	if [ $# -gt 0 ]; then
		for address in "$@"; do
			echo "      - '$address:$https_port:8443'"
			echo "      - '$address:$app_https_port:8444'"
		done
		cat <<-YAML
			    environment:
			      NYMPHMIST_ADDRESS: 'http://localhost, http://:8446'
			    command: [caddy, run, --config, /m4/Caddyfile, --adapter, caddyfile]
			    volumes:
			      - '$state/tls:/m4:ro'
		YAML
	fi
	# The scripts run in the stack's build stage, which holds Node.js and
	# NymphMist's core, and share the web server's network: there, NymphMist
	# is on a loopback host, as R-PROTO-6 asks of plain HTTP.
	cat <<-YAML
		  tools:
		    profiles: [tools]
		    build:
		      context: ../..
		      dockerfile: deploy/compose/Dockerfile
		      target: build
		    network_mode: service:web
		    environment:
		      M4_PASSWORD:
		      M4_USER: $user
		      M4_STATE: /state
		    volumes:
		      - '${here%/*}:/src/test/manual:ro'
		      - '$state:/state'
		    read_only: true
		    cap_drop: [ALL]
		    security_opt: [no-new-privileges:true]
	YAML
}

# Radicale over HTTPS too, on the addresses given, with a certificate signed
# by nobody that names them all. A client that connects to an IP address
# sends no server name, hence default_sni.
write_tls() {
	local address names=''
	command -v openssl >/dev/null || die 'openssl is missing: on Debian, "sudo apt install openssl".'
	mkdir -p "$state/tls"
	for address in "$@"; do
		address=${address#[}
		names+=${names:+,}IP:${address%]}
	done
	if [ "$(cat "$state/tls/names" 2>/dev/null || true)" != "$names" ]; then
		openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 30 \
			-subj '/CN=NymphMist M4 acceptance' -addext "subjectAltName=$names" \
			-addext 'basicConstraints=critical,CA:FALSE' -addext 'extendedKeyUsage=serverAuth' \
			-keyout "$state/tls/key.pem" -out "$state/tls/cert.pem" 2>/dev/null
		# Caddy runs as another user; the folder above is closed to the others of this machine.
		chmod 644 "$state/tls/key.pem"
		echo "$names" >"$state/tls/names"
	fi
	address=${1#[}
	cat >"$state/tls/Caddyfile" <<-CADDY
		{
			default_sni ${address%]}
		}
		import /etc/caddy/Caddyfile
		https://:8443 {
			tls /m4/cert.pem /m4/key.pem
			request_body {
				max_size 20MB
			}
			reverse_proxy radicale:5232 {
				header_up -X-Script-Name
			}
		}
		# NymphMist, for a phone. Its page comes from the witness that
		# ../finger/finger.sh starts in the same network, while it runs.
		https://:8444 {
			tls /m4/cert.pem /m4/key.pem
			@page path / /witness /witness.js
			reverse_proxy @page 127.0.0.1:8090 127.0.0.1:8446 {
				lb_policy first
				lb_retries 1
				fail_duration 1s
			}
			reverse_proxy 127.0.0.1:8446
		}
	CADDY
}

# Runs a command of the shell where the accounts are, with what it is given.
in_radicale() {
	compose run --rm --no-deps -T --entrypoint sh radicale -c "umask 077 && cd /var/lib/radicale && touch -a users && $1"
}

add_user() {
	if in_radicale "grep -q '^$user:' users" </dev/null; then
		echo "$user has an account already: her password stays, and M4_PASSWORD must be the same."
	elif [ -f "$former_users" ] && grep -q "^$user:" "$former_users"; then
		grep "^$user:" "$former_users" | in_radicale 'cat >>users'
		echo "$user's account moved into the volume of Radicale, with her password."
	else
		printf '%s\n' "$M4_PASSWORD" | in_radicale "htpasswd -iB users $user" 2>/dev/null
		echo "$user has an account now."
	fi
}

# A server may take some seconds to answer once its container runs. It runs on
# this machine: whatever proxy the shell has is for others.
answers() {
	local code deadline=$((SECONDS + ${patience:-20}))
	while true; do
		code=$(curl -s --noproxy '*' -o /dev/null -w '%{http_code}' --max-time 5 "$@" || true)
		[ "$code" != 200 ] || return 0
		[ "$SECONDS" -lt "$deadline" ] || return 1
		sleep 1
	done
}

up() {
	local address before known=''
	[ ! -f "$override" ] || known=yes
	mapfile -t before < <(addresses)
	if [ $# -eq 0 ] && [ ${#before[@]} -gt 0 ]; then
		set -- "${before[@]}"
		echo "At the same addresses as before: $*"
	fi
	for address in "$@"; do
		[[ $address =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ || $address =~ ^\[[0-9A-Fa-f:.]+\]$ ]] ||
			die "\"$address\" is neither an IPv4 address nor an IPv6 address in brackets."
	done
	mkdir -p "$state"
	chmod 700 "$state"
	[ $# -eq 0 ] || write_tls "$@"
	write_override "$@" >"$override"
	password
	add_user
	rm -f "$state/sources"
	echo 'Building and starting the stack; the first time takes a few minutes.'
	compose build
	# A service of an earlier version may still run: the feed fetcher (ADR 0020).
	compose up --detach --wait --remove-orphans web radicale
	sources >"$state/sources"

	if command -v curl >/dev/null; then
		answers "http://localhost:$app_port/" || die "NymphMist does not answer at http://localhost:$app_port/."
		for address in "$@"; do
			answers -X OPTIONS "http://$address:$dav_port/" || die "Radicale does not answer at http://$address:$dav_port/."
			answers --cacert "$state/tls/cert.pem" -X OPTIONS "https://$address:$https_port/" || die "Radicale does not answer at https://$address:$https_port/."
			answers --cacert "$state/tls/cert.pem" "https://$address:$app_https_port/" || die "NymphMist does not answer at https://$address:$app_https_port/."
		done
	fi
	echo 'The stack runs:'
	for address in "$@"; do echo "  Radicale at http://$address:$dav_port/ (DAVx5, Thunderbird) and https://$address:$https_port/ (CardBook)"; done
	[ $# -eq 0 ] || echo "  Certificate, signed by nobody: $(openssl x509 -in "$state/tls/cert.pem" -noout -fingerprint -sha256 | sed 's/.*=/SHA-256 /')"
	echo "  NymphMist at http://localhost:$app_port/, on this machine"
	for address in "$@"; do echo "  NymphMist at https://$address:$app_https_port/, for a phone: its browser warns of the certificate above"; done
	[ $# -gt 0 ] || alone
	[ -z "$known" ] || echo 'Close every tab of NymphMist, on every device, and open new ones: a tab that stayed open still runs the former version.'
	# ../guide.sh says by itself what comes next.
	[ -z "${M4_GUIDED:-}" ] || return 0
	# Each check keeps what it saw: a review is under way.
	if compgen -G "$state/*.json" >/dev/null; then
		echo "The review goes on where it was: take its next step. (\"$program seed\" would start it again, and delete what it has made.)"
	else
		echo "Next: $program seed"
	fi
}

# One line for each thing that a client may ask for; from this machine, so
# that a firewall or the network between is not seen.
status() {
	local address known failed=0 patience=0
	set_up
	mapfile -t known < <(addresses)
	say() {
		local what=$1
		shift
		if answers "$@"; then echo "  answers         $what"; else
			echo "  DOES NOT ANSWER $what"
			failed=1
		fi
	}
	compose ps --all --format '{{.Service}}: {{.Status}}' | sed 's/^/  /'
	if stale; then echo "  They are of another version of NymphMist: run \"$program up\"."; fi
	say "http://localhost:$app_port/   NymphMist" "http://localhost:$app_port/"
	say "http://localhost:$dav_port/   Radicale" -X OPTIONS "http://localhost:$dav_port/"
	for address in "${known[@]}"; do
		say "http://$address:$dav_port/   Radicale (DAVx5, Thunderbird)" -X OPTIONS "http://$address:$dav_port/"
		say "https://$address:$https_port/   Radicale (CardBook)" --cacert "$state/tls/cert.pem" -X OPTIONS "https://$address:$https_port/"
		say "https://$address:$app_https_port/   NymphMist, for a phone" --cacert "$state/tls/cert.pem" "https://$address:$app_https_port/"
	done
	[ ${#known[@]} -gt 0 ] || alone
	echo 'The last requests to Radicale, in universal time (a client missing here has not reached it):'
	docker logs "$(compose ps -q radicale)" 2>&1 | grep -E 'request for|[Ff]ailed login' | grep -vE "using '(curl/|node)" | tail -8 |
		sed -E 's/^\[([^]+]*) \+0000\] \[[^]]*\] \[[A-Z]*\] /  \1 /; s/ received//; s/ from [0-9a-f.:]+ \(forwarded for (.*)\) using/ from \1 using/; s/ HTTP\/[0-9.]+$//' || true
	return "$failed"
}

check() {
	local status=0
	write_log
	tool m4/m4.ts check "$1" || status=$?
	case ${1^^} in
	D1 | D2 | D3 | T2 | C2) if [ "$status" -lt 2 ]; then tool m4/nymphmist.ts read "${1^^}" || status=$?; fi ;;
	esac
	return "$status"
}

dump() {
	local folder
	folder=$PWD/m4-dump-$(date +%Y%m%d-%H%M%S)
	mkdir "$folder"
	tool --volume "$folder:/out" m4/m4.ts dump /out
	echo "The stored cards are in $folder, one folder per address book."
}

down() {
	[ -f "$override" ] || die 'there is no stack to stop.'
	compose down --volumes --rmi local --remove-orphans
	case $(cat "$state/users-file" 2>/dev/null || true) in
	created) rm -f "$former_users" ;;
	extended) sed -i "/^$user:/d" "$former_users" ;;
	esac
	rm -rf "$state"
	echo "The stack, its data, its images and $user's account are gone."
}

usage='usage: m4.sh up [ADDRESS...] | status | seed | edit STEP... | check STEP... | calendars | show | dump | down'
command=${1:-}
[ $# -gt 0 ] && shift
case $command in
# For ../guide.sh: whether a stack is there, and of another version.
stale)
	[ -f "$override" ] && stale
	exit
	;;
up | status | seed | edit | check | calendars | show | dump | down | tool | ready) docker_ready ;;
*) die "$usage" ;;
esac
case $command in
up | down | status) ;;
*) ready ;;
esac
case $command in
up) up "$@" ;;
status) status ;;
seed) tool m4/m4.ts seed ;;
edit)
	[ $# -gt 0 ] || die "$usage"
	password
	# Stops at the first failure: each step starts from the previous one's result.
	for step in "$@"; do
		echo
		tool m4/nymphmist.ts edit "${step^^}"
		check "$step"
	done
	;;
check)
	[ $# -gt 0 ] || die "$usage"
	password
	failed=0
	for step in "$@"; do
		echo
		check "$step" || failed=$?
	done
	exit "$failed"
	;;
calendars) tool m4/calendars.ts ;;
show) tool m4/m4.ts show ;;
dump) dump ;;
down) down ;;
ready) ;;
tool)
	[ $# -gt 0 ] || die "$usage"
	write_log
	tool "$@"
	;;
esac
