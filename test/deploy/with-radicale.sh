#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# The stack with Radicale (deploy/compose/README.md), by the commands of its
# guide, in a folder that holds nothing else; then checked from outside, taken
# down and started again, and removed.
#
# Usage: NM_RELEASE=file:///folder sh test/deploy/with-radicale.sh
# $NM_RELEASE is where the files of the release are. The image is the one that
# Docker has under the name of the published one, or that one.

set -eu
here=$(cd "$(dirname "$0")" && pwd)
export NM_USER=alice NM_PASSWORD=wonderland
guide=deploy/compose/README.md
work=$(mktemp -d)
cd "$work"
trap 'docker compose down --volumes; rm -rf "$work"' EXIT

sh "$here/recipe.sh" $guide 'Start it'
sh "$here/recipe.sh" $guide 'Create the accounts'
sh "$here/smoke.sh"
[ "${NM_WITHOUT_BROWSER:-}" = 1 ] || node "$here/sign-in.mjs"
docker compose down
docker compose up --detach --wait
sh "$here/smoke.sh" persisted
