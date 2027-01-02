#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# The image serves the very files of the archive.
#
# Usage: sh test/deploy/same-site.sh IMAGE ARCHIVE

set -eu
work=$(mktemp -d)
container=$(docker create "$1")
trap 'docker rm "$container" >/dev/null; rm -rf "$work"' EXIT
tar -xzf "$2" -C "$work"
docker cp --quiet "$container:/srv/nymphmist" "$work/image"
diff --recursive "$work"/nymphmist-*/site "$work/image"
echo 'ok - the image and the archive hold the same application'
