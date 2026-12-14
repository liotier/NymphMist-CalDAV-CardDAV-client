// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// R-DATA-3 over the fixture corpus: an untouched object serialises to the
// bytes it came from; after an edit, every physical line outside the edited
// property is unchanged and in place (R-DATA-1, R-DATA-2).

import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  encodeText,
  firstProperty,
  parseComponent,
  parseComponents,
  renderProperty,
  replaceChild,
  serialise,
  withParameter,
  withValue,
  type Component,
  type Property,
} from '../../src/index.js';

const FIXTURES = new URL('../../../../test/fixtures/', import.meta.url);
const DIRECTORIES = ['corpus', 'seed', 'hostile'];
const decoder = new TextDecoder('utf-8', { fatal: true });
const encoder = new TextEncoder();

interface Fixture {
  readonly name: string;
  readonly bytes: Uint8Array;
  readonly text: string;
}

const fixtures: Fixture[] = DIRECTORIES.flatMap((directory) =>
  readdirSync(new URL(`${directory}/`, FIXTURES))
    .filter((file) => file.endsWith('.ics') || file.endsWith('.vcf'))
    .sort()
    .flatMap((file) => {
      const bytes = new Uint8Array(readFileSync(new URL(`${directory}/${file}`, FIXTURES)));
      try {
        return [{ name: `${directory}/${file}`, bytes, text: decoder.decode(bytes) }];
      } catch {
        return []; // Not UTF-8: covered by the hostile-input tests.
      }
    }),
);

/** The innermost component holding the main object: VEVENT, VTODO, VJOURNAL or the VCARD itself. */
function mainComponent(root: Component): { path: number[]; component: Component } {
  const index = root.children.findIndex((child) => child.kind === 'component' && child.name.toUpperCase() !== 'VTIMEZONE');
  const child = root.children[index];
  return child?.kind === 'component' ? { path: [index], component: child } : { path: [], component: root };
}

function replaceAt(root: Component, path: readonly number[], replacement: Component): Component {
  const [head, ...rest] = path;
  if (head === undefined) return replacement;
  const child = root.children[head];
  if (child?.kind !== 'component') throw new Error('Bad path');
  return replaceChild(root, head, replaceAt(child, rest, replacement));
}

function lines(text: string): string[] {
  return text.split('\r\n').slice(0, -1);
}

describe('the fixture corpus', () => {
  it('is not empty', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(25);
  });

  describe.each(fixtures)('$name', (fixture) => {
    it('serialises untouched to the same bytes (R-DATA-3)', () => {
      const output = encoder.encode(serialise(parseComponents(fixture.text)));
      expect(output).toEqual(fixture.bytes);
    });

    it('serialises with CRLF when received with LF line endings (R-DATA-3)', () => {
      const lf = fixture.text.replaceAll('\r\n', '\n');
      expect(serialise(parseComponents(lf))).toBe(fixture.text);
    });

    it('changes only the edited line when one value is edited (R-DATA-1)', () => {
      const [root, ...others] = parseComponents(fixture.text);
      if (root === undefined) throw new Error('No component');
      const { path, component } = mainComponent(root);
      const name = component.name.toUpperCase() === 'VCARD' ? 'FN' : 'UID';
      const index = component.children.findIndex((child) => child.kind === 'property' && child.name.toUpperCase() === name);
      const target = component.children[index] as Property;
      const edited = replaceAt(root, path, replaceChild(component, index, withValue(target, encodeText('Édité, modifié; changed'))));

      const before = lines(fixture.text);
      const after = lines(serialise([edited, ...others]));
      const start = before.indexOf(target.raw?.[0] ?? '');
      const removed = target.raw?.length ?? 0;
      expect(start).toBeGreaterThan(-1);
      // Everything before and after the edited property is identical.
      expect(after.slice(0, start)).toEqual(before.slice(0, start));
      expect(after.slice(after.length - (before.length - start - removed))).toEqual(before.slice(start + removed));
      expect(after.slice(start, after.length - (before.length - start - removed)).join('')).toContain('Édité\\, modifié\\; changed');
    });
  });
});

