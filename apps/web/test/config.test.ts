// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type ConfigProblem, type ConfigResult, DEFAULT_ACCESSIBILITY_URL, DEFAULT_MAPS, DEFAULT_TITLE, loadConfig, parseConfig } from '../src/config.js';

const LOCATION = new URL('https://calendar.example/app/config.json');
const SOURCE = 'https://github.com/liotier/NymphMist-CalDAV-CardDAV-client';
const MINIMAL = { dav: { mode: 'pinned', base: '/dav/' }, sourceUrl: SOURCE };

function problemsOf(value: unknown): readonly ConfigProblem[] {
  const result = parseConfig(value, LOCATION);
  return result.ok ? [] : result.problems;
}

/** The base of a valid pinned configuration. */
function baseOf(result: ConfigResult): string | undefined {
  return result.ok && result.config.dav.mode === 'pinned' ? result.config.dav.base.href : undefined;
}

describe('parseConfig (7.6)', () => {
  it('accepts the configuration shipped with the application', () => {
    const shipped: unknown = JSON.parse(readFileSync(new URL('../public/config.json', import.meta.url), 'utf8'));
    const result = parseConfig(shipped, LOCATION);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(baseOf(result)).toBe('https://calendar.example/dav/');
      expect(result.config.sourceUrl.href).toBe(SOURCE);
    }
  });

  it('fills the optional settings with their defaults', () => {
    const result = parseConfig(MINIMAL, LOCATION);
    expect(result).toEqual({
      ok: true,
      config: {
        dav: { mode: 'pinned', base: new URL('https://calendar.example/dav/') },
        sourceUrl: new URL(SOURCE),
        accessibilityUrl: new URL(DEFAULT_ACCESSIBILITY_URL),
        branding: { title: DEFAULT_TITLE },
        defaults: { locale: null, timeZone: null },
        maps: DEFAULT_MAPS,
        importLimits: { bytes: 50_000_000, items: 20_000 },
      },
    });
  });

  it('leads to another accessibility statement, or to none (R-UX-17)', () => {
    const own = parseConfig({ ...MINIMAL, accessibilityUrl: 'accessibility.html' }, LOCATION);
    expect(own.ok && own.config.accessibilityUrl?.href).toBe('https://calendar.example/app/accessibility.html');
    const none = parseConfig({ ...MINIMAL, accessibilityUrl: null }, LOCATION);
    expect(none.ok && none.config.accessibilityUrl).toBeNull();
    expect(problemsOf({ ...MINIMAL, accessibilityUrl: 'javascript:alert(1)' })).toEqual([{ path: 'accessibilityUrl', code: 'not-http-url' }]);
    expect(problemsOf({ ...MINIMAL, accessibilityUrl: ' ' })).toEqual([{ path: 'accessibilityUrl', code: 'empty' }]);
  });

  describe('limits (R-DATA-46)', () => {
    it('takes those given, and the defaults for the others', () => {
      const result = parseConfig({ ...MINIMAL, limits: { importMegabytes: 5, importItems: null } }, LOCATION);
      expect(result.ok && result.config.importLimits).toEqual({ bytes: 5_000_000, items: 20_000 });
      const none = parseConfig({ ...MINIMAL, limits: null }, LOCATION);
      expect(none.ok && none.config.importLimits).toEqual({ bytes: 50_000_000, items: 20_000 });
    });

    it.each([
      ['importMegabytes', 0, 'not-count'],
      ['importMegabytes', '5', 'not-count'],
      ['importItems', 1.5, 'not-count'],
      ['importItems', -1, 'not-count'],
      ['imports', 1, 'unknown'],
    ])('refuses limits.%s = %s', (key, value, code) => {
      expect(problemsOf({ ...MINIMAL, limits: { [key]: value } })).toEqual([{ path: `limits.${key}`, code }]);
    });
  });

  describe('maps (R-SEC-3)', () => {
    it('leads to OpenStreetMap when absent, and to no map when null', () => {
      expect(DEFAULT_MAPS.address).toBe('https://www.openstreetmap.org/search?query={query}');
      const none = parseConfig({ ...MINIMAL, maps: null }, LOCATION);
      expect(none.ok && none.config.maps).toEqual({ address: null, coordinates: null });
    });

    it('keeps the templates given, and no link for a kind left out', () => {
      const maps = { address: 'https://maps.example/?q={query}' };
      const result = parseConfig({ ...MINIMAL, maps }, LOCATION);
      expect(result.ok && result.config.maps).toEqual({ address: 'https://maps.example/?q={query}', coordinates: null });
      const both = parseConfig(
        { ...MINIMAL, maps: { address: null, coordinates: 'https://maps.example/@{latitude},{longitude}' } },
        LOCATION,
      );
      expect(both.ok && both.config.maps).toEqual({ address: null, coordinates: 'https://maps.example/@{latitude},{longitude}' });
    });

    it.each([
      ['address', 'https://maps.example/search', 'map-address'],
      ['address', '/maps?q={query}', 'map-address'],
      ['address', 'javascript:alert({query})', 'map-address'],
      ['address', 'https://user:secret@maps.example/?q={query}', 'map-address'],
      ['coordinates', 'https://maps.example/@{latitude}', 'map-coordinates'],
      ['coordinates', 'geo:{latitude},{longitude}', 'map-coordinates'],
      ['colour', 'https://maps.example/', 'unknown'],
    ])('refuses maps.%s = %s', (kind, template, code) => {
      expect(problemsOf({ ...MINIMAL, maps: { [kind]: template } })).toEqual([{ path: `maps.${kind}`, code }]);
    });

    it('refuses maps that is not an object', () => {
      expect(problemsOf({ ...MINIMAL, maps: 'osm' })).toEqual([{ path: 'maps', code: 'not-object' }]);
    });
  });

  it('resolves relative URLs against the location of the file, and adds the trailing slash of the base', () => {
    const result = parseConfig({ dav: { mode: 'pinned', base: 'dav?x#y' }, sourceUrl: 'source.tar.gz' }, LOCATION);
    expect(baseOf(result)).toBe('https://calendar.example/app/dav/');
    expect(result.ok && result.config.sourceUrl.href).toBe('https://calendar.example/app/source.tar.gz');
  });

  it('accepts a base on another origin, which needs CORS and a wider connect-src (8.3)', () => {
    const result = parseConfig({ ...MINIMAL, dav: { mode: 'pinned', base: 'https://dav.example/' } }, LOCATION);
    expect(baseOf(result)).toBe('https://dav.example/');
  });

  it('reads the servers of open mode as origins, or any (7.2)', () => {
    const servers = (value: unknown) => {
      const result = parseConfig({ ...MINIMAL, dav: { mode: 'open', servers: value } }, LOCATION);
      return result.ok && result.config.dav.mode === 'open' ? result.config.dav.servers : undefined;
    };
    expect(servers('any')).toBe('any');
    expect(servers(['https://DAV.example/', 'https://dav.example:8443', 'http://localhost:5232'])).toEqual(['https://dav.example', 'https://dav.example:8443', 'http://localhost:5232']);
  });

  it('keeps the branding title and the defaults, canonicalising the locale', () => {
    const result = parseConfig(
      { ...MINIMAL, branding: { title: 'Agenda' }, defaults: { locale: 'FR-fr', timeZone: 'Europe/Paris' } },
      LOCATION,
    );
    expect(result.ok && result.config.branding.title).toBe('Agenda');
    expect(result.ok && result.config.defaults).toEqual({ locale: 'fr-FR', timeZone: 'Europe/Paris' });
  });

  it('treats null defaults as "follow the browser" (R-SIGN-20)', () => {
    const result = parseConfig({ ...MINIMAL, defaults: { locale: null, timeZone: null } }, LOCATION);
    expect(result.ok && result.config.defaults).toEqual({ locale: null, timeZone: null });
  });

  it.each<[string, unknown, ConfigProblem[]]>([
    ['a non-object', [], [{ path: '(root)', code: 'not-object' }]],
    ['null', null, [{ path: '(root)', code: 'not-object' }]],
    ['an empty object', {}, [{ path: 'dav', code: 'missing' }, { path: 'sourceUrl', code: 'missing' }]],
    ['a misspelt setting', { ...MINIMAL, sourceURL: SOURCE }, [{ path: 'sourceURL', code: 'unknown' }]],
    ['a misspelt nested setting', { ...MINIMAL, dav: { mode: 'pinned', base: '/dav/', bsae: '/' } }, [{ path: 'dav.bsae', code: 'unknown' }]],
    ['dav as a string', { ...MINIMAL, dav: '/dav/' }, [{ path: 'dav', code: 'not-object' }]],
    ['no mode', { ...MINIMAL, dav: { base: '/dav/' } }, [{ path: 'dav.mode', code: 'missing' }]],
    ['a null mode', { ...MINIMAL, dav: { mode: null, base: '/dav/' } }, [{ path: 'dav.mode', code: 'missing' }]],
    ['a null dav', { ...MINIMAL, dav: null }, [{ path: 'dav', code: 'missing' }]],
    ['a null source URL', { ...MINIMAL, sourceUrl: null }, [{ path: 'sourceUrl', code: 'missing' }]],
    ['an unknown mode', { ...MINIMAL, dav: { mode: 'pinnned', base: '/dav/' } }, [{ path: 'dav.mode', code: 'mode' }]],
    ['open mode without its servers', { ...MINIMAL, dav: { mode: 'open' } }, [{ path: 'dav.servers', code: 'missing' }]],
    ['a base in open mode', { ...MINIMAL, dav: { mode: 'open', servers: 'any', base: '/dav/' } }, [{ path: 'dav.base', code: 'unknown' }]],
    ['servers in pinned mode', { ...MINIMAL, dav: { mode: 'pinned', base: '/dav/', servers: 'any' } }, [{ path: 'dav.servers', code: 'unknown' }]],
    ['no server at all', { ...MINIMAL, dav: { mode: 'open', servers: [] } }, [{ path: 'dav.servers', code: 'servers' }]],
    ['one server out of its list', { ...MINIMAL, dav: { mode: 'open', servers: 'https://dav.example' } }, [{ path: 'dav.servers', code: 'servers' }]],
    [
      'servers that are not origins',
      { ...MINIMAL, dav: { mode: 'open', servers: ['https://dav.example', 'https://dav.example/dav/', 'dav.example', 7, 'http://dav.example', 'https://a:b@dav.example', 'null:'] } },
      [
        { path: 'dav.servers[1]', code: 'not-origin' },
        { path: 'dav.servers[2]', code: 'not-origin' },
        { path: 'dav.servers[3]', code: 'not-origin' },
        { path: 'dav.servers[4]', code: 'insecure' },
        { path: 'dav.servers[5]', code: 'not-origin' },
        { path: 'dav.servers[6]', code: 'not-origin' },
      ],
    ],
    ['no base', { ...MINIMAL, dav: { mode: 'pinned' } }, [{ path: 'dav.base', code: 'missing' }]],
    ['a numeric base', { ...MINIMAL, dav: { mode: 'pinned', base: 5232 } }, [{ path: 'dav.base', code: 'not-string' }]],
    ['an empty base', { ...MINIMAL, dav: { mode: 'pinned', base: ' ' } }, [{ path: 'dav.base', code: 'empty' }]],
    ['an unparsable base', { ...MINIMAL, dav: { mode: 'pinned', base: 'https://[x/' } }, [{ path: 'dav.base', code: 'not-url' }]],
    ['a plain-http base', { ...MINIMAL, dav: { mode: 'pinned', base: 'http://dav.example/' } }, [{ path: 'dav.base', code: 'insecure' }]],
    [
      'credentials in the base (R-SIGN-20)',
      { ...MINIMAL, dav: { mode: 'pinned', base: 'https://alice:secret@dav.example/' } },
      [{ path: 'dav.base', code: 'credentials' }],
    ],
    ['a javascript: source URL', { ...MINIMAL, sourceUrl: 'javascript:alert(1)' }, [{ path: 'sourceUrl', code: 'not-http-url' }]],
    ['an empty title', { ...MINIMAL, branding: { title: '' } }, [{ path: 'branding.title', code: 'empty' }]],
    ['an invalid locale', { ...MINIMAL, defaults: { locale: 'not a tag' } }, [{ path: 'defaults.locale', code: 'locale' }]],
    ['an unknown time zone', { ...MINIMAL, defaults: { timeZone: 'Mars/Olympus_Mons' } }, [{ path: 'defaults.timeZone', code: 'time-zone' }]],
  ])('reports %s', (_name, value, expected) => {
    expect(problemsOf(value)).toEqual(expected);
  });

  it('reports every problem at once', () => {
    expect(problemsOf({ dav: { mode: 'closed', base: '/dav/' }, sourceUrl: 7, defaults: { locale: 'not a tag' }, extra: true })).toEqual([
      { path: 'extra', code: 'unknown' },
      { path: 'dav.mode', code: 'mode' },
      { path: 'sourceUrl', code: 'not-string' },
      { path: 'defaults.locale', code: 'locale' },
    ]);
  });

  it('accepts plain http for a loopback base, as the transport does (R-SEC-23)', () => {
    const result = parseConfig({ ...MINIMAL, dav: { mode: 'pinned', base: 'http://localhost:5232/' } }, LOCATION);
    expect(result.ok).toBe(true);
  });

  it.each([
    ['pinned mode', MINIMAL.dav],
    ['open mode', { mode: 'open', servers: 'any' }],
  ])('refuses to start from a page served over plain http, in %s, and says so of the page (R-SEC-23)', (_name, dav) => {
    const at = (page: string) => parseConfig({ ...MINIMAL, dav }, new URL('config.json', page));
    expect(at('http://192.0.2.7:8080/')).toEqual({ ok: false, problems: [{ path: 'http://192.0.2.7:8080', code: 'insecure' }] });
    // The browser trusts the way to its own machine.
    expect(at('http://localhost:8080/').ok).toBe(true);
    expect(at('http://127.0.0.1:8080/').ok).toBe(true);
  });

  it('says so too of a base elsewhere that is not served over https', () => {
    const result = parseConfig({ ...MINIMAL, dav: { mode: 'pinned', base: 'http://dav.example/' } }, new URL('http://192.0.2.7:8080/config.json'));
    expect(!result.ok && result.problems).toEqual([
      { path: 'http://192.0.2.7:8080', code: 'insecure' },
      { path: 'dav.base', code: 'insecure' },
    ]);
  });
});

