// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Whether two objects say the same thing (R-DATA-43): servers and other
// clients reorder lines, fold them elsewhere and stamp what they write, so
// that the text of an object is rarely that of the file it came from.

import { sameName, type Component, type Property } from '../model/content-line.js';
import { parameterValues } from '../model/edit.js';

/** What tells of the writing, not of the event or the contact. */
const BOOKKEEPING: ReadonlySet<string> = new Set(['PRODID', 'VERSION', 'CALSCALE', 'DTSTAMP', 'CREATED', 'LAST-MODIFIED', 'SEQUENCE', 'REV']);

/**
 * What tells of the messages about an event, not of the event (RFC 6638
 * section 7): an import may add the first (R-DATA-47), a server the second.
 */
const DELIVERY: ReadonlySet<string> = new Set(['SCHEDULE-AGENT', 'SCHEDULE-STATUS', 'SCHEDULE-FORCE-SEND']);

export interface CompareOptions {
  /** For an item to which the import gave a UID of its own. */
  readonly ignoreUid?: boolean;
}

function propertyKey(property: Property): string {
  const parameters = new Map<string, string>();
  for (const { name } of property.parameters) {
    const upper = name.toUpperCase();
    if (parameters.has(upper) || DELIVERY.has(upper)) continue;
    const values = parameterValues(property, name);
    // The values of TYPE are a set without case, written as one parameter or as several.
    parameters.set(upper, upper === 'TYPE' ? values.flatMap((value) => value.toUpperCase().split(',')).sort().join(',') : values.join(','));
  }
  const written = [...parameters].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, value]) => `;${name}=${value}`);
  const name = property.name.toUpperCase();
  const value = property.value.trim().replaceAll('\\N', '\\n');
  // A server that does not know an extension takes its value for text, and escapes it (Radicale, through vobject).
  return `${property.group?.toLowerCase() ?? ''}.${name}${written.join('')}:${name.startsWith('X-') ? value.replace(/\\([;,\\])/gu, '$1') : value}`;
}

/** A text that two objects saying the same thing share. */
export function contentKey(component: Component, options: CompareOptions = {}): string {
  const keys: string[] = [];
  for (const child of component.children) {
    if (child.kind === 'component') {
      // Each client writes its own definition of a zone; its name, on the times, is what counts.
      if (!sameName(child.name, 'VTIMEZONE')) keys.push(`{${child.name.toUpperCase()}\n${contentKey(child, options)}}`);
      continue;
    }
    const name = child.name.toUpperCase();
    if (BOOKKEEPING.has(name) || (options.ignoreUid === true && name === 'UID')) continue;
    // "N:;;;;" says no more than no N at all.
    if (/^[;,\s]*$/u.test(child.value)) continue;
    keys.push(propertyKey(child));
  }
  return keys.sort().join('\n');
}