describe('parameters seen damaged by ical.js (research note, ADR 0013)', () => {
  const text = new TextDecoder().decode(readFileSync(new URL('corpus/parameter-edge-cases.ics', FIXTURES)));
  const event = parseComponent(text).children.find((child): child is Component => child.kind === 'component');
  if (event === undefined) throw new Error('No VEVENT');

  it('reads every value of a multi-valued parameter, quoted or not', () => {
    expect(firstProperty(event, 'SUMMARY')?.parameters[0]?.values).toEqual(['x,y', 'z']);
    expect(firstProperty(event, 'X-FOO')?.parameters[0]?.values).toEqual(['a', 'b']);
  });

  it('decodes RFC 6868 encodings (R-DATA-4)', () => {
    const attendee = firstProperty(event, 'ATTENDEE');
    expect(attendee?.parameters.map((p) => p.values)).toEqual([
      ['George Herman "Babe" Ruth'],
      ['Pittsburgh Pirates\n115 Federal St\nPittsburgh, PA 15212'],
      ['a^b'],
    ]);
  });

  it('keeps the other parameters as received when one parameter is edited', () => {
    const summary = firstProperty(event, 'SUMMARY');
    if (summary === undefined) throw new Error('No SUMMARY');
    const edited = withParameter(summary, 'LANGUAGE', ['fr']);
    expect(serialise({ kind: 'component', name: 'X', children: [edited], begin: undefined, end: undefined })).toBe(
      'BEGIN:X\r\nSUMMARY;X-Q="x,y",z;LANGUAGE=fr:s\r\nEND:X\r\n',
    );
  });

  it('re-encodes an edited parameter with RFC 6868 and quotes only where needed (R-DATA-4)', () => {
    const attendee = firstProperty(event, 'ATTENDEE');
    if (attendee === undefined) throw new Error('No ATTENDEE');
    const edited = withParameter(attendee, 'CN', ['Doe, "Jo"\nJr ^']);
    expect(renderProperty(edited)).toBe(
      `ATTENDEE;CN="Doe, ^'Jo^'^nJr ^^";X-ADDRESS="Pittsburgh Pirates^n115 Federal St^nPittsburgh, PA 15212";X-CARET=a^^b:mailto:babe@example.org`,
    );
    // Folded anew at 75 octets, since the line changed.
    const physical = serialise({ kind: 'component', name: 'X', children: [edited], begin: undefined, end: undefined }).split('\r\n');
    expect(physical.slice(1, -2).every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
    expect(physical.slice(2, -2).every((line) => line.startsWith(' '))).toBe(true);
  });
});

describe('vCard groups and value types (R-DATA-2)', () => {
  it('keeps VALUE=uri on a vCard 4.0 TEL, which ical.js drops', () => {
    const text = new TextDecoder().decode(readFileSync(new URL('corpus/vcard4-contact.vcf', FIXTURES)));
    const card = parseComponent(text);
    const uriTel = card.children.find((child): child is Property => child.kind === 'property' && child.value === 'tel:+33612345678');
    expect(uriTel?.parameters.map((p) => [p.name, p.values])).toEqual([['VALUE', ['uri']]]);
  });

  it('reads Apple property groups and keeps their case', () => {
    const text = new TextDecoder().decode(readFileSync(new URL('corpus/apple-contact.vcf', FIXTURES)));
    const card = parseComponent(text);
    const label = card.children.find((child): child is Property => child.kind === 'property' && child.name === 'X-ABLabel');
    expect(label).toMatchObject({ group: 'item1', name: 'X-ABLabel', value: '_$!<Other>!$_' });
    const tel = card.children.find((child): child is Property => child.kind === 'property' && child.group === 'item2' && child.name === 'TEL');
    expect(tel?.parameters.map((p) => p.raw)).toEqual(['type=CELL', 'type=VOICE', 'type=pref']);
  });
});
