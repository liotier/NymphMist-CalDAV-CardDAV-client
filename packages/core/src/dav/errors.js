// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/** An error from the transport or from an operation built on it. */
export class DavError extends Error {
    name = 'DavError';
    kind;
    url;
    method;
    status;
    contentType;
    constructor(kind, message, detail = {}) {
        super(message, detail.cause === undefined ? undefined : { cause: detail.cause });
        this.kind = kind;
        this.url = detail.url;
        this.method = detail.method;
        this.status = detail.status;
        this.contentType = detail.contentType;
    }
}
/** The kind of error an HTTP status means when an operation did not expect it. */
export function kindForStatus(status) {
    switch (status) {
        case 401:
            return 'unauthorized';
        case 403:
            return 'forbidden';
        case 404:
        case 410:
            return 'not-found';
        case 405:
        case 501:
            return 'not-supported';
        case 409:
            return 'conflict';
        case 412:
            return 'precondition-failed';
        default:
            return status >= 500 && status < 600 ? 'server-error' : 'unexpected-status';
    }
}
/** Any failure of an operation as a classified error (7.4). */
export function asDavError(error) {
    if (error instanceof DavError) {
        return error;
    }
    return new DavError('unexpected-response', 'The operation failed unexpectedly', { cause: error });
}
