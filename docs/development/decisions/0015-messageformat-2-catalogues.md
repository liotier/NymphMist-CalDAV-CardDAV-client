# 0015 - Message catalogues in Unicode MessageFormat 2

- Status: Accepted, amended in M8 and on 2 January 2027
- Date: 2026-12-15

## Context

R-UX-20 requires every user-visible string to come from a message catalogue, never concatenated from fragments, with plural and gender rules, and asks for the mechanism to be chosen before the first string is written (M2). Three further constraints bear on the choice:

- the strict content security policy (R-SEC-4) forbids `eval` and `new Function`, which some message compilers use;
- untrusted values are never parsed as HTML (R-SEC-1), so a message that embeds a link or emphasis must not be rendered through an HTML parser;
- right-to-left scripts are supported (R-UX-22): a user name in Arabic inside an English sentence, or the reverse, must not reorder the surrounding text.

Options considered:

- **Hand-written catalogue functions over `Intl.PluralRules`.** No dependency, but every plural or gendered message becomes code in every language, which translators cannot edit and translation tools cannot read.
- **ICU MessageFormat 1**, through [`intl-messageformat`](https://formatjs.github.io/docs/intl-messageformat/) or `@messageformat/core`. Widely known, but superseded by MessageFormat 2 within the same Unicode project, and its syntax has no structured markup.
- **[Fluent](https://projectfluent.org/)**, through `@fluent/bundle` (Apache-2.0). A sound design, used by Firefox; its last release dates from [April 2025](https://www.npmjs.com/package/@fluent/bundle), and markup inside messages is rendered by `@fluent/dom` through HTML parsing, which R-SEC-1 rules out.
- **[Unicode MessageFormat 2](https://www.unicode.org/reports/tr35/tr35-messageFormat.html)** (MF2), through [`messageformat`](https://messageformat.github.io/) 4.

## Decision

Catalogues are written in MessageFormat 2 and formatted with `messageformat` 4.1.0, a runtime dependency of `packages/elements`.

- MF2 is a standard: part 9 of the Unicode Locale Data Markup Language, declared stable with CLDR 47 in [March 2025](https://blog.unicode.org/2025/03/unicode-cldr-47-release-messageformat-2.html).
- `messageformat` 4 implements LDML 48.2 and the API of the [TC39 `Intl.MessageFormat` proposal](https://github.com/tc39/proposal-intl-messageformat). The proposal is at stage 1 and may take years, but if it ships in both blocking engines (ADR 0006), the dependency can be replaced by the platform with few changes.
- The library interprets messages; it contains no `eval` or `new Function` (checked in 4.1.0), so it runs under R-SEC-4.
- Markup in MF2 (`{#link}...{/link}`) is structured: `formatToParts()` returns open and close parts, which elements can be made of with Lit, without an HTML parser (R-SEC-1). (Amended on 2 January 2027: this said that the elements do so. No message has needed it: each is text, a link or an emphasis standing beside it, and `Messages` has no other form to give. A test refuses markup in a catalogue, for nothing would show it; the first message that needs some brings the code that renders it.)
- Placeholders are isolated with Unicode bidirectional isolates by default (R-UX-22).
- Apache-2.0 licence, compatible with the AGPL version 3 ([Apache Software Foundation](https://www.apache.org/licenses/GPL-compatibility.html)); no dependencies of its own; about 23 kB minified, 7.6 kB compressed, parser included (measured on 4.1.0).

## Consequences

- The English catalogue is the source and the fallback; it is a TypeScript module, so that message keys are checked at compile time. Each message is parsed by a unit test, and formatted with sample arguments without error.
- Other languages are TypeScript modules too, each fetched when it is needed (R-UX-23): the build makes a file of each, which counts in the budget of the first screen for its users alone (9.4). A message missing from one is a compile error, and one that does not compile, or whose arguments differ from the English ones, fails a test. (Amended in M8: they were to be data files read at run time, which nothing would have checked before a user saw them.)
- A message missing or invalid in the catalogue that an embedding page supplies (R-EMB-5) falls back to English.
- Only the stable MF2 functions (`:number`, `:integer`, `:string`) are used; dates and times are formatted with `Intl` directly (R-UX-21) until the MF2 date functions are stable.
- The formatter reports formatting errors through a callback, which the elements pass explicitly: the library's default would log to the console.
- Translation tools must handle MF2 syntax inside the catalogue's strings. The first two translations (M8) needed none: a text editor, the type and the tests. The question comes back with the first translator who asks for one; a tool would need an export to its format and back, which the regular shape of the modules allows.
