// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/**
 * Reading `DAV:multistatus` responses (RFC 4918 section 13). Elements are
 * matched by namespace URI and local name (R-PROTO-3), and every property
 * keeps the status of the `propstat` it came in (R-PROTO-4).
 */
import { resolveHref } from './href.js';
import { childElements, childNamed, childrenNamed, clark, isElement, NS, textOf, XmlError, } from './xml.js';
const DAV = (name) => ({ ns: NS.DAV, name });
const MULTISTATUS = DAV('multistatus');
const RESPONSE = DAV('response');
const HREF = DAV('href');
const STATUS = DAV('status');
const PROPSTAT = DAV('propstat');
const PROP = DAV('prop');
const ERROR = DAV('error');
const SYNC_TOKEN = DAV('sync-token');
/** One `response` of a multistatus, for one href. */
export class MultiStatusResponse {
    /** The href, resolved against the request URL (R-PROTO-5). */
    url;
    /** The href exactly as the server wrote it. */
    href;
    /** The status of the response itself, when it carries one instead of propstats. */
    status;
    propstats;
    /** A `DAV:error` element giving a precondition, if any. */
    error;
    #byName;
    constructor(url, href, status, propstats, error) {
        this.url = url;
        this.href = href;
        this.status = status;
        this.propstats = propstats;
        this.error = error;
        const byName = new Map();
        for (const propstat of propstats) {
            for (const element of propstat.properties) {
                const key = clark({ ns: element.namespaceURI ?? '', name: element.localName ?? '' });
                // A property listed twice keeps its first successful occurrence.
                const known = byName.get(key);
                if (known === undefined || (!isSuccess(known.status) && isSuccess(propstat.status))) {
                    byName.set(key, { status: propstat.status, element });
                }
            }
        }
        this.#byName = byName;
    }
    /**
     * The property element, if the server returned it with a 2xx status. A
     * property reported with 404 is "not supported here", not an error
     * (R-PROTO-4).
     */
    prop(name) {
        const entry = this.#byName.get(clark(name));
        return entry !== undefined && isSuccess(entry.status) ? entry.element : undefined;
    }
    /** The status given for a property, or `undefined` if it is absent. */
    propStatus(name) {
        return this.#byName.get(clark(name))?.status;
    }
    /** The text of a property returned with a 2xx status. */
    text(name) {
        const element = this.prop(name);
        return element === undefined ? undefined : textOf(element);
    }
    /** The hrefs inside a property, resolved against the request URL. */
    hrefs(name) {
        const element = this.prop(name);
        return element === undefined ? [] : hrefsIn(element, this.url);
    }
}
/**
 * Reads a multistatus whose root element has been parsed. Hrefs are
 * resolved against `requestUrl`. A response naming several hrefs (RFC 4918
 * section 14.24) yields one entry per href.
 */
export function readMultiStatus(root, requestUrl) {
    if (!isElement(root, MULTISTATUS)) {
        throw new XmlError(`Expected DAV:multistatus, found {${root.namespaceURI ?? ''}}${root.localName ?? ''}`);
    }
    const responses = [];
    for (const response of childrenNamed(root, RESPONSE)) {
        const hrefs = childrenNamed(response, HREF).map((element) => textOf(element).trim());
        const statusElement = childNamed(response, STATUS);
        const status = statusElement === undefined ? undefined : parseStatusLine(textOf(statusElement));
        const propstats = childrenNamed(response, PROPSTAT).map(readPropStat);
        const error = childNamed(response, ERROR);
        for (const href of hrefs) {
            if (href === '') {
                continue;
            }
            let url;
            try {
                url = resolveHref(href, requestUrl);
            }
            catch (cause) {
                throw new XmlError(`Invalid href in multistatus: ${href}`, { cause });
            }
            responses.push(new MultiStatusResponse(url, href, status, propstats, error));
        }
    }
    const token = childNamed(root, SYNC_TOKEN);
    return { responses, syncToken: token === undefined ? undefined : textOf(token).trim() };
}
function readPropStat(propstat) {
    const statusElement = childNamed(propstat, STATUS);
    const prop = childNamed(propstat, PROP);
    return {
        status: statusElement === undefined ? 0 : parseStatusLine(textOf(statusElement)),
        properties: prop === undefined ? [] : childElements(prop),
        error: childNamed(propstat, ERROR),
    };
}
/**
 * The status code of an HTTP status line (`HTTP/1.1 404 Not Found`), or 0
 * when the line is malformed. A malformed status is never taken for success.
 */
export function parseStatusLine(line) {
    const parts = line.trim().split(/\s+/u);
    const code = parts[1];
    if (parts.length < 2 || code === undefined || !/^\d{3}$/u.test(code)) {
        return 0;
    }
    return Number(code);
}
/** Whether a status is 2xx. */
export function isSuccess(status) {
    return status >= 200 && status < 300;
}
/** The `DAV:href` children of an element, resolved against `base`. */
export function hrefsIn(element, base) {
    const result = [];
    for (const href of childrenNamed(element, HREF)) {
        const text = textOf(href).trim();
        if (text === '') {
            continue;
        }
        const url = URL.parse(text, base);
        if (url !== null) {
            url.hash = '';
            result.push(url);
        }
    }
    return result;
}
