// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import type { XmlParser } from '@nymphmist/core';

// The HTML standard has `DOMParser` return, for XML that is not well-formed,
// a document whose root is a `parsererror` element in this namespace
// (https://html.spec.whatwg.org/multipage/dynamic-markup-insertion.html#dom-domparser-parsefromstring).
const PARSERERROR_NS = 'http://www.mozilla.org/newlayout/xml/parsererror.xml';
// Chromium inserts an XHTML `parsererror` element into the partial document
// instead. The end-to-end tests exercise both engines.
const XHTML_NS = 'http://www.w3.org/1999/xhtml';

/** The name of the Trusted Types policy, listed in the `trusted-types` directive (R-SEC-4). */
export const XML_POLICY_NAME = 'nymphmist-xml';

interface TrustedTypePolicyLike {
  createHTML(input: string): unknown;
}
interface TrustedTypesLike {
  createPolicy(name: string, rules: { createHTML(input: string): string }): TrustedTypePolicyLike;
}

// `DOMParser.parseFromString` is a Trusted Types sink for every type, XML
// included (the HTML standard's algorithm, linked above, starts by getting a
// Trusted Types compliant string; verified in Firefox and Chromium in M2), so
// under `require-trusted-types-for 'script'` it needs a policy. This one
// passes text through unchanged, which is safe only because a document made
// by `DOMParser` never runs scripts and nothing here inserts it into the
// page. The policy object stays in this module, where it serves this one
// call. It is created once, when the module is first evaluated.
const policy = (globalThis as { trustedTypes?: TrustedTypesLike }).trustedTypes?.createPolicy(XML_POLICY_NAME, {
  createHTML: (input) => input,
});

/**
 * The browser's XML parser, injected into the core (R-ARCH-1, R-PROTO-3).
 * `DOMParser` exists in windows only, so WebDAV XML is parsed on the main
 * thread (R-ARCH-4). It throws on XML that is not well-formed, which
 * `DOMParser` itself never does. Browsers do not fetch external entities, and
 * the core refuses document type declarations before this parser runs
 * (R-SEC-23).
 */
export const domXmlParser: XmlParser = (text) => {
  const input = (policy === undefined ? text : policy.createHTML(text)) as string;
  const document = new DOMParser().parseFromString(input, 'application/xml');
  const errors = [
    ...document.getElementsByTagNameNS(PARSERERROR_NS, 'parsererror'),
    ...document.getElementsByTagNameNS(XHTML_NS, 'parsererror'),
  ];
  if (errors.length > 0) {
    throw new SyntaxError(errors[0]?.textContent.trim() ?? 'XML is not well-formed');
  }
  return document;
};
