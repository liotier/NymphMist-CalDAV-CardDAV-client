// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// Helpers of the end-to-end tests that sign in: request interception, the
// sign-in form, and what the screen shows.

import type { HTTPRequest, Page } from 'puppeteer-core';
import { referenceServer } from './harness.js';

export const applicationUrl = `${referenceServer().origin}/`;

export const WRITE_METHODS = new Set(['PUT', 'DELETE', 'MOVE', 'COPY', 'PROPPATCH', 'MKCOL', 'MKCALENDAR', 'POST', 'PATCH', 'LOCK', 'UNLOCK']);

export interface Canned {
  readonly status: number;
  readonly contentType?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string;
}

export interface Interception {
  /** Replaces config.json. */
  readonly config?: object;
  /** Answers DAV requests in place of the server; undefined lets one through. */
  readonly dav?: (method: string, path: string, depth: string | undefined) => Canned | undefined | Promise<Canned | undefined>;
  /** An origin added to connect-src in the document's policy. */
  readonly connectTo?: string;
  /** The paths of the files that the site does not find. */
  readonly missing?: RegExp;
}

/** What stands in the list of methods for a change of preferences, which writes to the principal and to no collection (R-PROTO-50). */
export const PREFERENCES = 'PROPPATCH of the preferences';

const principals = new Set(referenceServer().accounts.map(({ principal }) => principal));

function methodOf(request: HTTPRequest): string {
  return request.method() === 'PROPPATCH' && principals.has(new URL(request.url()).pathname) ? PREFERENCES : request.method();
}

/** Records the methods of every request, and applies an interception. */
export function prepare(methods: string[], interception: Interception = {}): (page: Page) => Promise<void> {
  return async (page) => {
    page.on('request', (request) => methods.push(methodOf(request)));
    if (Object.keys(interception).length === 0) {
      return;
    }
    const document = interception.connectTo === undefined ? undefined : await fetch(applicationUrl);
    const documentBody = document === undefined ? undefined : await document.text();
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      void answer(request, interception, document, documentBody);
    });
  };
}

async function answer(request: HTTPRequest, interception: Interception, document: Response | undefined, documentBody: string | undefined) {
  const url = new URL(request.url());
  if (document !== undefined && documentBody !== undefined && request.isNavigationRequest() && url.pathname === '/') {
    const csp = (document.headers.get('content-security-policy') ?? '').replace("connect-src 'self'", `connect-src 'self' ${interception.connectTo ?? ''}`);
    await request.respond({ status: 200, contentType: 'text/html', headers: { 'Content-Security-Policy': csp }, body: documentBody });
    return;
  }
  if (interception.config !== undefined && url.pathname === '/config.json') {
    await request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(interception.config) });
    return;
  }
  if (interception.missing?.test(url.pathname) === true) {
    await request.respond({ status: 404, contentType: 'text/plain', body: 'Not found' });
    return;
  }
  const canned = url.pathname.startsWith('/dav/') ? await interception.dav?.(request.method(), url.pathname, request.headers()['depth']) : undefined;
  if (canned !== undefined) {
    await request.respond({ status: canned.status, contentType: canned.contentType ?? 'application/xml; charset=utf-8', headers: { ...canned.headers }, body: canned.body ?? '' });
    return;
  }
  await request.continue();
}

/** A server that is slow to answer the requests of a method. */
export interface Held {
  readonly dav: NonNullable<Interception['dav']>;
  /** Resolves once a request waits. */
  readonly waiting: Promise<unknown>;
  /** Lets the requests through, or answers them in place of the server. */
  readonly release: (answer?: Canned) => void;
}

export function hold(method: string): Held {
  const waiting = Promise.withResolvers<unknown>();
  const answer = Promise.withResolvers<Canned | undefined>();
  return {
    dav: (asked) => {
      if (asked !== method) return undefined;
      waiting.resolve(undefined);
      return answer.promise;
    },
    waiting: waiting.promise,
    release: answer.resolve,
  };
}

export const multistatus = (inner: string): Canned => ({
  status: 207,
  body: `<?xml version="1.0" encoding="utf-8"?><d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:card="urn:ietf:params:xml:ns:carddav">${inner}</d:multistatus>`,
});
export const propstat = (href: string, props: string) =>
  `<d:response><d:href>${href}</d:href><d:propstat><d:prop>${props}</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`;

