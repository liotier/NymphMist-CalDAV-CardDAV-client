// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The contract with a host (2.4) is what the README of this package says:
// here it is held against the code, so that neither changes alone.

import { readdirSync, readFileSync } from 'node:fs';
import type { PropertyDeclaration } from 'lit';
import { describe, expect, it } from 'vitest';
import * as elements from '../src/index.js';

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
const README = read('../README.md');
const ARCHITECTURE = read('../../../docs/development/spec/02-architecture.md');
const FILES = readdirSync(new URL('../src/', import.meta.url)).filter((name) => name.endsWith('.ts'));
const ELEMENTS = FILES.filter((name) => name.startsWith('nm-')).map((name) => name.replace('.ts', ''));

const all = (text: string, pattern: RegExp): string[] => [...new Set([...text.matchAll(pattern)].map(([, found = '']) => found))].sort();
/** What stands between back quotes. */
const quoted = (text: string): string[] => all(text, /`([^`]+)`/gu);

/** What the section of an element says after a word such as "Events". */
function said(name: string, word: string): string {
  const section = README.split('\n### ').find((one) => one.startsWith(`\`${name}\`\n`)) ?? '';
  return new RegExp(`^- ${word}: (.*)$`, 'mu').exec(section)?.[1] ?? '';
}

interface ElementClass {
  readonly observedAttributes: readonly string[];
  readonly elementProperties: ReadonlyMap<string, PropertyDeclaration>;
}

function classOf(name: string): ElementClass {
  const className = name.replaceAll(/(?:^|-)(\w)/gu, (_all, letter: string) => letter.toUpperCase());
  const found = (elements as unknown as Readonly<Record<string, ElementClass | undefined>>)[className];
  if (found === undefined) throw new Error(`${className} is not exported.`);
  // Lit reads the declarations when the attributes are asked for.
  expect(found.observedAttributes).toBeDefined();
  return found;
}

/** What a comment of the code documents: `@fires`, `@slot`, `@cssprop`, `@csspart`. */
const tagged = (source: string, tag: string): string[] => all(source, new RegExp(`^ \\* @${tag} ([\\w-]+)`, 'gmu'));

/** What anyone could read as a property, without being one of the element. */
const NOT_PROPERTIES = new Set(['Temporal.PlainDate', 'calendar', 'addressbook', 'session.events', 'EventTask', 'first-day', 'source-url', 'with-cards', 'with-contacts', 'with-calendar']);

describe.each(ELEMENTS)('the documentation of %s (R-EMB-1 to R-EMB-3)', (name) => {
  const own = read(`../src/${name}.ts`);
  // The colour of a collection is drawn by one function, for all of them.
  const source = own.includes("from './swatch.js'") ? own + read('../src/swatch.ts') : own;

  it('names its properties, and no other', () => {
    const declared = [...classOf(name).elementProperties].filter(([, { state }]) => state !== true).map(([property]) => property);
    expect(quoted(said(name, 'Properties')).filter((word) => !NOT_PROPERTIES.has(word))).toEqual(declared.sort());
  });

  it('names its events, slots and parts, and no other', () => {
    expect(quoted(said(name, 'Events'))).toEqual(tagged(source, 'fires'));
    expect(quoted(said(name, 'Slots'))).toEqual(tagged(source, 'slot'));
    expect(quoted(said(name, 'Parts'))).toEqual(tagged(source, 'csspart'));
    expect(tagged(source, 'csspart')).toEqual(all(source, /\bpart="([\w-]+)"/gu));
    expect(tagged(source, 'slot')).toEqual(all(source, /<slot name="([\w-]+)"/gu));
    expect(tagged(source, 'fires')).toEqual(expect.arrayContaining(all(source, /Event(?:<\w+>)?\('(nm-[\w-]+)'/gu)));
  });

  it('names methods that it has', () => {
    for (const method of quoted(said(name, 'Methods'))) expect(source).toMatch(new RegExp(`^  (?:async )?${method.split('(')[0] ?? ''}\\(`, 'mu'));
  });
});

describe('the documentation as a whole', () => {
  const sources = FILES.map((name) => read(`../src/${name}`)).join('\n');
  /** The first column of the table under a heading. */
  const table = (heading: string): string[] => all(README.split(`\n## ${heading}\n`)[1]?.split('\n## ')[0] ?? '', /^\| `([\w-]+)` \|/gmu);

  it('has every element, and so has the specification (2.3)', () => {
    expect(all(README, /^### `([\w-]+)`$/gmu)).toEqual([...ELEMENTS].sort());
    const elements = ARCHITECTURE.split('\n## 2.3 Elements\n')[1]?.split('\n\n')[0] ?? '';
    expect(quoted(elements).filter((word) => word.startsWith('nm-') && word !== 'nm-*')).toEqual([...ELEMENTS].sort());
  });

  it('sends events that reach the host, but for one, and that hold no credentials (R-EMB-3, R-EMB-7, R-SEC-60)', () => {
    const sent = sources.split('\n').filter((line) => /new (?:Custom)?Event(?:<\w+>)?\(/u.test(line));
    expect(sent.length).toBeGreaterThan(10);
    const kept = sent.filter((line) => !/bubbles: true, composed: true|\.\.\.init/u.test(line));
    expect(kept.map((line) => /'(nm-[\w-]+)'/u.exec(line)?.[1])).toEqual(['nm-card-request']);
    expect(sent.filter((line) => /password|credential/iu.test(line))).toEqual([]);
  });

  it('gives the detail of every event', () => {
    expect(table('Events')).toEqual(all(sources, /^ \* @fires ([\w-]+)/gmu));
  });

  it('has every property that a host may style, and no other: the private ones say so (R-EMB-2)', () => {
    expect(table('Styles')).toEqual(all(sources, /var\((--nm-[\w-]+)/gu));
    expect(all(README, /Styles: `(--[\w-]+)`/gu)).toEqual(all(sources, /^ \* @cssprop (--nm-(?:calendar|contact)[\w-]+)/gmu));
  });
});
