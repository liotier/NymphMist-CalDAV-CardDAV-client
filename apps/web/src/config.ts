// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { type AllowedServers, DEFAULT_IMPORT_LIMITS, DEFAULT_TIMEOUT_MS, type ImportLimits, isSecureOrigin } from '@nymphmist/core';

/**
 * The deployment configuration, `config.json`, served next to `index.html`
 * ([sign-in](../../../docs/development/spec/07-sign-in-and-discovery.md) 7.6). It is
 * validated at start; every problem is reported with the path of the
 * setting, and an unknown setting is a problem, so that a misspelt name is
 * never silently ignored.
 */
export interface AppConfig {
  readonly dav:
    | {
        readonly mode: 'pinned';
        /** The DAV base, absolute, with a trailing slash. */
        readonly base: URL;
      }
    | {
        readonly mode: 'open';
        /** The servers that users may sign in to (7.2). */
        readonly servers: AllowedServers;
      };
  /** The source of the deployed version (R-SIGN-21). */
  readonly sourceUrl: URL;
  /** Where the accessibility link leads (R-UX-17), or null for none. Our own statement when the setting is absent. */
  readonly accessibilityUrl: URL | null;
  readonly branding: { readonly title: string };
  readonly defaults: {
    /** A canonical BCP 47 tag, or null to follow the browser. */
    readonly locale: string | null;
    /** A time zone name, or null to follow the browser. */
    readonly timeZone: string | null;
  };
  /**
   * Where the map links of a contact lead (R-SEC-3): URL templates, or null
   * for no map link. OpenStreetMap when the setting is absent.
   */
  readonly maps: {
    /** Contains `{query}`, the address on one line. */
    readonly address: string | null;
    /** Contains `{latitude}` and `{longitude}`, in decimal degrees. */
    readonly coordinates: string | null;
  };
  /** The largest file that can be imported (R-DATA-46). */
  readonly importLimits: ImportLimits;
}

export const DEFAULT_TITLE = 'NymphMist';

/** What was done for accessibility, what is not known, and how to report a barrier. */
export const DEFAULT_ACCESSIBILITY_URL = 'https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/blob/main/ACCESSIBILITY.md';

/** The map links of a deployment that does not configure them: OpenStreetMap. */
export const DEFAULT_MAPS: AppConfig['maps'] = Object.freeze({
  address: 'https://www.openstreetmap.org/search?query={query}',
  coordinates: 'https://www.openstreetmap.org/?mlat={latitude}&mlon={longitude}#map=17/{latitude}/{longitude}',
});

/** The placeholders each map template must contain. */
const MAP_PLACEHOLDERS = { address: ['query'], coordinates: ['latitude', 'longitude'] } as const;

export type ConfigProblemCode =
  | 'missing'
  | 'unknown'
  | 'not-object'
  | 'not-string'
  | 'empty'
  | 'not-url'
  | 'not-http-url'
  | 'insecure'
  | 'credentials'
  | 'mode'
  | 'servers'
  | 'not-origin'
  | 'locale'
  | 'time-zone'
  | 'map-address'
  | 'map-coordinates'
  | 'not-count';

export interface ConfigProblem {
  /** The setting, as a dotted path: `dav.base`. */
  readonly path: string;
  readonly code: ConfigProblemCode;
}

export type ConfigResult =
  | { readonly ok: true; readonly config: AppConfig }
  | { readonly ok: false; readonly problems: readonly ConfigProblem[] };

type JsonObject = Readonly<Record<string, unknown>>;

/**
 * Validates the parsed content of `config.json`. Relative URLs are resolved
 * against `location`, the URL the file was loaded from.
 */
