// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * NymphMist custom elements. Importing this module registers nothing:
 * hosts call `defineElements()` from `./define.js`, or register the classes
 * under names of their choice (R-EMB-1).
 */
export { collectionName, safeColor, sortCollections } from './collection-format.js';
export { diagnose, technicalDetail, type Diagnosis } from './diagnosis.js';
export { cssProperty } from './directives/css-property.js';
export { en, type MessageKey } from './i18n/en.js';
export { type Catalogue, type MessageArguments, Messages, type MessagesOptions } from './i18n/messages.js';
export { NmCollectionList } from './nm-collection-list.js';
export { NmSignIn, PROGRESS_DELAY_MS } from './nm-sign-in.js';
export { NmSourceLink } from './nm-source-link.js';
export { NmSyncStatus } from './nm-sync-status.js';
export { domXmlParser, XML_POLICY_NAME } from './platform/dom-xml-parser.js';
export { SessionController, type SessionHost } from './session-controller.js';
