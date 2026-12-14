// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, html, LitElement } from 'lit';

/**
 * Application shell. For now an empty frame that proves the stack: Lit
 * templates under Trusted Types, styles through constructable style sheets,
 * and an element of `@nymphmist/elements` (R-SEC-4, M0a).
 */
export class NmShell extends LitElement {
  static override styles = css`
    :host {
      display: grid;
      grid-template-rows: auto 1fr auto;
      min-block-size: 100dvh;
    }
    header,
    main,
    footer {
      padding-inline: 1rem;
    }
    h1 {
      font-size: 1.5rem;
      margin-block: 1rem;
    }
  `;

  // Placeholder strings until the message catalogue mechanism exists (R-UX-20, M2).
  override render() {
    return html`
      <header><h1>NymphMist</h1></header>
      <main><p>Nothing to show yet.</p></main>
      <footer>
        <p>
          <nm-source-link source-url="https://github.com/liotier/NymphMist-CalDAV-CardDAV-client"></nm-source-link>
        </p>
      </footer>
    `;
  }
}
