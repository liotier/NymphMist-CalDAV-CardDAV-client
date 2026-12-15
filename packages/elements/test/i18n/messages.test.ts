// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { MessageFormat } from 'messageformat';
import { describe, expect, it, vi } from 'vitest';
import { en, EN_EXAMPLES, type MessageKey } from '../../src/i18n/en.js';
import { Messages } from '../../src/i18n/messages.js';

const FSI = String.fromCodePoint(0x2068);
const PDI = String.fromCodePoint(0x2069);
const KEYS = Object.keys(en) as MessageKey[];

describe('the English catalogue (R-UX-20, ADR 0015)', () => {
  it.each(KEYS)('%s compiles and formats without error', (key) => {
    const errors: unknown[] = [];
    const messages = new Messages('en', en, { onError: (error) => errors.push(error) });
    const text = messages.format(key, EN_EXAMPLES[key]);
    expect(errors).toEqual([]);
    expect(text).not.toBe('');
    expect(text).not.toContain('{');
  });

  it('gives sample arguments to every message that has placeholders, and to no other', () => {
    for (const key of KEYS) {
      expect(en[key].includes('{$'), key).toBe(EN_EXAMPLES[key] !== undefined);
    }
  });

  it('puts a no-break space before "?" and "!", and no space before ":" (5.7)', () => {
    for (const key of KEYS) {
      // The text of the message, each expression ({$name}, {$count :number}) standing as a word.
      const text = en[key].replaceAll(/\{\s*[$:|][^{}]*\}/gu, 'x');
      expect(text, key).not.toMatch(/(?<!\u00A0)[?!]/u);
      expect(text, key).not.toMatch(/[ \u00A0\u202F]:/u);
    }
  });

  it('uses only the stable functions of MessageFormat 2', () => {
    for (const key of KEYS) {
      for (const match of en[key].matchAll(/:([a-z][\w-]*)/gu)) {
        expect(['number', 'integer', 'string'], key).toContain(match[1]);
      }
    }
  });
});

describe('Messages', () => {
  it('formats a message with its arguments, isolating each string argument (R-UX-22)', () => {
    expect(new Messages().format('config.problem.missing', { path: 'dav.base' })).toBe(
      `${FSI}dav.base${PDI}: this setting is required.`,
    );
  });

  it('isolates a right-to-left argument inside an English sentence (R-UX-22)', () => {
    const hebrew = String.fromCodePoint(0x05e9, 0x05dc, 0x05d5, 0x05dd);
    const text = new Messages().format('config.problem.missing', { path: hebrew });
    expect(text).toBe(`${FSI}${hebrew}${PDI}: this setting is required.`);
  });

  it('uses a translation when it has the message', () => {
    const messages = new Messages('fr', { 'source-link.label': 'Code source' });
    expect(messages.format('source-link.label')).toBe('Code source');
    expect(messages.locale).toBe('fr');
  });

  it('falls back to English for a message the translation lacks', () => {
    const errors: unknown[] = [];
    const messages = new Messages('fr', {}, { onError: (error) => errors.push(error) });
    expect(messages.format('shell.sign-out')).toBe(en['shell.sign-out']);
    expect(errors).toEqual([]);
  });

  it('falls back to English, and reports, when a translated message does not compile', () => {
    const reported: [unknown, MessageKey][] = [];
    const messages = new Messages('fr', { 'shell.sign-out': 'Rien {$' }, { onError: (error, key) => reported.push([error, key]) });
    expect(messages.format('shell.sign-out')).toBe(en['shell.sign-out']);
    expect(reported.map(([, key]) => key)).toEqual(['shell.sign-out']);
  });

  it('falls back to English, and reports, when a translated message is not a string', () => {
    const reported: MessageKey[] = [];
    const messages = new Messages('fr', { 'shell.sign-out': 42 }, { onError: (_error, key) => reported.push(key) });
    expect(messages.format('shell.sign-out')).toBe(en['shell.sign-out']);
    expect(reported).toEqual(['shell.sign-out']);
  });

  it('ignores keys inherited from Object.prototype in a translation', () => {
    const catalogue = JSON.parse('{"__proto__": {"shell.empty": "polluted"}}') as Record<string, unknown>;
    expect(new Messages('fr', catalogue).format('shell.sign-out')).toBe(en['shell.sign-out']);
  });

  it('reports a missing argument to the listener only, never to the console', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const reported: MessageKey[] = [];
      new Messages('en', en, { onError: (_error, key) => reported.push(key) }).format('config.problem.missing');
      new Messages().format('config.problem.missing');
      expect(reported).toEqual(['config.problem.missing']);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('compiles each message once per instance', () => {
    const messages = new Messages();
    const spy = vi.spyOn(MessageFormat.prototype, 'format');
    try {
      messages.format('shell.sign-out');
      messages.format('shell.sign-out');
      expect(spy).toHaveBeenCalledTimes(2);
      expect(new Set(spy.mock.contexts).size).toBe(1);
    } finally {
      spy.mockRestore();
    }
  });
});
