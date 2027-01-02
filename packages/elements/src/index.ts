// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

/**
 * NymphMist custom elements. Importing this module registers nothing:
 * hosts call `defineElements()` from `./define.js`, or register the classes
 * under names of their choice (R-EMB-1).
 */
export { collectionName, safeColor, sortCollections } from './collection-format.js';
export {
  choiceOf,
  dateFields,
  dateOrder,
  LABEL_CHOICES,
  linesFromText,
  listFromText,
  newItem,
  NO_LABEL,
  partText,
  sectionOf,
  withPart,
  type LabelChoice,
  type Section,
} from './contact-editing.js';
export {
  addressLines,
  addressQuery,
  formatPartialDate,
  labelText,
  languageName,
  mailLink,
  mapLink,
  OPENSTREETMAP,
  propertyCaption,
  telephoneLink,
  telephoneText,
  type MapLinks,
} from './contact-format.js';
export { defineLater, defineRest, type LaterElement } from './later.js';
export { type Circumstances, diagnose, technicalDetail, type Diagnosis } from './diagnosis.js';
export { failureDetails, failureText } from './failure.js';
export { cssProperty } from './directives/css-property.js';
export { en, type MessageKey } from './i18n/en.js';
export { chooseLanguage, directionOf, type Language, LANGUAGES, loadMessages } from './i18n/languages.js';
export { type Catalogue, type MessageArguments, Messages, type MessagesOptions } from './i18n/messages.js';
export { controlStyles, themeStyles } from './control-styles.js';
export { focusedElement, openOver } from './modal-dialogs.js';
export { closeBehindFocus } from './dropdown.js';
export { icon } from './icons.js';
export { alerting, alertStyles, telling } from './live-region.js';
export { NmCollectionList } from './nm-collection-list.js';
export { type ContactSavedDetail, NmContactEditor } from './nm-contact-editor.js';
export { type ContactOpenDetail, type ContactsChooseDetail, type ContactSelectDetail, NmContactList } from './nm-contact-list.js';
export { type ComposeMailDetail, linkTo, type OpenUrlDetail } from './links.js';
export type { ContactRequestDetail, EventRequestDetail, NewContact } from './requests.js';
export { NmAvailability } from './nm-availability.js';
export { type DayChangeDetail, NmCalendar } from './nm-calendar.js';
export { type EventSavedDetail, type EventTask, NmEventEditor } from './nm-event-editor.js';
export { type CardRequestDetail, NmEventView } from './nm-event-view.js';
export { NmContactView } from './nm-contact-view.js';
export { type ContactChangeDetail, NmContacts } from './nm-contacts.js';
export { checkSize, type ImportReader, readOnPage } from './import-reader.js';
export { NmDuplicates } from './nm-duplicates.js';
export { NmImportDialog } from './nm-import-dialog.js';
export { NmPreferences } from './nm-preferences.js';
export { NmShortcuts } from './nm-shortcuts.js';
export { type Command, enter, keyOf, press, SHORTCUTS, tipOf } from './shortcuts.js';
export { NmReminders, type ReminderOpenDetail } from './nm-reminders.js';
export { NmSignIn, PROGRESS_DELAY_MS } from './nm-sign-in.js';
export { NmSourceLink } from './nm-source-link.js';
export { NmSyncStatus } from './nm-sync-status.js';
export { domXmlParser, XML_POLICY_NAME } from './platform/dom-xml-parser.js';
export { SessionController, type SessionHost } from './session-controller.js';
