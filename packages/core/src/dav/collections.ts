// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Managing address books (specification 3.6, R-PROTO-41, R-PROTO-42):
 * creation by extended MKCOL (RFC 5689, as RFC 6352 section 6.3.1 allows),
 * renaming and recolouring by PROPPATCH (RFC 4918 section 9.2), deletion by
 * DELETE (RFC 4918 section 9.6). The colour is InfCloud's
 * `addressbook-color`, which discovery reads (3.3 step 4); no standard
 * defines one for address books.
 */

import { PROPERTY } from './discovery.js';
import { DavError, kindForStatus } from './errors.js';
import { sameResource } from './href.js';
import { isSuccess } from './multistatus.js';
import type { DavResponse, DavTransport } from './transport.js';
import { childNamed, clark, NS, serialiseXml, xml, type XmlElementSpec, type XmlName } from './xml.js';

const D = (name: string): XmlName => ({ ns: NS.DAV, name });
const CARD = (name: string): XmlName => ({ ns: NS.CARDDAV, name });

/** What a collection is called and how it is coloured; a colour of `null` removes it. */
export interface CollectionChange {
  readonly displayName?: string;
  readonly color?: string | null;
}

interface RequestOptions {
  readonly signal?: AbortSignal;
}

/**
 * Whether the colour asked for was kept: false when the server refused the
 * property, the rest of the change being made without it. Always true when
 * no colour was asked for.
 */
export interface CollectionWrite {
  readonly colorKept: boolean;
}

/**
 * Statuses with which a server may refuse one property of an extended
 * MKCOL, failing the whole request (RFC 5689 section 3.3, which names 403
 * and 424 in a 207-like `mkcol-response`; some servers answer 400 for a
 * property they do not know): the colour, a dead property that not every
 * server stores, is then left out and the request sent again. A refusal
 * for another reason fails again, and that second answer is the failure.
 */
const PROPERTY_REFUSALS: ReadonlySet<number> = new Set([207, 400, 403, 409, 422, 424, 507]);

function failure(response: DavResponse, message?: string): DavError {
  return new DavError(kindForStatus(response.status), message ?? `${response.method} answered ${String(response.status)}`, {
    url: response.url.href,
    method: response.method,
    status: response.status,
    contentType: response.contentType,
  });
}

const HEX_COLOR = /^#[\da-f]{6}(?:[\da-f]{2})?$/iu;

/**
 * A colour as written: `#RRGGBBAA` in upper case, the form of Apple's
 * calendar-color, which readers of colours expect; a colour without alpha
 * is opaque.
 *
 * @throws RangeError if it is not `#RRGGBB` or `#RRGGBBAA`
 */
export function colorValue(color: string): string {
  const trimmed = color.trim();
  if (!HEX_COLOR.test(trimmed)) throw new RangeError(`Not a colour: ${color}`);
  return (trimmed.length === 7 ? `${trimmed}FF` : trimmed).toUpperCase();
}

function properties(change: CollectionChange): XmlElementSpec[] {
  const set: XmlElementSpec[] = [];
  if (change.displayName !== undefined) set.push(xml(PROPERTY.displayName, [change.displayName]));
  if (change.color !== undefined && change.color !== null) set.push(xml(PROPERTY.addressbookColor, [colorValue(change.color)]));
  return set;
}

/**
 * Creates an address book at `url` (RFC 5689 section 3, RFC 6352 section
 * 6.3.1), named and coloured in the same request. The server answers 201.
 * A refused property fails the whole request, and nothing is created (RFC
 * 5689 section 3.3): when a colour was asked for, the request is sent again
 * without it, and the colour then set by PROPPATCH, since a server may
 * refuse at creation a dead property that it stores afterwards (Baïkal,
 * specification 3.8). Any other answer is a failure.
 */