export function parseConfig(value: unknown, location: URL): ConfigResult {
  const check = new Checker(location);
  const root = check.object(value, '');
  if (root === undefined) {
    return { ok: false, problems: check.problems };
  }
  check.allowOnly(root, '', ['dav', 'sourceUrl', 'accessibilityUrl', 'branding', 'defaults', 'maps', 'limits']);

  // A page fetched over plain HTTP is not a secure context: the browser gives
  // it neither Web Locks nor random UUIDs, and whoever is on the way can read
  // the password typed into it (R-SEC-23).
  if (!isSecureOrigin(location)) check.report(location.origin, 'insecure');

  const dav = parseDav(check, root, location);
  const sourceUrl = check.link(root, '', 'sourceUrl');
  const accessibilityUrl = parseAccessibility(check, root);
  const branding = { title: parseTitle(check, root) };
  const defaults = parseDefaults(check, root);
  const maps = parseMaps(check, root['maps']);
  const importLimits = parseLimits(check, root['limits']);

  if (check.problems.length > 0 || dav === undefined || sourceUrl === undefined) {
    return { ok: false, problems: check.problems };
  }
  return { ok: true, config: { dav, sourceUrl, accessibilityUrl, branding, defaults, maps, importLimits } };
}

/** The server, or the servers allowed (7.2). */
function parseDav(check: Checker, root: JsonObject, page: URL): AppConfig['dav'] | undefined {
  const dav = check.required(root, '', 'dav') ? check.object(root['dav'], 'dav') : undefined;
  if (dav === undefined) return undefined;
  const mode = check.required(dav, 'dav', 'mode') ? check.string(dav, 'dav', 'mode') : undefined;
  switch (mode) {
    case 'open': {
      check.allowOnly(dav, 'dav', ['mode', 'servers']);
      const servers = parseServers(check, dav);
      return servers && { mode, servers };
    }
    case 'pinned':
    case undefined: {
      check.allowOnly(dav, 'dav', ['mode', 'base']);
      const base = parseBase(check, dav, page);
      return mode && base && { mode, base };
    }
    default:
      check.report('dav.mode', 'mode');
      return undefined;
  }
}

/** The address of the server of pinned mode, as a directory. */
function parseBase(check: Checker, dav: JsonObject, page: URL): URL | undefined {
  const base = check.url(dav, 'dav', 'base');
  if (base === undefined) return undefined;
  if (!isSecureOrigin(base)) {
    // Of the page's own origin, it is the page that is to be served otherwise.
    if (isSecureOrigin(page) || base.origin !== page.origin) check.report('dav.base', 'insecure');
    return undefined;
  }
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  base.search = '';
  base.hash = '';
  return base;
}

function parseTitle(check: Checker, root: JsonObject): string {
  const branding = root['branding'] === undefined ? undefined : check.object(root['branding'], 'branding');
  if (branding === undefined) return DEFAULT_TITLE;
  check.allowOnly(branding, 'branding', ['title']);
  return check.string(branding, 'branding', 'title') ?? DEFAULT_TITLE;
}

function parseDefaults(check: Checker, root: JsonObject): AppConfig['defaults'] {
  const defaults = root['defaults'] === undefined ? undefined : check.object(root['defaults'], 'defaults');
  if (defaults === undefined) return { locale: null, timeZone: null };
  check.allowOnly(defaults, 'defaults', ['locale', 'timeZone']);
  const givenLocale = check.string(defaults, 'defaults', 'locale');
  const locale = givenLocale === undefined ? null : (canonicalLocale(givenLocale) ?? null);
  if (givenLocale !== undefined && locale === null) check.report('defaults.locale', 'locale');
  const givenZone = check.string(defaults, 'defaults', 'timeZone');
  const timeZone = givenZone !== undefined && knownTimeZone(givenZone) ? givenZone : null;
  if (givenZone !== undefined && timeZone === null) check.report('defaults.timeZone', 'time-zone');
  return { locale, timeZone };
}

