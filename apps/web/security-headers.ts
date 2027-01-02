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
const DIRECTIVES = [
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
];
export const CONTENT_SECURITY_POLICY = DIRECTIVES.join('; ');

/**
 * The policy that the built page carries itself, for a web server that sends
 * none (R-SEC-8): the same, but for what a page cannot say
 * (https://www.w3.org/TR/csp3/#meta-element) and for the address of the DAV
 * server, which a file that is the same everywhere does not know.
 */
export const PAGE_POLICY = DIRECTIVES.filter((directive) => !directive.startsWith('frame-ancestors '))
  .map((directive) => (directive.startsWith('connect-src ') ? 'connect-src *' : directive))
  .join('; ');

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
