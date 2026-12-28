// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Bodies of the WebDAV, CalDAV and CardDAV requests the core sends, built as
 * element specifications so that every value is escaped (R-PROTO-2).
 */

import { NS, xml, type XmlElementSpec, type XmlName } from './xml.js';

const D = (name: string): XmlName => ({ ns: NS.DAV, name });

/** A property to ask for: its name, with attributes where the report takes them (`address-data` with a version). */
export type RequestedProperty = XmlName & { readonly attributes?: Readonly<Record<string, string>> };

function prop(properties: readonly RequestedProperty[]): XmlElementSpec {
  return xml(
    D('prop'),
    properties.map((property) => xml({ ns: property.ns, name: property.name }, [], property.attributes)),
  );
}

/** `PROPFIND` for the given properties (RFC 4918 section 9.1). */
export function propfindBody(properties: readonly XmlName[]): XmlElementSpec {
  return xml(D('propfind'), [prop(properties)]);
}

/**
 * `sync-collection` report (RFC 6578 section 3.2), level 1. An empty token
 * asks for the initial synchronisation. The token is the server's own
 * string, sent back as received.
 */
export function syncCollectionBody(token: string, properties: readonly XmlName[]): XmlElementSpec {
  return xml(D('sync-collection'), [xml(D('sync-token'), token === '' ? [] : [token]), xml(D('sync-level'), ['1']), prop(properties)]);
}

/**
 * `calendar-multiget` (RFC 4791 section 7.9) or `addressbook-multiget`
 * (RFC 6352 section 8.7) for the given hrefs, which are sent as the server
 * wrote them.
 */
export function multigetBody(kind: 'calendar' | 'addressbook', hrefs: readonly string[], properties: readonly RequestedProperty[]): XmlElementSpec {
  const ns = kind === 'calendar' ? NS.CALDAV : NS.CARDDAV;
  return xml({ ns, name: `${kind}-multiget` }, [prop(properties), ...hrefs.map((href) => xml(D('href'), [href]))]);
}

/**
 * The property of a multiget that holds the data of an object (RFC 4791
 * section 9.6, RFC 6352 section 10.4): a vCard in the version asked for, if
 * any (R-DATA-10).
 */
export function dataProperty(kind: 'calendar' | 'addressbook', version?: '4.0'): RequestedProperty {
  if (kind === 'calendar') return { ns: NS.CALDAV, name: 'calendar-data' };
  return { ns: NS.CARDDAV, name: 'address-data', ...(version === undefined ? {} : { attributes: { 'content-type': 'text/vcard', version } }) };
}

/** `calendar-query` (RFC 4791 section 7.8) for the objects that hold a component of this name. */
/** When the owner of a calendar is busy between two instants (RFC 4791 section 7.10). */
export function freeBusyBody(from: Date, to: Date): XmlElementSpec {
  const C = (name: string): XmlName => ({ ns: NS.CALDAV, name });
  // To the second: 20270104T090000Z.
  const instant = (date: Date): string => `${date.toISOString().slice(0, 19).replace(/[-:]/gu, '')}Z`;
  return xml(C('free-busy-query'), [xml(C('time-range'), [], { start: instant(from), end: instant(to) })]);
}

export function calendarQueryBody(component: string, properties: readonly XmlName[]): XmlElementSpec {
  const C = (name: string): XmlName => ({ ns: NS.CALDAV, name });
  const filter = xml(C('comp-filter'), [xml(C('comp-filter'), [], { name: component })], { name: 'VCALENDAR' });
  return xml(C('calendar-query'), [prop(properties), xml(C('filter'), [filter])]);
}
