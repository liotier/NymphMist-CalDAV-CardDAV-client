# Translations

NymphMist speaks eighteen languages (R-UX-23). A language is offered only once its catalogue is complete: half a translation, with English showing through, serves nobody.

| Language | Catalogue | Read by someone who speaks it |
|---|---|---|
| English | [`en.ts`](../../../packages/elements/src/i18n/en.ts), the source | The owner |
| French | [`fr.ts`](../../../packages/elements/src/i18n/fr.ts) | The owner, at first glance ([M8](../acceptance/m8.md), E5) |
| German | [`de.ts`](../../../packages/elements/src/i18n/de.ts) | The owner, who understands it, at first glance (E5); a native speaker would be welcome |
| Italian | [`it.ts`](../../../packages/elements/src/i18n/it.ts) | **Not yet: wanted** |
| Spanish | [`es.ts`](../../../packages/elements/src/i18n/es.ts) | **Not yet: wanted** |
| Portuguese, Brazilian usage | [`pt.ts`](../../../packages/elements/src/i18n/pt.ts) | **Not yet: wanted** |
| Chinese, simplified | [`zh.ts`](../../../packages/elements/src/i18n/zh.ts) | **Not yet: wanted** |
| Czech | [`cs.ts`](../../../packages/elements/src/i18n/cs.ts) | **Not yet: wanted** |
| Danish | [`da.ts`](../../../packages/elements/src/i18n/da.ts) | **Not yet: wanted** |
| Dutch | [`nl.ts`](../../../packages/elements/src/i18n/nl.ts) | **Not yet: wanted** |
| Finnish | [`fi.ts`](../../../packages/elements/src/i18n/fi.ts) | **Not yet: wanted** |
| Indonesian | [`id.ts`](../../../packages/elements/src/i18n/id.ts) | **Not yet: wanted** |
| Persian | [`fa.ts`](../../../packages/elements/src/i18n/fa.ts) | **Not yet: wanted** |
| Polish | [`pl.ts`](../../../packages/elements/src/i18n/pl.ts) | **Not yet: wanted** |
| Swedish | [`sv.ts`](../../../packages/elements/src/i18n/sv.ts) | **Not yet: wanted** |
| Telugu | [`te.ts`](../../../packages/elements/src/i18n/te.ts) | **Not yet: wanted** |
| Turkish | [`tr.ts`](../../../packages/elements/src/i18n/tr.ts) | **Not yet: wanted** |
| Ukrainian | [`uk.ts`](../../../packages/elements/src/i18n/uk.ts) | **Not yet: wanted** |

All of them were written by the machine that writes the code. The compiler and the tests see to it that nothing is missing, that each message can be formatted with its arguments, that plurals are complete and that the marks are where the language wants them; they cannot tell what a speaker would not say. If you speak one of these languages, the most useful thing that you can do is to use the application in it for an hour, and to [say what jars](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/issues).

A European Portuguese catalogue would be welcome beside the Brazilian one; `chooseLanguage`, in `languages.ts`, which looks at the language alone and not at the country, would then have to tell them apart, as it does with the characters of Chinese: whoever wants traditional ones is not offered the simplified catalogue. One in traditional characters is wanted too.

In Persian the page is written from right to left, with Persian digits, and the calendar stays Gregorian, as its views are. The Solar Hijri calendar would be a feature, not a translation.

Telugu came on 1 January 2027, because the [documentation of Radicale](https://radicale.org/v3.html) has been translated into it. No words of a speaker were at hand to compare it with: of all the catalogues, it is the one that most needs a reader.

## Adding a language

1. Copy `packages/elements/src/i18n/fr.ts` under the subtag of the language ([BCP 47](https://www.rfc-editor.org/info/bcp47)), `ja.ts` for example, and translate each message. The source is `en.ts`; the type `Translation` makes a missing message a compile error.
2. Messages are in [Unicode MessageFormat 2](https://messageformat.unicode.org/) ([ADR 0015](../decisions/0015-messageformat-2-catalogues.md)). `{$name}` stands for a value and stays as it is; its place in the sentence is free. A message that depends on a number has a variant for each plural category of the language (`one`, `few`, `many`..., as [CLDR lists them](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html)) and ends with `*`; a figure such as `0` or `1` is a variant for that number alone. A word can choose too: where the days of the week have a gender, as in Italian, `it.ts` shows how the ordinal follows it (`event-editor.repeat.on.weekday`).
3. Add the language to `CATALOGUES` in `packages/elements/src/i18n/languages.ts`, and to the tests in `packages/elements/test/i18n/messages.test.ts`, with a rule for its typography if it has one (R-UX-24). A language written from right to left also goes into `directionOf`, in `languages.ts` (R-UX-22).
4. Use the application in that language: names of days and months come from the browser, and must fit in the sentences around them (`recurrence.*`, `event-editor.repeat.*`).
5. Add it to the table above, and yourself to `AUTHORS`.

Three conventions of the existing catalogues: the formal address where the language has one; no gender assumed for people of whom nothing is known; and what a server or a browser refuses is said plainly, with what the reader can do about it.

## What InfCloud leaves us

`infcloud.json` is a translation memory: the strings of InfCloud 0.13.1 whose English text is that of one of our messages, in ten of the languages into which it was translated: Czech, Danish, Hungarian, Japanese, Dutch, Russian, Slovak, Turkish, Ukrainian and simplified Chinese. They are 109 messages out of about 830: InfCloud says little, and in other words. They are a glossary to start from, not a translation to copy: some are wrong for our use (in the French one, which we did not take, "Region" is translated by the abbreviation for "postal code"). The file keeps InfCloud's notice; `AUTHORS` names its translators.

Six of these languages have since come: Czech, Danish, Dutch, Turkish, Ukrainian and Chinese. Their catalogues were written first, then compared with the words of InfCloud's translators, who spoke the languages: of some 109 words, 66 to 86 are the same, and the others are synonyms. It is the only opinion of a speaker that these catalogues have had so far.
