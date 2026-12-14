// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { NmSourceLink } from './nm-source-link.js';

const ELEMENTS: ReadonlyArray<readonly [string, CustomElementConstructor]> = [['nm-source-link', NmSourceLink]];

/** Registers every NymphMist element under its default `nm-*` name, once. */
export function defineElements(registry: CustomElementRegistry = customElements): void {
  for (const [name, constructor] of ELEMENTS) {
    if (registry.get(name) === undefined) {
      registry.define(name, constructor);
    }
  }
}
