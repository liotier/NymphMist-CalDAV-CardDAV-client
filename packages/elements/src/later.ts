// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

// The elements that no first screen needs, the large ones above all: their code is
// fetched when they first appear, or before that when their host asks for it
// (9.4). One that is not there yet stands empty in its place, and takes the
// properties that it was given meanwhile.

const LATER = {
  'nm-availability': async () => (await import('./nm-availability.js')).NmAvailability,
  'nm-contact-editor': async () => (await import('./nm-contact-editor.js')).NmContactEditor,
  'nm-duplicates': async () => (await import('./nm-duplicates.js')).NmDuplicates,
  'nm-event-editor': async () => (await import('./nm-event-editor.js')).NmEventEditor,
  'nm-import-dialog': async () => (await import('./nm-import-dialog.js')).NmImportDialog,
  'nm-preferences': async () => (await import('./nm-preferences.js')).NmPreferences,
} satisfies Readonly<Record<string, () => Promise<CustomElementConstructor>>>;

export type LaterElement = keyof typeof LATER;

/**
 * Registers an element that comes later under its default name; resolves
 * when it can be used, and rejects when its code cannot be fetched.
 */
export async function defineLater(name: LaterElement, registry: CustomElementRegistry = customElements): Promise<void> {
  if (registry.get(name) !== undefined) return;
  const element = await LATER[name]();
  if (registry.get(name) === undefined) registry.define(name, element);
}

/** Registers all of them: for a host whose first screen is there, so that they are at hand when they are needed, the network or not. */
export async function defineRest(registry: CustomElementRegistry = customElements): Promise<void> {
  await Promise.all((Object.keys(LATER) as LaterElement[]).map((name) => defineLater(name, registry)));
}
