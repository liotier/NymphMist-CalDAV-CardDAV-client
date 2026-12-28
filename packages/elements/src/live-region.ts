// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, html, nothing, type TemplateResult } from 'lit';

/**
 * What the interface says without being asked: that something is under way,
 * was done, or failed (WCAG 2.2, 4.1.3; R-UX-14).
 *
 * The region is always rendered, empty when there is nothing to say, and
 * only its content changes: a region that appears together with its words is
 * not one that a screen reader was listening to. It is said whole at each
 * change, which is why buttons and technical details belong beside it, and
 * nothing around it may have `aria-busy`, which would keep it silent. And
 * it has no role: Orca 46 reads out the changes of a region with
 * `aria-live`, but not those inside a `role="alert"`, and names every empty
 * `role="status"` that the user meets.
 */
export function telling(content: unknown, options: { readonly urgent?: boolean; readonly name?: string } = {}): TemplateResult {
  return html`<div class=${options.name ?? 'said'} aria-live=${options.urgent === true ? 'assertive' : 'polite'} aria-atomic="true">${content}</div>`;
}

/** What needs attention at once, a failure mostly, in a frame; `undefined` when all is well. */
export function alerting(content: unknown): TemplateResult {
  return telling(content === undefined ? nothing : html`<div class="alert">${content}</div>`, { urgent: true, name: 'alerting' });
}

/*
 * A form that requires a field has `role="none"`, and the field
 * `aria-invalid="false"` until its value is refused: Firefox says that both
 * are invalid as long as the field is empty, before the user could fill it.
 */

/** The frame of what `alerting` says. */
export const alertStyles = css`
  .alert {
    border: 1px solid var(--_error, currentColor);
    border-inline-start-width: 0.25rem;
    border-radius: 0.375rem;
    padding: 0.5rem 0.75rem;
    margin-block-end: 0.5rem;
  }
  .alert > :first-child {
    margin-block-start: 0;
  }
  .alert > :last-child {
    margin-block-end: 0;
  }
`;

/** Words for assistive technologies alone, where the eye has something else. */
export const spokenOnlyStyles = css`
  .spoken-only {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;
