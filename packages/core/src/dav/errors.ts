// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Classification of what can go wrong (specification 7.4), between the core
 * and a DAV server first, then on this side, which says nothing of the
 * server. The interface turns a kind into a message; the other fields are
 * the detail shown to an administrator (R-SIGN-1).
 */
export type DavErrorKind =
  /** 401: wrong or missing credentials. */
  | 'unauthorized'
  /** 403: the account may not do this. */
  | 'forbidden'
  /** 404 or 410. */
  | 'not-found'
  /** 405 or 501: the server does not support the method here. */
  | 'not-supported'
  /** 409. */
  | 'conflict'
  /** 412: a condition (`If-Match`, `If-None-Match`) failed. */
  | 'precondition-failed'
  /** 5xx. */
  | 'server-error'
  /** Any other status the operation did not expect. */
  | 'unexpected-status'
  /** Discovery found no principal at any candidate (7.4). */
  | 'no-service'
  /** The response is not XML, or not the XML the operation expects. */
  | 'unexpected-response'
  /** The response exceeds the configured size limit (R-SEC-20). */
  | 'too-large'
  /** The request did not complete within its timeout (R-SEC-20). */
  | 'timeout'
  /** The caller cancelled the request. */
  | 'aborted'
  /** The server is reachable but its CORS policy refuses this application. */
  | 'cors'
  /** Network, DNS or certificate failure: a browser cannot tell them apart. */
  | 'network'
  /** The server redirected the request to another origin, `url`, where credentials do not follow (R-SEC-12). */
  | 'moved'
  /** The request would leave the DAV origin or use plain HTTP (R-PROTO-6, R-SEC-12). */
  | 'refused'
  /** The browser does not give or take the local copy (R-ARCH-7): its database is closed, damaged, or full. */
  | 'storage'
  /** A part of the program could not be fetched: no connection, or a deployment updated since the page was opened. */
  | 'not-loaded'
  /** Nobody is signed in, or no longer the account that this was for. */
  | 'signed-out'
  /** Anything else that was thrown: a defect of NymphMist, `cause` and `message` say which. */
  | 'internal';

export interface DavErrorDetail {
  readonly url?: string;
  readonly method?: string;
  readonly status?: number;
  readonly contentType?: string | null;
  readonly cause?: unknown;
}

/** An error from the transport or from an operation built on it. */
export class DavError extends Error {
  override readonly name = 'DavError';
  readonly kind: DavErrorKind;
  readonly url: string | undefined;
  readonly method: string | undefined;
  readonly status: number | undefined;
  readonly contentType: string | null | undefined;

  constructor(kind: DavErrorKind, message: string, detail: DavErrorDetail = {}) {
    super(message, detail.cause === undefined ? undefined : { cause: detail.cause });
    this.kind = kind;
    this.url = detail.url;
    this.method = detail.method;
    this.status = detail.status;
    this.contentType = detail.contentType;
  }
}

/** The kind of error an HTTP status means when an operation did not expect it. */
export function kindForStatus(status: number): DavErrorKind {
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

/** Any failure of an operation as a classified error (7.4): what nobody classified is a defect, not an answer of the server. */
export function asDavError(error: unknown): DavError {
  return error instanceof DavError ? error : new DavError('internal', String(error), { cause: error });
}

const ALL_KINDS: ReadonlySet<DavErrorKind> = new Set(['unauthorized', 'aborted', 'network', 'cors', 'timeout', 'refused', 'storage', 'not-loaded', 'signed-out']);
/** Too many requests, unavailable, and no space left (RFC 4918 section 11.5). */
const ALL_STATUSES: ReadonlySet<number> = new Set([429, 503, 507]);

/** Whether the next of several writes would meet this failure as well: the server cannot be reached or takes nothing more, or this side cannot go on. */
export function meetsAll({ kind, status }: DavError): boolean {
  return ALL_KINDS.has(kind) || (status !== undefined && ALL_STATUSES.has(status));
}
