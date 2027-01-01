// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/**
 * Discovery (specification 3.3): from a DAV base to the principal, its home
 * sets and the collections they hold.
 */
import { DavError } from './errors.js';
import { hrefKey, sameResource } from './href.js';
import { attributeOf, childElements, childNamed, childrenNamed, clark, isElement, nameOf, NS, textOf } from './xml.js';
const D = (name) => ({ ns: NS.DAV, name });
const C = (name) => ({ ns: NS.CALDAV, name });
const CARD = (name) => ({ ns: NS.CARDDAV, name });
export const PROPERTY = {
    currentUserPrincipal: D('current-user-principal'),
    principalUrl: D('principal-URL'),
    displayName: D('displayname'),
    resourceType: D('resourcetype'),
    currentUserPrivilegeSet: D('current-user-privilege-set'),
    syncToken: D('sync-token'),
    supportedReportSet: D('supported-report-set'),
    getEtag: D('getetag'),
    calendarHomeSet: C('calendar-home-set'),
    calendarUserAddressSet: C('calendar-user-address-set'),
    scheduleOutboxUrl: C('schedule-outbox-URL'),
    calendarDescription: C('calendar-description'),
    supportedCalendarComponentSet: C('supported-calendar-component-set'),
    calendarTimezone: C('calendar-timezone'),
    calendarMaxResourceSize: C('max-resource-size'),
    calendarData: C('calendar-data'),
    addressbookHomeSet: CARD('addressbook-home-set'),
    addressbookDescription: CARD('addressbook-description'),
    supportedAddressData: CARD('supported-address-data'),
    addressbookMaxResourceSize: CARD('max-resource-size'),
    addressData: CARD('address-data'),
    getCtag: { ns: NS.CALENDARSERVER, name: 'getctag' },
    calendarColor: { ns: NS.APPLE_ICAL, name: 'calendar-color' },
    calendarOrder: { ns: NS.APPLE_ICAL, name: 'calendar-order' },
    addressbookColor: { ns: NS.INF_IT_AB, name: 'addressbook-color' },
};
/** Properties asked of every collection under a home set (3.3 step 4). */
export const COLLECTION_PROPERTIES = [
    PROPERTY.resourceType,
    PROPERTY.displayName,
    PROPERTY.calendarDescription,
    PROPERTY.addressbookDescription,
    PROPERTY.calendarColor,
    PROPERTY.calendarOrder,
    PROPERTY.addressbookColor,
    PROPERTY.supportedCalendarComponentSet,
    PROPERTY.supportedAddressData,
    PROPERTY.currentUserPrivilegeSet,
    PROPERTY.syncToken,
    PROPERTY.getCtag,
    PROPERTY.supportedReportSet,
    PROPERTY.calendarMaxResourceSize,
    PROPERTY.addressbookMaxResourceSize,
    PROPERTY.calendarTimezone,
];
/**
 * The vCard version to ask an address book for (R-DATA-10): 4.0 where its
 * `supported-address-data` advertises it, nothing otherwise. A server may
 * convert every vCard to the version asked for, or to 3.0 when none is
 * (SabreDAV, 3.8): asked for 4.0, it returns the contacts it stores in 4.0
 * as stored, and those are the contacts that 4.0 clients wrote.
 */
export function vcardVersion(collection) {
    return collection.addressData.some((type) => type.contentType.toLowerCase() === 'text/vcard' && type.version === '4.0') ? '4.0' : undefined;
}
/** The whole of discovery: principal, home sets, collections. */
export async function discover(transport, options = {}) {
    const principalUrl = await findPrincipal(transport, options);
    const { principal, response } = await askPrincipal(transport, principalUrl, options.properties ?? [], options.signal);
    const homes = uniqueUrls([...principal.calendarHomes, ...principal.addressbookHomes]);
    const collections = await listCollections(transport, homes, options.signal);
    return { principal, collections, properties: response };
}
/**
 * Finds the principal (3.3 steps 1 and 2). A 401 or 403, or a redirect to
 * another origin, stops at once; a 404, 405, unusable answer or 207 without principal tries the next
 * candidate. When every candidate fails, the error is "no service" if a
 * server said so (404, 405, 207 without principal); otherwise the last
 * unusable answer, such as an HTML page where a multistatus was expected (a
 * proxy that serves the application for the DAV path) or a server error;
 * otherwise the network failure (7.4).
 */
