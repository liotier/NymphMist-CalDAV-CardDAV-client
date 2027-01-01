// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { SHORTCUTS, type Command } from '@nymphmist/elements';
import { describe, expect, it } from 'vitest';
import { commandOf, type Key } from '../src/shortcuts.js';

const NONE = { ctrlKey: false, altKey: false, metaKey: false, shiftKey: false };
const pressed = (key: string, code: string, held: Partial<Key> = {}) => commandOf({ ...NONE, key, code, ...held });

/** What the keys give on four keyboards, in the order of `SHORTCUTS`: character, place, and whether with Shift. */
const LETTERS = ['KeyC', 'KeyE', 'KeyT', 'KeyJ', 'KeyK', 'KeyD', 'KeyW', 'KeyM', 'KeyX', 'KeyA', 'KeyG', 'KeyR'];
const WANTED: readonly Command[] = ['new', 'edit', 'today', 'later', 'earlier', 'day', 'week', 'month', 'weeks', 'agenda', 'switch', 'refresh'];
const KEYBOARDS = {
  American: { letters: LETTERS.map((code) => [code.slice(3).toLowerCase(), code] as const), slash: ['/', 'Slash', false], question: ['?', 'Slash', true] },
  French: {
    letters: LETTERS.map((code) => [code.slice(3).toLowerCase(), { KeyW: 'KeyZ', KeyM: 'Semicolon', KeyA: 'KeyQ' }[code] ?? code] as const),
    slash: ['/', 'Period', true],
    question: ['?', 'KeyM', true],
  },
  Ukrainian: { letters: LETTERS.map((code, i) => [Array.from('суеолвцьчфпк')[i] ?? '', code] as const), slash: ['/', 'Backslash', true], question: ['?', 'Digit7', true] },
  Persian: { letters: LETTERS.map((code, i) => [Array.from('زثفتنیصئطشلق')[i] ?? '', code] as const), slash: ['/', 'Slash', false], question: ['؟', 'Slash', true] },
} as const;

describe('the command of a key (R-UX-16)', () => {
  it.each(Object.entries(KEYBOARDS))('is there on a keyboard that is %s', (_, { letters, slash, question }) => {
    expect(letters.map(([key, code]) => pressed(key, code))).toEqual(WANTED);
    expect(pressed(slash[0], slash[1], { shiftKey: slash[2] })).toBe('search');
    expect(pressed(question[0], question[1], { shiftKey: question[2] })).toBe('help');
    expect(pressed('Delete', 'Delete')).toBe('delete');
    expect(pressed('Escape', 'Escape')).toBe('cancel');
    // Nothing is left out of this test.
    expect(new Set<Command>([...WANTED, 'search', 'help', 'delete', 'cancel'])).toEqual(new Set(Object.keys(SHORTCUTS)));
  });

  it('follows the character, not the place, of a Latin letter', () => {
    // French "z", "q" and ",", where an American keyboard has "w", "a" and "m".
    expect([pressed('z', 'KeyW'), pressed('q', 'KeyA'), pressed(',', 'KeyM')]).toEqual([undefined, undefined, undefined]);
    expect(pressed('ç', 'KeyC')).toBeUndefined();
  });

  it('is none with Ctrl, Alt or Cmd, nor of a capital; Caps Lock changes nothing', () => {
    for (const held of ['ctrlKey', 'altKey', 'metaKey', 'shiftKey'] as const) {
      expect(pressed('c', 'KeyC', { [held]: true })).toBeUndefined();
      expect(pressed('с', 'KeyC', { [held]: true })).toBeUndefined();
    }
    expect(pressed('C', 'KeyC')).toBe('new');
    expect(pressed('Delete', 'Delete', { ctrlKey: true })).toBeUndefined();
    // Shift+Escape opens the task manager of Chromium.
    for (const held of ['ctrlKey', 'altKey', 'metaKey', 'shiftKey'] as const) expect(pressed('Escape', 'Escape', { [held]: true })).toBeUndefined();
  });

  it('is none of the other keys', () => {
    for (const key of ['ArrowDown', 'Backspace', 'Process', 'Dead', 'Unidentified', ' ', '1', 'b', 'constructor']) expect(pressed(key, '')).toBeUndefined();
  });
});