describe('loadConfig', () => {
  const url = new URL('https://calendar.example/config.json');

  it('revalidates the file at every start', async () => {
    let init: RequestInit | undefined;
    const fetcher = (_input: RequestInfo | URL, requestInit?: RequestInit) => {
      init = requestInit;
      return Promise.resolve(Response.json(MINIMAL));
    };
    const load = await loadConfig(fetcher, url);
    expect(load.kind).toBe('loaded');
    expect(init).toMatchObject({ cache: 'no-cache', credentials: 'same-origin' });
  });

  it('tells a network failure, an HTTP error, a non-JSON body and an invalid content apart', async () => {
    const answer = (response: Response | Error) => (() => (response instanceof Error ? Promise.reject(response) : Promise.resolve(response))) as typeof fetch;
    expect(await loadConfig(answer(new TypeError('Failed to fetch')), url)).toEqual({ kind: 'unreachable', url });
    expect(await loadConfig(answer(new Response('', { status: 404 })), url)).toEqual({ kind: 'status', url, status: 404 });
    expect(await loadConfig(answer(new Response('{"dav":')), url)).toEqual({ kind: 'not-json', url });
    expect(await loadConfig(answer(Response.json({})), url)).toEqual({
      kind: 'invalid',
      url,
      problems: [
        { path: 'dav', code: 'missing' },
        { path: 'sourceUrl', code: 'missing' },
      ],
    });
  });

  it('does not wait for ever, for the answer nor for its end (7.6)', async () => {
    const silent = ((_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(init.signal?.reason as Error);
        });
      })) as typeof fetch;
    expect(await loadConfig(silent, url, 20)).toEqual({ kind: 'unreachable', url });
    const cutShort = ((_input, init) => {
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"dav":'));
          init?.signal?.addEventListener('abort', () => {
            controller.error(init.signal?.reason);
          });
        },
      });
      return Promise.resolve(new Response(body));
    }) as typeof fetch;
    expect(await loadConfig(cutShort, url, 20)).toEqual({ kind: 'unreachable', url });
  });
});
