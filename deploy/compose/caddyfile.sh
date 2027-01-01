#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# Derives the Caddyfile of the Compose stack from the reference one, so that
# both keep the same headers and rules (specification 8.6): the two host
# names and Radicale's address become environment variables, with a trial on
# this machine as their default, in front of the Compose service "radicale".
# Fails if the reference no longer contains exactly what is replaced.
#
# Usage: caddyfile.sh deploy/caddy/Caddyfile output

set -eu
reference=$1
output=$2

expect() {
	found=$(grep -c -F -e "$2" "$1" || true)
	if [ "$found" != "$3" ]; then
		echo "$1: expected $3 line(s) containing \"$2\", found $found." >&2
		exit 1
	fi
}

expect "$reference" 'nymphmist.example.org {' 1
expect "$reference" 'dav.example.org {' 1
expect "$reference" 'reverse_proxy 127.0.0.1:5232 {' 2
expect "$reference" 'root * /srv/nymphmist' 1

{
	echo '# Generated when the image was built, by deploy/compose/caddyfile.sh, from'
	echo '# deploy/caddy/Caddyfile: see deploy/compose/README.md.'
	echo
	sed -e 's|^nymphmist\.example\.org {$|{$NYMPHMIST_ADDRESS:http://localhost} {|' \
		-e 's|^dav\.example\.org {$|{$DAV_ADDRESS:http://localhost:8081} {|' \
		-e 's|reverse_proxy 127\.0\.0\.1:5232 {$|reverse_proxy {$RADICALE_ADDRESS:radicale:5232} {|' \
		"$reference"
} >"$output"

expect "$output" '{$NYMPHMIST_ADDRESS:http://localhost} {' 1
expect "$output" '{$DAV_ADDRESS:http://localhost:8081} {' 1
expect "$output" 'reverse_proxy {$RADICALE_ADDRESS:radicale:5232} {' 2
expect "$output" 'example.org {' 0
expect "$output" 'reverse_proxy 127.0.0.1' 0
