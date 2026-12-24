// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { defineCalendarViews } from '@nymphmist/calendar-views/define.js';
import { NmCalendar } from './nm-calendar.js';
import { NmCollectionList } from './nm-collection-list.js';
import { NmContactEditor } from './nm-contact-editor.js';
import { NmContactList } from './nm-contact-list.js';
import { NmContactView } from './nm-contact-view.js';
import { NmContacts } from './nm-contacts.js';
import { NmEventEditor } from './nm-event-editor.js';
import { NmEventView } from './nm-event-view.js';
import { NmImportDialog } from './nm-import-dialog.js';
import { NmPreferences } from './nm-preferences.js';
import { NmReminders } from './nm-reminders.js';
import { NmSignIn } from './nm-sign-in.js';
import { NmSourceLink } from './nm-source-link.js';
import { NmSyncStatus } from './nm-sync-status.js';

const ELEMENTS: ReadonlyArray<readonly [string, CustomElementConstructor]> = [
  ['nm-calendar', NmCalendar],
  ['nm-collection-list', NmCollectionList],
  ['nm-contact-editor', NmContactEditor],
  ['nm-contact-list', NmContactList],
  ['nm-contact-view', NmContactView],
  ['nm-contacts', NmContacts],
  ['nm-event-editor', NmEventEditor],
  ['nm-event-view', NmEventView],
  ['nm-import-dialog', NmImportDialog],
  ['nm-preferences', NmPreferences],
  ['nm-reminders', NmReminders],
  ['nm-sign-in', NmSignIn],
  ['nm-source-link', NmSourceLink],
  ['nm-sync-status', NmSyncStatus],
];

/** Registers every NymphMist element under its default `nm-*` name, once, and the calendar views they are built on. */
export function defineElements(registry: CustomElementRegistry = customElements): void {
  defineCalendarViews(registry);
  for (const [name, constructor] of ELEMENTS) {
    if (registry.get(name) === undefined) {
      registry.define(name, constructor);
    }
  }
}
