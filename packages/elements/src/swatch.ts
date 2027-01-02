// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { html, nothing } from 'lit';
import { safeColor } from './collection-format.js';
import { cssProperty } from './directives/css-property.js';

/**
 * The colour of a collection, always beside its name (R-UX-13), in the
 * `swatch` class of `controlStyles`. One without a colour has no mark, which
 * would look like a button to choose it; where others have one, its place may
 * be kept, for the names to stay in line.
 */
export function swatch(color: string | undefined, { place = false }: { readonly place?: boolean } = {}) {
  const safe = safeColor(color);
  if (safe === undefined && !place) return nothing;
  return html`<span class="swatch ${safe === undefined ? 'none' : ''}" part="swatch" ${cssProperty('--_collection-color', safe)}></span>`;
}
