// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// A mail client in one page that borrows its addresses and its calendar from
// NymphMist (2.4). It uses no framework, and holds no password: its server
// knows the user, and passes the requests to the DAV server on (server.mjs).

import { indexedDbCacheProvider, Session, type SessionState } from '@nymphmist/core';
import { chooseLanguage, type ComposeMailDetail, type ContactSelectDetail, domXmlParser, loadMessages, NmCalendar, NmContactList, NmContactView } from '@nymphmist/elements';
import { defineElements } from '@nymphmist/elements/define.js';

function find<T extends Element>(selector: string, type: new () => T): T {
  const found = document.querySelector(selector);
  if (!(found instanceof type)) throw new Error(`No ${selector} in the page.`);
  return found;
}

defineElements();
const list = find('nm-contact-list', NmContactList);
const contact = find('nm-contact-view', NmContactView);
const calendar = find('nm-calendar', NmCalendar);
const [to, subject, text] = [find('[name=to]', HTMLInputElement), find('[name=subject]', HTMLInputElement), find('[name=text]', HTMLTextAreaElement)];
const problem = find('#problem', HTMLElement);

const session = new Session({
  base: new URL('/dav/', location.href),
  fetch: (input, init) => fetch(input, init),
  xml: domXmlParser,
  cache: indexedDbCacheProvider(indexedDB),
});

const messages = await loadMessages(chooseLanguage([document.documentElement.lang]));
for (const element of [list, contact, calendar]) Object.assign(element, { session, messages });

// The search is a field of the page; the list takes its words.
const search = find('#search', HTMLInputElement);
search.addEventListener('input', () => {
  list.search = search.value;
});
list.addEventListener('nm-contact-select', (event) => {
  const { id } = (event as CustomEvent<ContactSelectDetail>).detail;
  list.selected = id;
  contact.contact = id;
});

// Whoever is written to, from a contact or from an event, is written to here.
document.addEventListener('nm-compose-mail', (event) => {
  event.preventDefault();
  const { detail } = event as CustomEvent<ComposeMailDetail>;
  const already = to.value.split(',').map((address) => address.trim()).filter((address) => address !== '');
  to.value = [...new Set([...already, ...detail.addresses])].join(', ');
  if (subject.value === '') subject.value = detail.subject ?? '';
  if (text.value === '') text.value = detail.body ?? '';
  (subject.value === '' ? subject : text).focus();
});
find('form', HTMLFormElement).addEventListener('submit', (event) => {
  event.preventDefault();
  find('output', HTMLOutputElement).textContent = 'This is an example: nothing was sent.';
});

/** What the user has to know of the session. */
function told(state: SessionState): string {
  if (state.status === 'failed') return 'Your addresses and your calendar cannot be reached.';
  // The server of this page no longer knows its user: a real one would ask them to sign in to it, then call `session.reauthenticate()`.
  if (state.status === 'signed-in' && state.reauthentication !== undefined) return 'You were signed out: load the page again.';
  return '';
}
session.subscribe((state) => {
  // Said once, not at each change of state.
  if (problem.textContent !== told(state)) problem.textContent = told(state);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && session.state.status === 'signed-in') void session.refresh();
});

const { name } = (await (await fetch('/user')).json()) as { readonly name: string };
await session.signIn({ username: name });
