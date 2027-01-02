// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * XML for WebDAV: building request bodies (R-PROTO-2) and reading responses
 * through an injected, namespace-aware parser (R-PROTO-3, R-SEC-23).
 *
 * The core compiles without the DOM library (R-ARCH-1, R-ARCH-4), so it
 * describes the few DOM members it reads as structural interfaces. A
 * `Document` from the browser's `DOMParser` and one from `@xmldom/xmldom`
 * both satisfy them.
 */

/** Namespaces used by CalDAV, CardDAV and their common extensions. */
export const NS = {
  DAV: 'DAV:',
  CALDAV: 'urn:ietf:params:xml:ns:caldav',
  CARDDAV: 'urn:ietf:params:xml:ns:carddav',
  CALENDARSERVER: 'http://calendarserver.org/ns/',
  APPLE_ICAL: 'http://apple.com/ns/ical/',
  INF_IT_AB: 'http://inf-it.com/ns/ab/',
} as const;

/** A qualified XML name: namespace URI and local name. */
export interface XmlName {
  readonly ns: string;
  readonly name: string;
}

/** The members of a DOM node that the core reads. */
export interface XmlNodeLike {
  readonly nodeType: number;
  readonly namespaceURI?: string | null;
  readonly localName?: string | null;
  readonly textContent: string | null;
  readonly childNodes: XmlNodeListLike;
  /** Present on elements. */
  getAttribute?(name: string): string | null;
}

/** The members of a DOM `NodeList` that the core reads. */
export interface XmlNodeListLike {
  readonly length: number;
  item(index: number): XmlNodeLike | null;
}

/** The member of a DOM `Document` that the core reads. */
export interface XmlDocumentLike {
  readonly documentElement: XmlNodeLike | null;
}

/**
 * Parses XML text into a namespace-aware document. It must throw on text
 * that is not well-formed XML, and must not fetch external entities.
 */
export type XmlParser = (text: string) => XmlDocumentLike;

const ELEMENT_NODE = 1;

/** Raised when XML cannot be built or read. */
export class XmlError extends Error {
  override readonly name = 'XmlError';
}

// ---------------------------------------------------------------------------
// Reading

/**
 * Parses `text` with `parser` and returns its root element.
 *
 * A document type declaration is refused before the parser sees the text:
 * WebDAV responses never carry one, and refusing it removes entity
 * expansion attacks whatever the parser's own defences (R-SEC-23). Only the
 * prolog is inspected, so that markup inside CDATA (an Outlook HTML
 * description, for instance) is not mistaken for a declaration.
 */
export function parseXml(parser: XmlParser, text: string): XmlNodeLike {
  if (hasDoctype(text)) {
    throw new XmlError('XML with a document type declaration is refused');
  }
  let document: XmlDocumentLike;
  try {
    document = parser(text);
  } catch (error) {
    throw new XmlError('XML is not well-formed', { cause: error });
  }
  const root = document.documentElement;
  if (root?.nodeType !== ELEMENT_NODE) {
    throw new XmlError('XML has no root element');
  }
  return root;
}

/** Whether the prolog of `text` contains a document type declaration. */
export function hasDoctype(text: string): boolean {
  let i = text.startsWith('\uFEFF') ? 1 : 0;
  for (;;) {
    while (i < text.length && isXmlSpace(text.charCodeAt(i))) {
      i += 1;
    }
    if (text.startsWith('<?', i)) {
      const end = text.indexOf('?>', i + 2);
      if (end === -1) {
        return false;
      }
      i = end + 2;
    } else if (text.startsWith('<!--', i)) {
      const end = text.indexOf('-->', i + 4);
      if (end === -1) {
        return false;
      }
      i = end + 3;
    } else {
      return text.slice(i, i + 9).toUpperCase() === '<!DOCTYPE';
    }
  }
}

function isXmlSpace(code: number): boolean {
  return code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d;
}

/** Whether `node` is an element with the given namespace and local name. */
export function isElement(node: XmlNodeLike | null | undefined, name: XmlName): boolean {
  return node !== null && node !== undefined && node.nodeType === ELEMENT_NODE && node.namespaceURI === name.ns && node.localName === name.name;
}

/** The child elements of `node`, in document order. */
export function childElements(node: XmlNodeLike): XmlNodeLike[] {
  const result: XmlNodeLike[] = [];
  const nodes = node.childNodes;
  for (let i = 0; i < nodes.length; i += 1) {
    const child = nodes.item(i);
    if (child !== null && child.nodeType === ELEMENT_NODE) {
      result.push(child);
    }
  }
  return result;
}

/** The child elements of `node` with the given name. */
export function childrenNamed(node: XmlNodeLike, name: XmlName): XmlNodeLike[] {
  return childElements(node).filter((child) => isElement(child, name));
}

/** The first child element of `node` with the given name. */
export function childNamed(node: XmlNodeLike, name: XmlName): XmlNodeLike | undefined {
  return childElements(node).find((child) => isElement(child, name));
}

/** The text of `node`, or the empty string. */
export function textOf(node: XmlNodeLike): string {
  return node.textContent ?? '';
}

/** The value of an attribute without namespace, if the element has it. */
export function attributeOf(node: XmlNodeLike, name: string): string | undefined {
  return node.getAttribute?.(name) ?? undefined;
}

/** `{namespace}local-name`, the Clark notation used as a map key. */
export function clark(name: XmlName): string {
  return `{${name.ns}}${name.name}`;
}

