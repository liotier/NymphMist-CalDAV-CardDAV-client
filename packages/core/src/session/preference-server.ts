// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The preferences on the server (R-PROTO-50): dead properties of the
 * principal, one for each setting (ADR 0019).
 */

import { DavError } from '../dav/errors.js';
import type { MultiStatusResponse } from '../dav/multistatus.js';
import { patchProperties, propertiesRefused } from '../dav/properties.js';
import type { DavTransport } from '../dav/transport.js';
import { type XmlName, xml } from '../dav/xml.js';
import { type PreferenceTexts, SETTING_NAMES, type SettingName } from './preferences.js';

/** The namespace of our properties: an identifier, whose page documents them. */
export const PREFERENCES_NAMESPACE = 'https://liotier.github.io/NymphMist-CalDAV-CardDAV-client/ns/';

const property = (name: SettingName): XmlName => ({ ns: PREFERENCES_NAMESPACE, name });

/** The properties to ask the principal for at sign-in. */
export const PREFERENCE_PROPERTIES: readonly XmlName[] = SETTING_NAMES.map(property);

/** The settings among the properties of a principal. */
export function preferencesOf(response: MultiStatusResponse): PreferenceTexts {
  return Object.fromEntries(
    SETTING_NAMES.flatMap((name) => {
      const text = response.text(property(name));
      return text === undefined ? [] : [[name, text.trim()]];
    }),
  );
}

/** Whether an error is the server's decision not to keep the preferences, rather than a failure that may pass. */
export function isRefusal(error: DavError): boolean {
  const { status, kind } = error;
  if (kind === 'unexpected-response') return true;
  if (status === undefined || status === 401 || status === 408 || status === 429) return false;
  return status < 500 || status === 501 || status === 505 || status === 507;
}

/**
 * Writes changed settings on the principal, which holds the `known` ones.
 * The first settings of an account are read back: a server that accepted
 * them without keeping them would, at the next sign-in, seem to say that
 * every setting is back at its default.
 */
export async function writePreferences(
  transport: DavTransport,
  principal: URL,
  known: PreferenceTexts,
  changes: ReadonlyMap<SettingName, string | undefined>,
  signal: AbortSignal,
): Promise<void> {
  const set = [...changes].flatMap(([name, text]) => (text === undefined ? [] : [xml(property(name), [text])]));
  const remove = [...changes].flatMap(([name, text]) => (text === undefined ? [property(name)] : []));
  const refused = await patchProperties(transport, principal, set, remove, { signal });
  if (refused.size > 0) throw propertiesRefused(refused, principal);
  if (Object.keys(known).length > 0) return;
  const [response] = (await transport.propfind(principal, '0', PREFERENCE_PROPERTIES, { signal })).responses;
  const kept = response === undefined ? {} : preferencesOf(response);
  if ([...changes].some(([name, text]) => kept[name] !== text)) {
    throw new DavError('unexpected-response', 'The server did not keep the properties that it accepted', { url: principal.href, method: 'PROPPATCH' });
  }
}