export async function findPrincipal(transport, options = {}) {
    const candidates = options.candidates ?? [transport.base];
    let networkError;
    let unusable;
    let noService = false;
    for (const candidate of candidates) {
        try {
            const status = await transport.propfind(candidate, '0', [PROPERTY.currentUserPrincipal], withSignal(options.signal));
            for (const response of status.responses) {
                const [href] = response.hrefs(PROPERTY.currentUserPrincipal);
                if (href !== undefined) {
                    return transport.resolve(href);
                }
            }
            noService = true;
        }
        catch (error) {
            if (!(error instanceof DavError)) {
                throw error;
            }
            switch (error.kind) {
                case 'unauthorized':
                case 'forbidden':
                case 'aborted':
                case 'refused':
                case 'moved':
                    throw error;
                case 'network':
                case 'cors':
                case 'timeout':
                    networkError ??= error;
                    break;
                case 'not-found':
                case 'not-supported':
                    noService = true;
                    break;
                default:
                    unusable = error;
            }
        }
    }
    if (!noService) {
        const failure = unusable ?? networkError;
        if (failure !== undefined) {
            throw failure;
        }
    }
    throw new DavError('no-service', 'No calendar or contact service found at this address');
}
/** Reads the principal's home sets and addresses (3.3 step 3). */
export async function readPrincipal(transport, url, signal) {
    return (await askPrincipal(transport, url, [], signal)).principal;
}
async function askPrincipal(transport, url, others, signal) {
    const status = await transport.propfind(url, '0', [PROPERTY.calendarHomeSet, PROPERTY.addressbookHomeSet, PROPERTY.displayName, PROPERTY.calendarUserAddressSet, PROPERTY.scheduleOutboxUrl, PROPERTY.principalUrl, ...others], withSignal(signal));
    const response = status.responses.find((r) => sameResource(r.url, url)) ?? status.responses[0];
    if (response === undefined) {
        throw new DavError('unexpected-response', 'The principal returned no properties', { url: url.href, method: 'PROPFIND' });
    }
    const [declared] = response.hrefs(PROPERTY.principalUrl);
    const principal = declared === undefined ? url : transport.resolve(declared);
    // A home set that is absent or holds no href falls back to the principal
    // itself (3.8, "home set returned without href").
    const homes = (name) => {
        const found = response.hrefs(name).map((href) => transport.resolve(href));
        return found.length > 0 ? uniqueUrls(found) : [principal];
    };
    const addresses = response.prop(PROPERTY.calendarUserAddressSet);
    const [outbox] = response.hrefs(PROPERTY.scheduleOutboxUrl);
    return {
        principal: {
            url: principal,
            displayName: nonEmpty(response.text(PROPERTY.displayName)),
            calendarHomes: homes(PROPERTY.calendarHomeSet),
            addressbookHomes: homes(PROPERTY.addressbookHomeSet),
            calendarUserAddresses: addresses === undefined ? [] : childrenNamed(addresses, D('href')).map((href) => textOf(href).trim()).filter((href) => href !== ''),
            scheduleOutbox: outbox === undefined ? undefined : transport.resolve(outbox),
        },
        response,
    };
}
/**
 * Lists the calendars and address books under the given home sets (3.3
 * step 4), with the sync token and ctag each refresh compares (R-PROTO-22).
 * Other collections (scheduling inboxes, subscriptions, plain folders) are
 * left out.
 */
