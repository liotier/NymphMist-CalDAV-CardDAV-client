// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The elements that no first screen needs, the large ones above all: their code is
// fetched when they first appear, or before that when their host asks for it
// (9.4). One that is not there yet stands empty in its place, and takes the
// properties that it was given meanwhile.

import { fetchedPart, fetchRest } from '@nymphmist/core';
import { defineAll } from './define-parts.js';

const LATER = {
  'nm-availability': async (registry) => { defineAll(registry, { 'nm-availability': (await import('./nm-availability.js')).NmAvailability }); },
  'nm-calendar': async (registry) => { (await import('./define-calendar.js')).defineCalendar(registry); },
  'nm-contact-editor': async (registry) => { defineAll(registry, { 'nm-contact-editor': (await import('./nm-contact-editor.js')).NmContactEditor }); },
  'nm-contacts': async (registry) => { (await import('./define-contacts.js')).defineContacts(registry); },
  'nm-duplicates': async (registry) => { defineAll(registry, { 'nm-duplicates': (await import('./nm-duplicates.js')).NmDuplicates }); },
  'nm-event-editor': async (registry) => { defineAll(registry, { 'nm-event-editor': (await import('./nm-event-editor.js')).NmEventEditor }); },
  'nm-import-dialog': async (registry) => { defineAll(registry, { 'nm-import-dialog': (await import('./nm-import-dialog.js')).NmImportDialog }); },
  'nm-shortcuts': async (registry) => { defineAll(registry, { 'nm-shortcuts': (await import('./nm-shortcuts.js')).NmShortcuts }); },
  'nm-preferences': async (registry) => { defineAll(registry, { 'nm-preferences': (await import('./nm-preferences.js')).NmPreferences }); },
} satisfies Readonly<Record<string, (registry: CustomElementRegistry) => Promise<void>>>;

export type LaterElement = keyof typeof LATER;

/**
 * Registers an element that comes later under its default name, and those
 * that it is made of; resolves when it can be used, and rejects with a
 * `DavError` of kind `not-loaded` when its code cannot be fetched.
 */
export async function defineLater(name: LaterElement, registry: CustomElementRegistry = customElements): Promise<void> {
  if (registry.get(name) === undefined) await fetchedPart(LATER[name](registry));
}

/** Registers all of them, and fetches what the session needs later: for a host whose first screen is there, so that they are at hand when they are needed, the network or not. */
export async function defineRest(registry: CustomElementRegistry = customElements): Promise<void> {
  await Promise.all([fetchRest(), ...(Object.keys(LATER) as LaterElement[]).map((name) => defineLater(name, registry))]);
}
