// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { MessageFormat } from 'messageformat';
import { describe, expect, it, vi } from 'vitest';
import { de } from '../../src/i18n/de.js';
import { en, EN_EXAMPLES, type MessageKey } from '../../src/i18n/en.js';
import { es } from '../../src/i18n/es.js';
import { fr } from '../../src/i18n/fr.js';
import { it as italian } from '../../src/i18n/it.js';
import { chooseLanguage, LANGUAGES, loadMessages, ownName } from '../../src/i18n/languages.js';
import { Messages } from '../../src/i18n/messages.js';
import { pt } from '../../src/i18n/pt.js';

const FSI = String.fromCodePoint(0x2068);
const PDI = String.fromCodePoint(0x2069);
const KEYS = Object.keys(en) as MessageKey[];

type Sources = Readonly<Record<MessageKey, string>>;

const CATALOGUES = [
  { language: 'en', catalogue: en as Sources },
  { language: 'de', catalogue: de },
  { language: 'es', catalogue: es },
  { language: 'fr', catalogue: fr },
  { language: 'it', catalogue: italian },
  { language: 'pt', catalogue: pt },
] as const;

/** The text of a message, each expression ({$name}, {$count :number}) standing as a word. */
const textOf = (source: string): string => source.replaceAll(/\{\s*[$:|][^{}]*\}/gu, 'x');

/** The arguments that a message shows, and those by which it chooses its variant. */
function argumentsOf(source: string): readonly string[] {
  return [...new Set([...source.matchAll(/\$([a-z]\w*)/giu)].map((match) => match[1] ?? ''))].sort();
}

/**
 * The variants of a message: by number, `1 one` for example, and by word, for
 * the messages in which a word chooses too (the gender of a day of the week).
 * None for a message without choice.
 */
