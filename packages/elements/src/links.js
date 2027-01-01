// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
import { html, nothing } from 'lit';
/**
 * A link when `url` passed the scheme allowlist, the text alone when it is
 * undefined (R-SEC-3): give it what `safeLinkUrl()`, `mailLink()` or
 * another function that ends in one of them returned, never a raw value.
 * The text is isolated from what surrounds it, whose direction may be
 * another (R-UX-22): "+33 1..." would lose its order in a Persian page.
 *
 * A click first dispatches `nm-compose-mail` from `host` for an address to
 * write to (`mail`), `nm-open-url` otherwise; the link is followed unless a
 * listener cancels the event (R-EMB-3).
 */
export function linkTo(host, url, text, options = {}) {
    if (url === undefined)
        return text === '' ? '' : html `<bdi>${text}</bdi>`;
    const { mail, label } = options;
    const web = url.startsWith('https:') || url.startsWith('http:');
    const follow = (event) => {
        const init = { bubbles: true, composed: true, cancelable: true };
        const proceed = mail === undefined
            ? host.dispatchEvent(new CustomEvent('nm-open-url', { ...init, detail: { url } }))
            : host.dispatchEvent(new CustomEvent('nm-compose-mail', { ...init, detail: typeof mail === 'string' ? { addresses: [mail] } : mail }));
        if (!proceed)
            event.preventDefault();
    };
    return html `<a href=${url} target=${web ? '_blank' : nothing} rel=${web ? 'noopener noreferrer' : nothing} aria-label=${label ?? nothing} @click=${follow}
    ><bdi>${text}</bdi></a
  >`;
}
