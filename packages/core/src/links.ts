// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Schemes a link built from untrusted data may use (R-SEC-3). `geo:` is
 * deliberately absent: it is displayed as a map link that NymphMist builds
 * itself, never followed as such.
 */
export const LINK_SCHEMES: ReadonlySet<string> = new Set(['https:', 'http:', 'mailto:', 'tel:']);

/**
 * Returns the normalised URL if `raw` is an absolute URL whose scheme is
 * allowed, and `undefined` otherwise (R-SEC-3).
 *
 * The URL is returned as serialised by the URL parser, not as received, so
 * that what is rendered is exactly what was checked: the parser removes tabs
 * and line breaks, which would otherwise let `java\nscript:` through a naive
 * prefix test.
 */
export function safeLinkUrl(raw: string, allowed: ReadonlySet<string> = LINK_SCHEMES): string | undefined {
  const url = URL.parse(raw.trim());
  if (url === null || !allowed.has(url.protocol)) {
    return undefined;
  }
  return url.href;
}
