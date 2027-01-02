// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import { defineCalendar } from './define-calendar.js';
import { defineContacts } from './define-contacts.js';
import { defineFrame } from './define-frame.js';

/**
 * Registers every NymphMist element under its default `nm-*` name, once, and
 * the calendar views they are built on. The largest ones register themselves
 * when they first appear (`defineLater`).
 */
export function defineElements(registry: CustomElementRegistry = customElements): void {
  defineFrame(registry);
  defineCalendar(registry);
  defineContacts(registry);
}
