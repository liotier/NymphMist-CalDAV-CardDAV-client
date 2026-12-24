// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// A DAV server on another origin than the application (8.3): the nginx
// files of deploy/nginx answer CORS to the sites that they name, and to no
// other. What browsers make of these headers is tested in test/e2e.

import { describe, expect, inject, it } from 'vitest';
import { dav, PROPFIND_HOMES } from '../servers/dav.js';

const { servers, cors } = inject('stack');
const application = servers.find((server) => server.name === 'radicale');
const alice = application?.accounts.find((account) => account.user === 'alice');
if (application === undefined || alice === undefined) throw new Error('The stack has no Radicale.');

const names = (response: Response, name: string): string[] => (response.headers.get(name) ?? '').split(',').map((value) => value.trim().toLowerCase());
const corsHeaders = (response: Response): string[] => [...response.headers.keys()].filter((name) => name.startsWith('access-control-'));

function preflight(origin: string, method: string, headers: string): Promise<Response> {
  return dav(`${cors.origin}/alice/`, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': method, 'Access-Control-Request-Headers': headers } });
}

describe('nginx in front of a DAV server on another origin (8.3)', () => {
  it('answers a preflight request without credentials, with every method and header that the client uses', async () => {
    const response = await preflight(application.origin, 'PROPFIND', 'authorization,content-type,depth');
    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(application.origin);
    expect(names(response, 'Access-Control-Allow-Methods')).toEqual(['get', 'put', 'delete', 'propfind', 'proppatch', 'report', 'move', 'mkcol', 'mkcalendar', 'options']);
    expect(names(response, 'Access-Control-Allow-Headers')).toEqual(['authorization', 'content-type', 'depth', 'destination', 'if-match', 'if-none-match', 'overwrite', 'prefer', 'schedule-reply']);
    expect(response.headers.get('Access-Control-Max-Age')).toBe('7200');
  });

  it('lets the application read the answers, and the headers it needs', async () => {
    const response = await dav(`${cors.origin}/`, { method: 'PROPFIND', credentials: alice, headers: { Origin: application.origin, Depth: '0' }, body: PROPFIND_HOMES });
    expect(response.status).toBe(207);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(application.origin);
    expect(names(response, 'Access-Control-Expose-Headers')).toEqual(['dav', 'etag', 'location', 'preference-applied']);
    expect(names(response, 'Vary')).toContain('origin');
  });

  it('says so of a refusal too, which the application must read to ask for the password again', async () => {
    const response = await dav(`${cors.origin}/alice/`, { method: 'PROPFIND', headers: { Origin: application.origin, Depth: '0' } });
    expect(response.status).toBe(401);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(application.origin);
  });

  it.each(['https://elsewhere.example', 'null', `${application.origin}.elsewhere.example`])('gives nothing to %s', async (origin) => {
    expect(corsHeaders(await preflight(origin, 'PROPFIND', 'authorization'))).toEqual([]);
    expect(corsHeaders(await dav(`${cors.origin}/`, { method: 'PROPFIND', credentials: alice, headers: { Origin: origin, Depth: '0' } }))).toEqual([]);
  });

  it('leaves to the DAV server the OPTIONS of native clients', async () => {
    const response = await dav(`${cors.origin}/`, { method: 'OPTIONS', credentials: alice });
    expect(response.status).toBe(200);
    expect(response.headers.get('DAV')).toContain('calendar-access');
    expect(corsHeaders(response)).toEqual([]);
  });
});
