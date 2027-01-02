// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css } from 'lit';

/**
 * The colours and the sizes that every element shares (R-UX-40, R-UX-41).
 * A host changes the documented properties, `--nm-*`; those that start with
 * `--_` are how the elements derive the rest, and may change.
 */
export const themeStyles = css`
  :host {
    --_accent: var(--nm-accent-color, light-dark(#0b57d0, #a8c7fa));
    --_on-accent: var(--nm-on-accent-color, light-dark(#fff, #062e6f));
    --_error: var(--nm-error-color, light-dark(#b3261e, #f2b8b5));
    /* What is chosen, or needs to be seen. */
    --_tint: color-mix(in srgb, var(--_accent) 14%, Canvas);
    --_hover: color-mix(in srgb, CanvasText 8%, transparent);
    /* Lines that part, and lines that show where to write, which need a contrast of 3 to 1 (WCAG 2.2, 1.4.11). */
    --_edge: color-mix(in srgb, CanvasText 18%, Canvas);
    --_field: color-mix(in srgb, CanvasText 50%, Canvas);
    /* Of a contrast of 4.5 to 1 at least, on both surfaces. */
    --_muted: color-mix(in srgb, CanvasText 72%, Canvas);
    --_radius: var(--nm-radius, 0.375rem);
    --_card-radius: calc(var(--_radius) * 4 / 3);
    --_control: 2rem;
    /* Three sizes of text: the title of what is shown, all the rest, and what is secondary. */
    --_title: 1.25rem;
    --_small: 0.75rem;
    font-size: 0.875rem;
    line-height: 1.5;
    /* Without a track, which would square the corners of what scrolls. */
    scrollbar-color: var(--_field) transparent;
  }
  h2,
  h3 {
    margin: 0;
    font-weight: 600;
    line-height: 1.3;
  }
  h2 {
    font-size: var(--_title);
  }
  h3 {
    font-size: inherit;
  }
  a {
    color: var(--nm-link-color, var(--_accent));
  }
  .hint {
    font-size: var(--_small);
    color: var(--_muted);
  }
  /* The colour of a collection, always beside its name (R-UX-13). */
  .swatch {
    display: inline-block;
    flex: none;
    box-sizing: border-box;
    inline-size: 0.75rem;
    block-size: 0.75rem;
    border-radius: 50%;
    border: 1px solid color-mix(in srgb, CanvasText 50%, transparent);
    background: var(--_collection-color, transparent);
    /* On paper too: a background that means something. */
    print-color-adjust: exact;
    forced-color-adjust: none;
  }
  /* Beside others that have a colour: the names stay in line. */
  .swatch.none {
    visibility: hidden;
  }
  .icon {
    flex: none;
    inline-size: 1rem;
    block-size: 1rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .icon.directional:dir(rtl) {
    transform: scaleX(-1);
  }
`;

/**
 * What every control has in common, wherever it is (R-UX-10, R-UX-42): one
 * height, so that those of a row line up, and four ranks of buttons, by
 * class: `primary`, for the one thing that a screen is for, as is what
 * submits a form; none, for the others; `quiet`, without a frame, for what is
 * there when needed; and `quiet only-icon`, whose name is in `aria-label` and
 * `title`.
 */
