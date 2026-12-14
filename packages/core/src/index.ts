// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * Public API of the NymphMist headless core.
 *
 * The core has no rendering dependency and no global state (R-ARCH-1,
 * R-ARCH-3). Its type environment is that of a Web Worker, so that any
 * use of `document`, `window` or `DOMParser` fails to compile (R-ARCH-4).
 */
export { productId } from './product.js';
export { LINK_SCHEMES, safeLinkUrl } from './links.js';

// Content-line model (ADR 0013).
export {
  ContentLineError,
  decodeParameterValue,
  encodeParameterValue,
  fold,
  parseComponent,
  parseComponents,
  renderProperty,
  sameName,
  serialise,
  type Component,
  type Parameter,
  type ParseOptions,
  type Property,
} from './model/content-line.js';
export {
  component,
  findComponents,
  findProperties,
  firstProperty,
  insertChild,
  parameter,
  parameterValues,
  property,
  removeChild,
  replaceChild,
  withParameter,
  withValue,
  type NewParameter,
} from './model/edit.js';
export { decodeText, encodeText, sanitiseInput, splitValue } from './model/text.js';

// WebDAV transport, XML and multistatus (R-PROTO-1 to R-PROTO-7).
export { DavError, kindForStatus, type DavErrorDetail, type DavErrorKind } from './dav/errors.js';
export { hrefKey, isWithin, resolveHref, sameResource } from './dav/href.js';
export {
  hrefsIn,
  isSuccess,
  MultiStatusResponse,
  parseStatusLine,
  readMultiStatus,
  type MultiStatus,
  type PropStat,
} from './dav/multistatus.js';
export { multigetBody, propfindBody, syncCollectionBody } from './dav/requests.js';
export {
  basicAuthorization,
  DavTransport,
  DEFAULT_MAX_RESPONSE_BYTES,
  DEFAULT_TIMEOUT_MS,
  isSecureOrigin,
  type Credentials,
  type DavRequest,
  type DavResponse,
  type RequestHeaders,
  type TransportOptions,
} from './dav/transport.js';
export {
  childElements,
  childNamed,
  childrenNamed,
  clark,
  escapeAttribute,
  escapeText,
  hasDoctype,
  isElement,
  nameOf,
  NS,
  parseXml,
  serialiseXml,
  textOf,
  xml,
  XmlError,
  type XmlDocumentLike,
  type XmlElementSpec,
  type XmlName,
  type XmlNodeLike,
  type XmlNodeListLike,
  type XmlParser,
} from './dav/xml.js';
