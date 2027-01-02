// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/** Registers elements under their names, those that are there already left as they are. */
export function defineAll(registry: CustomElementRegistry, elements: Readonly<Record<string, CustomElementConstructor>>): void {
  for (const [name, constructor] of Object.entries(elements)) {
    if (registry.get(name) === undefined) registry.define(name, constructor);
  }
}
