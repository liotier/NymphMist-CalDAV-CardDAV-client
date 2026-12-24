// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Managing calendars and address books (specification 3.6, R-PROTO-40 to
 * R-PROTO-43): creation by MKCALENDAR (RFC 4791 section 5.3.1) or by
 * extended MKCOL (RFC 5689, as RFC 6352 section 6.3.1 allows), renaming and
 * recolouring by PROPPATCH (RFC 4918 section 9.2), deletion by DELETE (RFC
 * 4918 section 9.6). No standard defines a colour for either: calendars
 * have Apple's `calendar-color`, address books InfCloud's
 * `addressbook-color`, which discovery reads (3.3 step 4).
 */

import { type CollectionInfo, PROPERTY } from './discovery.js';
import { DavError, kindForStatus } from './errors.js';
import { hrefKey, sameResource } from './href.js';
import { isSuccess, type MultiStatus, type MultiStatusResponse } from './multistatus.js';
import { calendarQueryBody } from './requests.js';
import type { DavResponse, DavTransport } from './transport.js';
import { childNamed, clark, NS, serialiseXml, xml, type XmlElementSpec, type XmlName } from './xml.js';

const D = (name: string): XmlName => ({ ns: NS.DAV, name });
const CAL = (name: string): XmlName => ({ ns: NS.CALDAV, name });
const CARD = (name: string): XmlName => ({ ns: NS.CARDDAV, name });

export type CollectionKind = CollectionInfo['kind'];

const COLOR: Readonly<Record<CollectionKind, XmlName>> = { calendar: PROPERTY.calendarColor, addressbook: PROPERTY.addressbookColor };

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
 * Statuses with which a server may refuse one property of a creation,
 * failing the whole request (RFC 4791 section 5.3.1.1; RFC 5689 section
 * 3.3, which names 403 and 424 in a 207-like `mkcol-response`; some servers
 * answer 400 for a property they do not know): the colour, a dead property that not every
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

function properties(kind: CollectionKind, change: CollectionChange): XmlElementSpec[] {
  const set: XmlElementSpec[] = [];
  if (change.displayName !== undefined) set.push(xml(PROPERTY.displayName, [change.displayName]));
  if (change.color !== undefined && change.color !== null) set.push(xml(COLOR[kind], [colorValue(change.color)]));
  return set;
}

/**
 * The request that creates a collection. A calendar is for events: tasks
 * and journal entries, which this application does not show, would be there
 * unseen (3.6). The set of components cannot be changed later (RFC 4791
 * section 5.2.3).
 */
function creation(kind: CollectionKind, change: CollectionChange): { readonly method: string; readonly body: XmlElementSpec } {
  const own = properties(kind, change);
  if (kind === 'calendar') {
    const components = xml(CAL('supported-calendar-component-set'), [xml(CAL('comp'), [], { name: 'VEVENT' })]);
    return { method: 'MKCALENDAR', body: xml(CAL('mkcalendar'), [xml(D('set'), [xml(D('prop'), [...own, components])])]) };
  }
  const type = xml(PROPERTY.resourceType, [xml(D('collection')), xml(CARD('addressbook'))]);
  return { method: 'MKCOL', body: xml(D('mkcol'), [xml(D('set'), [xml(D('prop'), [type, ...own])])]) };
}

/**
 * Creates a calendar (RFC 4791 section 5.3.1) or an address book (RFC 5689
 * section 3, RFC 6352 section 6.3.1) at `url`, named and coloured in the
 * same request. The server answers 201. A refused property fails the whole
 * request, and nothing is created: when a colour was asked for, the request
 * is sent again without it, and the colour then set by PROPPATCH, since a
 * server may refuse at creation a dead property that it stores afterwards
 * (Baïkal, specification 3.8). Any other answer is a failure.
 */
