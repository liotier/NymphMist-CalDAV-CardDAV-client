// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/**
 * Open mode (specification 7.2): from what a user types, the address of a
 * server or an e-mail address, to the addresses where discovery looks for
 * the service (3.3 step 1).
 */
import { isSecureOrigin } from './transport.js';
/** An e-mail address, as far as its domain matters here. */
const EMAIL = /^[^\s/@]+@(?<domain>[^\s/@:]+)$/u;
/**
 * Reads what the user typed: `alice@example.org`, `dav.example.org`, or the
 * full address of an account or a collection. Without a scheme, HTTPS.
 *
 * A path that the user typed comes first: an origin may serve several
 * services, and its well-known addresses (RFC 6764 section 5) name one.
 */
export function readServer(text, allowed) {
    const typed = text.trim();
    const domain = EMAIL.exec(typed)?.groups?.['domain'];
    const url = typed === '' ? null : URL.parse(domain === undefined && /^[a-z][a-z\d+.-]*:\/\//iu.test(typed) ? typed : `https://${domain ?? typed}`);
    if (url === null || url.hostname === '' || url.username !== '' || url.password !== '' || !/^https?:$/u.test(url.protocol)) {
        return { ok: false, problem: 'invalid' };
    }
    if (!isSecureOrigin(url))
        return { ok: false, problem: 'insecure' };
    if (!isAllowed(url, allowed))
        return { ok: false, problem: 'not-allowed' };
    url.hash = '';
    const root = new URL('/', url);
    const wellKnown = [new URL('/.well-known/caldav', url), new URL('/.well-known/carddav', url)];
    return { ok: true, origin: url.origin, candidates: url.href === root.href ? [...wellKnown, root] : [url, ...wellKnown, root] };
}
/** Whether users may sign in to the server of this address. */
export function isAllowed(url, allowed) {
    return allowed === 'any' || allowed.includes(url.origin);
}
