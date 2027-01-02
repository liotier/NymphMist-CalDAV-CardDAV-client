// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css } from 'lit';
import { controlStyles } from './control-styles.js';
import { alertStyles } from './live-region.js';

/** The styles that the editors of contacts and events share. */
export const formStyles = css`
  ${alertStyles}
  ${controlStyles}
  /* An address, or a word of the user's, may be longer than a line. */
  p {
    overflow-wrap: break-word;
  }
  h2 {
    margin-block: 0 1rem;
  }
  /* Parts of a form are told by their heading and the space above it. */
  fieldset {
    min-inline-size: 0;
    border: 0;
    margin: 0;
    padding: 0 0 1.25rem;
  }
  legend {
    padding: 0;
    margin-block-end: 0.5rem;
    font-weight: 600;
  }
  .fields {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    align-items: end;
  }
  label {
    display: grid;
    gap: 0.125rem;
  }
  .fields + label,
  label + .fields {
    margin-block-start: 0.5rem;
  }
  /* As high as a field, to line up with those beside it; and so a target of 24 pixels or more (WCAG 2.2, 2.5.8). */
  label.check {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    min-block-size: var(--_control);
  }
  input:not([type='checkbox'], [type='radio']),
  select,
  textarea {
    min-inline-size: 10rem;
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
  }
  .hint {
    margin: 0.25rem 0 0;
  }
  /* What keeps a field from being taken, under it. */
  .problem {
    margin: 0.125rem 0 0;
    font-weight: 600;
    color: var(--_error);
  }
  [aria-invalid='true'] {
    outline: 2px solid var(--_error);
  }
  /* What adds a line stands under the lines, as light as they are. */
  button[data-add] {
    margin-inline-start: -0.5rem;
    padding-inline: 0.5rem;
    color: var(--_accent);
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
    z-index: 1;
    background: Canvas;
    border-block-start: 1px solid var(--_edge);
    padding-block: 0.75rem;
  }
  dialog {
    max-inline-size: min(40rem, 90vw);
    scroll-padding-block-end: 4rem;
  }
  /* A choice, and so a target, of 24 pixels or more (WCAG 2.2, 2.5.8). */
  dialog fieldset label {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    min-block-size: 1.75rem;
  }
`;