/** Types into the form, as a user would. */
export async function typeCredentials(page: Page, username: string, password: string): Promise<void> {
  const field = async (name: string) => {
    const handle = await page.waitForSelector(`nm-shell >>> nm-sign-in:not([reauthenticate]) >>> input[name="${name}"]`);
    if (handle === null) throw new Error(`No field ${name}.`);
    return handle;
  };
  await (await field('username')).type(username);
  const passwordField = await field('password');
  await passwordField.type(password);
  await passwordField.press('Enter');
}

/** Fills the form, the advanced field included, and submits it. */
export async function submitForm(page: Page, values: { username: string; password: string; start?: string; server?: string }): Promise<void> {
  await page.waitForFunction(() => document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sign-in:not([reauthenticate])')?.shadowRoot?.querySelector('form') != null);
  await page.evaluate((v) => {
    const form = document.querySelector('nm-shell')?.shadowRoot?.querySelector('nm-sign-in:not([reauthenticate])')?.shadowRoot?.querySelector('form');
    if (form == null) throw new Error('No sign-in form.');
    for (const [name, value] of Object.entries(v)) {
      const input = form.querySelector<HTMLInputElement>(`input[name="${name}"]`);
      if (input !== null) input.value = value;
    }
    form.requestSubmit();
  }, values);
}

export interface Screen {
  readonly alert: string[];
  readonly details: string[];
  readonly collections: Record<string, string[]>;
  readonly account: string | null;
}

/** What the user sees once the sign-in has ended, either way. */
export async function outcome(page: Page): Promise<Screen> {
  await page.waitForFunction(() => {
    const shell = document.querySelector('nm-shell')?.shadowRoot;
    return (
      shell?.querySelector('nm-sign-in:not([reauthenticate])')?.shadowRoot?.querySelector('.alert') != null ||
      shell?.querySelector('nm-collection-list')?.shadowRoot?.querySelector('h2') != null
    );
  });
  return page.evaluate(() => {
    const clean = (text: string | null | undefined) =>
      (text ?? '').replaceAll(String.fromCodePoint(0x2068), '').replaceAll(String.fromCodePoint(0x2069), '').replaceAll(/\s+/gu, ' ').trim();
    const shell = document.querySelector('nm-shell')?.shadowRoot;
    const signIn = shell?.querySelector('nm-sign-in:not([reauthenticate])')?.shadowRoot;
    const list = shell?.querySelector('nm-collection-list')?.shadowRoot;
    const collections: Record<string, string[]> = {};
    // A collection's name and badge, without the buttons beside it (3.6).
    const named = (li: Element) => {
      const copy = li.cloneNode(true) as Element;
      for (const button of copy.querySelectorAll('button')) button.remove();
      return clean(copy.textContent);
    };
    for (const section of list?.querySelectorAll('section') ?? []) {
      collections[clean(section.querySelector('h3')?.textContent)] = [...section.querySelectorAll('li:not(:has(.birthdays))')].map(named);
    }
    for (const paragraph of [...(list?.children ?? [])].filter((child) => child.localName === 'p' && !child.classList.contains('hint'))) {
      (collections['(none)'] ??= []).push(clean(paragraph.textContent));
    }
    return {
      alert: [...(signIn?.querySelectorAll('.alert p') ?? [])].map((p) => clean(p.textContent)),
      details: [...(signIn?.querySelectorAll('details:has(> ul) p, details:has(> ul) li') ?? [])].map((node) => clean(node.textContent)),
      collections,
      account: shell?.querySelector('.open-account') == null ? null : clean(shell.querySelector('.open-account')?.getAttribute('aria-label')),
    };
  });
}

/** Opens the menu of the account, and presses one of its buttons. */
export async function fromAccount(page: Page, button: '.preferences' | '.sign-out'): Promise<void> {
  await (await page.waitForSelector('nm-shell >>> .open-account'))?.click();
  await (await page.waitForSelector(`nm-shell >>> #account ${button}`, { visible: true }))?.click();
}

/** Opens the preferences, whose code may only be on its way. */
export async function openPreferences(page: Page): Promise<void> {
  await fromAccount(page, '.preferences');
  await page.waitForSelector('nm-shell >>> nm-preferences >>> dialog[open]');
}