export async function createCollection(transport: DavTransport, kind: CollectionKind, url: URL, change: CollectionChange, options: RequestOptions = {}): Promise<CollectionWrite> {
  const send = (what: CollectionChange) => {
    const { method, body } = creation(kind, what);
    return transport.request({ method, url, body: serialiseXml(body), ...options });
  };
  const first = await send(change);
  if (first.status === 201) return { colorKept: true };
  if (change.color === undefined || change.color === null || !PROPERTY_REFUSALS.has(first.status)) throw failure(first);
  const second = await send(change.displayName === undefined ? {} : { displayName: change.displayName });
  if (second.status !== 201) throw failure(second);
  try {
    return await updateCollection(transport, kind, url, { color: change.color }, options);
  } catch (error) {
    // The collection exists: a failure now loses the colour, not the creation.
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
 * Renames or recolours a collection (RFC 4918 section 9.2). PROPPATCH
 * is atomic: a 207 whose property statuses are not all successes changed
 * nothing. When only the colour was refused, the others failing for its
 * sake (424), the rest of the change is sent again without it; any other
 * refusal is a failure of the kind of its status.
 */
export async function updateCollection(transport: DavTransport, kind: CollectionKind, url: URL, change: CollectionChange, options: RequestOptions = {}): Promise<CollectionWrite> {
  const set = properties(kind, change);
  const remove = change.color === null ? [xml(COLOR[kind])] : [];
  if (set.length === 0 && remove.length === 0) return { colorKept: true };
  const body = xml(D('propertyupdate'), [
    ...(set.length === 0 ? [] : [xml(D('set'), [xml(D('prop'), set)])]),
    ...(remove.length === 0 ? [] : [xml(D('remove'), [xml(D('prop'), remove)])]),
  ]);
  const response = await transport.request({ method: 'PROPPATCH', url, body: serialiseXml(body), ...options });
  if (response.status === 200 || response.status === 204) return { colorKept: true };
  const refused = refusedProperties(response, transport);
  if (refused.size === 0) return { colorKept: true };
  const color = clark(COLOR[kind]);
  const colorRefused = refused.get(color);
  const othersForItsSake = [...refused].every(([name, status]) => name === color || status === 424);
  if (change.color !== undefined && colorRefused !== undefined && colorRefused !== 424 && othersForItsSake) {
    if (change.displayName !== undefined) await updateCollection(transport, kind, url, { displayName: change.displayName }, options);
    return { colorKept: false };
  }
  const [, status] = [...refused].find(([, code]) => code !== 424) ?? [...refused][0] ?? ['', 500];
  throw new DavError(kindForStatus(status), `PROPPATCH answered ${String(status)} for a property`, { url: url.href, method: 'PROPPATCH', status });
}

/** What a collection holds: what deleting it would lose (R-PROTO-40, R-PROTO-42). */
export interface CollectionContents {
  /** Contacts; in a calendar, everything but tasks and journal entries. */
  readonly items: number;
  readonly tasks: number;
  readonly journals: number;
}

/**
 * The answers about what is in a collection. One about the collection
 * itself that is an error says that the list was cut short: 507, as RFC
 * 6352 section 8.6.2 has it for address books, and which a server may do
 * for calendars too, though RFC 4791 foresees only a failure of the whole
 * request. Then nothing is counted.
 */
function inside(url: URL, status: MultiStatus): readonly MultiStatusResponse[] {
  return status.responses.filter((response) => {
    if (!sameResource(response.url, url)) return true;
    if (response.status !== undefined && !isSuccess(response.status)) {
      throw new DavError(kindForStatus(response.status), 'The server did not list all that the collection holds', { url: url.href, status: response.status });
    }
    return false;
  });
}

/** The keys of the resources in a collection. Collections inside it are left out: calendars and address books hold none. */
async function members(transport: DavTransport, url: URL, options: RequestOptions): Promise<ReadonlySet<string>> {
  const status = await transport.propfind(url, '1', [PROPERTY.resourceType], options);
  const found = inside(url, status).filter((response) => {
    const type = response.prop(PROPERTY.resourceType);
    return type === undefined || childNamed(type, D('collection')) === undefined;
  });
  return new Set(found.map((response) => hrefKey(response.url)));
}

/** The keys of the resources of a calendar that hold a component of this name (RFC 4791 section 7.8). */
async function holding(transport: DavTransport, url: URL, component: string, options: RequestOptions): Promise<ReadonlySet<string>> {
  const status = transport.multiStatus(await transport.report(url, '1', calendarQueryBody(component, [PROPERTY.getEtag]), options));
  return new Set(inside(url, status).map((response) => hrefKey(response.url)));
}

/**
 * What a collection holds, as the server lists it now. Every resource is
 * listed (PROPFIND, depth 1), so that none goes uncounted; for a calendar
 * that accepts them, the server then says which are tasks and which are
 * journal entries.
 */
export async function countContents(transport: DavTransport, { kind, url, components }: Pick<CollectionInfo, 'kind' | 'url' | 'components'>, options: RequestOptions = {}): Promise<CollectionContents> {
  const only = (component: string) =>
    kind === 'calendar' && components?.includes(component) !== false ? holding(transport, url, component, options) : Promise.resolve(new Set<string>());
  const [all, tasks, journals] = await Promise.all([members(transport, url, options), only('VTODO'), only('VJOURNAL')]);
  return { items: [...all].filter((key) => !tasks.has(key) && !journals.has(key)).length, tasks: tasks.size, journals: journals.size };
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