export async function listCollections(transport, homes, signal) {
    const collections = new Map();
    let missing;
    let found = false;
    for (const home of uniqueUrls(homes)) {
        let status;
        try {
            status = await transport.propfind(home, '1', COLLECTION_PROPERTIES, withSignal(signal));
            found = true;
        }
        catch (error) {
            // A home that is not there holds nothing: an account may have one of the two services.
            if (!(error instanceof DavError) || error.kind !== 'not-found')
                throw error;
            missing ??= error;
            continue;
        }
        for (const response of status.responses) {
            // The home itself is listed too; it is kept only if it is a calendar
            // or an address book, as when a collection URL is typed (7.2).
            if (response.url.origin !== transport.base.origin) {
                continue;
            }
            const info = readCollection(response);
            if (info !== undefined && !collections.has(hrefKey(info.url))) {
                collections.set(hrefKey(info.url), info);
            }
        }
    }
    if (missing !== undefined && !found)
        throw missing;
    return [...collections.values()];
}
/** Reads one collection of a home-set listing, or `undefined` if it is neither a calendar nor an address book. */
export function readCollection(response) {
    const type = response.prop(PROPERTY.resourceType);
    if (type === undefined) {
        return undefined;
    }
    const kind = childNamed(type, C('calendar')) !== undefined ? 'calendar' : childNamed(type, CARD('addressbook')) !== undefined ? 'addressbook' : undefined;
    if (kind === undefined) {
        return undefined;
    }
    const components = readComponents(response);
    const privileges = readPrivileges(response);
    const may = (...names) => names.some((name) => privileges?.has(name) === true);
    // `DAV:read` holds it: alone, it is all there is.
    const busyOnly = kind === 'calendar' && may(clark(C('read-free-busy'))) && !may(clark(D('read')), clark(D('all')));
    const syncToken = nonEmpty(response.text(PROPERTY.syncToken)?.trim());
    const reports = response.prop(PROPERTY.supportedReportSet);
    const size = response.text(kind === 'calendar' ? PROPERTY.calendarMaxResourceSize : PROPERTY.addressbookMaxResourceSize);
    const order = response.text(PROPERTY.calendarOrder);
    return {
        url: response.url,
        kind,
        displayName: nonEmpty(response.text(PROPERTY.displayName)),
        description: nonEmpty(response.text(kind === 'calendar' ? PROPERTY.calendarDescription : PROPERTY.addressbookDescription)),
        color: nonEmpty(response.text(kind === 'calendar' ? PROPERTY.calendarColor : PROPERTY.addressbookColor)?.trim()),
        order: order === undefined || order.trim() === '' || !Number.isFinite(Number(order)) ? undefined : Number(order),
        components,
        eventCalendar: kind === 'calendar' && (components === undefined || components.includes('VEVENT')),
        addressData: readAddressData(response),
        privileges,
        busyOnly,
        // What cannot be read back is not written (R-PROTO-32).
        readOnly: busyOnly || (privileges !== undefined && !may(...WRITE_PRIVILEGES)),
        syncToken,
        ctag: nonEmpty(response.text(PROPERTY.getCtag)?.trim()),
        syncCollection: syncToken !== undefined && reports !== undefined && supportsReport(reports, D('sync-collection')),
        maxResourceSize: size === undefined || !/^\s*\d+\s*$/u.test(size) ? undefined : Number(size),
        timezone: nonEmpty(response.text(PROPERTY.calendarTimezone)),
    };
}
const WRITE_PRIVILEGES = [clark(D('all')), clark(D('write')), clark(D('write-content')), clark(D('bind'))];
function readComponents(response) {
    const set = response.prop(PROPERTY.supportedCalendarComponentSet);
    if (set === undefined) {
        return undefined;
    }
    return childrenNamed(set, C('comp'))
        .map((comp) => attributeOf(comp, 'name')?.toUpperCase())
        .filter((name) => name !== undefined && name !== '');
}
function readAddressData(response) {
    const set = response.prop(PROPERTY.supportedAddressData);
    if (set === undefined) {
        return [];
    }
    return childrenNamed(set, CARD('address-data-type')).map((type) => ({
        contentType: attributeOf(type, 'content-type') ?? 'text/vcard',
        version: attributeOf(type, 'version'),
    }));
}
function readPrivileges(response) {
    const set = response.prop(PROPERTY.currentUserPrivilegeSet);
    if (set === undefined) {
        return undefined;
    }
    const privileges = new Set();
    for (const privilege of childrenNamed(set, D('privilege'))) {
        for (const element of childElements(privilege)) {
            privileges.add(clark(nameOf(element)));
        }
    }
    return privileges;
}
function supportsReport(reports, name) {
    return childrenNamed(reports, D('supported-report')).some((supported) => {
        const report = childNamed(supported, D('report'));
        return report !== undefined && childElements(report).some((element) => isElement(element, name));
    });
}
function nonEmpty(value) {
    return value === undefined || value === '' ? undefined : value;
}
function uniqueUrls(urls) {
    const seen = new Map();
    for (const url of urls) {
        if (!seen.has(hrefKey(url))) {
            seen.set(hrefKey(url), url);
        }
    }
    return [...seen.values()];
}
function withSignal(signal) {
    return signal === undefined ? {} : { signal };
}
