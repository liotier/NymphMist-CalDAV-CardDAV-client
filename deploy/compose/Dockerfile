# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# The image of NymphMist (deploy/compose/README.md): the application, built
# from this repository, served by Caddy with the reference Caddyfile. The
# images it is made from are named by their digests, so that a rebuilt one
# comes as a change of this file, which Dependabot proposes (specification
# 8.7). Built from the repository's root:
#   docker build -f deploy/compose/Dockerfile .
# The build context holds only what the build needs (/.dockerignore).

# The build's output is platform-independent: build on the builder's own
# platform, without emulation, whatever the target.
FROM --platform=$BUILDPLATFORM node:26-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS build
WORKDIR /src
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/core/package.json packages/core/
COPY packages/calendar-views/package.json packages/calendar-views/
COPY packages/elements/package.json packages/elements/
COPY apps/web/package.json apps/web/
# Exactly the locked versions; no package runs an install script.
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY packages packages
COPY apps apps
RUN npm run build
COPY deploy/caddy/Caddyfile deploy/compose/caddyfile.sh ./
RUN sh caddyfile.sh Caddyfile Caddyfile.compose

FROM caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
ARG VERSION=source
LABEL org.opencontainers.image.title="NymphMist" \
	org.opencontainers.image.description="A standards-first CalDAV and CardDAV web client" \
	org.opencontainers.image.version="$VERSION" \
	org.opencontainers.image.licenses="AGPL-3.0-or-later" \
	org.opencontainers.image.vendor="NymphMist contributors" \
	org.opencontainers.image.url="https://github.com/liotier/NymphMist-CalDAV-CardDAV-client" \
	org.opencontainers.image.documentation="https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/tree/main/deploy/compose" \
	org.opencontainers.image.source="https://github.com/liotier/NymphMist-CalDAV-CardDAV-client"
COPY LICENSE /usr/share/licenses/nymphmist/LICENSE
COPY --from=build /src/apps/web/dist /srv/nymphmist
COPY --from=build /src/Caddyfile.compose /etc/caddy/Caddyfile
RUN caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile \
	&& addgroup -S nymphmist && adduser -S -D -H -G nymphmist nymphmist
# Caddy needs no privilege: the container engine lets any user bind the
# ports below 1024 inside the container, and /data and /config, where it
# keeps certificates and state, are writable by every user.
USER nymphmist
# Is Caddy there, with its configuration ? Asked where it is administered, an
# address that only the container reaches: those of the sites are settings.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --start-interval=1s \
	CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:2019/config/"]
