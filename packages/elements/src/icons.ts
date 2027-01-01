// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { html, type TemplateResult } from 'lit';

/**
 * The drawings of the interface, on a grid of 16, in the colour of the text
 * beside them. They are never alone in saying something: the control that
 * bears one has its name in words (R-UX-43), and the drawing is hidden from
 * assistive technologies.
 */
const PATHS = {
  'add-contact': 'M3.5 5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M1.75 13.25a4.25 4.25 0 0 1 8.5 0M12.5 5.5v4M10.5 7.5h4',
  calendar: 'M2.75 4.75a1.25 1.25 0 0 1 1.25-1.25h8a1.25 1.25 0 0 1 1.25 1.25v7.25a1.25 1.25 0 0 1-1.25 1.25H4A1.25 1.25 0 0 1 2.75 12zM2.75 6.75h10.5M5.5 2v2.5M10.5 2v2.5',
  check: 'M3.5 8.25L6.5 11.25 12.5 4.75',
  close: 'M4 4l8 8M12 4l-8 8',
  down: 'M4 6l4 4 4-4',
  duplicates: 'M5.75 5.75h7.5v7.5h-7.5zM10.25 5.75v-3h-7.5v7.5h3',
  edit: 'M3 13l.75-3L11 2.75 13.25 5 6 12.25zM9.5 4.25l2.25 2.25',
  export: 'M8 10V2.5M4.75 5.5L8 2.25l3.25 3.25M2.75 10v3.25h10.5V10',
  import: 'M8 2.25v7.5M4.75 6.75L8 10l3.25-3.25M2.75 10v3.25h10.5V10',
  next: 'M6 3.5L10.5 8 6 12.5',
  options: 'M2 5h6.5M12.5 5H14M2 11h1.5M7.5 11H14M8.5 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M3.5 11a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  plus: 'M8 3v10M3 8h10',
  previous: 'M10 3.5L5.5 8l4.5 4.5',
  refresh: 'M13.25 8a5.25 5.25 0 1 1-1.6-3.75M12 1.75v2.75H9.25',
  reminder: 'M4 11V7a4 4 0 0 1 8 0v4l1.25 1.25H2.75zM6.75 14.25h2.5',
  search: 'M2.5 7a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M10.25 10.25l3.5 3.5',
  several: 'M2.25 3.5l1.25 1.25L5.75 2.5M8 3.75h5.75M2.25 7.75L3.5 9l2.25-2.25M8 8h5.75M2.25 12l1.25 1.25L5.75 11M8 12.25h5.75',
  undo: 'M5.5 2.75L2.75 5.5 5.5 8.25M2.75 5.5h7a3.5 3.5 0 0 1 0 7H5.5',
} as const;

/** Those that point along the line of text, and so the other way in a script read from right to left (R-UX-22). */
const DIRECTIONAL: ReadonlySet<string> = new Set(['next', 'previous']);

export function icon(name: keyof typeof PATHS): TemplateResult {
  return html`<svg class=${DIRECTIONAL.has(name) ? 'icon directional' : 'icon'} viewBox="0 0 16 16" aria-hidden="true"><path d=${PATHS[name]} /></svg>`;
}
