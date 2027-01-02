// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/** Changing the properties of a resource (RFC 4918 section 9.2). */

import { DavError, kindForStatus } from './errors.js';
import { isSuccess } from './multistatus.js';
import type { DavResponse, DavTransport } from './transport.js';
import { clark, NS, serialiseXml, xml, type XmlElementSpec, type XmlName } from './xml.js';

const D = (name: string): XmlName => ({ ns: NS.DAV, name });

interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** The status of each property of a PROPPATCH response that did not succeed, by Clark name. */
function refusedProperties(response: DavResponse, transport: DavTransport): Map<string, number> {
  const refused = new Map<string, number>();
  for (const entry of transport.multiStatus(response).responses) {
    if (entry.status !== undefined && !isSuccess(entry.status)) refused.set('', entry.status);
    for (const propstat of entry.propstats) {
      if (isSuccess(propstat.status)) continue;
      for (const element of propstat.properties) refused.set(clark({ ns: element.namespaceURI ?? '', name: element.localName ?? '' }), propstat.status);
    }
  }
  return refused;
}

/**
 * Sets and removes properties in one PROPPATCH, which is atomic: when any
 * property is refused, nothing changed. Returns the properties refused, by
 * Clark name, with their statuses; none when the change was made. An answer
 * that refuses the request as a whole is thrown.
 */
export async function patchProperties(
  transport: DavTransport,
  url: URL,
  set: readonly XmlElementSpec[],
  remove: readonly XmlName[],
  options: RequestOptions = {},
): Promise<ReadonlyMap<string, number>> {
  const body = xml(D('propertyupdate'), [
    ...(set.length === 0 ? [] : [xml(D('set'), [xml(D('prop'), set)])]),
    ...(remove.length === 0 ? [] : [xml(D('remove'), [xml(D('prop'), remove.map((name) => xml(name)))])]),
  ]);
  const response = await transport.request({ method: 'PROPPATCH', url, body: serialiseXml(body), ...options });
  return response.status === 200 || response.status === 204 ? new Map() : refusedProperties(response, transport);
}

/** The failure that refused properties amount to: that of the property at fault, not of those failing for its sake (424). */
export function propertiesRefused(refused: ReadonlyMap<string, number>, url: URL): DavError {
  const statuses = [...refused.values()];
  const status = statuses.find((code) => code !== 424) ?? statuses[0] ?? 500;
  return new DavError(kindForStatus(status), `PROPPATCH answered ${String(status)} for a property`, { url: url.href, method: 'PROPPATCH', status });
}
