# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors
#
# The two images of the Compose stack (deploy/compose/README.md) that are
# built from this repository: the application, served by Caddy with the
# reference Caddyfile, and the feed fetcher. Built from the repository's root:
#   docker build -f deploy/compose/Dockerfile --target web .
#   docker build -f deploy/compose/Dockerfile --target feeds .
# The build context holds only what the build needs (/.dockerignore).

# The build's output is platform-independent: build on the builder's own
# platform, without emulation, whatever the target.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
WORKDIR /src
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/core/package.json packages/core/
COPY packages/calendar-views/package.json packages/calendar-views/
COPY packages/elements/package.json packages/elements/
COPY apps/web/package.json apps/web/
COPY apps/feed-fetcher/package.json apps/feed-fetcher/
# Exactly the locked versions; no package runs an install script.
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY packages packages
COPY apps apps
RUN npm run build
COPY deploy/caddy/Caddyfile deploy/compose/caddyfile.sh ./
RUN sh caddyfile.sh Caddyfile Caddyfile.compose
# This stack has the feed fetcher: the default settings, with its address.
RUN sed -i 's|"feedFetcher": null|"feedFetcher": "/feeds/"|' apps/web/dist/config.json \
	&& grep -q '"feedFetcher": "/feeds/"' apps/web/dist/config.json

# Nothing but Node.js and the fetcher, which has no dependency.
FROM node:22-bookworm-slim AS feeds
COPY --from=build /src/apps/feed-fetcher/package.json /srv/feeds/
COPY --from=build /src/apps/feed-fetcher/dist /srv/feeds/dist
USER node
EXPOSE 8090
CMD ["node", "/srv/feeds/dist/main.js"]

FROM caddy:2.11.9-alpine AS web
COPY --from=build /src/apps/web/dist /srv/nymphmist
COPY --from=build /src/Caddyfile.compose /etc/caddy/Caddyfile
RUN caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile \
	&& addgroup -S nymphmist && adduser -S -D -H -G nymphmist nymphmist
# Caddy needs no privilege: the container engine lets any user bind the
# ports below 1024 inside the container, and /data and /config, where it
# keeps certificates and state, are writable by every user.
USER nymphmist