export const controlStyles = css`
  ${themeStyles}
  button,
  summary {
    box-sizing: border-box;
    min-block-size: var(--_control);
    border-radius: var(--_radius);
    cursor: pointer;
  }
  summary {
    padding: 0.375rem 0.25rem;
  }
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    max-inline-size: 100%;
    margin: 0;
    padding: 0.25rem 0.75rem;
    border: 1px solid var(--_edge);
    font: inherit;
    font-weight: 500;
    color: CanvasText;
    background: Canvas;
  }
  button:hover {
    background: linear-gradient(var(--_hover) 0 0) Canvas;
  }
  button:is(.primary, [type='submit']) {
    border-color: transparent;
    color: var(--_on-accent);
    background: var(--_accent);
  }
  button:is(.primary, [type='submit']):hover {
    background: color-mix(in srgb, var(--_accent) 88%, CanvasText);
  }
  button.quiet {
    border-color: transparent;
    background: none;
  }
  button.quiet:hover {
    background: var(--_hover);
  }
  button.only-icon {
    flex: none;
    inline-size: var(--_control);
    padding: 0;
  }
  button.danger {
    color: var(--_error);
  }
  /* The act itself, in the dialog that asks: what reads on the page in this colour is read on it in that of the page. */
  button.danger:is(.primary, [type='submit']) {
    color: Canvas;
    background: var(--_error);
  }
  button.danger:is(.primary, [type='submit']):hover {
    background: color-mix(in srgb, var(--_error) 88%, CanvasText);
  }
  /*
   * A button whose operation is under way has aria-disabled, and its handler
   * does nothing: with disabled it would lose the focus, and the keyboard its
   * place in the page.
   */
  button:disabled,
  button[aria-disabled='true'] {
    color: GrayText;
    cursor: default;
  }
  button:is(.primary, [type='submit']):is(:disabled, [aria-disabled='true']) {
    color: GrayText;
    border-color: var(--_edge);
    background: Canvas;
  }
  :is(a, button, summary, input, select, textarea):focus-visible {
    outline: 2px solid var(--_accent);
    outline-offset: 1px;
  }
  input:not([type='checkbox'], [type='radio']),
  select,
  textarea {
    box-sizing: border-box;
    min-block-size: var(--_control);
    max-inline-size: 100%;
    font: inherit;
  }
  input:not([type='checkbox'], [type='radio'], [type='color'], [type='file'], [type='range']),
  select,
  textarea {
    padding: 0.25rem 0.5rem;
    border: 1px solid var(--_field);
    border-radius: var(--_radius);
    color: CanvasText;
    background: Canvas;
  }
  /* What is typed has the direction of its own script, whatever that of the page (R-UX-22); in Firefox, an empty field would lose its placeholder by it. */
  input:is([type='text'], [type='search'], [type='email'], [type='url']):not(:placeholder-shown),
  textarea {
    unicode-bidi: plaintext;
  }
  ::placeholder {
    color: var(--_muted);
    opacity: 1;
  }
  ::file-selector-button {
    box-sizing: border-box;
    min-block-size: var(--_control);
    margin-inline-end: 0.75rem;
    padding: 0.25rem 0.75rem;
    border: 1px solid var(--_edge);
    border-radius: var(--_radius);
    font: inherit;
    font-weight: 500;
    color: CanvasText;
    background: Canvas;
    cursor: pointer;
  }
  ::file-selector-button:hover {
    background: linear-gradient(var(--_hover) 0 0) Canvas;
  }
  input:is([type='checkbox'], [type='radio']) {
    flex: none;
    inline-size: 1rem;
    block-size: 1rem;
    margin: 0;
    accent-color: var(--_accent);
  }
  /* A field that says what it is for by itself, its label being for those who do not see it. */
  .search {
    position: relative;
    display: grid;
    align-items: center;
  }
  .search .icon {
    position: absolute;
    inset-inline-start: 0.625rem;
    color: var(--_muted);
    pointer-events: none;
  }
  .search input[type='search'] {
    inline-size: 100%;
    padding-inline-start: 2rem;
  }
  /* What sets their width counts their frame too: they fit a narrow window (R-UX-30). */
  dialog,
  [popover] {
    box-sizing: border-box;
    border: 1px solid var(--_edge);
    color: CanvasText;
    background: Canvas;
    box-shadow: 0 0.5rem 1.5rem rgb(0 0 0 / 25%);
  }
  dialog {
    padding: 1.25rem;
    border-radius: 0.75rem;
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 40%);
  }
  /* On paper, what a dialog shows is a page like another, not a card over one (R-UX-31). */
  @media print {
    dialog[open] {
      position: absolute;
      inset: 0 auto auto 0;
      inline-size: auto;
      max-inline-size: none;
      max-block-size: none;
      overflow: visible;
      margin: 0;
      padding: 0;
      border: 0;
      box-shadow: none;
    }
    dialog::backdrop {
      background: none;
    }
  }
  [popover] {
    padding: 0.75rem;
    border-radius: var(--_card-radius);
  }
  /*
   * Under the button that opens it, by its end; the element names both with
   * anchor-name and position-anchor. A browser without anchors centres it.
   */
  @supports (position-area: block-end) {
    .dropdown {
      inset: auto;
      margin: 0.25rem 0;
      position-area: block-end span-inline-start;
      position-try-fallbacks: flip-inline, flip-block;
    }
  }
  @media (forced-colors: active) {
    .icon {
      stroke: CanvasText;
    }
    button .icon {
      stroke: ButtonText;
    }
  }
`;

/**
 * A pane: a card whose one child scrolls. The frame is apart from what
 * scrolls, because Firefox squares the corners of a box whose scroll bar is
 * shown (R-UX-41).
 */
export const paneStyles = css`
  .pane {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    box-sizing: border-box;
    min-block-size: 0;
    overflow: clip;
    border: 1px solid var(--_edge);
    border-radius: var(--_card-radius);
    background: Canvas;
  }
  .pane > * {
    box-sizing: border-box;
    overflow-y: auto;
    padding: 0.75rem 1rem 0;
    /* The buttons of an editor stay at its foot. */
    scroll-padding-block-end: 4rem;
  }
`;
