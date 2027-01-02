// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect } from 'vitest';
import { readImportFile, type ImportItem, type ImportOptions, type ReadFile } from '../../src/index.js';

export const NOW = new Date('2026-12-24T12:00:00Z');
export const PRODUCT = '-//NymphMist//test//EN';
export const ALICE = ['mailto:alice@example.org', '/dav/principals/alice/'];

export function fixture(path: string): Uint8Array {
  return readFileSync(fileURLToPath(new URL(`../../../../test/fixtures/${path}`, import.meta.url)));
}

/** Options with UIDs that a test can foresee: uid-1, uid-2... */
export function options(more: Partial<ImportOptions> = {}): ImportOptions {
  let count = 0;
  return { now: NOW, product: PRODUCT, me: ALICE, uid: () => `uid-${String(++count)}`, ...more };
}

export const readFixture = (name: string, more?: Partial<ImportOptions>): ReadFile => readImportFile(fixture(`import/${name}`), options(more));

export const lines = (...content: string[]): string => content.map((line) => `${line}\r\n`).join('');

export function readText(text: string, more?: Partial<ImportOptions>): ReadFile {
  return readImportFile(new TextEncoder().encode(text), options(more));
}

/** The only item of a file. */
export function onlyItem(file: ReadFile): ImportItem {
  const [item] = file.items;
  if (item === undefined || file.items.length !== 1) throw new Error(`expected one item, got ${String(file.items.length)}`);
  return item;
}

/** The start and the end of an item, as a person would check them. */
export function when({ time }: ImportItem): string {
  if (time === undefined) return '';
  const iso = (ms: number): string => new Date(ms).toISOString().replace(/:00\.000Z$/u, time.kind === 'instant' ? 'Z' : '');
  return `${iso(time.start)} ${iso(time.end)}`;
}

export const many = <T>(count: number, make: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));

/** Runs what once took a minute or never ended, for files of this size, and now takes well under a second; test machines are slow. */
export function inTime<T>(run: () => T): T {
  const began = performance.now();
  const result = run();
  expect(performance.now() - began).toBeLessThan(5_000);
  return result;
}
