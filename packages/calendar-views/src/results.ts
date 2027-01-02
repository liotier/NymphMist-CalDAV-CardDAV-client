// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { css, type PropertyDeclarations, type PropertyValues, type TemplateResult } from 'lit';
import { CalendarListView } from './list.js';
import type { CalendarEntry } from './model.js';

/** Entries under a heading, in the order they are given in. */
export interface CalendarSection {
  readonly heading: string;
  readonly entries: readonly CalendarEntry[];
}

/**
 * Entries of any days as a list, each with its date, under headings and in
 * an order that are the host's: the results of a search. Their notes are
 * shown, since an entry may stand for others there. A section without
 * entries is not shown. It scrolls in the height its host gives it.
 *
 * The list has one tab stop; the up and down arrow keys, Home and End move
 * between its entries.
 *
 * `entries` follows from `sections`: hosts do not set it.
 *
 * @fires calendar-entry-open - the user opened an entry; detail `{ id }`
 * @csspart entry - an entry
 * @csspart preview - the preview of an entry
 */
export class CalendarResults extends CalendarListView {
  static override properties: PropertyDeclarations = {
    ...CalendarListView.properties,
    sections: { attribute: false },
  };

  static override styles = [
    ...CalendarListView.styles,
    css`
      :host {
        --calendar-when: 20rem;
      }
      @container calendar-list (width < 48rem) {
        .entry {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `,
  ];

  declare sections: readonly CalendarSection[];

  constructor() {
    super();
    this.sections = [];
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has('sections')) this.entries = this.sections.flatMap(({ entries }) => entries);
    super.willUpdate(changed);
  }

  override render(): TemplateResult {
    return this.renderSections(
      this.sections
        .filter(({ entries }) => entries.length > 0)
        .map(({ heading, entries }) => ({
          heading,
          today: false,
          lines: entries.map((entry) => ({ entry, key: entry.id, when: this.formats.when(entry, { year: true }), rest: [], details: [entry.location ?? '', ...(entry.notes ?? [])] })),
        })),
    );
  }
}
