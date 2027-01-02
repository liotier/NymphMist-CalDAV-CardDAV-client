# InfCloud 0.13.1 study

Conducted on 2026-12-14, before the specification was written ([ADR 0001](../decisions/0001-greenfield-from-specification.md)).

## Material

- Official archive: <https://inf-it.com/open-source/download/InfCloud_0.13.1.zip>, SHA-256 `9fa95edd2dcc2b864a10b503ab9220895ea28d4c5541ab02117de1511d5464d4`. This is the reference for any comparison with InfCloud's behaviour.
- A Git import of the same release, [liotier/InfcloudBeyond-CalDAV-CardDAV-web-client](https://github.com/liotier/InfcloudBeyond-CalDAV-CardDAV-web-client), used for the study and kept unchanged. It lacks 28 files of the archive (24 SVG icons, three Roboto fonts, `auth/.htaccess`), so tests should use the archive.
- [Inf-IT's product page](https://inf-it.com/open-source/clients/infcloud/): latest release 0.13.1 of 2015-09-22, AGPL-3.0 ("or any later version").
- File and line references below are to the archive's contents.

## What InfCloud got right (and NymphMist keeps)

- The discovery chain: `current-user-principal`, then home sets, then collections.
- Incremental synchronisation with `sync-collection`, falling back to ctag; multiget batching.
- Conditional writes with `If-Match` and `If-None-Match: *`; `Prefer: return=representation` on PUT.
- Preservation of unknown iCalendar content through an "unprocessed" bucket - the right intent, with the wrong mechanism.
- Extensive support of Apple and Evolution dialects in vCards: `X-ABLabel` custom labels, `X-ABRELATEDNAMES`, `X-ABDATE`, `X-SOCIALPROFILE`, `X-PHONETIC-*`, Apple groups (`X-ADDRESSBOOKSERVER-KIND`), Evolution's `X-EVOLUTION-*`, `X-ASSISTANT`, `X-MANAGER`.
- Client settings stored as a WebDAV dead property on the server.
- 15 translations: cs_CZ, da_DK, de_DE, en_US, es_ES, fr_FR, hu_HU, it_IT, ja_JP, nl_NL, ru_RU, sk_SK, tr_TR, uk_UA, zh_CN.
- About 75 KB of changelogs (`changelog_caldavzap.txt`, `changelog_carddavmate.txt`) that amount to a catalogue of interoperability bugs; the useful ones are in [protocol](../spec/03-protocol.md) 3.8.

## Feature inventory

The features retained are marked "IC" in [features](../spec/05-features-and-ux.md). Notable ones: multi-week view; duplicate button; categories with suggestions; CLASS (privacy); read-only collections; background calendars; delegation through `calendar-proxy`; address-book colours; company contacts; configurable name display and sorting; URI handlers for `tel:`, `mailto:` and URLs; photo resizing in the browser and photos by URL; country-aware addresses; keyboard navigation; alarm notifications; an Apple Reminders compatibility mode (tasks, out of scope here).

## What InfCloud got wrong (and the requirement that prevents it)

| Finding | Location | Requirement |
|---|---|---|
| Stored XSS: event or task SUMMARY inserted into HTML unescaped | `forms.js:258`, `forms.js:1618`, `data_process.js:3511` | R-SEC-1 |
| Password in a global variable (`globalLoginPassword`), sent on every request | `webdav_protocol.js`, `main.js` | R-SEC-10 |
| Request to `www.inf-it.com/versioncheck/` at every start, on by default; response field inserted into an `onclick` attribute | `main.js:185`, `main.js:731`, `webdav_protocol.js:23-80` | R-SEC-40, R-SEC-1 |
| Configuration as executable JavaScript (`config.js`, 1,440 lines), including an option to store a password in it | `config.js` | R-SIGN-20 |
| XML request bodies concatenated from server-supplied values (sync tokens, hrefs) | `webdav_protocol.js:2686`, `:3296`, `:4798` | R-PROTO-2 |
| XML matched by local name after stripping prefixes, ignoring namespaces | `common.js:23` (`filterNsNode`) | R-PROTO-3 |
| PHP auth helper: LDAP injection (`auth/plugins/ldap.inc:20`), `Access-Control-Allow-Origin: *` with credentials, the user's password returned to the browser in XML, an `.htaccess` that protects nothing on Apache 2.3 and later | `auth/` | ADR 0005 (no server component) |
| Hand-written regular-expression parsers applied to server data; SonarCloud flags 121 expressions prone to catastrophic backtracking | `vcalendar_rfc_regex.js`, `vcard_rfc_regex.js` | ADR 0013, R-SEC-22 |
| About 240 global variables shared by 13 scripts; no modules, no tests | everywhere | R-ARCH-3 |
| FullCalendar 1.5.4 (2011) forked in place to add multi-week and task views | `lib/fullcalendar.js` | ADR 0008 |
| jQuery 2.1.4 and jQuery UI 1.11.4, both with public CVEs (for example [CVE-2020-11022](https://nvd.nist.gov/vuln/detail/CVE-2020-11022), [CVE-2021-41184](https://nvd.nist.gov/vuln/detail/CVE-2021-41184)) | `lib/` | R-SEC-50 |
| HTML5 AppCache, removed from browsers ([web.dev](https://web.dev/articles/appcache-removal)); throws at start in current browsers | `cache_handler.js`, `cache.manifest` | - |
| Internet Explorer code, browser sniffing (46 sites), EOT/SVG fonts | various | R-QA-1 |
| Time-zone data: a 785 KB snapshot of 2015 | `timezones.js` | ADR 0009 |
| No RFC 6764 well-known discovery: users had to know their principal URL | `webdav_protocol.js` | 3.3 |

## SonarCloud snapshot (2026-12-14)

6,305 open issues on the imported code: 5,936 maintainability, 1,365 reliability, 27 security (an issue may have several impacts); 199 blocker and 218 high severity. Most maintainability issues are stylistic. The meaningful ones: implicit globals (193, rule S2703), backtracking-prone regular expressions (121, S8786), the LDAP injection and the permissive CORS policy, sorts without comparator (7). The "hard-coded passwords" reported in `localization.js` are user-interface labels. Vendored libraries and data files distort such statistics and should be excluded from analysis.