/** The servers of open mode (7.2): "any", or the origins allowed, at least one. */
function parseServers(check: Checker, dav: JsonObject): AllowedServers | undefined {
  if (!check.required(dav, 'dav', 'servers')) return undefined;
  const value: unknown = dav['servers'];
  if (value === 'any') return value;
  if (!Array.isArray(value) || value.length === 0) {
    check.report('dav.servers', 'servers');
    return undefined;
  }
  const origins = value.map((entry: unknown, index) => {
    const url = typeof entry === 'string' ? URL.parse(entry.trim()) : null;
    const secure = url !== null && isSecureOrigin(url);
    if (url === null || !secure || url.href !== `${url.origin}/`) {
      check.report(`dav.servers[${String(index)}]`, url !== null && !secure && url.protocol === 'http:' ? 'insecure' : 'not-origin');
      return undefined;
    }
    return url.origin;
  });
  return origins.filter((origin) => origin !== undefined);
}

/** The `accessibilityUrl` setting: absent for our own statement, null for no link. */
function parseAccessibility(check: Checker, root: JsonObject): URL | null {
  if (root['accessibilityUrl'] === undefined) return new URL(DEFAULT_ACCESSIBILITY_URL);
  return root['accessibilityUrl'] === null ? null : (check.link(root, '', 'accessibilityUrl') ?? null);
}

/**
 * The `maps` setting: absent for OpenStreetMap, null for no map links, or
 * one template per kind of place, each null to offer no link for it.
 */
function parseMaps(check: Checker, value: unknown): AppConfig['maps'] {
  if (value === undefined) return DEFAULT_MAPS;
  if (value === null) return { address: null, coordinates: null };
  const maps = check.object(value, 'maps');
  if (maps === undefined) return DEFAULT_MAPS;
  check.allowOnly(maps, 'maps', ['address', 'coordinates']);
  const template = (kind: keyof typeof MAP_PLACEHOLDERS): string | null => {
    const raw = check.string(maps, 'maps', kind);
    if (raw === undefined) return null;
    const placeholders = MAP_PLACEHOLDERS[kind];
    // An http or https URL once every placeholder is replaced, and containing all of them.
    let sample = raw.trim();
    for (const name of placeholders) sample = sample.split(`{${name}}`).join('0');
    const url = URL.parse(sample);
    const valid =
      placeholders.every((name) => raw.includes(`{${name}}`)) &&
      url !== null &&
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      url.username === '' &&
      url.password === '';
    if (!valid) {
      check.report(`maps.${kind}`, kind === 'address' ? 'map-address' : 'map-coordinates');
      return null;
    }
    return raw.trim();
  };
  return { address: template('address'), coordinates: template('coordinates') };
}

/** The `limits` setting: generous defaults for what is absent or null (R-DATA-46). */
function parseLimits(check: Checker, value: unknown): ImportLimits {
  const limits = value === undefined || value === null ? {} : (check.object(value, 'limits') ?? {});
  check.allowOnly(limits, 'limits', ['importMegabytes', 'importItems']);
  const megabytes = check.count(limits, 'limits', 'importMegabytes');
  return {
    bytes: megabytes === undefined ? DEFAULT_IMPORT_LIMITS.bytes : megabytes * 1_000_000,
    items: check.count(limits, 'limits', 'importItems') ?? DEFAULT_IMPORT_LIMITS.items,
  };
}

/** Reads values out of parsed JSON, recording a problem for each mismatch. */
class Checker {
  readonly problems: ConfigProblem[] = [];
  readonly #location: URL;

  constructor(location: URL) {
    this.#location = location;
  }

  report(path: string, code: ConfigProblemCode): void {
    this.problems.push({ path, code });
  }

