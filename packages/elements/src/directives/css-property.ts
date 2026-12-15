// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { noChange } from 'lit';
import { Directive, directive, type ElementPart, type PartInfo, PartType } from 'lit/directive.js';

/**
 * Sets one CSS property on an element through the CSSOM, which the content
 * security policy allows, unlike a `style` attribute (R-SEC-4: `style-src`
 * without `'unsafe-inline'` blocks style attributes). Lit's `styleMap`
 * writes the attribute on first render, so it is not used.
 *
 * Usage: `<span ${cssProperty('--nm-collection-color', color)}></span>`;
 * an undefined value removes the property.
 */
class CssPropertyDirective extends Directive {
  constructor(part: PartInfo) {
    super(part);
    if (part.type !== PartType.ELEMENT) {
      throw new TypeError('cssProperty() is an element directive');
    }
  }

  // The parameters declare the directive's arguments; update() applies them.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  render(_name: string, _value: string | undefined): unknown {
    return noChange;
  }

  override update(part: ElementPart, [name, value]: [string, string | undefined]): unknown {
    const element = part.element;
    if (element instanceof HTMLElement || element instanceof SVGElement) {
      if (value === undefined) {
        element.style.removeProperty(name);
      } else {
        element.style.setProperty(name, value);
      }
    }
    return noChange;
  }
}

export const cssProperty = directive(CssPropertyDirective);
