// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors
/**
 * Public API of the NymphMist headless core.
 *
 * The core has no rendering dependency and no global state (R-ARCH-1,
 * R-ARCH-3). Its type environment is that of a Web Worker, so that any
 * use of `document`, `window` or `DOMParser` fails to compile (R-ARCH-4).
 */
export { productId } from './product.js';
export { LINK_SCHEMES, safeLinkUrl } from './links.js';
// Content-line model (ADR 0013).
export { ContentLineError, decodeParameterValue, encodeParameterValue, fold, parseComponent, parseComponents, renderProperty, sameName, serialise, } from './model/content-line.js';
export { component, findComponents, findProperties, firstProperty, insertChild, parameter, parameterValues, property, removeChild, replaceChild, withParameter, withValue, } from './model/edit.js';
export { decodeText, encodeText, sanitiseInput, splitValue } from './model/text.js';
// WebDAV transport, XML and multistatus (R-PROTO-1 to R-PROTO-7).
export { asDavError, DavError, kindForStatus } from './dav/errors.js';
export { hrefKey, isWithin, resolveHref, sameResource } from './dav/href.js';
export { colorValue, countContents, createCollection, deleteCollection, updateCollection, } from './dav/collections.js';
export { hrefsIn, isSuccess, MultiStatusResponse, parseStatusLine, readMultiStatus, } from './dav/multistatus.js';
export { calendarQueryBody, multigetBody, propfindBody, syncCollectionBody } from './dav/requests.js';
export { createObject, deleteObject, fetchObject, moveObject, readObject, recreateObject, updateObject, writtenUrl, } from './dav/objects.js';
export { basicAuthorization, DavTransport, DEFAULT_MAX_RESPONSE_BYTES, DEFAULT_TIMEOUT_MS, isSecureOrigin, } from './dav/transport.js';
export { isAllowed, readServer } from './dav/server.js';
export { attributeOf, childElements, childNamed, childrenNamed, clark, escapeAttribute, escapeText, hasDoctype, isElement, nameOf, NS, parseXml, serialiseXml, textOf, xml, XmlError, } from './dav/xml.js';
// Discovery and synchronisation (3.3, 3.4).
export { COLLECTION_PROPERTIES, discover, findPrincipal, listCollections, PROPERTY, readCollection, readPrincipal, vcardVersion, } from './dav/discovery.js';
export { MemoryStore } from './sync/store.js';
export { DATABASE_PREFIX, databaseName, IndexedDbStore } from './sync/indexeddb-store.js';
export { indexedDbCacheProvider, MemoryCache, memoryCacheProvider } from './sync/cache.js';
export { needsSync, refresh, syncCollection, } from './sync/sync.js';
// Contacts, read (5.2, R-DATA-12 to R-DATA-15).
export { decodeUriValue, IMAGE_TYPES, imageFromUri, parseCoordinates, parsePartialDate, } from './contacts/values.js';
export { appleLabels, isPreferred, labelOf, memberKey, readContact, TECHNICAL_PROPERTIES, } from './contacts/vcard.js';
export { CONTACT_PREFERENCES, DEFAULT_CONTACT_PREFERENCES, displayName, readContactPreferences, sortKeys, } from './contacts/names.js';
export { foldText, matchesTerms, nationalDigits, phoneDigits, searchTerms } from './contacts/search.js';
// Contacts, edit (M4, 5.5, R-DATA-1 to R-DATA-16, R-UX-1 to R-UX-7).
export { dateValue, draftItems, EDITABLE_PROPERTIES, editContact, editOperations, forVersion, nameFromParts, newContact, relatedProperty, replay, sameItem, SINGLE_PROPERTIES, stamp, withFormattedName, } from './contacts/edit.js';
export { createContact, deleteContact, moveContact, recreateContact, saveChange, saveContact, } from './contacts/save.js';
export { MOVE_FALLBACK_STATUSES, SAVE_ATTEMPTS } from './dav/writes.js';
export { cardModels, groupKey, memberUri, newGroupCard, withCategory, withMember, withMemberReplaced, } from './contacts/groups.js';
export { ContactDirectory, entryOf, searchText, } from './contacts/directory.js';
// Contacts that may be the same person, and their merge (M13, 4.11, R-DATA-73 to R-DATA-75).
export { distinctPair, findDuplicates } from './contacts/duplicates.js';
export { mergeCards, weightOf } from './contacts/merge.js';
export { samePhone } from './contacts/phone.js';
// Calendars, read (5.1, R-DATA-20 to R-DATA-32).
export { RuleError, parseRule } from './calendar/rule.js';
export {} from './calendar/values.js';
export { platformZone, ZoneNames } from './calendar/zones.js';
export {} from './calendar/series.js';
export { readDetails, readRecurrence, } from './calendar/details.js';
export { CALENDAR_PREFERENCES, DEFAULT_CALENDAR_PREFERENCES, isTimeZone, readCalendarPreferences, } from './calendar/preferences.js';
export {} from './calendar/alarms.js';
export { EventDirectory, eventEntryOf } from './calendar/directory.js';
export { askedAgain, emptyDraft, eventOperations, isRescheduled, sameValue, timeValue, wallClockIn, } from './calendar/draft.js';
export { fitPattern, movePattern, writePattern } from './calendar/pattern.js';
export { deleteEvent, editScopes, newEvent, openDraft, replayEvent, } from './calendar/edit.js';
export { createEvent, deleteFromServer, moveEvent, recreateEvent, saveEvent, } from './calendar/save.js';
export { placeOccurrence } from './calendar/place.js';
export {} from './calendar/busy-calendar.js';
export { freeSpans, takesTime } from './calendar/free-busy.js';
export { OPTIONAL, readableAddress, readPerson, REQUIRED, sameAddress, UNANSWERED, writePerson } from './calendar/people.js';
export { autoSchedules, notifiedOf, notifiedWith } from './calendar/scheduling.js';
export { zoneDefinition } from './calendar/definition.js';
// Import and export (R-DATA-40 to R-DATA-52).
export { decodeFile } from './io/decode.js';
export { DEFAULT_IMPORT_LIMITS, ImportError, } from './io/item.js';
export { kindOfFile, readImportFile } from './io/read.js';
export { chosenItems, countPlan, importSteps, planImport } from './io/plan.js';
export { writeImport } from './io/write.js';
export { contentKey } from './io/compare.js';
export { exportCalendar, exportContacts, exportInvitation, fileNameOf } from './io/export.js';
// Session and coordination between tabs (R-ARCH-3, R-ARCH-5, R-ARCH-8).
export { isSelectable, isShown, PROGRESS_INTERVAL_MS, REMINDER_REACH_MS, Session, SHOWN_COLLECTIONS, } from './session/session.js';
export { PREFERENCE_PROPERTIES, PREFERENCES_NAMESPACE } from './session/preference-server.js';
export { APPLICATION_PREFERENCES, changedTexts, DEFAULT_APPLICATION_PREFERENCES, DEFAULT_PREFERENCES, preferenceTexts, readApplicationPreferences, readPreferenceTexts, SETTING_NAMES, settleTexts, } from './session/preferences.js';
export { readTabMessage, singleTab, webTabs } from './session/tabs.js';
