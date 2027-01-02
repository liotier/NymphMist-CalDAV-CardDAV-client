// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Whether two objects say the same thing (R-DATA-43): servers and other
// clients reorder lines, fold them elsewhere and stamp what they write, so
// that the text of an object is rarely that of the file it came from.

import { addAll } from '../lists.js';
import { sameName, type Component, type Property } from '../model/content-line.js';

/** What tells of the writing, not of the event or the contact. */
const BOOKKEEPING: ReadonlySet<string> = new Set(['PRODID', 'VERSION', 'CALSCALE', 'DTSTAMP', 'CREATED', 'LAST-MODIFIED', 'SEQUENCE', 'REV']);

/**
 * What tells of the messages about an event, not of the event (RFC 6638
 * section 7): an import may add the first (R-DATA-47), a server the second.
 */
const DELIVERY: ReadonlySet<string> = new Set(['SCHEDULE-AGENT', 'SCHEDULE-STATUS', 'SCHEDULE-FORCE-SEND']);

/** Parameters that add nothing: the form of a value shows its type, and RELATED=START is the default (RFC 5545 section 3.2.14). */
const addsNothing = (name: string, value: string): boolean => DELIVERY.has(name) || name === 'VALUE' || (name === 'RELATED' && value.toUpperCase() === 'START');

/** Lists that may be cut into several properties (RFC 5545 sections 3.8.1.2, 3.8.1.10, 3.8.5.1 and 3.8.5.2). */
const LISTS: ReadonlySet<string> = new Set(['CATEGORIES', 'RESOURCES', 'EXDATE', 'RDATE']);

/**
 * Values made of parts, where a comma or a semicolon and an escaped one are
 * not the same. Elsewhere they are: some clients escape both in a URI, others
 * in no text at all.
 */
const IN_PARTS: ReadonlySet<string> = new Set(['N', 'ADR', 'ORG', 'NICKNAME', 'GENDER', 'CLIENTPIDMAP', 'REQUEST-STATUS']);

export interface CompareOptions {
  /** For an item to which the import gave a UID of its own. */
  readonly ignoreUid?: boolean;
}

/** The parts of a rule, in one order and without the defaults of RFC 5545 section 3.3.10. */
function ruleKey(value: string): string {
  return value
    .toUpperCase()
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part !== '' && part !== 'INTERVAL=1' && part !== 'WKST=MO')
    .sort()
    .join(';');
}

function valuesOf(name: string, written: string): readonly string[] {
  const value = written.trim().replaceAll('\\N', '\\n');
  if (name === 'RRULE') return [ruleKey(value)];
  if (LISTS.has(name)) return value.split(/(?<!\\),/u).map((item) => item.trim());
  // Extensions among the values without parts: a server that does not know one takes its value for text, and escapes it (Radicale, through vobject).
  return [IN_PARTS.has(name) ? value : value.replace(/\\([;,\\])/gu, '$1')];
}

/** What precedes the value of a property: its group, its name, and the parameters that say something. */
function headOf(property: Property): string {
  const parameters = [...Map.groupBy(property.parameters, ({ name }) => name.toUpperCase())].map(([name, sharing]) => {
    const values = sharing.flatMap((parameter) => parameter.values);
    // The values of TYPE are a set without case, written as one parameter or as several.
    return [name, name === 'TYPE' ? values.flatMap((item) => item.toUpperCase().split(',')).sort().join(',') : values.join(',')] as const;
  });
  const written = parameters.filter(([name, value]) => !addsNothing(name, value)).sort(([a], [b]) => (a < b ? -1 : 1));
  return `${property.group?.toLowerCase() ?? ''}.${property.name.toUpperCase()}${written.map(([name, value]) => `;${name}=${value}`).join('')}`;
}

/** A text that two objects saying the same thing share. */
export function contentKey(component: Component, options: CompareOptions = {}): string {
  const keys: string[] = [];
  /** The values of properties, by what precedes them: a list may be cut into several. */
  const values = new Map<string, string[]>();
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
    const head = headOf(child);
    const known = values.get(head);
    if (known === undefined) values.set(head, [...valuesOf(name, child.value)]);
    else addAll(known, valuesOf(name, child.value));
  }
  for (const [head, list] of values) keys.push(`${head}:${list.sort().join('\n')}`);
  return keys.sort().join('\n');
}
