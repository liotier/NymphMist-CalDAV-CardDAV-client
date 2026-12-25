// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css } from 'lit';
import { controlStyles } from './control-styles.js';
import { alertStyles } from './live-region.js';

/** The styles that the editors of contacts and events share. */
export const formStyles = css`
  ${alertStyles}
  ${controlStyles}
  h2 {
    font-size: 1.5rem;
    margin-block: 0.25rem 1rem;
  }
  fieldset {
    border: 1px solid GrayText;
    border-radius: 0.25rem;
    margin-block: 0 1rem;
    padding: 0.5rem 0.75rem 0.75rem;
  }
  legend {
    font-weight: bold;
  }
  .fields {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    align-items: end;
  }
  label {
    display: grid;
    font-size: 0.875rem;
    gap: 0.125rem;
  }
  /* High enough for its box to be a target of 24 pixels (WCAG 2.2, 2.5.8). */
  label.check {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    min-block-size: 1.75rem;
  }
  input:not([type='checkbox'], [type='radio']),
  select,
  textarea {
    font: inherit;
    min-inline-size: 10rem;
    /* A select is lower than a field: labels beside each other would not line up. */
    min-block-size: 1.75rem;
    box-sizing: border-box;
  }
  textarea {
    min-block-size: 3rem;
  }
  .item {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    align-items: end;
    padding-block: 0.5rem;
    border-block-end: 1px dotted GrayText;
  }
  .hint {
    font-size: 0.8125rem;
    color: color-mix(in srgb, CanvasText 70%, Canvas);
    margin: 0.25rem 0 0;
  }
  /*
   * This bar stays at the foot of what scrolls, which has a scroll-padding of
   * its height: the field that takes the focus is not left behind it (WCAG
   * 2.2, 2.4.11).
   */
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
    position: sticky;
    inset-block-end: 0;
    background: Canvas;
    padding-block: 0.5rem;
  }
  dialog {
    max-inline-size: min(40rem, 90vw);
    scroll-padding-block-end: 4rem;
  }
  dialog fieldset label {
    display: flex;
    align-items: baseline;
    gap: 0.25rem;
    font-size: 1rem;
  }
`;
