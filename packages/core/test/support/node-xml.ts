// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * The XML parser injected into the core under Node.js, which has no
 * `DOMParser` (R-PROTO-3, ADR 0007). Browsers use the platform parser; this
 * adapter serves tests only and never reaches the application bundle.
 */

import { DOMParser } from '@xmldom/xmldom';
import type { XmlParser } from '../../src/index.js';

/** Parses namespace-aware XML, throwing on anything not well-formed. */
export const nodeXmlParser: XmlParser = (text) => {
  const parser = new DOMParser({
    onError: (level, message) => {
      if (level !== 'warning') {
        throw new Error(`${level}: ${message}`);
      }
    },
  });
  return parser.parseFromString(text, 'application/xml');
};
