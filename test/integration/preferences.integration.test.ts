// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// M8: the preferences on the server (R-PROTO-50), against the server
// matrix, through both reference proxies. They are dead properties of the
// principal; a browser that starts from nothing finds them again. No other
// place would do (ADR 0019): neither server lets a client make a collection
// that is not a calendar or an address book.

import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { hrefKey, PREFERENCES_NAMESPACE, Session, SETTING_NAMES, type SignedIn } from '../../packages/core/src/index.js';
import { nodeXmlParser } from '../../packages/core/test/support/node-xml.js';
import { dav } from '../servers/dav.js';
import type { DavServer } from '../servers/stack.js';

const stack = inject('stack');
const fronts = [...stack.servers, ...(stack.caddy === undefined ? [] : [{ ...stack.caddy, label: 'radicale behind Caddy' }])];

function signedIn(session: Session): SignedIn {
  const { state } = session;
  if (state.status !== 'signed-in') throw new Error(`Not signed in: ${state.status}`);
  return state;
}

describe.each(fronts.map((server) => ['label' in server ? server.label : server.name, server] as const))('preferences on %s (M8, R-PROTO-50)', (_label, server: DavServer) => {
  const bob = server.accounts.find((account) => account.user === 'bob');
  if (bob === undefined) throw new Error('No account bob.');
  const principal = new URL(bob.principal, server.origin);

  /** Signs bob in from a browser that holds nothing, as after its storage was wiped. */
  async function browser(): Promise<Session> {
    const session = new Session({ base: new URL(server.contextPath, server.origin), xml: nodeXmlParser, fetch });
    await session.signIn({ username: bob?.user ?? '', password: bob?.password ?? '' });
    await session.refresh();
    return session;
  }

  afterEach(async () => {
    const names = SETTING_NAMES.map((name) => `<n:${name}/>`).join('');
    const body = `<?xml version="1.0" encoding="utf-8"?><d:propertyupdate xmlns:d="DAV:" xmlns:n="${PREFERENCES_NAMESPACE}"><d:remove><d:prop>${names}</d:prop></d:remove></d:propertyupdate>`;
    expect((await dav(principal.href, { method: 'PROPPATCH', credentials: bob, body })).status).toBe(207);
  });

  it('keeps every setting on the principal, for a browser whose storage was wiped', async () => {
    const one = await browser();
    const [book] = signedIn(one).collections;
    if (book === undefined) throw new Error('Bob has no collection.');
    await one.setCalendarPreferences({ view: 'week', weeks: 6, timeZone: 'America/Argentina/Buenos_Aires', firstDay: 7, weekend: [], businessFrom: 9, businessTo: 17, hourCycle: 'h12' });
    await one.setContactPreferences({ nameOrder: 'family-first', sortBy: 'given', groupByCompany: true });
    await one.setApplicationPreferences({ refreshMinutes: 10 });
    await one.setShown([hrefKey(book.url)]);
    const chosen = signedIn(one);
    await vi.waitFor(async () => {
      const { calendarPreferences, contactPreferences, applicationPreferences, shown, preferencesKept } = signedIn(await browser());
      expect({ calendarPreferences, contactPreferences, applicationPreferences, shown, preferencesKept }).toEqual({
        calendarPreferences: chosen.calendarPreferences,
        contactPreferences: chosen.contactPreferences,
        applicationPreferences: chosen.applicationPreferences,
        shown: new Set([hrefKey(book.url)]),
        preferencesKept: 'server',
      });
    }, 10_000);
    expect(signedIn(one).preferencesKept).toBe('server');

    // A setting back at its default takes no place.
    await one.setCalendarPreferences({ view: undefined, weekend: undefined });
    await vi.waitFor(async () => {
      const { calendarPreferences } = signedIn(await browser());
      expect(calendarPreferences).toEqual({ ...chosen.calendarPreferences, view: undefined, weekend: undefined });
    }, 10_000);
  });

  it.each([['calendarHome'], ['addressbookHome']] as const)('refuses a collection that is neither a calendar nor an address book in the %s', async (home) => {
    const folder = new URL(`${crypto.randomUUID()}/`, new URL(bob[home], server.origin));
    expect((await dav(folder.href, { method: 'MKCOL', credentials: bob })).status).toBe(403);
    expect((await dav(folder.href, { method: 'PROPFIND', credentials: bob, headers: { Depth: '0' } })).status).toBe(404);
  });
});
