// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css } from 'lit';

/** What every control has in common, wherever it is (R-UX-10). */
export const controlStyles = css`
  /* Targets of 24 pixels at least (WCAG 2.2, 2.5.8): the browsers' own are lower. */
  button,
  select,
  input:not([type='checkbox'], [type='radio']) {
    box-sizing: border-box;
    min-block-size: 1.5rem;
    max-inline-size: 100%;
  }
  /*
   * A button whose operation is under way has aria-disabled, and its handler
   * does nothing: with disabled it would lose the focus, and the keyboard its
   * place in the page.
   */
  button[aria-disabled='true'] {
    color: GrayText;
  }
  /* What sets their width counts their frame too: they fit a narrow window (R-UX-30). */
  dialog {
    box-sizing: border-box;
  }
`;