  object(value: unknown, path: string): JsonObject | undefined {
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      return value as JsonObject;
    }
    this.report(path === '' ? '(root)' : path, 'not-object');
    return undefined;
  }

  allowOnly(object: JsonObject, path: string, allowed: readonly string[]): void {
    for (const key of Object.keys(object)) {
      if (!allowed.includes(key)) {
        this.report(join(path, key), 'unknown');
      }
    }
  }

  /** Whether the setting is present and not null; reports it missing otherwise. */
  required(object: JsonObject, path: string, key: string): boolean {
    if (object[key] !== undefined && object[key] !== null) {
      return true;
    }
    this.report(join(path, key), 'missing');
    return false;
  }

  /** A non-empty string; `undefined` when absent or null, or after a report. */
  string(object: JsonObject, path: string, key: string): string | undefined {
    const value = object[key];
    if (value === undefined || value === null) {
      return undefined;
    }
    if (typeof value !== 'string') {
      this.report(join(path, key), 'not-string');
      return undefined;
    }
    if (value.trim() === '') {
      this.report(join(path, key), 'empty');
      return undefined;
    }
    return value;
  }

  /** A whole number from 1; `undefined` when absent or null, or after a report. */
  count(object: JsonObject, path: string, key: string): number | undefined {
    const value = object[key];
    if (value === undefined || value === null) {
      return undefined;
    }
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
      this.report(join(path, key), 'not-count');
      return undefined;
    }
    return value;
  }

  /** A required URL that a link leads to. */
  link(object: JsonObject, path: string, key: string): URL | undefined {
    const url = this.url(object, path, key);
    if (url !== undefined && url.protocol !== 'https:' && url.protocol !== 'http:') this.report(join(path, key), 'not-http-url');
    return url;
  }

  /** A required URL, resolved against the file's location. */
  url(object: JsonObject, path: string, key: string): URL | undefined {
    const raw = this.required(object, path, key) ? this.string(object, path, key) : undefined;
    if (raw === undefined) {
      return undefined;
    }
    const url = URL.parse(raw.trim(), this.#location);
    if (url === null) {
      this.report(join(path, key), 'not-url');
      return undefined;
    }
    // R-SIGN-20: the configuration never carries credentials.
    if (url.username !== '' || url.password !== '') {
      this.report(join(path, key), 'credentials');
      return undefined;
    }
    return url;
  }
}

function join(parent: string, key: string): string {
  return parent === '' ? key : `${parent}.${key}`;
}

function canonicalLocale(tag: string): string | undefined {
  try {
    return Intl.getCanonicalLocales(tag)[0];
  } catch {
    return undefined;
  }
}

function knownTimeZone(name: string): boolean {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: name }).resolvedOptions().timeZone !== '';
  } catch {
    return false;
  }
}

export type ConfigLoad =
  | { readonly kind: 'loaded'; readonly config: AppConfig }
  | { readonly kind: 'unreachable'; readonly url: URL }
  | { readonly kind: 'status'; readonly url: URL; readonly status: number }
  | { readonly kind: 'not-json'; readonly url: URL }
  | { readonly kind: 'invalid'; readonly url: URL; readonly problems: readonly ConfigProblem[] };

/** As long as a request to the DAV server may take: a page that waits for ever shows nothing, not even why. */
export const START_TIMEOUT_MS = DEFAULT_TIMEOUT_MS;

/**
 * Loads and validates `config.json`. The browser revalidates it at every
 * start, so that an administrator's change applies at the next load. The
 * whole of it has to come within the time limit.
 */
export async function loadConfig(fetcher: typeof fetch, url: URL, timeoutMs = START_TIMEOUT_MS): Promise<ConfigLoad> {
  let value: unknown;
  try {
    const response = await fetcher(url, { cache: 'no-cache', credentials: 'same-origin', signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) return { kind: 'status', url, status: response.status };
    value = await response.json();
  } catch (error) {
    // The body too is cut short by the network or by the time limit; only what came whole is not JSON.
    return { kind: error instanceof SyntaxError ? 'not-json' : 'unreachable', url };
  }
  const result = parseConfig(value, url);
  return result.ok ? { kind: 'loaded', config: result.config } : { kind: 'invalid', url, problems: result.problems };
}
