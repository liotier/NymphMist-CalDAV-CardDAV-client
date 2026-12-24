# Translations

NymphMist speaks English, French and German (R-UX-23). A language is offered only once its catalogue is complete and someone who speaks it has read it: half a translation, with English showing through, serves nobody.

## Adding a language

1. Copy `packages/elements/src/i18n/fr.ts` under the subtag of the language ([BCP 47](https://www.rfc-editor.org/info/bcp47)), `it.ts` for example, and translate each message. The source is `en.ts`; the type `Translation` makes a missing message a compile error.
2. Messages are in [Unicode MessageFormat 2](https://messageformat.unicode.org/) ([ADR 0015](../decisions/0015-messageformat-2-catalogues.md)). `{$name}` stands for a value and stays as it is; its place in the sentence is free. A message that depends on a number has a variant for each plural category of the language (`one`, `few`, `many`..., as [CLDR lists them](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html)) and ends with `*`; a figure such as `0` or `1` is a variant for that number alone.
3. Add the language to `CATALOGUES` in `packages/elements/src/i18n/languages.ts`, and to the tests in `packages/elements/test/i18n/messages.test.ts`, with a rule for its typography if it has one (R-UX-24). A language written from right to left also needs `dir` on the document, which the shell does not set yet (R-UX-22).
4. Use the application in that language: names of days and months come from the browser, and must fit in the sentences around them (`recurrence.*`, `event-editor.repeat.*`).
5. Add yourself to `AUTHORS`.

Three conventions of the existing catalogues: the formal address where the language has one; no gender assumed for people of whom nothing is known; and what a server or a browser refuses is said plainly, with what the reader can do about it.

## What InfCloud leaves us

`infcloud.json` is a translation memory: the strings of InfCloud 0.13.1 whose English text is that of one of our messages, in the twelve languages into which it was translated and that NymphMist does not have: Czech, Danish, Spanish, Hungarian, Italian, Japanese, Dutch, Russian, Slovak, Turkish, Ukrainian and simplified Chinese. They are 110 messages out of about 830: InfCloud says little, and in other words. They are a glossary to start from, not a translation to copy: some are wrong for our use (in the French one, which we did not take, "Region" is translated by the abbreviation for "postal code"). The file keeps InfCloud's notice; `AUTHORS` names its translators.
