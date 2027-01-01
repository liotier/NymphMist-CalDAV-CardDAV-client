#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# Runs a recipe of the front page's Quickstart as README.md gives it, in this
# checkout in place of the clone that it begins with.
#
# Usage: sh test/deploy/quickstart.sh 'title of the recipe' [domain]
# The domain takes the place of the one that the reader fills in.

set -eu
cd "$(dirname "$0")/../.."
title=$1
domain=${2:-}
recipe=$(awk -v title="### $title" '/^##/ { on = $0 == title } on && /^```$/ { exit } block { print } on && /^```bash$/ { block = 1 }' README.md)
folder=$(printf '%s\n' "$recipe" | sed -n 's|^cd NymphMist-CalDAV-CardDAV-client/*|./|p')
commands=$(printf '%s\n' "$recipe" | grep -v -e '^git clone ' -e '^cd ')
[ -d "$folder" ] && [ -n "$commands" ] || {
	echo "README.md has no recipe \"$title\" any more" >&2
	exit 1
}
if [ -n "$domain" ]; then
	printf '%s\n' "$commands" | grep -q 'YOUR\.DOMAIN' || {
		echo "The recipe \"$title\" has no domain to fill in" >&2
		exit 1
	}
	commands=$(printf '%s\n' "$commands" | sed "s/YOUR\.DOMAIN/$domain/g")
fi
cd "$folder"
printf '%s\n' "$commands" | sh -eux
