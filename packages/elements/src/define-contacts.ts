// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { defineAll } from './define-parts.js';
import { NmContactList } from './nm-contact-list.js';
import { NmContactView } from './nm-contact-view.js';
import { NmContacts } from './nm-contacts.js';

/** Registers the contacts, their list and the view of one. */
export function defineContacts(registry: CustomElementRegistry): void {
  defineAll(registry, { 'nm-contact-list': NmContactList, 'nm-contact-view': NmContactView, 'nm-contacts': NmContacts });
}
