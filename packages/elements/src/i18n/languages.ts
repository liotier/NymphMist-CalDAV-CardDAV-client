// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { en, type MessageKey } from './en.js';
import { Messages } from './messages.js';

/** A complete catalogue: every message of the English one, and no other. */
export type Translation = Readonly<Record<MessageKey, string>>;

/** The languages offered, with their catalogues. All but the English one, which is the fallback, are fetched when they are needed. */
const CATALOGUES = {
  en: () => Promise.resolve(en),
  de: async () => (await import('./de.js')).de,
  es: async () => (await import('./es.js')).es,
  fr: async () => (await import('./fr.js')).fr,
  it: async () => (await import('./it.js')).it,
  pt: async () => (await import('./pt.js')).pt,
} as const satisfies Readonly<Record<string, () => Promise<Translation>>>;

export type Language = keyof typeof CATALOGUES;

export const LANGUAGES = Object.keys(CATALOGUES) as readonly Language[];

function offered(tag: string): Language | undefined {
  try {
    const { language } = new Intl.Locale(tag);
    return LANGUAGES.find((candidate) => candidate === language);
  } catch {
    return undefined;
  }
}

/** The first of the languages wanted, given as BCP 47 tags in order of preference, that is offered; English when none is. */
export function chooseLanguage(wanted: readonly string[]): Language {
  for (const tag of wanted) {
    const language = offered(tag);
    if (language !== undefined) return language;
  }
  return 'en';
}

/** The messages of a language. Fails when its catalogue cannot be fetched. */
export async function loadMessages(language: Language): Promise<Messages> {
  return new Messages(language, await CATALOGUES[language]());
}

/** The name of a language in that language, as whoever looks for it knows it, with the capital of an entry of a list, which not every language gives it in a sentence. */
export function ownName(language: Language): string {
  const name = new Intl.DisplayNames(language, { type: 'language' }).of(language) ?? language;
  return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
}
