// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { html, LitElement, nothing } from 'lit';
import { safeLinkUrl } from '@nymphmist/core';
import { themeStyles } from './control-styles.js';
import { Messages } from './i18n/messages.js';

const SOURCE_SCHEMES: ReadonlySet<string> = new Set(['https:', 'http:']);

/**
 * Link to the source code of the deployed version, as section 13 of the
 * AGPL requires (R-SIGN-21). Renders nothing unless `source-url` is an
 * http or https URL (R-SEC-3). Its text comes from `messages`, English when
 * the host gives none (R-UX-20, R-EMB-5). The version, when the host tells
 * it, follows in brackets: it says which source is meant, and answers
 * whoever asks what runs here.
 *
 * Reactive properties are declared statically rather than with decorators,
 * so that the emitted code is exactly the code written (ADR 0003).
 *
 * @csspart link - the anchor element
 * @cssprop --nm-link-color - link colour; the accent colour by default
 */
export class NmSourceLink extends LitElement {
  static override properties = {
    sourceUrl: { attribute: 'source-url' },
    version: {},
    messages: { attribute: false },
  };

  static override styles = [themeStyles];

  declare sourceUrl: string | undefined;
  declare version: string | undefined;
  declare messages: Messages | undefined;
  #english: Messages | undefined;

  override render() {
    const href = safeLinkUrl(this.sourceUrl ?? '', SOURCE_SCHEMES);
    if (href === undefined) {
      return nothing;
    }
    const messages = this.messages ?? (this.#english ??= new Messages());
    return html`<a part="link" href=${href} rel="noopener noreferrer">${messages.format('source-link.label')}${(this.version ?? '') === '' ? nothing : html` (<bdi>${this.version}</bdi>)`}</a>`;
  }
}
