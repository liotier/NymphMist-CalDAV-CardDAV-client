#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# Runs the commands that a guide gives in one of its sections, as it gives
# them, in the current folder: what is tested is what people are told to type.
# Only what a test cannot have is replaced:
#   - the domain that the reader fills in (YOUR.DOMAIN), by $NM_DOMAIN;
#   - a password typed twice, by $NM_PASSWORD;
#   - the address of the last release, by that of the files under test:
#     $NM_RELEASE, a folder (file:///...) until they are published;
#   - the clone that the commands begin with, by this checkout.
#
# Usage: sh test/deploy/recipe.sh GUIDE 'Title of the section'

set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
guide=$root/$1
title=$2
commands=$(awk -v title="$title" '
	/^```bash$/ { if (on) { block = 1; next } }
	/^```$/ { block = 0 }
	block { print; next }
	/^#+ / { heading = $0; sub(/^#+ /, "", heading); on = heading == title }
' "$guide" | sed \
	-e '/^git clone /d' \
	-e "s|^cd NymphMist-CalDAV-CardDAV-client|cd $root|" \
	-e "s|https://github\.com/[^ ]*/releases/latest/download|${NM_RELEASE:-&}|" \
	-e "s|YOUR\.DOMAIN|${NM_DOMAIN:-&}|g" \
	-e 's/^\(docker compose exec\) \(.* htpasswd -\)B /printf "%s\\n" "$NM_PASSWORD" | \1 -T \2iB /')
[ -n "$commands" ] || {
	echo "$1 has no commands under \"$title\" any more" >&2
	exit 1
}
if printf '%s\n' "$commands" | grep -q 'YOUR\.DOMAIN'; then
	echo "$1, \"$title\": set NM_DOMAIN, the domain to fill in" >&2
	exit 1
fi
printf '%s\n' "$commands" | sh -eux
