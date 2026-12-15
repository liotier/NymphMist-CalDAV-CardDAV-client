// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The English catalogue: the source of every user-visible string and the
 * fallback of every translation (R-UX-20, ADR 0015). Messages are written in
 * Unicode MessageFormat 2 (https://www.unicode.org/reports/tr35/tr35-messageFormat.html):
 * `{$name}` is a placeholder; `{`, `}` and `\` are escaped with `\`.
 *
 * Keys name the place and the purpose of a message, not its English words,
 * so that a change of wording keeps the key. Arguments are listed in
 * `EN_EXAMPLES`, which the tests format.
 */
export const en = {
  'common.details': 'Details',
  'source-link.label': 'Source code',

  'shell.empty': 'Nothing to show yet.',

  'config.failed': 'This site is not set up correctly, so the application cannot start.',
  'config.failed.advice': 'Please tell the administrator of this site; the details below will help them.',
  'config.unreachable': 'The configuration file {$url} could not be loaded: the request failed.',
  'config.status': 'The configuration file {$url} could not be loaded: the server answered with HTTP status {$status}.',
  'config.not-json': 'The configuration file {$url} is not valid JSON.',
  'config.invalid': 'The configuration file {$url} has errors:',
  'config.problem.missing': '{$path}: this setting is required.',
  'config.problem.unknown': '{$path}: unknown setting; check its spelling.',
  'config.problem.not-object': '{$path}: expected an object.',
  'config.problem.not-string': '{$path}: expected a string.',
  'config.problem.empty': '{$path}: must not be empty.',
  'config.problem.not-url': '{$path}: not a valid URL.',
  'config.problem.not-http-url': '{$path}: must be an http or https URL.',
  'config.problem.insecure': '{$path}: must use https; plain http is allowed for localhost only.',
  'config.problem.credentials': '{$path}: must not contain a user name or a password.',
  'config.problem.mode': '{$path}: expected "pinned" or "open".',
  'config.problem.not-yet-supported': '{$path}: not supported by this version of the application.',
  'config.problem.locale': '{$path}: not a valid language tag.',
  'config.problem.time-zone': '{$path}: not a time zone known to this browser.',
} as const satisfies Readonly<Record<string, string>>;

export type MessageKey = keyof typeof en;

/** Sample arguments for every message that takes some, for the tests. */
export const EN_EXAMPLES: Readonly<Partial<Record<MessageKey, Readonly<Record<string, unknown>>>>> = {
  'config.unreachable': { url: 'https://calendar.example/config.json' },
  'config.status': { url: 'https://calendar.example/config.json', status: '404' },
  'config.not-json': { url: 'https://calendar.example/config.json' },
  'config.invalid': { url: 'https://calendar.example/config.json' },
  'config.problem.missing': { path: 'dav.base' },
  'config.problem.unknown': { path: 'dav.bsae' },
  'config.problem.not-object': { path: 'dav' },
  'config.problem.not-string': { path: 'sourceUrl' },
  'config.problem.empty': { path: 'branding.title' },
  'config.problem.not-url': { path: 'sourceUrl' },
  'config.problem.not-http-url': { path: 'sourceUrl' },
  'config.problem.insecure': { path: 'dav.base' },
  'config.problem.credentials': { path: 'dav.base' },
  'config.problem.mode': { path: 'dav.mode' },
  'config.problem.not-yet-supported': { path: 'feedFetcher' },
  'config.problem.locale': { path: 'defaults.locale' },
  'config.problem.time-zone': { path: 'defaults.timeZone' },
};
