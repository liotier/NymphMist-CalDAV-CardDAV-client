#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# Makes the files of the release again (R-SEC-51), from the commit alone, in
# another folder, another time zone and with other permissions; they must be
# those of dist/, byte for byte.
#
# Usage: npm run build && npm run package && sh test/deploy/reproducible.sh

set -eu
cd "$(dirname "$0")/../.."
here=$PWD
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
umask 077
export TZ=Pacific/Auckland
git clone --quiet . "$work/elsewhere"
cd "$work/elsewhere"
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm run package
diff "$here/dist/SHA256SUMS" dist/SHA256SUMS
echo 'ok - the same commit gives the same files'
