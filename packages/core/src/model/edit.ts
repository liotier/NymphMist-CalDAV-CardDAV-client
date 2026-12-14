// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Immutable edits of the content-line tree. An edit returns new nodes and
// drops the received lines of what it changes only, so that serialisation
// writes everything else as received (R-DATA-1, R-DATA-3). Untouched
// parameters of a changed property keep their received text too.

import { sameName, type Component, type Parameter, type Property } from './content-line.js';

export interface NewParameter {
  readonly name: string;
  readonly values: readonly string[];
}

export function parameter(name: string, values: readonly string[]): Parameter {
  return { name, values, nameless: false, raw: undefined };
}

export function property(name: string, value: string, options: { readonly group?: string; readonly parameters?: readonly NewParameter[] } = {}): Property {
  return {
    kind: 'property',
    group: options.group,
    name,
    parameters: (options.parameters ?? []).map((p) => parameter(p.name, p.values)),
    value,
    raw: undefined,
  };
}

export function component(name: string, children: readonly (Property | Component)[] = []): Component {
  return { kind: 'component', name, children, begin: undefined, end: undefined };
}

/** The property with a new value (still escaped: see encodeText). */
export function withValue(target: Property, value: string): Property {
  return value === target.value ? target : { ...target, value, raw: undefined };
}

/**
 * The property with the parameter set to these values, in place of the
 * first parameter of that name (later ones of the same name are removed),
 * or appended; `undefined` removes every parameter of that name.
 */
export function withParameter(target: Property, name: string, values: readonly string[] | undefined): Property {
  const parameters: Parameter[] = [];
  let placed = false;
  for (const existing of target.parameters) {
    if (!sameName(existing.name, name) || existing.nameless) {
      parameters.push(existing);
    } else if (!placed && values !== undefined) {
      parameters.push({ ...existing, values, raw: undefined });
      placed = true;
    }
  }
  if (!placed && values !== undefined) parameters.push(parameter(name, values));
  return { ...target, parameters, raw: undefined };
}

function withChildren(target: Component, children: readonly (Property | Component)[]): Component {
  return { ...target, children };
}

export function replaceChild(target: Component, index: number, child: Property | Component): Component {
  if (index < 0 || index >= target.children.length) throw new RangeError(`No child at ${String(index)}`);
  return withChildren(target, target.children.with(index, child));
}

export function insertChild(target: Component, index: number, child: Property | Component): Component {
  if (index < 0 || index > target.children.length) throw new RangeError(`Cannot insert at ${String(index)}`);
  return withChildren(target, target.children.toSpliced(index, 0, child));
}

export function removeChild(target: Component, index: number): Component {
  if (index < 0 || index >= target.children.length) throw new RangeError(`No child at ${String(index)}`);
  return withChildren(target, target.children.toSpliced(index, 1));
}

/** The properties of that name directly in the component, in order. */
export function findProperties(target: Component, name: string): Property[] {
  return target.children.filter((child): child is Property => child.kind === 'property' && sameName(child.name, name));
}

/** The direct subcomponents of that name, in order. */
export function findComponents(target: Component, name: string): Component[] {
  return target.children.filter((child): child is Component => child.kind === 'component' && sameName(child.name, name));
}

export function firstProperty(target: Component, name: string): Property | undefined {
  return findProperties(target, name)[0];
}

/** Values of the parameters of that name, flattened. */
export function parameterValues(target: Property, name: string): string[] {
  return target.parameters.filter((p) => sameName(p.name, name)).flatMap((p) => p.values);
}
