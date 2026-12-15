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

  'shell.signed-in-as': 'Signed in as {$user}',
  'shell.sign-out': 'Sign out',
  'shell.forget': 'Forget data on this browser',
  'shell.forget.hint': 'Erases the calendars and contacts kept on this browser, and signs out every tab of this application. Advisable on a shared computer.',
  'shell.forget.done': 'The data kept on this browser was erased.',
  'shell.forget.failed': 'The data kept on this browser could not be erased.',

  'sign-in.heading': 'Sign in',
  'sign-in.username': 'User name',
  'sign-in.password': 'Password',
  'sign-in.advanced': 'Advanced',
  'sign-in.start-url': 'Address of your account or of a collection',
  'sign-in.start-url.hint': 'Needed only when no service is found: the address your administrator gave you, such as /dav/alice/.',
  'sign-in.submit': 'Sign in',
  'sign-in.progress': 'Signing in…',
  'sign-in.colon': 'A user name cannot contain a colon (:).',
  'sign-in.start-url.invalid': 'This address is not on the server of this application, {$origin}.',

  'reauth.heading': 'Sign in again',
  'reauth.explanation': 'The server no longer accepts your password. Type it again to continue; nothing on this screen is lost.',
  'reauth.submit': 'Continue',
  'reauth.progress': 'Checking…',

  'diagnosis.unauthorized': 'User name or password incorrect.',
  'diagnosis.unauthorized.advice': 'Check them and try again.',
  'diagnosis.forbidden': 'This account is not allowed to use this server.',
  'diagnosis.forbidden.advice': 'Ask the administrator of the server to grant it access.',
  'diagnosis.forbidden.explanation': 'The server answered 403 Forbidden: check the permissions of the account on the server.',
  'diagnosis.cors': 'The server is reachable but refuses requests from this application.',
  'diagnosis.cors.advice': 'Tell the administrator of this site.',
  'diagnosis.cors.explanation': "The browser blocked the response: the DAV server must send CORS headers that allow this application's origin (specification, section 8.3).",
  'diagnosis.network': 'The server cannot be reached.',
  'diagnosis.network.advice': 'Check your network connection, then try again.',
  'diagnosis.network.explanation': 'A network, DNS or certificate problem: browsers do not tell them apart.',
  'diagnosis.timeout': 'The server did not answer in time.',
  'diagnosis.timeout.advice': 'Try again in a moment.',
  'diagnosis.timeout.explanation': 'The request was abandoned after its time limit.',
  'diagnosis.no-service': 'No calendar or contact service was found at this address.',
  'diagnosis.no-service.advice': 'Tell the administrator of this site, or give the address of your account under "Advanced".',
  'diagnosis.no-service.explanation': 'No principal was found: the server answered 404 or 405, or a multistatus without current-user-principal.',
  'diagnosis.unexpected': 'The server answered unexpectedly.',
  'diagnosis.unexpected.advice': 'Tell the administrator of this site.',
  'diagnosis.unexpected.explanation': 'The response is not XML, or not the multistatus that WebDAV requires.',
  'diagnosis.server-error': 'The server failed while answering.',
  'diagnosis.server-error.advice': 'Try again later; if this persists, tell the administrator of this site.',
  'diagnosis.server-error.explanation': 'The server answered with a 5xx status.',
  'diagnosis.refused': 'This address is not allowed.',
  'diagnosis.refused.advice': 'Requests may only go to the server of this application, over HTTPS.',
  'diagnosis.refused.explanation': 'The request was refused before it was sent.',
  'diagnosis.other': 'Something unexpected went wrong.',
  'diagnosis.other.advice': 'Try again; if this persists, tell the administrator of this site.',
  'diagnosis.other.explanation': 'An error the application does not classify; the lines below help a bug report.',
  'detail.request': 'Request: {$method} {$url}',
  'detail.status': 'HTTP status: {$status}',
  'detail.content-type': 'Content type: {$type}',
  'detail.error': 'Error: {$kind}, {$message}',

  'collections.heading': 'Your calendars and address books',
  'collections.address-books': 'Address books',
  'collections.calendars': 'Calendars',
  'collections.other-calendars': 'Not event calendars',
  'collections.other-calendars.hint': 'These calendars hold only tasks or journal entries, which this application does not show.',
  'collections.read-only': '(read-only)',
  'collections.choose': 'Choose the calendars and address books to show. You can change this at any time.',
  'collections.none': 'No calendars or address books exist on this account yet.',
  'collections.none.advice': 'Create them with another application for now; a later version of this one will offer to.',

  'sync.refresh': 'Refresh',
  'sync.progress': 'Refreshing…',
  'sync.failed': 'The last refresh failed.',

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
  'shell.signed-in-as': { user: 'alice' },
  'sign-in.start-url.invalid': { origin: 'https://calendar.example' },
  'detail.request': { method: 'PROPFIND', url: 'https://calendar.example/dav/' },
  'detail.status': { status: '207' },
  'detail.content-type': { type: 'text/html' },
  'detail.error': { kind: 'unexpected-response', message: 'Not a multistatus' },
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
