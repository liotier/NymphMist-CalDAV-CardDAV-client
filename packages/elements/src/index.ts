// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * NymphMist custom elements. Importing this module registers nothing:
 * hosts call `defineElements()` from `./define.js`, or register the classes
 * under names of their choice (R-EMB-1).
 */
export { en, type MessageKey } from './i18n/en.js';
export { type Catalogue, type MessageArguments, Messages, type MessagesOptions } from './i18n/messages.js';
export { NmSourceLink } from './nm-source-link.js';
