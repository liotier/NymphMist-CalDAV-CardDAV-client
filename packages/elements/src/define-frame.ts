// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { defineAll } from './define-parts.js';
import { NmCollectionList } from './nm-collection-list.js';
import { NmReminders } from './nm-reminders.js';
import { NmSignIn } from './nm-sign-in.js';
import { NmSourceLink } from './nm-source-link.js';
import { NmSyncStatus } from './nm-sync-status.js';

/**
 * Registers what is around the contacts and the calendar: signing in, the
 * list of the collections, the state of the synchronisation, the reminders.
 * For a host that shows one of the two at a time, and has each come when it
 * is shown (`defineLater`, 9.4); any other calls `defineElements`.
 */
export function defineFrame(registry: CustomElementRegistry = customElements): void {
  defineAll(registry, {
    'nm-collection-list': NmCollectionList,
    'nm-reminders': NmReminders,
    'nm-sign-in': NmSignIn,
    'nm-source-link': NmSourceLink,
    'nm-sync-status': NmSyncStatus,
  });
}