export async function createAddressBook(transport: DavTransport, url: URL, change: CollectionChange, options: RequestOptions = {}): Promise<CollectionWrite> {
  const send = (what: CollectionChange) => {
    const body = xml(D('mkcol'), [
      xml(D('set'), [xml(D('prop'), [xml(PROPERTY.resourceType, [xml(D('collection')), xml(CARD('addressbook'))]), ...properties(what)])]),
    ]);
    return transport.request({ method: 'MKCOL', url, body: serialiseXml(body), ...options });
  };
  const first = await send(change);
  if (first.status === 201) return { colorKept: true };
  if (change.color === undefined || change.color === null || !PROPERTY_REFUSALS.has(first.status)) throw failure(first);
  const second = await send(change.displayName === undefined ? {} : { displayName: change.displayName });
  if (second.status !== 201) throw failure(second);
  try {
    return await updateAddressBook(transport, url, { color: change.color }, options);
  } catch (error) {
    // The address book exists: a failure now loses the colour, not the creation.
    if (error instanceof DavError) return { colorKept: false };
    throw error;
  }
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
 * Renames or recolours an address book (RFC 4918 section 9.2). PROPPATCH
 * is atomic: a 207 whose property statuses are not all successes changed
 * nothing. When only the colour was refused, the others failing for its
 * sake (424), the rest of the change is sent again without it; any other
 * refusal is a failure of the kind of its status.
 */
export async function updateAddressBook(transport: DavTransport, url: URL, change: CollectionChange, options: RequestOptions = {}): Promise<CollectionWrite> {
  const set = properties(change);
  const remove = change.color === null ? [xml(PROPERTY.addressbookColor)] : [];
  if (set.length === 0 && remove.length === 0) return { colorKept: true };
  const body = xml(D('propertyupdate'), [
    ...(set.length === 0 ? [] : [xml(D('set'), [xml(D('prop'), set)])]),
    ...(remove.length === 0 ? [] : [xml(D('remove'), [xml(D('prop'), remove)])]),
  ]);
  const response = await transport.request({ method: 'PROPPATCH', url, body: serialiseXml(body), ...options });
  if (response.status === 200 || response.status === 204) return { colorKept: true };
  const refused = refusedProperties(response, transport);
  if (refused.size === 0) return { colorKept: true };
  const color = clark(PROPERTY.addressbookColor);
  const colorRefused = refused.get(color);
  const othersForItsSake = [...refused].every(([name, status]) => name === color || status === 424);
  if (change.color !== undefined && colorRefused !== undefined && colorRefused !== 424 && othersForItsSake) {
    if (change.displayName !== undefined) await updateAddressBook(transport, url, { displayName: change.displayName }, options);
    return { colorKept: false };
  }
  const [, status] = [...refused].find(([, code]) => code !== 424) ?? [...refused][0] ?? ['', 500];
  throw new DavError(kindForStatus(status), `PROPPATCH answered ${String(status)} for a property`, { url: url.href, method: 'PROPPATCH', status });
}

/**
 * The number of resources in a collection, as the server lists them now
 * (PROPFIND, depth 1): what deleting it would lose. Collections inside it
 * are not counted; an address book holds none.
 */
export async function countMembers(transport: DavTransport, url: URL, options: RequestOptions = {}): Promise<number> {
  const status = await transport.propfind(url, '1', [PROPERTY.resourceType], options);
  return status.responses.filter((response) => {
    if (sameResource(response.url, url)) return false;
    const type = response.prop(PROPERTY.resourceType);
    return type === undefined || childNamed(type, D('collection')) === undefined;
  }).length;
}

/**
 * Deletes a collection and everything in it (RFC 4918 section 9.6.1). A
 * collection already gone is no failure.
 */
export async function deleteCollection(transport: DavTransport, url: URL, options: RequestOptions = {}): Promise<void> {
  const response = await transport.request({ method: 'DELETE', url, ...options });
  if (response.status === 200 || response.status === 204 || response.status === 404) return;
  // A 207 lists the members that could not be deleted (RFC 4918 section 9.6.1).
  if (response.status === 207) throw failure(response, 'DELETE left members that could not be deleted');
  throw failure(response);
}