function variantsOf(source: string): readonly { readonly numbers: string; readonly words: string }[] {
  const words = new Set([...source.matchAll(/^\.input \{\$(\w+) :string\}$/gmu)].map((match) => match[1]));
  const selectors = /^\.match (.+)$/mu.exec(source)?.[1]?.split(' ').map((selector) => words.has(selector.slice(1))) ?? [];
  return [...source.matchAll(/^((?:\S+ )+)\{\{/gmu)].map((match) => {
    const keys = (match[1] ?? '').trim().split(' ');
    expect(keys, source).toHaveLength(selectors.length);
    return { numbers: keys.filter((_key, i) => selectors[i] !== true).join(' '), words: keys.filter((_key, i) => selectors[i] === true).join(' ') };
  });
}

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
      const byNumber = [...new Set(variants.map(({ numbers }) => numbers))].filter((numbers) => numbers !== '');
      const english = variantsOf(en[key]).map(({ numbers }) => numbers);
      expect(byNumber.length > 0, key).toBe(english.length > 0);
      expect(new Set(variants.map(({ numbers, words }) => `${numbers} | ${words}`)).size, key).toBe(variants.length);
      const last = variants.at(-1);
      if (last !== undefined) expect(`${last.numbers} ${last.words}`.trim(), key).toMatch(/^\*(?: \*)*$/u);
      for (const selector of byNumber.flatMap((numbers) => numbers.split(' '))) {
        if (!/^(?:\*|-?\d+)$/u.test(selector)) expect(plurals.has(selector as Intl.LDMLPluralRule), `${key}: ${selector}`).toBe(true);
      }
      expect(byNumber, key).toEqual(expect.arrayContaining(english.filter((numbers) => /\d/u.test(numbers))));
    }
  });

  it('has, for each number, a variant for the words that it does not name', () => {
    for (const key of KEYS) {
      const variants = variantsOf(catalogue[key]).filter(({ words }) => words !== '');
      for (const { numbers } of variants) expect(variants, key).toContainEqual({ numbers, words: '*' });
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

  it.each([
    ['German', de],
    ['Spanish', es],
    ['Italian', italian],
    ['Portuguese', pt],
  ])('%s: no space before a mark, nor inside guillemets', (_language, catalogue) => {
    for (const key of KEYS) expect(textOf(catalogue[key]), key).not.toMatch(/[ \u00A0\u202F][?!:;,.]\B|\u00AB\s|\s\u00BB/u);
  });

  it('Spanish: a question and an exclamation open with their mark', () => {
    const marks = (text: string) => text.replaceAll(/[^\u00A1!\u00BF?]/gu, '');
    for (const key of KEYS) {
      const text = textOf(es[key]);
      expect(marks(text), key).toMatch(/^(?:\u00BF\?|\u00A1!)*$/u);
      expect(text, key).not.toMatch(/[\u00A1\u00BF]\s/u);
    }
  });
});

describe('the choice of a language (R-UX-23)', () => {
  it.each([
    [['fr-CA', 'en'], 'fr'],
    [['de'], 'de'],
    [['nl-NL', 'ja', 'de-AT', 'en'], 'de'],
    [['es-MX', 'en'], 'es'],
    [['it-CH', 'fr-CH'], 'it'],
    [['pt-PT'], 'pt'],
    [['en-GB', 'fr'], 'en'],
    [['nl'], 'en'],
    [['not a tag', '', 'fr'], 'fr'],
    [[], 'en'],
  ])('offers for %j the catalogue in %s', (wanted, language) => {
    expect(chooseLanguage(wanted)).toBe(language);
  });

  it('loads the catalogue of each language, and names it in its own words', async () => {
    const said = await Promise.all(LANGUAGES.map(async (language) => [ownName(language), (await loadMessages(language)).format('shell.sign-out')]));
    expect(Object.fromEntries(said)).toEqual({
      English: 'Sign out',
      Deutsch: 'Abmelden',
      'español': 'Cerrar sesión',
      'français': 'Se déconnecter',
      italiano: 'Esci',
      'português': 'Sair',
    });
  });
});

describe('the days of the week, whose names come from the browser (R-UX-23)', () => {
  /** From Monday 4 January 2027 to Sunday the 10th. */
  const weekdays = (locale: string) =>
    [4, 5, 6, 7, 8, 9, 10].map((day) => new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(Date.UTC(2027, 0, day)));
  const said = (messages: Messages, key: MessageKey, values: Readonly<Record<string, unknown>>) =>
    messages.format(key, values).replaceAll(/[\u2066-\u2069]/gu, '');

  it.each([
    ['it-IT', italian, ['il primo', 'il primo', 'il primo', 'il primo', 'il primo', 'il primo', 'la prima'], ["L'ultimo", "L'ultima"]],
    ['es-ES', es, ['el primer', 'el primer', 'el primer', 'el primer', 'el primer', 'el primer', 'el primer'], ['El último', 'El último']],
    ['pt-BR', pt, ['na primeira', 'na primeira', 'na primeira', 'na primeira', 'na primeira', 'no primeiro', 'no primeiro'], ['A última', 'O último']],
    ['pt-PT', pt, ['na primeira', 'na primeira', 'na primeira', 'na primeira', 'na primeira', 'no primeiro', 'no primeiro'], ['A última', 'O último']],
  ])('%s: the ordinal has the gender of the day', (locale, catalogue, first, [lastMonday, lastSunday]) => {
    const messages = new Messages(locale.slice(0, 2), catalogue);
    const names = weekdays(locale);
    for (const [i, weekday] of names.entries()) {
      const expected = [first[i], weekday].join(' ');
      expect(said(messages, 'recurrence.monthly-weekday', { interval: 1, ordinal: 1, weekday })).toContain(expected);
      expect(said(messages, 'recurrence.yearly-weekday', { interval: 2, ordinal: 1, weekday, month: 'X' })).toContain(expected);
    }
    expect(said(messages, 'event-editor.repeat.on.last-weekday', { weekday: names[0] })).toContain([lastMonday, names[0]].join(' '));
    expect(said(messages, 'event-editor.repeat.on.last-weekday', { weekday: names[6] })).toContain([lastSunday, names[6]].join(' '));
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