/** The qualified name of an element. */
export function nameOf(node: XmlNodeLike): XmlName {
  return { ns: node.namespaceURI ?? '', name: node.localName ?? '' };
}

// ---------------------------------------------------------------------------
// Building

/** An element to serialise. Text children are escaped. */
export interface XmlElementSpec {
  readonly ns: string;
  readonly name: string;
  readonly attributes?: Readonly<Record<string, string>>;
  readonly children?: readonly (XmlElementSpec | string)[];
}

/** Shorthand for an element specification. */
export function xml(
  name: XmlName,
  children: readonly (XmlElementSpec | string)[] = [],
  attributes?: Readonly<Record<string, string>>,
): XmlElementSpec {
  return attributes === undefined ? { ...name, children } : { ...name, children, attributes };
}

const PREFERRED_PREFIXES: Readonly<Record<string, string>> = {
  [NS.DAV]: 'd',
  [NS.CALDAV]: 'c',
  [NS.CARDDAV]: 'card',
  [NS.CALENDARSERVER]: 'cs',
  [NS.APPLE_ICAL]: 'ical',
  [NS.INF_IT_AB]: 'inf',
};

// Characters allowed by XML 1.0 (https://www.w3.org/TR/xml/#charsets). With
// the `u` flag a lone surrogate is a code point outside these ranges.
const XML_INVALID = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u;
const NAME = /^[a-z_][\w.-]*$/iu;

/**
 * Serialises an element as a complete XML document (R-PROTO-2).
 *
 * Every text and attribute value is escaped. A value holding a character
 * that XML 1.0 cannot represent - a control character or a lone surrogate -
 * makes the call throw, rather than produce a body the server would reject
 * or misread: such characters are removed from user input before this point
 * (R-DATA-8), so meeting one here is a bug to surface.
 */
export function serialiseXml(root: XmlElementSpec): string {
  const prefixes = new Map<string, string>();
  collectNamespaces(root, prefixes);
  const declarations = [...prefixes].map(([ns, prefix]) => ` xmlns:${prefix}="${escapeAttribute(ns)}"`).join('');
  return `<?xml version="1.0" encoding="utf-8"?>\n${renderElement(root, prefixes, declarations)}`;
}

function collectNamespaces(root: XmlElementSpec, prefixes: Map<string, string>): void {
  const stack: XmlElementSpec[] = [root];
  let others = 0;
  for (let element = stack.pop(); element !== undefined; element = stack.pop()) {
    if (!NAME.test(element.name)) {
      throw new XmlError(`Invalid element name: ${element.name}`);
    }
    if (element.ns === '') {
      throw new XmlError(`Element ${element.name} has no namespace`);
    }
    if (!prefixes.has(element.ns)) {
      const preferred = PREFERRED_PREFIXES[element.ns];
      if (preferred === undefined) {
        others += 1;
      }
      prefixes.set(element.ns, preferred ?? `x${String(others)}`);
    }
    // Reversed, so that namespaces are declared in document order.
    for (const child of (element.children ?? []).toReversed()) {
      if (typeof child !== 'string') {
        stack.push(child);
      }
    }
  }
}

function renderElement(root: XmlElementSpec, prefixes: ReadonlyMap<string, string>, rootDeclarations: string): string {
  // Iterative, so that the depth of a specification never exhausts the stack.
  const out: string[] = [];
  type Frame = { element: XmlElementSpec; index: number; tag: string };
  const open = (element: XmlElementSpec, declarations: string): Frame | undefined => {
    const tag = `${prefixes.get(element.ns) ?? ''}:${element.name}`;
    const attributes = Object.entries(element.attributes ?? {})
      .map(([key, value]) => {
        if (!NAME.test(key)) {
          throw new XmlError(`Invalid attribute name: ${key}`);
        }
        return ` ${key}="${escapeAttribute(value)}"`;
      })
      .join('');
    const children = element.children ?? [];
    if (children.length === 0) {
      out.push(`<${tag}${declarations}${attributes}/>`);
      return undefined;
    }
    out.push(`<${tag}${declarations}${attributes}>`);
    return { element, index: 0, tag };
  };
  const first = open(root, rootDeclarations);
  const stack: Frame[] = first === undefined ? [] : [first];
  while (stack.length > 0) {
    const frame = stack[stack.length - 1];
    if (frame === undefined) {
      break;
    }
    const children = frame.element.children ?? [];
    const child = children[frame.index];
    if (child === undefined) {
      out.push(`</${frame.tag}>`);
      stack.pop();
      continue;
    }
    frame.index += 1;
    if (typeof child === 'string') {
      out.push(escapeText(child));
    } else {
      const next = open(child, '');
      if (next !== undefined) {
        stack.push(next);
      }
    }
  }
  return out.join('');
}

function assertXmlChars(value: string): void {
  if (XML_INVALID.test(value)) {
    throw new XmlError('Value contains a character XML 1.0 cannot represent');
  }
}

/** Escapes character data. Carriage returns are kept as references. */
export function escapeText(value: string): string {
  assertXmlChars(value);
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\r', '&#13;');
}

/** Escapes an attribute value delimited by double quotes. */
export function escapeAttribute(value: string): string {
  return escapeText(value)
    .replaceAll('"', '&quot;')
    .replaceAll('\t', '&#9;')
    .replaceAll('\n', '&#10;');
}
