#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# Runs the recipe of the front page, "Try it, with Docker", as README.md
# gives it, in this checkout in place of the clone that it begins with.
#
# Usage: sh test/compose/quickstart.sh

set -eu
cd "$(dirname "$0")/../.."
recipe=$(awk '/^## / { on = 0 } /^### Try it, with Docker$/ { on = 1 } on && /^```$/ { exit } block { print } on && /^```bash$/ { block = 1 }' README.md)
folder=$(printf '%s\n' "$recipe" | sed -n 's|^cd NymphMist-CalDAV-CardDAV-client/||p')
commands=$(printf '%s\n' "$recipe" | grep -v -e '^git clone ' -e '^cd ')
[ -d "$folder" ] && [ -n "$commands" ] || {
	echo "README.md has no such recipe any more" >&2
	exit 1
}
cd "$folder"
printf '%s\n' "$commands" | sh -eux
