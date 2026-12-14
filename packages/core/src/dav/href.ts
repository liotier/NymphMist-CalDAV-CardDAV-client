// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Hrefs (R-PROTO-5). Servers return absolute paths, sometimes full URLs, and
 * percent-encode the same path in different ways. An href is resolved
 * against the URL of the request that returned it; two hrefs are compared
 * through a canonical key, while requests use the resolved URL unchanged,
 * because a server may tell `%40` from `@` (RFC 3986 section 2.2).
 */

/** Resolves an href against the URL of the request that returned it. */
export function resolveHref(href: string, requestUrl: string | URL): URL {
  const url = new URL(href.trim(), requestUrl);
  url.hash = '';
  return url;
}

/**
 * A key that is equal for two URLs naming the same resource: origin as
 * normalised by the URL parser, each path segment decoded and re-encoded in
 * one way, and no trailing slash (RFC 4918 section 5.2 lets a collection be
 * named with or without it, and a collection and a member cannot share a
 * name). The query is kept as it is.
 */
export function hrefKey(url: string | URL): string {
  const parsed = typeof url === 'string' ? new URL(url) : url;
  const segments = parsed.pathname.split('/').map(canonicalSegment);
  let path = segments.join('/');
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }
  return `${parsed.origin}${path}${parsed.search}`;
}

/** Whether two URLs name the same resource. */
export function sameResource(a: string | URL, b: string | URL): boolean {
  return hrefKey(a) === hrefKey(b);
}

/** Whether `url` is `collection` itself or lies below it. */
export function isWithin(url: string | URL, collection: string | URL): boolean {
  const key = hrefKey(url);
  const base = hrefKey(collection);
  return key === base || key.startsWith(base.endsWith('/') ? base : `${base}/`);
}

// Characters a path segment may hold unencoded besides the unreserved ones
// (RFC 3986 section 3.3): sub-delims, ":" and "@".
const SEGMENT_KEEP: Readonly<Record<string, string>> = {
  '%24': '$',
  '%26': '&',
  '%2B': '+',
  '%2C': ',',
  '%3B': ';',
  '%3D': '=',
  '%3A': ':',
  '%40': '@',
};

function canonicalSegment(segment: string): string {
  let decoded: string;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    // Not valid UTF-8 once decoded: compare the bytes, with upper-case hex.
    return segment.replaceAll(/%[\da-f]{2}/giu, (escape) => escape.toUpperCase());
  }
  return encodeURIComponent(decoded).replaceAll(/%(?:24|26|2B|2C|3B|3D|3A|40)/gu, (escape) => SEGMENT_KEEP[escape] ?? escape);
}
