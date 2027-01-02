// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { noChange } from 'lit';
import { Directive, directive, type ElementPart, type PartInfo, PartType } from 'lit/directive.js';

export type Properties = Readonly<Record<`--${string}`, string | undefined>>;

/**
 * Sets custom CSS properties on an element through the CSSOM. A content
 * security policy without `'unsafe-inline'` in `style-src` blocks `style`
 * attributes, and so Lit's `styleMap`, which writes one at first; it allows
 * this. An undefined value removes the property.
 */
class PropertiesDirective extends Directive {
  constructor(part: PartInfo) {
    super(part);
    if (part.type !== PartType.ELEMENT) throw new TypeError('properties() is an element directive');
  }

  // The parameter declares the directive's argument; update() applies it.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  render(_values: Properties): unknown {
    return noChange;
  }

  override update(part: ElementPart, [values]: [Properties]): unknown {
    const style = (part.element as HTMLElement).style;
    for (const [name, value] of Object.entries(values)) {
      if (value === undefined) style.removeProperty(name);
      else style.setProperty(name, value);
    }
    return noChange;
  }
}

export const properties = directive(PropertiesDirective);

export function percent(part: number, whole: number): string {
  return `${String((part * 100) / whole)}%`;
}
