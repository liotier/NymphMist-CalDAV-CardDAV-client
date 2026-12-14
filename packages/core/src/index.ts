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
