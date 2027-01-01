#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# Publishes the images that were tested, one file for each architecture
# (image-amd64.tar.gz, image-arm64.tar.gz, in the current folder), under one
# name: whoever fetches it gets the one of their machine.
#
# Usage: sh scripts/publish-image.sh REPOSITORY VERSION

set -eu
repository=$1
version=$2
set --
for architecture in amd64 arm64; do
	loaded=$(docker load --quiet --input "image-$architecture.tar.gz" | sed -n 's/^Loaded image: //p')
	tag=$repository:$version-$architecture
	docker tag "$loaded" "$tag"
	docker push --quiet "$tag"
	set -- "$@" "$tag"
done
docker buildx imagetools create --tag "$repository:$version" "$@"
