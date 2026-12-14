// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, html, LitElement, nothing } from 'lit';
import { safeLinkUrl } from '@nymphmist/core';

const SOURCE_SCHEMES: ReadonlySet<string> = new Set(['https:', 'http:']);

/**
 * Link to the source code of the deployed version, as section 13 of the
 * AGPL requires (R-SIGN-21). Renders nothing unless `source-url` is an
 * http or https URL (R-SEC-3).
 *
 * Reactive properties are declared statically rather than with decorators,
 * so that the emitted code is exactly the code written (ADR 0003).
 *
 * @csspart link - the anchor element
 * @cssprop --nm-link-color - link colour, `LinkText` by default
 */
export class NmSourceLink extends LitElement {
  static override properties = {
    sourceUrl: { attribute: 'source-url' },
  };

  static override styles = css`
    a {
      color: var(--nm-link-color, LinkText);
    }
  `;

  declare sourceUrl: string | undefined;

  override render() {
    const href = safeLinkUrl(this.sourceUrl ?? '', SOURCE_SCHEMES);
    if (href === undefined) {
      return nothing;
    }
    // Placeholder text until the message catalogue mechanism exists (R-UX-20, M2).
    return html`<a part="link" href=${href} rel="noopener noreferrer">Source code</a>`;
  }
}
