// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
// Immutable edits of the content-line tree. An edit returns new nodes and
// drops the received lines of what it changes only, so that serialisation
// writes everything else as received (R-DATA-1, R-DATA-3). Untouched
// parameters of a changed property keep their received text too.
import { sameName } from './content-line.js';
export function parameter(name, values) {
    return { name, values, nameless: false, raw: undefined };
}
export function property(name, value, options = {}) {
    return {
        kind: 'property',
        group: options.group,
        name,
        parameters: (options.parameters ?? []).map((p) => parameter(p.name, p.values)),
        value,
        raw: undefined,
    };
}
export function component(name, children = []) {
    return { kind: 'component', name, children, begin: undefined, end: undefined };
}
/** The property with a new value (still escaped: see encodeText). */
export function withValue(target, value) {
    return value === target.value ? target : { ...target, value, raw: undefined };
}
/**
 * The property with the parameter set to these values, in place of the
 * first parameter of that name (later ones of the same name are removed),
 * or appended; `undefined` removes every parameter of that name.
 */
export function withParameter(target, name, values) {
    const parameters = [];
    let placed = false;
    for (const existing of target.parameters) {
        if (!sameName(existing.name, name) || existing.nameless) {
            parameters.push(existing);
        }
        else if (!placed && values !== undefined) {
            parameters.push({ ...existing, values, raw: undefined });
            placed = true;
        }
    }
    if (!placed && values !== undefined)
        parameters.push(parameter(name, values));
    return { ...target, parameters, raw: undefined };
}
function withChildren(target, children) {
    return { ...target, children };
}
export function replaceChild(target, index, child) {
    if (index < 0 || index >= target.children.length)
        throw new RangeError(`No child at ${String(index)}`);
    return withChildren(target, target.children.with(index, child));
}
export function insertChild(target, index, child) {
    if (index < 0 || index > target.children.length)
        throw new RangeError(`Cannot insert at ${String(index)}`);
    return withChildren(target, target.children.toSpliced(index, 0, child));
}
export function removeChild(target, index) {
    if (index < 0 || index >= target.children.length)
        throw new RangeError(`No child at ${String(index)}`);
    return withChildren(target, target.children.toSpliced(index, 1));
}
/** The properties of that name directly in the component, in order. */
export function findProperties(target, name) {
    return target.children.filter((child) => child.kind === 'property' && sameName(child.name, name));
}
/** The direct subcomponents of that name, in order. */
export function findComponents(target, name) {
    return target.children.filter((child) => child.kind === 'component' && sameName(child.name, name));
}
export function firstProperty(target, name) {
    return findProperties(target, name)[0];
}
/** Values of the parameters of that name, flattened. */
export function parameterValues(target, name) {
    return target.parameters.filter((p) => sameName(p.name, name)).flatMap((p) => p.values);
}
