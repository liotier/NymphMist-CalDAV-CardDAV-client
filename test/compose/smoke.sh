#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# Checks a running Compose stack (deploy/compose/) from outside, as CI does
# after starting it (specification 8.6): the application and its headers,
# discovery, Radicale under /dav/ without a browser dialog and on the native
# clients' host with one, and a contact written through /dav/ then read back
# on the native host. It leaves that contact in an address book of its own,
# "Compose smoke test", which a second run finds in its way: with "persisted",
# to be run after the stack was taken down and started again or at once, it
# checks that the contact is still there, then deletes that address book,
# unless something else was put in it since.
#
# Usage: NM_USER=name NM_PASSWORD=password sh test/compose/smoke.sh [persisted]
# NM_APP and NM_DAV override http://localhost:8080 and http://localhost:8081.

set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
app=${NM_APP:-http://localhost:8080}
dav=${NM_DAV:-http://localhost:8081}
user=${NM_USER:?NM_USER is not set}
: "${NM_PASSWORD:?NM_PASSWORD is not set}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# The credentials reach curl in a file, never on its command line.
umask 077
printf 'machine localhost login %s password %s\n' "$user" "$NM_PASSWORD" >"$work/netrc"

fail() {
	echo "not ok - $*" >&2
	exit 1
}
pass() { echo "ok - $*"; }

# request METHOD URL [curl options]: sets $status; headers and body in $work.
request() {
	method=$1
	url=$2
	shift 2
	status=$(curl -sS -X "$method" -o "$work/body" -D "$work/headers" -w '%{http_code}' "$@" "$url")
}

# header NAME: the value of the last NAME header of the last response.
header() {
	grep -i "^$1:" "$work/headers" | tail -n 1 | sed -e 's/^[^:]*:[[:space:]]*//' -e 's/\r$//'
}

card=/dav/$user/compose-smoke/smoke.vcf
uid=UID:nymphmist-compose-smoke

if [ "${1:-}" = persisted ]; then
	request GET "$dav/$user/compose-smoke/smoke.vcf" --netrc-file "$work/netrc"
	[ "$status" = 200 ] && grep -q "$uid" "$work/body" || fail "the contact survives a restart (status $status)"
	pass 'the contact survives a restart'
	request PROPFIND "$app/dav/$user/compose-smoke/" -H 'Depth: 1' --netrc-file "$work/netrc"
	[ "$status" = 207 ] || fail "the address book is listed (status $status)"
	held=$(grep -o '<href>[^<]*/compose-smoke/[^<]\{1,\}</href>' "$work/body" | sort -u | wc -l)
	if [ "$held" -ne 1 ]; then
		echo "left: the address book \"Compose smoke test\", which holds $held contacts"
		exit 0
	fi
	request DELETE "$app/dav/$user/compose-smoke/" --netrc-file "$work/netrc"
	[ "$status" = 200 ] || [ "$status" = 204 ] || fail "the address book is deleted (status $status)"
	request GET "$dav/$user/compose-smoke/smoke.vcf" --netrc-file "$work/netrc"
	[ "$status" = 404 ] || fail "the address book is gone (status $status)"
	pass 'the address book of this test is deleted'
	exit 0
fi

policy=$(sed -n 's/^[[:space:]]*Content-Security-Policy "\(.*\)"$/\1/p' "$root/deploy/caddy/Caddyfile")
[ -n "$policy" ] || fail 'the policy of deploy/caddy/Caddyfile is readable'

# The first request waits for Caddy, which may still be starting.
request GET "$app/" --retry 30 --retry-delay 1 --retry-all-errors
[ "$status" = 200 ] || fail "the application answers (status $status)"
grep -q 'type="module"' "$work/body" || fail 'the application is the built one'
[ "$(header content-security-policy)" = "$policy" ] || fail "the policy is the reference one: $(header content-security-policy)"
[ "$(header cache-control)" = no-cache ] || fail 'index.html is revalidated'
[ "$(header x-content-type-options)" = nosniff ] || fail 'nosniff'
[ -n "$(header strict-transport-security)" ] || fail 'HSTS'
pass 'the application, with the reference headers (R-SEC-4, R-SEC-5)'

request GET "$app/config.json"
[ "$status" = 200 ] && grep -q '"/dav/"' "$work/body" || fail "config.json (status $status)"
grep -q '"/feeds/"' "$work/body" || fail 'config.json points at the feed fetcher'
pass 'config.json points at /dav/ and at /feeds/'

request GET "$app/.well-known/carddav"
[ "$status" = 301 ] && [ "$(header location)" = /dav/ ] || fail "discovery redirects to /dav/ (status $status)"
pass 'discovery redirects to /dav/ (RFC 6764)'

request PROPFIND "$app/dav/" -H 'Depth: 0'
[ "$status" = 401 ] || fail "/dav/ asks for credentials (status $status)"
[ -z "$(header www-authenticate)" ] || fail '/dav/ sends no WWW-Authenticate'
pass '/dav/ refuses without a browser dialog (R-SIGN-2)'

request PROPFIND "$dav/" -H 'Depth: 0'
[ "$status" = 401 ] || fail "the native host asks for credentials (status $status)"
header www-authenticate | grep -q '^Basic' || fail 'the native host sends WWW-Authenticate'
pass 'the native host asks for credentials in the usual way'

request PROPFIND "$app/dav/$user/" -H 'Depth: 0' --netrc-file "$work/netrc"
[ "$status" = 207 ] && grep -q "/dav/$user/" "$work/body" || fail "the principal under /dav/ (status $status)"
pass 'Radicale under /dav/ knows its mount point'

request GET "$app/feeds/" -H 'Feed-URL: https://127.0.0.1/'
[ "$status" = 401 ] && [ -z "$(header www-authenticate)" ] || fail "the feed fetcher answers users only (status $status)"
request GET "$app/feeds/" -H 'Feed-URL: https://radicale:5232/' --netrc-file "$work/netrc"
[ "$status" = 403 ] && grep -q '"port"' "$work/body" || fail "the feed fetcher answers a user (status $status)"
request GET "$app/feeds/" -H 'Feed-URL: https://localhost/' --netrc-file "$work/netrc"
[ "$status" = 403 ] && grep -q '"private"' "$work/body" || fail "the feed fetcher reaches nothing private (status $status)"
pass 'the feed fetcher answers users only, and reaches nothing private (R-SEC-31)'

# Out to the Internet, which is what it is for: a file of this repository, at
# this commit. Only where this machine reaches it by itself, so that neither
# an outage nor a proxy between makes the test fail.
public=https://raw.githubusercontent.com/liotier/NymphMist-CalDAV-CardDAV-client/$(git -C "$root" rev-parse HEAD)/test/fixtures/corpus/google-event.ics
if curl --silent --fail --noproxy '*' --max-time 20 --output "$work/public.ics" "$public"; then
	request GET "$app/feeds/" -H "Feed-URL: $public" --netrc-file "$work/netrc"
	[ "$status" = 200 ] && cmp -s "$work/public.ics" "$work/body" || fail "the feed fetcher reaches the Internet (status $status): $(head -c 300 "$work/body")"
	pass 'the feed fetcher brings a calendar from the Internet, as it is (8.4)'
else
	echo "skipped: this machine does not reach $public by itself"
fi

cat >"$work/mkcol.xml" <<'EOF'
<?xml version="1.0" encoding="utf-8"?>
<mkcol xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:carddav">
  <set><prop>
    <resourcetype><collection/><C:addressbook/></resourcetype>
    <displayname>Compose smoke test</displayname>
  </prop></set>
</mkcol>
EOF
request MKCOL "$app/dav/$user/compose-smoke/" --netrc-file "$work/netrc" \
	-H 'Content-Type: application/xml; charset=utf-8' --data-binary "@$work/mkcol.xml"
[ "$status" = 201 ] || fail "an address book is created (status $status)"
printf 'BEGIN:VCARD\r\nVERSION:3.0\r\n%s\r\nFN:Compose smoke test\r\nN:test;Compose smoke;;;\r\nEND:VCARD\r\n' "$uid" >"$work/card.vcf"
request PUT "$app$card" --netrc-file "$work/netrc" -H 'If-None-Match: *' \
	-H 'Content-Type: text/vcard; charset=utf-8' --data-binary "@$work/card.vcf"
[ "$status" = 201 ] || fail "a contact is written (status $status)"
pass 'an address book and a contact written through /dav/'

request GET "$dav/$user/compose-smoke/smoke.vcf" --netrc-file "$work/netrc"
[ "$status" = 200 ] && grep -q "$uid" "$work/body" || fail "the contact read on the native host (status $status)"
pass 'the same contact read on the native host'
