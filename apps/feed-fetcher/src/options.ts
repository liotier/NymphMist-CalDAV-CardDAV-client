// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/** What the administrator decides, by environment variables (specification 8.4). */
export interface FeedOptions {
  /** Also fetch over plain HTTP. */
  readonly http: boolean;
  /** Origins that the administrator vouches for: fetched whatever their scheme, port and address. */
  readonly trusted: ReadonlySet<string>;
  /** The largest calendar, once decompressed, in bytes. */
  readonly maxBytes: number;
  /** How many times a minute one host may be asked. */
  readonly perMinute: number;
  /** The time for everything: names, redirects, transfer. */
  readonly timeoutMs: number;
  /** How many calendars are fetched at once, each held in memory. */
  readonly concurrency: number;
}

export const DEFAULT_OPTIONS: FeedOptions = {
  http: false,
  trusted: new Set(),
  maxBytes: 10_000_000,
  perMinute: 60,
  timeoutMs: 30_000,
  concurrency: 10,
};

export interface Listening {
  readonly host: string;
  readonly port: number;
}

type Environment = Readonly<Record<string, string | undefined>>;

function wholeNumber(environment: Environment, name: string, least: number, most: number, preset: number): number {
  const text = environment[name]?.trim() ?? '';
  if (text === '') return preset;
  const value = Number(text);
  if (!Number.isInteger(value) || value < least || value > most) {
    throw new Error(`${name} must be a whole number from ${String(least)} to ${String(most)}, not "${text}".`);
  }
  return value;
}

function flag(environment: Environment, name: string): boolean {
  const text = environment[name]?.trim().toLowerCase() ?? '';
  if (text === '' || text === 'false') return false;
  if (text === 'true') return true;
  throw new Error(`${name} must be "true" or "false", not "${text}".`);
}

function origins(environment: Environment, name: string): ReadonlySet<string> {
  const texts = (environment[name] ?? '').split(/[\s,]+/u).filter((text) => text !== '');
  return new Set(
    texts.map((text) => {
      const url = URL.canParse(text) ? new URL(text) : undefined;
      if (url === undefined || !/^https?:$/u.test(url.protocol) || `${url.origin}/` !== url.href) {
        throw new Error(`${name} lists origins, such as "https://cloud.example.org:8443", not "${text}".`);
      }
      return url.origin;
    }),
  );
}

/** Reads the environment, and refuses to start on what it does not understand: a protection misspelt would be no protection. */
export function readOptions(environment: Environment): FeedOptions & Listening {
  return {
    ...DEFAULT_OPTIONS,
    host: environment['FEEDS_HOST']?.trim() ?? '127.0.0.1',
    port: wholeNumber(environment, 'FEEDS_PORT', 0, 65_535, 8090),
    http: flag(environment, 'FEEDS_ALLOW_HTTP'),
    trusted: origins(environment, 'FEEDS_TRUSTED_ORIGINS'),
    maxBytes: wholeNumber(environment, 'FEEDS_MAX_MEGABYTES', 1, 100, DEFAULT_OPTIONS.maxBytes / 1_000_000) * 1_000_000,
    perMinute: wholeNumber(environment, 'FEEDS_PER_MINUTE', 1, 10_000, DEFAULT_OPTIONS.perMinute),
  };
}
