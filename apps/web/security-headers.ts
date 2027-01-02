// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Response headers of the reference deployment (R-SEC-4, R-SEC-5). The
 * reference configurations (deploy/nginx/nymphmist-headers.conf and
 * deploy/caddy/Caddyfile) send them, which
 * test/integration/proxy.integration.test.ts checks against this list; "npm
 * run preview" sends them too.
 *
 * Strict-Transport-Security is omitted here because the preview server speaks
 * plain HTTP on localhost; the reference configurations add it.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "font-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "require-trusted-types-for 'script'",
  'trusted-types lit-html nymphmist-worker nymphmist-xml',
].join('; ');

/**
 * The second policy of what the DAV server sends, which is data and never a
 * page of this origin (R-SEC-32).
 */
export const DAV_POLICY = "default-src 'none'; frame-ancestors 'none'; sandbox";

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};
