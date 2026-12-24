// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { MessageFormat } from 'messageformat';
import { describe, expect, it, vi } from 'vitest';
import { de } from '../../src/i18n/de.js';
import { en, EN_EXAMPLES, type MessageKey } from '../../src/i18n/en.js';
import { fr } from '../../src/i18n/fr.js';
import { chooseLanguage, LANGUAGES, loadMessages, ownName } from '../../src/i18n/languages.js';
import { Messages } from '../../src/i18n/messages.js';

const FSI = String.fromCodePoint(0x2068);
const PDI = String.fromCodePoint(0x2069);
const KEYS = Object.keys(en) as MessageKey[];

type Sources = Readonly<Record<MessageKey, string>>;

const CATALOGUES = [
  { language: 'en', catalogue: en as Sources },
  { language: 'de', catalogue: de },
  { language: 'fr', catalogue: fr },
] as const;

/** The text of a message, each expression ({$name}, {$count :number}) standing as a word. */
const textOf = (source: string): string => source.replaceAll(/\{\s*[$:|][^{}]*\}/gu, 'x');

/** The arguments that a message shows, and those by which it chooses its variant. */
function argumentsOf(source: string): readonly string[] {
  return [...new Set([...source.matchAll(/\$([a-z]\w*)/giu)].map((match) => match[1] ?? ''))].sort();
}

/** The variants of a message, `1 one` for example; none for a message without choice. */
const variantsOf = (source: string): readonly string[] => [...source.matchAll(/^((?:\S+ )+)\{\{/gmu)].map((match) => (match[1] ?? '').trim());

describe.each(CATALOGUES)('the catalogue in $language (R-UX-20, R-UX-23, ADR 0015)', ({ language, catalogue }) => {
  it.each(KEYS)('%s compiles and formats without error', (key) => {
    const errors: unknown[] = [];
    const messages = new Messages(language, catalogue, { onError: (error) => errors.push(error) });
    const text = messages.format(key, EN_EXAMPLES[key]);
    expect(errors).toEqual([]);
    expect(text).not.toBe('');
    expect(text).not.toContain('{');
    expect(text).toBe(text.trim());
  });

  it('has the messages of the English one, and shows the same arguments', () => {
    expect(Object.keys(catalogue).sort()).toEqual([...KEYS].sort());
    for (const key of KEYS) expect(argumentsOf(catalogue[key]), key).toEqual(argumentsOf(en[key]));
  });

  it('covers every number that has its own wording in English, and every plural of its language', () => {
    const plurals = new Set(new Intl.PluralRules(language).resolvedOptions().pluralCategories);
    for (const key of KEYS) {
      const variants = variantsOf(catalogue[key]);
      expect(variants.length > 0, key).toBe(variantsOf(en[key]).length > 0);
      if (variants.length > 0) expect(variants.at(-1), key).toMatch(/^\*(?: \*)*$/u);
      expect(new Set(variants).size, key).toBe(variants.length);
      for (const selector of variants.flatMap((variant) => variant.split(' '))) {
        if (!/^(?:\*|-?\d+)$/u.test(selector)) expect(plurals.has(selector as Intl.LDMLPluralRule), `${key}: ${selector}`).toBe(true);
      }
      const numbers = (keys: readonly string[]) => keys.filter((variant) => /\d/u.test(variant));
      expect(variants, key).toEqual(expect.arrayContaining(numbers(variantsOf(en[key]))));
    }
  });

  it('uses only the stable functions of MessageFormat 2', () => {
    for (const key of KEYS) {
      for (const match of catalogue[key].matchAll(/ :([a-z][\w-]*)\}/gu)) {
        expect(['number', 'integer', 'string'], key).toContain(match[1]);
      }
    }
  });

  it('writes no em dash, no double space and no space at the end of a line', () => {
    for (const key of KEYS) expect(textOf(catalogue[key]), key).not.toMatch(/\u2014|[ \u00A0\u202F]{2}| $/mu);
  });
});

describe('the typography of each language (R-UX-24)', () => {
  it('gives sample arguments to every message that has placeholders, and to no other', () => {
    for (const key of KEYS) {
      expect(en[key].includes('{$'), key).toBe(EN_EXAMPLES[key] !== undefined);
    }
  });

  it('English: a no-break space before "?" and "!", and no space before ":" (5.7)', () => {
    for (const key of KEYS) {
      const text = textOf(en[key]);
      expect(text, key).not.toMatch(/(?<!\u00A0)[?!]/u);
      expect(text, key).not.toMatch(/[ \u00A0\u202F]:/u);
    }
  });

  it('French: a narrow no-break space before "?", "!" and ";", a no-break space before ":" and inside guillemets', () => {
    for (const key of KEYS) {
      const text = textOf(fr[key]).replaceAll(/https?:\/\/\S+|\(:\)/gu, 'x');
      expect(text, key).not.toMatch(/(?<!\u202F)[?!;]/u);
      expect(text, key).not.toMatch(/(?<!\u00A0):/u);
      expect(text, key).not.toMatch(/\u00AB(?!\u00A0)|(?<!\u00A0)\u00BB/u);
    }
  });

  it('German: no space before a mark', () => {
    for (const key of KEYS) expect(textOf(de[key]), key).not.toMatch(/[ \u00A0\u202F][?!:;,.]\B/u);
  });
});

describe('the choice of a language (R-UX-23)', () => {
  it.each([
    [['fr-CA', 'en'], 'fr'],
    [['de'], 'de'],
    [['es-ES', 'it', 'de-AT', 'en'], 'de'],
    [['en-GB', 'fr'], 'en'],
    [['es'], 'en'],
    [['not a tag', '', 'fr'], 'fr'],
    [[], 'en'],
  ])('offers for %j the catalogue in %s', (wanted, language) => {
    expect(chooseLanguage(wanted)).toBe(language);
  });

  it('loads the catalogue of each language, and names it in its own words', async () => {
    const said = await Promise.all(LANGUAGES.map(async (language) => [ownName(language), (await loadMessages(language)).format('shell.sign-out')]));
    expect(Object.fromEntries(said)).toEqual({ English: 'Sign out', Deutsch: 'Abmelden', 'français': 'Se déconnecter' });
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
